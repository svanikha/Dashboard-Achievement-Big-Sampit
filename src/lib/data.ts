import 'server-only';
import { createClient } from './supabase/server';
import { daysInMonth, NON_TRAINER, timeGone } from './calc';
import { jakartaToday } from './format';
import type { AreaInfo, Dashboard, KpiData, Settings, TrainerInfo } from './types';

export const DEFAULT_SETTINGS: Settings = {
  time_gone_mode: 'auto',
  time_gone_manual: null,
  day_basis: 'calendar',
  score_cap: 1.5,
  hide_non_trainer: false,
  exclude_pattern: '',
};

type Sb = Awaited<ReturnType<typeof createClient>>;

/** Mengambil semua baris (Supabase membatasi 1000 baris per permintaan). */
export async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export const isValidPeriod = (p: unknown): p is string => typeof p === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(p);

/** Penugasan yang berlaku untuk periode: baris periode itu, atau periode terakhir sebelumnya. */
export async function loadAreas(sb: Sb, period: string): Promise<{ areas: AreaInfo[]; trainers: TrainerInfo[] }> {
  const [{ data: areas }, { data: people }, { data: asg }] = await Promise.all([
    sb.from('areas').select('id,name,sort,active').eq('active', true).order('sort'),
    sb.from('people').select('id,name,kind'),
    sb.from('assignments').select('period,area_id,sales_id,trainer_id').lte('period', period).order('period', { ascending: false }),
  ]);
  const name = new Map((people ?? []).map((p) => [p.id as string, p.name as string]));
  const current = new Map<string, { sales_id: string | null; trainer_id: string | null }>();
  for (const a of asg ?? []) if (!current.has(a.area_id)) current.set(a.area_id, a);
  const list: AreaInfo[] = (areas ?? []).map((a) => {
    const c = current.get(a.id);
    const trainerId = c?.trainer_id ?? null;
    return {
      id: a.id, name: a.name, sort: a.sort,
      salesId: c?.sales_id ?? null, salesName: (c?.sales_id && name.get(c.sales_id)) || '–',
      trainerId, trainerName: (trainerId && name.get(trainerId)) || NON_TRAINER,
    };
  });
  const tmap = new Map<string, TrainerInfo>();
  for (const a of list) {
    const id = a.trainerId ?? 'non-trainer';
    if (!tmap.has(id)) tmap.set(id, { id, name: a.trainerName, areaIds: [], nonTrainer: !a.trainerId });
    tmap.get(id)!.areaIds.push(a.id);
  }
  const trainers = [...tmap.values()].sort((x, y) => Number(x.nonTrainer) - Number(y.nonTrainer) || x.name.localeCompare(y.name, 'id'));
  return { areas: list, trainers };
}

export async function loadSettings(sb: Sb): Promise<Settings> {
  const { data } = await sb.from('settings').select('*').eq('id', 1).maybeSingle();
  return { ...DEFAULT_SETTINGS, ...(data ?? {}), score_cap: Number(data?.score_cap ?? 1.5), time_gone_manual: data?.time_gone_manual == null ? null : Number(data.time_gone_manual) };
}

/** Daftar periode yang punya data atau target, terbaru dulu, ditambah bulan berjalan. */
export async function loadPeriods(sb: Sb): Promise<string[]> {
  const [{ data: up }, { data: tg }] = await Promise.all([
    sb.from('uploads').select('period').order('period', { ascending: false }).limit(1000),
    sb.from('targets').select('period').order('period', { ascending: false }).limit(1000),
  ]);
  const set = new Set<string>([jakartaToday().period]);
  (up ?? []).forEach((r) => set.add(r.period));
  (tg ?? []).forEach((r) => set.add(r.period));
  return [...set].filter(isValidPeriod).sort().reverse();
}

/** Periode default: periode terbaru yang punya data Sell Out; kalau belum ada, bulan berjalan. */
export async function defaultPeriod(sb: Sb): Promise<string> {
  const { data } = await sb.from('uploads').select('period').order('period', { ascending: false }).limit(1);
  return data?.[0]?.period ?? jakartaToday().period;
}

export async function lastDayOf(sb: Sb, period: string): Promise<{ lastDay: number; hasData: boolean }> {
  const [{ data: so }, { data: man }] = await Promise.all([
    sb.from('v_period_last_day').select('last_day').eq('period', period).maybeSingle(),
    sb.from('actuals').select('as_of_day').eq('period', period).not('as_of_day', 'is', null).order('as_of_day', { ascending: false }).limit(1),
  ]);
  const d = Math.max(Number(so?.last_day ?? 0), Number(man?.[0]?.as_of_day ?? 0));
  if (d > 0) return { lastDay: d, hasData: true };
  const today = jakartaToday();
  if (period < today.period) return { lastDay: daysInMonth(period), hasData: false };
  if (period === today.period) return { lastDay: Math.max(1, today.day - 1), hasData: false };
  return { lastDay: 0, hasData: false };
}

export async function loadDashboard(requested?: string): Promise<Dashboard> {
  const sb = await createClient();
  const period = isValidPeriod(requested) ? requested : await defaultPeriod(sb);
  const [{ areas, trainers }, settings, periods, { lastDay, hasData }, kpiRes, targetRes, actualRes, soRes, upRes] = await Promise.all([
    loadAreas(sb, period),
    loadSettings(sb),
    loadPeriods(sb),
    lastDayOf(sb, period),
    sb.from('kpis').select('id,code,name,unit,source,weight,sort').eq('active', true).order('sort'),
    sb.from('targets').select('area_id,kpi_id,value').eq('period', period),
    sb.from('actuals').select('area_id,kpi_id,value').eq('period', period),
    sb.from('v_so_area_month').select('area_id,category,qty').eq('period', period),
    sb.from('uploads').select('created_at,kind,file_name').order('created_at', { ascending: false }).limit(1),
  ]);
  if (kpiRes.error) throw new Error(kpiRes.error.message);
  const kpis: KpiData[] = (kpiRes.data ?? []).map((k) => ({ ...k, weight: Number(k.weight), target: {}, actual: {} }));
  const byId = new Map(kpis.map((k) => [k.id, k]));
  for (const t of targetRes.data ?? []) { const k = byId.get(t.kpi_id); if (k) k.target[t.area_id] = Number(t.value); }
  for (const k of kpis) {
    if (k.source === 'manual') {
      for (const a of actualRes.data ?? []) if (a.kpi_id === k.id) k.actual[a.area_id] = Number(a.value);
    } else {
      const cat = k.source === 'so_hp' ? 'HP' : 'IoT';
      for (const s of soRes.data ?? []) if (s.category === cat) k.actual[s.area_id] = Number(s.qty);
    }
  }
  const up = upRes.data?.[0];
  return {
    period,
    periods: periods.includes(period) ? periods : [period, ...periods].sort().reverse(),
    lastDay,
    hasData,
    timeGone: timeGone({ period, lastDay, mode: settings.time_gone_mode, manual: settings.time_gone_manual, basis: settings.day_basis }),
    lastUpload: up ? { at: up.created_at, label: up.kind === 'verification' ? 'Verification Data' : up.file_name ?? 'Rekap' } : null,
    areas,
    trainers,
    kpis,
    settings,
  };
}

/** True jika tabel belum dibuat (schema.sql belum dijalankan). */
export async function schemaMissing(): Promise<boolean> {
  const sb = await createClient();
  const { error } = await sb.from('settings').select('id').limit(1);
  return !!error && /does not exist|schema cache|relation/i.test(error.message);
}

export type SeriesInfo = { name: string; category: 'HP' | 'IoT'; sort: number; pattern: string };
export type StoreCompare = { area_id: string; store: string; cur_hp: number; cur_iot: number; prev_hp: number; prev_iot: number };
export type Comparison = {
  cur: string;
  prev: string;
  n: number;
  series: SeriesInfo[];
  curDaily: Record<string, number[]>;
  prevDaily: Record<string, number[]>;
  prevHasData: boolean;
  curHasData: boolean;
  stores: StoreCompare[];
};

export async function loadSeries(sb: Sb): Promise<SeriesInfo[]> {
  const { data } = await sb.from('series').select('name,category,sort,pattern').order('sort');
  return (data ?? []) as SeriesInfo[];
}

async function dailyBySeries(sb: Sb, period: string, areaIds: string[], series: SeriesInfo[]) {
  const { data, error } = await sb.rpc('daily_series', { p_period: period, p_areas: areaIds });
  if (error) throw new Error(error.message);
  const days = daysInMonth(period);
  const out: Record<string, number[]> = {};
  series.forEach((s) => { out[s.name] = new Array(days).fill(0); });
  let any = false;
  for (const r of (data ?? []) as { day: number; series: string; qty: number }[]) {
    out[r.series] ??= new Array(days).fill(0);
    out[r.series][r.day - 1] += Number(r.qty);
    any = true;
  }
  return { daily: out, any };
}

/** Data perbandingan dua bulan untuk area terpilih. n = tanggal 1..n yang dibandingkan. */
export async function loadComparison(cur: string, prev: string, areaIds: string[], n: number): Promise<Comparison> {
  const sb = await createClient();
  const series = await loadSeries(sb);
  const [c, p, st] = await Promise.all([
    dailyBySeries(sb, cur, areaIds, series),
    dailyBySeries(sb, prev, areaIds, series),
    sb.rpc('store_compare', { p_cur: cur, p_prev: prev, p_n: n, p_areas: areaIds }),
  ]);
  const stores = ((st.data ?? []) as StoreCompare[]).map((r) => ({ ...r, cur_hp: Number(r.cur_hp), cur_iot: Number(r.cur_iot), prev_hp: Number(r.prev_hp), prev_iot: Number(r.prev_iot) }));
  return { cur, prev, n, series, curDaily: c.daily, prevDaily: p.daily, curHasData: c.any, prevHasData: p.any, stores };
}

/** Total HP & IoT per bulan untuk area terpilih (grafik tren). */
export async function loadMonthlyTrend(areaIds: string[]): Promise<{ period: string; HP: number; IoT: number; lastDay: number }[]> {
  const sb = await createClient();
  const rows = await fetchAll<{ period: string; area_id: string; category: string; qty: number; last_day: number }>((f, t) =>
    sb.from('v_so_area_month').select('period,area_id,category,qty,last_day').in('area_id', areaIds).order('period').range(f, t));
  const m = new Map<string, { period: string; HP: number; IoT: number; lastDay: number }>();
  for (const r of rows) {
    const x = m.get(r.period) ?? { period: r.period, HP: 0, IoT: 0, lastDay: 0 };
    if (r.category === 'HP') x.HP += Number(r.qty); else x.IoT += Number(r.qty);
    x.lastDay = Math.max(x.lastDay, Number(r.last_day));
    m.set(r.period, x);
  }
  return [...m.values()].sort((a, b) => a.period.localeCompare(b.period));
}
