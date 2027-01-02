import 'server-only';
import { compareModels } from './parse';
import { q, q1 } from './db';
import { daysInMonth, NON_TRAINER, prevPeriod, timeGone } from './calc';
import { HEROES, parseTargets, type HeroRow, areaProgramOrLast, LONG_PROGRAM, type AreaProgram } from './heroes';
import { jakartaToday } from './format';
import { parsePrices, priceKey, valueOf, type ModelSale } from './prices';
import type { AreaInfo, Dashboard, KpiData, Settings, TrainerInfo } from './types';

export const DEFAULT_SETTINGS: Settings = {
  time_gone_mode: 'auto',
  time_gone_manual: null,
  day_basis: 'calendar',
  score_cap: 1.5,
  hide_non_trainer: false,
  exclude_pattern: '',
};

export const isValidPeriod = (p: unknown): p is string => typeof p === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(p);

/** Penugasan yang berlaku untuk periode: baris periode itu, atau periode terakhir sebelumnya. */
export async function loadAreas(period: string, includeInactive = false): Promise<{ areas: AreaInfo[]; trainers: TrainerInfo[] }> {
  const rows = await q<{ id: string; name: string; sort: number; sales_id: string | null; sales_name: string | null; trainer_id: string | null; trainer_name: string | null }>(
    `select a.id, a.name, a.sort, x.sales_id, s.name as sales_name, x.trainer_id, t.name as trainer_name
       from areas a
       left join lateral (select sales_id, trainer_id from assignments where area_id = a.id and period <= $1 order by period desc limit 1) x on true
       left join people s on s.id = x.sales_id
       left join people t on t.id = x.trainer_id
      where a.active or $2
      order by a.sort, a.name`,
    [period, includeInactive],
  );
  const areas: AreaInfo[] = rows.map((r) => ({
    id: r.id, name: r.name, sort: r.sort,
    salesId: r.sales_id, salesName: r.sales_name ?? '–',
    trainerId: r.trainer_id, trainerName: r.trainer_name ?? NON_TRAINER,
  }));
  const tmap = new Map<string, TrainerInfo>();
  for (const a of areas) {
    const id = a.trainerId ?? 'non-trainer';
    if (!tmap.has(id)) tmap.set(id, { id, name: a.trainerName, areaIds: [], nonTrainer: !a.trainerId });
    tmap.get(id)!.areaIds.push(a.id);
  }
  const trainers = [...tmap.values()].sort((x, y) => Number(x.nonTrainer) - Number(y.nonTrainer) || x.name.localeCompare(y.name, 'id'));
  return { areas, trainers };
}

export async function loadSettings(): Promise<Settings> {
  const s = await q1<Settings>('select * from settings where id = 1');
  return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
}

/** Daftar periode yang punya data atau target, terbaru dulu, ditambah bulan berjalan. */
export async function loadPeriods(): Promise<string[]> {
  const rows = await q<{ period: string }>(`select period from uploads where status = 'aktif' union select period from targets`);
  const set = new Set<string>([jakartaToday().period, ...rows.map((r) => r.period)]);
  return [...set].filter(isValidPeriod).sort().reverse();
}

export async function defaultPeriod(): Promise<string> {
  const r = await q1<{ period: string | null }>(`select max(period) as period from uploads where status = 'aktif'`);
  return r?.period ?? jakartaToday().period;
}

export async function lastDayOf(period: string): Promise<{ lastDay: number; hasData: boolean }> {
  const r = await q1<{ so: number | null; man: number | null }>(
    `select (select max(day) from v_sales where period = $1) as so,
            (select max(as_of_day) from actuals where period = $1) as man`, [period]);
  const d = Math.max(Number(r?.so ?? 0), Number(r?.man ?? 0));
  if (d > 0) return { lastDay: d, hasData: true };
  const today = jakartaToday();
  if (period < today.period) return { lastDay: daysInMonth(period), hasData: false };
  if (period === today.period) return { lastDay: Math.max(1, today.day - 1), hasData: false };
  return { lastDay: 0, hasData: false };
}

export const PC_BUCKETS = ['0 unit', '< 5 unit', '< 10 unit', '11–15 unit', '16–29 unit', '30 unit up'];
export const pcBucketOf = (u: number) => (u <= 0 ? 0 : u < 5 ? 1 : u <= 10 ? 2 : u <= 15 ? 3 : u <= 29 ? 4 : 5);


/**
 * Daftar PC bulan `$1`: PC yang tercatat bulan ini, ditambah PC bulan sebelumnya yang belum muncul bulan ini
 * (belum jualan = 0 unit), kecuali nama di daftar "PC keluar" (Pengaturan, app_secrets pc_keluar).
 * PC yang pindah area memakai area bulan ini. Kolom carried = bawaan bulan lalu.
 */
export const ROSTER_CTE = `
with exk as (
  select upper(trim(x)) as k from app_secrets a, regexp_split_to_table(a.value, E'[\\n,;]+') x
   where a.key = 'pc_keluar' and trim(x) <> ''),
cur as (select area_id, upper(trim(name)) as k, max(trim(name)) as name, max(store) as store from v_promoters where period = $1 group by 1, 2),
prv as (select distinct on (upper(trim(name))) area_id, upper(trim(name)) as k, trim(name) as name, store from v_promoters
         where period = to_char(to_date($1 || '-01', 'YYYY-MM-DD') - interval '1 month', 'YYYY-MM') order by upper(trim(name)), units + iot desc),
roster as (
  select area_id, k, name, store, false as carried from cur
  union all
  select area_id, k, name, store, true from prv where k not in (select k from cur) and k not in (select k from exk))`;

function pcSummary(rows: { area_id: string; units: number }[]) {
  const pc: Record<string, number> = {};
  const pcBuckets: Record<string, number[]> = {};
  const pcUnits: Record<string, number> = {};
  for (const r of rows) {
    pc[r.area_id] = (pc[r.area_id] ?? 0) + 1;
    pcUnits[r.area_id] = (pcUnits[r.area_id] ?? 0) + Number(r.units);
    (pcBuckets[r.area_id] ??= [0, 0, 0, 0, 0, 0])[pcBucketOf(r.units)]++;
  }
  return { pc, pcBuckets, pcUnits };
}

export async function loadDashboard(requested?: string): Promise<Dashboard> {
  const period = isValidPeriod(requested) ? requested : await defaultPeriod();
  const [{ areas, trainers }, settings, periods, { lastDay, hasData }, kpiRows, targets, actuals, so, up, pcRows] = await Promise.all([
    loadAreas(period),
    loadSettings(),
    loadPeriods(),
    lastDayOf(period),
    q<Omit<KpiData, 'target' | 'actual'>>('select id, code, name, unit, source, weight from kpis where active order by sort, name'),
    q<{ area_id: string; kpi_id: string; value: number }>('select area_id, kpi_id, value from targets where period = $1', [period]),
    q<{ area_id: string; kpi_id: string; value: number }>('select area_id, kpi_id, value from actuals where period = $1', [period]),
    q<{ area_id: string; category: string; qty: number }>('select area_id, category, sum(qty) as qty from v_sales where period = $1 group by area_id, category', [period]),
    q1<{ created_at: Date; kind: string; file_name: string | null }>(`select created_at, kind, file_name from uploads where status = 'aktif' order by created_at desc limit 1`),
    q<{ area_id: string; units: number }>(`${ROSTER_CTE}
      select r.area_id, coalesce(sum(p.units), 0)::float as units from roster r
        left join v_promoters p on p.period = $1 and p.area_id = r.area_id and upper(trim(p.name)) = r.k
       group by r.area_id, r.k`, [period]),
  ]);
  const kpis: KpiData[] = kpiRows.map((k) => ({ ...k, target: {}, actual: {} }));
  const byId = new Map(kpis.map((k) => [k.id, k]));
  for (const t of targets) { const k = byId.get(t.kpi_id); if (k) k.target[t.area_id] = t.value; }
  for (const k of kpis) {
    if (k.source === 'manual') {
      for (const a of actuals) if (a.kpi_id === k.id) k.actual[a.area_id] = a.value;
    } else {
      const cat = k.source === 'so_hp' ? 'HP' : 'IoT';
      for (const s of so) if (s.category === cat) k.actual[s.area_id] = s.qty;
    }
  }
  return {
    period,
    periods: periods.includes(period) ? periods : [period, ...periods].sort().reverse(),
    lastDay,
    hasData,
    timeGone: timeGone({ period, lastDay, mode: settings.time_gone_mode, manual: settings.time_gone_manual, basis: settings.day_basis }),
    lastUpload: up ? { at: new Date(up.created_at).toISOString(), label: up.kind === 'verification' ? 'Verification Data' : up.file_name ?? 'Rekap' } : null,
    areas,
    trainers,
    kpis,
    settings,
    ...pcSummary(pcRows),
  };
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

export async function loadSeries(): Promise<SeriesInfo[]> {
  return q<SeriesInfo>('select name, category, sort, pattern from series order by sort, name');
}

async function dailyBySeries(period: string, areaIds: string[], series: SeriesInfo[]) {
  const rows = await q<{ day: number; series: string; qty: number }>(
    'select day, series, sum(qty) as qty from v_sales where period = $1 and area_id = any($2::uuid[]) group by day, series', [period, areaIds]);
  const days = daysInMonth(period);
  const out: Record<string, number[]> = {};
  series.forEach((s) => { out[s.name] = new Array(days).fill(0); });
  for (const r of rows) {
    out[r.series] ??= new Array(days).fill(0);
    out[r.series][r.day - 1] += r.qty;
  }
  return { daily: out, any: rows.length > 0 };
}

/** Data perbandingan dua bulan untuk area terpilih. n = tanggal 1..n yang dibandingkan. */
export async function loadComparison(cur: string, prev: string, areaIds: string[], n: number): Promise<Comparison> {
  const series = await loadSeries();
  const [c, p, stores] = await Promise.all([
    dailyBySeries(cur, areaIds, series),
    dailyBySeries(prev, areaIds, series),
    q<StoreCompare>(
      `select area_id, store,
         sum(case when period = $1 and category = 'HP' then qty else 0 end) as cur_hp,
         sum(case when period = $1 and category = 'IoT' then qty else 0 end) as cur_iot,
         sum(case when period = $2 and category = 'HP' then qty else 0 end) as prev_hp,
         sum(case when period = $2 and category = 'IoT' then qty else 0 end) as prev_iot
       from v_sales where period in ($1, $2) and day <= $3 and area_id = any($4::uuid[])
       group by area_id, store`, [cur, prev, n, areaIds]),
  ]);
  return { cur, prev, n, series, curDaily: c.daily, prevDaily: p.daily, curHasData: c.any, prevHasData: p.any, stores };
}

/** Total HP & IoT per bulan untuk area terpilih (grafik tren). */
export async function loadMonthlyTrend(areaIds: string[]): Promise<{ period: string; HP: number; IoT: number; lastDay: number }[]> {
  const rows = await q<{ period: string; hp: number; iot: number; last_day: number }>(
    `select period, sum(case when category = 'HP' then qty else 0 end) as hp, sum(case when category = 'IoT' then qty else 0 end) as iot, max(day) as last_day
       from v_sales where area_id = any($1::uuid[]) group by period order by period`, [areaIds]);
  return rows.map((r) => ({ period: r.period, HP: r.hp, IoT: r.iot, lastDay: r.last_day }));
}

/** value = rupiah dari harga per tipe (Pengaturan); noPrice = unit yang tipenya belum punya harga. */
export type PromoterRow = { areaId: string; name: string; store: string; hp: number; iot: number; series: Record<string, number>; value: number; noPrice: number };
export type PromoterList = { series: SeriesInfo[]; rows: PromoterRow[]; hasPrices: boolean; noPriceModels: string[] };

/** Promoter (PC) di area terpilih, dengan unit HP, IoT dan per seri. Diurutkan dari HP terbanyak. */
export async function loadPromoters(period: string, areaIds: string[]): Promise<PromoterList> {
  const [series, raw, models, prices] = await Promise.all([
    loadSeries(),
    q<{ area_id: string; name: string; store: string; units: number; iot: number; series: Record<string, number> }>(
      'select area_id, name, store, units, iot, series from v_promoters where period = $1 and area_id = any($2::uuid[])', [period, areaIds]),
    q<{ area_id: string; name: string; model: string; qty: number; value: number; priced: number }>(
      `select area_id, upper(trim(name)) as name, model, sum(qty)::float as qty, sum(value)::float as value, sum(priced)::float as priced from v_promoter_daily
        where period = $1 and area_id = any($2::uuid[]) group by 1, 2, 3`, [period, areaIds]).catch(() => []),
    loadPrices(),
  ]);
  const byKey = new Map<string, PromoterRow>();
  for (const r of raw) {
    const k = `${r.area_id}|${r.name.trim().toUpperCase()}`;
    const p = byKey.get(k) ?? { areaId: r.area_id, name: r.name.trim(), store: r.store, hp: 0, iot: 0, series: {}, value: 0, noPrice: 0 };
    p.hp += Number(r.units); p.iot += Number(r.iot);
    for (const [s, v] of Object.entries(r.series ?? {})) p.series[s] = (p.series[s] || 0) + Number(v);
    if (!p.store) p.store = r.store;
    byKey.set(k, p);
  }
  // PC bulan lalu yang belum jualan bulan ini tetap masuk dengan 0 unit.
  const carried = await q<{ area_id: string; name: string; store: string }>(
    `${ROSTER_CTE} select area_id, name, store from roster where carried and area_id = any($2::uuid[])`, [period, areaIds]).catch(() => []);
  for (const c of carried) {
    const k = `${c.area_id}|${c.name.toUpperCase()}`;
    if (!byKey.has(k)) byKey.set(k, { areaId: c.area_id, name: c.name, store: c.store ?? '', hp: 0, iot: 0, series: {}, value: 0, noPrice: 0 });
  }
  const perPc = new Map<string, Record<string, ModelSale>>();
  for (const m of models) {
    const k = `${m.area_id}|${m.name}`;
    const x = perPc.get(k) ?? {};
    const y = x[m.model] ?? { qty: 0, value: 0, priced: 0 };
    y.qty += Number(m.qty); y.value! += Number(m.value); y.priced! += Number(m.priced);
    x[m.model] = y;
    perPc.set(k, x);
  }
  const missing = new Set<string>();
  for (const [k, p] of byKey) {
    const v = valueOf(perPc.get(k) ?? {}, prices);
    p.value = v.value; p.noPrice = v.noPrice;
    v.noPriceModels.forEach((m) => missing.add(m));
  }
  const rows = [...byKey.values()].sort((a, b) => b.hp - a.hp || b.iot - a.iot || a.name.localeCompare(b.name));
  return { series, rows, hasPrices: Object.keys(prices).length > 0 || rows.some((r) => r.value > 0), noPriceModels: [...missing].sort() };
}

/** Daftar harga per tipe dari Pengaturan (app_secrets 'model_prices'). */
export async function loadPrices(): Promise<Record<string, number>> {
  const r = await q1<{ value: string }>(`select value from app_secrets where key = 'model_prices'`).catch(() => null);
  return parsePrices(r?.value ?? '');
}

/** value/priced = harga per unit dari file; price = harga daftar admin (dipakai untuk unit tanpa harga file). */
export type PromoterModel = { model: string; series: string; category: 'HP' | 'IoT'; qty: number; value: number; priced: number; price: number | null };
export type PromoterDetail = {
  name: string; period: string; prev: string; lastDay: number; prevLastDay: number;
  areaIds: string[]; store: string; series: SeriesInfo[];
  models: PromoterModel[];
  /** [hp, iot] per tanggal (indeks 0 = tanggal 1). */
  daily: [number, number][]; prevDaily: [number, number][];
  monthly: { period: string; HP: number; IoT: number }[];
  /** Pre-order per KPI (mis. PO Reno17): per tipe, jumlah booking dan yang sudah diambil. */
  po: { kpi: string; models: { model: string; qty: number; picked: number }[]; total: number; picked: number }[];
  /** Per tipe × varian × warna: PO (qty, picked) bulan ini dan sell out dalam periode produk fokus (BK). */
  poVariants: VariantRow[];
  soVariants: VariantRow[];
};
export type VariantRow = { model: string; variant: string; color: string; qty: number; picked: number };

/** Semua data satu promoter: tipe yang dijual bulan ini, harian bulan ini & bulan lalu, dan Jan–Des tahun ini. */
export async function loadPromoterDetail(name: string, period: string, bk?: { start: string; end: string }): Promise<PromoterDetail> {
  const prev = prevPeriod(period);
  const year = period.slice(0, 4);
  const [series, rows, monthly, last, prevLast, store, poRows, prices, poV, soV] = await Promise.all([
    loadSeries(),
    q<{ period: string; area_id: string; day: number; model: string; series: string; category: 'HP' | 'IoT'; qty: number; value: number; priced: number }>(
      `select period, area_id, day, model, series, category, sum(qty)::float as qty, sum(value)::float as value, sum(priced)::float as priced from v_promoter_daily
        where upper(name) = upper($1) and period = any($2::text[]) group by 1, 2, 3, 4, 5, 6`, [name, [period, prev]]),
    q<{ period: string; category: string; qty: number }>(
      `select period, category, sum(qty)::float as qty from v_promoter_daily
        where upper(name) = upper($1) and period like $2 group by 1, 2`, [name, `${year}-%`]),
    lastDayOf(period),
    lastDayOf(prev),
    q1<{ store: string }>(`select store from v_promoters where upper(name) = upper($1) and period = $2 and store <> '' order by units + iot desc limit 1`, [name, period]),
    q<{ kpi: string; model: string; qty: number; picked: number }>(
      `select k.name as kpi, p.model, sum(p.qty)::float as qty, sum(p.picked)::float as picked from v_po_people p join kpis k on k.id = p.kpi_id
        where upper(p.name) = upper($1) and p.period = $2 and not p.other group by k.name, k.sort, p.model order by k.sort, k.name`, [name, period]).catch(() => []),
    loadPrices(),
    q<VariantRow>(
      `select model, variant, color, sum(qty)::float as qty, sum(picked)::float as picked from v_po_people
        where upper(name) = upper($1) and period = $2 and not other group by 1, 2, 3`, [name, period]).catch(() => []),
    bk ? q<VariantRow>(
      `select model, variant, color, sum(qty)::float as qty, 0::float as picked from v_promoter_daily
        where upper(name) = upper($1) and (period || '-' || lpad(day::text, 2, '0')) between $2 and $3 group by 1, 2, 3`, [name, bk.start, bk.end]).catch(() => []) : Promise.resolve([] as VariantRow[]),
  ]);
  const daily = Array.from({ length: daysInMonth(period) }, () => [0, 0] as [number, number]);
  const prevDaily = Array.from({ length: daysInMonth(prev) }, () => [0, 0] as [number, number]);
  const byModel = new Map<string, PromoterModel>();
  const areaIds = new Set<string>();
  for (const r of rows) {
    const qty = Number(r.qty);
    const arr = r.period === period ? daily : prevDaily;
    if (arr[r.day - 1]) arr[r.day - 1][r.category === 'HP' ? 0 : 1] += qty;
    if (r.period !== period) continue;
    areaIds.add(r.area_id);
    const m = byModel.get(r.model) ?? { model: r.model, series: r.series, category: r.category, qty: 0, value: 0, priced: 0, price: prices[priceKey(r.model)] ?? null };
    m.qty += qty; m.value += Number(r.value); m.priced += Number(r.priced);
    byModel.set(r.model, m);
  }
  const order = new Map(series.map((s, i) => [s.name, (s.category === 'HP' ? 0 : 100) + i]));
  const models = [...byModel.values()].sort((a, b) => (order.get(a.series) ?? 999) - (order.get(b.series) ?? 999) || compareModels(a.model, b.model));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  return {
    poVariants: poV.map((r) => ({ ...r, qty: Number(r.qty), picked: Number(r.picked) })), soVariants: soV.map((r) => ({ ...r, qty: Number(r.qty), picked: 0 })),
    name, period, prev, lastDay: last.lastDay, prevLastDay: prevLast.lastDay, areaIds: [...areaIds], store: store?.store ?? '', series, models, daily, prevDaily,
    po: [...new Set(poRows.map((r) => r.kpi))].map((kpi) => {
      const ms = poRows.filter((r) => r.kpi === kpi).map((r) => ({ model: r.model, qty: Number(r.qty), picked: Number(r.picked) })).sort((a, b) => compareModels(a.model, b.model));
      return { kpi, models: ms, total: ms.reduce((t, m) => t + m.qty, 0), picked: ms.reduce((t, m) => t + m.picked, 0) };
    }),
    monthly: months.map((p) => ({
      period: p,
      HP: monthly.filter((m) => m.period === p && m.category === 'HP').reduce((s, m) => s + Number(m.qty), 0),
      IoT: monthly.filter((m) => m.period === p && m.category === 'IoT').reduce((s, m) => s + Number(m.qty), 0),
    })),
  };
}

/* ---------- Ranking produk per PC (mis. Reno17): penjualan dan PO per promoter ---------- */

export type PcProductRow = { areaId: string; name: string; qty: number; models: Record<string, number>; picked?: number; pickedModels?: Record<string, number> };
/** poPeriod = bulan data PO yang dipakai: bulan ini, atau bulan PO terakhir sebelumnya bila PO sudah ditutup. */
/** nonPc = PO yang dibuat selain PC (Sales Executive, SBS Promoter, dll.) per area per posisi. */
export type NonPcPo = { areaId: string; position: string; qty: number; picked: number };
/** others = pre-order di luar KPI (produk/aktivitas lain, aksesori) per barang; tidak masuk ranking maupun angka KPI. */
export type OtherPo = { model: string; qty: number; picked: number; pc: number };
/** Pickup per tanggal (Pickup Time), PO produk ini saja: pc = oleh Promoter, nonPc = posisi lain. */
export type PickupDay = { date: string; pc: number; nonPc: number };
export type PcProduct = { product: string; sales: PcProductRow[]; po: PcProductRow[]; nonPc: NonPcPo[]; others: OtherPo[]; pickupDaily: PickupDay[]; poPeriod: string };

const productKey = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** product = nama seri dari KPI pre-order, mis. "Reno17". Penjualan dari scan promoter (HP), PO dari file Booking Order (posisi Promoter). */
export async function loadPcProduct(period: string, product: string, poKpiId: string | null): Promise<PcProduct> {
  const key = productKey(product);
  // PO sudah ditutup tapi pickup masih berjalan: bila bulan ini belum ada PO, pakai bulan PO terakhir sebelumnya.
  const poPeriod = poKpiId
    ? (await q<{ p: string | null }>(`select max(period) as p from v_po_people where kpi_id = $1 and period <= $2 and not other`, [poKpiId, period]).catch(() => []))[0]?.p ?? period
    : period;
  const [sales, po, nonPc, others, pickupDaily] = await Promise.all([
    key ? q<{ area_id: string; name: string; model: string; qty: number }>(
      `select area_id, max(name) as name, model, sum(qty)::float as qty from v_promoter_daily
        where period = $1 and category = 'HP' and regexp_replace(upper(model), '[^A-Z0-9]', '', 'g') like $2
        group by area_id, upper(name), model`, [period, `${key}%`]) : Promise.resolve([]),
    poKpiId ? q<{ area_id: string; name: string; model: string; qty: number; picked: number }>(
      `select area_id, max(name) as name, model, sum(qty)::float as qty, sum(picked)::float as picked from v_po_people
        where period = $1 and kpi_id = $2 and position = 'Promoter' and not other
        group by area_id, upper(name), model`, [poPeriod, poKpiId]).catch(() => []) : Promise.resolve([]),
    poKpiId ? q<{ area_id: string; position: string; qty: number; picked: number }>(
      `select area_id, coalesce(nullif(position, ''), '(tanpa posisi)') as position, sum(qty)::float as qty, sum(picked)::float as picked from v_po_people
        where period = $1 and kpi_id = $2 and position is distinct from 'Promoter' and not other
        group by 1, 2`, [poPeriod, poKpiId]).catch(() => []) : Promise.resolve([]),
    poKpiId ? q<{ model: string; qty: number; picked: number; pc: number }>(
      `select model, sum(qty)::float as qty, sum(picked)::float as picked, sum(case when position = 'Promoter' then qty else 0 end)::float as pc from v_po_people
        where period = $1 and kpi_id = $2 and other group by 1 order by 2 desc, 1`, [poPeriod, poKpiId]).catch(() => []) : Promise.resolve([]),
    poKpiId ? q<{ date: string; pc: number; non_pc: number }>(
      `select to_char(pickup_date, 'YYYY-MM-DD') as date,
              sum(case when position = 'Promoter' then picked else 0 end)::float as pc,
              sum(case when position = 'Promoter' then 0 else picked end)::float as non_pc
         from v_po_people where period = $1 and kpi_id = $2 and not other and pickup_date is not null
        group by 1 order by 1`, [poPeriod, poKpiId]).catch(() => []) : Promise.resolve([]),
  ]);
  const roll = (rows: { area_id: string; name: string; model: string; qty: number; picked?: number }[]) => {
    const m = new Map<string, PcProductRow>();
    for (const r of rows) {
      const k = `${r.area_id}|${r.name.toUpperCase()}`;
      const x = m.get(k) ?? { areaId: r.area_id, name: r.name, qty: 0, models: {}, ...(r.picked != null ? { picked: 0, pickedModels: {} } : {}) };
      x.qty += Number(r.qty);
      x.models[r.model] = (x.models[r.model] ?? 0) + Number(r.qty);
      if (r.picked != null) {
        x.picked = (x.picked ?? 0) + Number(r.picked);
        if (Number(r.picked) > 0) x.pickedModels![r.model] = (x.pickedModels![r.model] ?? 0) + Number(r.picked);
      }
      m.set(k, x);
    }
    return [...m.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, 'id'));
  };
  return {
    product, sales: roll(sales), po: roll(po), poPeriod,
    nonPc: nonPc.map((r) => ({ areaId: r.area_id, position: r.position, qty: Number(r.qty), picked: Number(r.picked) })),
    others: others.map((r) => ({ model: r.model, qty: Number(r.qty), picked: Number(r.picked), pc: Number(r.pc) })),
    pickupDaily: pickupDaily.map((r) => ({ date: r.date, pc: Number(r.pc), nonPc: Number(r.non_pc) })),
  };
}

/* ---------- Beranda: grafik harian Sampit Big dan PC nosell per hari ---------- */

export type HomeExtras = {
  prev: string;
  /** [hp, iot] per tanggal (indeks 0 = tanggal 1), semua area. */
  daily: [number, number][]; prevDaily: [number, number][]; prevLastDay: number;
  /** Tanggal terakhir data Sell Out bulan ini (bisa lebih awal dari tanggal PO/Sell In). */
  soLastDay: number;
  /** Jumlah PC yang tidak menjual apa pun (HP/IoT) per area per tanggal 1..lastDay. */
  nosell: Record<string, number[]>;
  /** Nama PC yang nosell per area per tanggal (indeks 0 = tanggal 1). */
  nosellNames: Record<string, string[][]>;
};

export async function loadHomeExtras(period: string, areaIds: string[] | null = null): Promise<HomeExtras> {
  const prev = prevPeriod(period);
  const [sales, pcs, sold, prevLast] = await Promise.all([
    q<{ period: string; day: number; category: string; qty: number }>(
      `select period, day, category, sum(qty)::float as qty from v_sales where period = any($1::text[]) and ($2::uuid[] is null or area_id = any($2::uuid[])) group by 1, 2, 3`, [[period, prev], areaIds]),
    q<{ area_id: string; name: string }>(
      `${ROSTER_CTE} select area_id, name from roster where ($2::uuid[] is null or area_id = any($2::uuid[])) order by 2`, [period, areaIds]),
    q<{ area_id: string; day: number; k: string }>(
      `select distinct area_id, day, upper(trim(name)) as k from v_promoter_daily where period = $1 and qty > 0 and ($2::uuid[] is null or area_id = any($2::uuid[]))`, [period, areaIds]),
    lastDayOf(prev),
  ]);
  const daily = Array.from({ length: daysInMonth(period) }, () => [0, 0] as [number, number]);
  const prevDaily = Array.from({ length: daysInMonth(prev) }, () => [0, 0] as [number, number]);
  for (const r of sales) {
    const arr = r.period === period ? daily : prevDaily;
    if (arr[r.day - 1]) arr[r.day - 1][r.category === 'HP' ? 0 : 1] += Number(r.qty);
  }
  const lastDay = sales.reduce((m, r) => (r.period === period ? Math.max(m, Number(r.day)) : m), 0);
  const sellers = new Set(sold.map((r) => `${r.area_id}|${r.day}|${r.k}`));
  const nosellNames: Record<string, string[][]> = {};
  for (const p of pcs) {
    const days = (nosellNames[p.area_id] ??= Array.from({ length: lastDay }, () => [] as string[]));
    for (let d = 1; d <= lastDay; d++) if (!sellers.has(`${p.area_id}|${d}|${p.name.toUpperCase()}`)) days[d - 1].push(p.name);
  }
  const nosell = Object.fromEntries(Object.entries(nosellNames).map(([a, days]) => [a, days.map((x) => x.length)]));
  return { prev, daily, prevDaily, prevLastDay: prevLast.lastDay, soLastDay: lastDay, nosell, nosellNames };
}

/* ---------- Reno17 Heroes: sell-out produk per PC dalam periode program (bisa melewati dua bulan) ---------- */

/** area*: penjualan Reno17 semua karyawan per area dalam periode AREA_PROGRAM, dan target area (id area → target). */
export type HeroesData = { program: AreaProgram; rows: HeroRow[]; lastDate: string | null; hasTargets: boolean; areaQty: Record<string, number>; areaTargets: Record<string, number>; areaLast: string | null };

/** long = pencapaian 23 Des–23 Jan (LONG_PROGRAM) di bagian area/trainer; Top PC tetap periode HEROES. */
export async function loadHeroes(period: string, long = false): Promise<HeroesData> {
  const AREA_PROGRAM = long ? LONG_PROGRAM : areaProgramOrLast(period);
  const key = HEROES.product.replace(/[^A-Z0-9]/g, '');
  const [rows, tgt] = await Promise.all([
    q<{ area_id: string; name: string; model: string; qty: number; last: string }>(
      `select area_id, max(trim(name)) as name, model, sum(qty)::float as qty,
              max(period || '-' || lpad(day::text, 2, '0')) as last
         from v_promoter_daily
        where category = 'HP' and qty > 0
          and regexp_replace(upper(model), '[^A-Z0-9]', '', 'g') like $1
          and (period || '-' || lpad(day::text, 2, '0')) between $2 and $3
        group by area_id, upper(trim(name)), model`, [`${key}%`, HEROES.start, HEROES.end]),
    q1<{ value: string }>(`select value from app_secrets where key = 'heroes_targets'`).catch(() => null),
  ]);
  const akey = AREA_PROGRAM.product.replace(/[^A-Z0-9]/g, '');
  const [aRows, aTgt, areas] = await Promise.all([
    q<{ area_id: string; qty: number; last: string }>(
      `select area_id, sum(qty)::float as qty, max(period || '-' || lpad(day::text, 2, '0')) as last from v_model_daily
        where category = 'HP' and qty > 0 and regexp_replace(upper(model), '[^A-Z0-9]', '', 'g') like $1
          and (period || '-' || lpad(day::text, 2, '0')) between $2 and $3
        group by area_id`, [`${akey}%`, AREA_PROGRAM.start, AREA_PROGRAM.end]).catch(() => []),
    q1<{ value: string }>(`select value from app_secrets where key = $1`, [AREA_PROGRAM.key]).catch(() => null),
    q<{ id: string; name: string }>(`select id, name from areas`),
  ]);
  const byName = new Map(areas.map((a) => [a.name.toUpperCase().replace(/\s+/g, ' '), a.id]));
  const tByName = aTgt?.value ? parseTargets(aTgt.value) : Object.fromEntries(Object.entries(AREA_PROGRAM.targets).map(([k, v]) => [k.toUpperCase(), v]));
  const areaTargets: Record<string, number> = {};
  for (const [n, v] of Object.entries(tByName)) { const id = byName.get(n); if (id) areaTargets[id] = v; }
  const areaQty: Record<string, number> = {};
  let areaLast: string | null = null;
  for (const r of aRows) { areaQty[r.area_id] = Number(r.qty); if (!areaLast || r.last > areaLast) areaLast = r.last; }
  const targets = parseTargets(tgt?.value ?? '');
  const m = new Map<string, HeroRow>();
  let lastDate: string | null = null;
  for (const r of rows) {
    const k = `${r.area_id}|${r.name.toUpperCase()}`;
    const x = m.get(k) ?? { areaId: r.area_id, name: r.name, units: 0, models: {}, target: targets[r.name.toUpperCase()] ?? null };
    x.units += Number(r.qty);
    x.models[r.model] = (x.models[r.model] ?? 0) + Number(r.qty);
    m.set(k, x);
    if (!lastDate || r.last > lastDate) lastDate = r.last;
  }
  return { program: AREA_PROGRAM, rows: [...m.values()], lastDate, hasTargets: Object.keys(targets).length > 0, areaQty, areaTargets, areaLast };
}

/** Riwayat Sell In (HP) 4 bulan terakhir: per tanggal, area, toko, tipe. areaIds kosong = semua area. */
export async function loadSellIn(areaIds: string[] | null = null): Promise<import('./sellin').SiLine[]> {
  return q<import('./sellin').SiLine>(
    `with lim as (select date_trunc('month', max(day)) - interval '3 months' as d from v_sellin)
     select to_char(day, 'YYYY-MM-DD') as day, area_id, store, model, sum(qty)::float8 as qty, sum(value)::float8 as value
       from v_sellin, lim where day >= lim.d and ($1::uuid[] is null or area_id = any($1::uuid[]))
      group by 1, 2, 3, 4`, [areaIds]);
}

/** Per bulan: unit (dari Sell Out harian) dan value rupiah (harga per unit di file, sisanya Harga per Tipe) per seri. */
export type MonthSeries = { period: string; lastDay: number; units: Record<string, number>; value: Record<string, number>; hasValue: boolean; noPrice: number };
export type ValueDvd = { a: Record<'HP' | 'IoT', number>; b: Record<'HP' | 'IoT', number>; hasValue: boolean };

export async function loadMonthlySeries(areaIds: string[], cmp: { a: string; b: string; n: number }): Promise<{ series: SeriesInfo[]; months: MonthSeries[]; dvd: ValueDvd }> {
  const [series, prices, units, models, dvdRows] = await Promise.all([
    loadSeries(), loadPrices(),
    q<{ period: string; series: string; qty: number; last_day: number }>(
      `select period, series, sum(qty) as qty, max(max(day)) over (partition by period) as last_day from v_sales where area_id = any($1::uuid[]) group by period, series`, [areaIds]),
    q<{ period: string; model: string; qty: number; value: number; priced: number }>(
      `select period, model, sum(qty) as qty, sum(value) as value, sum(priced) as priced from v_model_daily where area_id = any($1::uuid[]) group by period, model`, [areaIds]),
    q<{ period: string; model: string; qty: number; value: number; priced: number }>(
      `select period, model, sum(qty) as qty, sum(value) as value, sum(priced) as priced from v_model_daily
        where area_id = any($1::uuid[]) and period = any($2::text[]) and day <= $3 group by period, model`, [areaIds, [cmp.a, cmp.b], cmp.n]),
  ]);
  const rules = series.map((s) => ({ ...s, re: new RegExp(s.pattern, 'i') }));
  const ruleOf = (m: string) => rules.find((r) => r.re.test(m));
  const map = new Map<string, MonthSeries>();
  const get = (p: string) => { let m = map.get(p); if (!m) { m = { period: p, lastDay: 0, units: {}, value: {}, hasValue: false, noPrice: 0 }; map.set(p, m); } return m; };
  for (const r of units) { const m = get(r.period); m.units[r.series] = (m.units[r.series] ?? 0) + r.qty; m.lastDay = Math.max(m.lastDay, r.last_day); }
  for (const r of models) {
    const rule = ruleOf(r.model);
    if (!rule) continue;
    const m = get(r.period);
    const v = valueOf({ [r.model]: { qty: r.qty, value: r.value, priced: r.priced } }, prices);
    m.value[rule.name] = (m.value[rule.name] ?? 0) + v.value;
    m.noPrice += v.noPrice;
    if (r.priced > 0) m.hasValue = true;
  }
  const dvd: ValueDvd = { a: { HP: 0, IoT: 0 }, b: { HP: 0, IoT: 0 }, hasValue: false };
  for (const r of dvdRows) {
    const rule = ruleOf(r.model);
    if (!rule) continue;
    const v = valueOf({ [r.model]: { qty: r.qty, value: r.value, priced: r.priced } }, prices).value;
    if (r.period === cmp.a) dvd.a[rule.category] += v;
    if (r.period === cmp.b) dvd.b[rule.category] += v;
    if (r.priced > 0) dvd.hasValue = true;
  }
  return { series, months: [...map.values()].sort((x, y) => x.period.localeCompare(y.period)), dvd };
}

/** Unit HP satu produk (mis. Reno17) per area sebulan, semua karyawan setelah pengecualian. */
export async function loadProductAreaQty(period: string, product: string): Promise<Record<string, number>> {
  const key = String(product ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!key) return {};
  const rows = await q<{ area_id: string; qty: number }>(
    `select area_id, sum(qty)::float as qty from v_model_daily where period = $1 and category = 'HP'
       and regexp_replace(upper(model), '[^A-Z0-9]', '', 'g') like $2 group by 1`, [period, `${key}%`]);
  return Object.fromEntries(rows.map((r) => [r.area_id, Number(r.qty)]));
}

/** Unit HP (All Type) per area pada satu tanggal: semua karyawan (setelah pengecualian) dan yang di-scan PC. */
export async function loadAreaDay(period: string, day: number): Promise<Record<string, { all: number; pc: number }>> {
  if (!day) return {};
  const [all, pc] = await Promise.all([
    q<{ area_id: string; qty: number }>(`select area_id, sum(qty)::float as qty from v_sales where period = $1 and day = $2 and category = 'HP' group by 1`, [period, day]),
    q<{ area_id: string; qty: number }>(`select area_id, sum(qty)::float as qty from v_promoter_daily where period = $1 and day = $2 and category = 'HP' group by 1`, [period, day]),
  ]);
  const out: Record<string, { all: number; pc: number }> = {};
  for (const r of all) (out[r.area_id] ??= { all: 0, pc: 0 }).all += Number(r.qty);
  for (const r of pc) (out[r.area_id] ??= { all: 0, pc: 0 }).pc += Number(r.qty);
  return out;
}
