'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { createClient } from '@/lib/supabase/client';
import { fmtValue, monthName } from '@/lib/format';
import { norm } from '@/lib/parse';
import { prevPeriod } from '@/lib/calc';

type T = { area_id: string; kpi_id: string; value: number };
type Props = { period: string; areas: { id: string; name: string; sales: string }[]; trainers: { id: string; name: string; areaIds: string[] }[]; kpis: { id: string; name: string; unit: string }[]; initial: T[]; previous: T[] };

const key = (a: string, k: string) => `${a}|${k}`;
const toMap = (list: T[]) => Object.fromEntries(list.map((t) => [key(t.area_id, t.kpi_id), String(Number(t.value))]));
const parseNum = (s: string) => { const n = Number(String(s).replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };

export function TargetGrid(p: Props) {
  const router = useRouter();
  const [vals, setVals] = useState<Record<string, string>>(() => toMap(p.initial));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const set = (k: string, v: string) => { setVals((o) => ({ ...o, [k]: v })); setDirty(true); };

  const totals = useMemo(() => {
    const t: Record<string, number> = {};
    p.kpis.forEach((k) => { t[k.id] = p.areas.reduce((s, a) => s + parseNum(vals[key(a.id, k.id)] ?? ''), 0); });
    return t;
  }, [vals, p.kpis, p.areas]);

  async function save() {
    setBusy(true); setMsg(null);
    const rows = p.areas.flatMap((a) => p.kpis.map((k) => ({ period: p.period, area_id: a.id, kpi_id: k.id, value: parseNum(vals[key(a.id, k.id)] ?? '') })));
    const { error } = await createClient().from('targets').upsert(rows);
    setBusy(false);
    if (error) setMsg({ error: `Gagal menyimpan: ${error.message}` });
    else { setDirty(false); setMsg({ ok: `Target ${monthName(p.period)} tersimpan. Target trainer ikut terhitung otomatis.` }); router.refresh(); }
  }

  async function importExcel(f: File | undefined) {
    if (!f) return;
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
    const m = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    const hi = m.findIndex((r) => r.some((c) => /^(region|area)$/i.test(String(c).trim())));
    if (hi < 0) return setMsg({ error: 'Kolom "Region" atau "Area" tidak ditemukan. Format: kolom Area, lalu satu kolom per KPI (judul kolom = nama KPI).' });
    const head = m[hi].map((c) => norm(c));
    const iArea = head.findIndex((h) => h === 'REGION' || h === 'AREA');
    const cols = p.kpis.map((k) => ({ k, i: head.findIndex((h) => h === norm(k.name) || h.includes(norm(k.name))) })).filter((x) => x.i >= 0);
    if (!cols.length) return setMsg({ error: `Tidak ada kolom yang namanya sama dengan KPI (${p.kpis.map((k) => k.name).join(', ')}).` });
    const next = { ...vals };
    let n = 0;
    const missing: string[] = [];
    m.slice(hi + 1).forEach((r) => {
      const name = norm(r[iArea]);
      if (!name) return;
      const a = p.areas.find((x) => norm(x.name) === name);
      if (!a) { if (!/TOTAL|SAMPIT BIG/.test(name)) missing.push(String(r[iArea])); return; }
      cols.forEach(({ k, i }) => { const v = r[i]; if (v !== '' && v != null) { next[key(a.id, k.id)] = String(typeof v === 'number' ? v : parseNum(String(v))); n++; } });
    });
    setVals(next); setDirty(true);
    setMsg({ ok: `${n} sel terisi dari file (${cols.map((c) => c.k.name).join(', ')}). Klik Simpan untuk menyimpan.${missing.length ? ` Area tidak dikenal: ${missing.join(', ')}.` : ''}` });
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <PanelTitle title={`Target ${monthName(p.period)}`} right={
          <label className="flex items-center gap-2 text-[13px] font-bold text-blue-dark">Bulan
            <input type="month" className="input" value={p.period} onChange={(e) => e.target.value && router.push(`/admin/targets?periode=${e.target.value}`)} />
          </label>
        } />
        <div className="mb-4 flex flex-wrap gap-2.5">
          <button className="min-h-11 rounded-full border-2 border-blue-line bg-white px-4 text-sm font-bold text-blue-dark disabled:opacity-50" disabled={!p.previous.length}
            onClick={() => { setVals((o) => ({ ...o, ...toMap(p.previous) })); setDirty(true); setMsg({ ok: `Target ${monthName(prevPeriod(p.period))} disalin. Klik Simpan untuk menyimpan.` }); }}>
            Salin target dari bulan lalu
          </button>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-blue-line bg-white px-4 text-sm font-bold text-blue-dark">
            Import dari Excel
            <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => { importExcel(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <button disabled={!dirty || busy} onClick={save} className="ml-auto min-h-11 rounded-full bg-blue px-6 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Menyimpan…' : 'Simpan target'}</button>
        </div>
        {msg && <p role="status" className={`mt-0 rounded-xl px-3 py-2 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>{msg.error ?? msg.ok}</p>}
        <div className="overflow-x-auto">
          <table className="t min-w-[760px]">
            <thead><tr><th className="text-left">Area</th><th className="text-left">Sales</th>{p.kpis.map((k) => <th key={k.id} className="num">{k.name}{k.unit === 'rupiah' && ' (Rp)'}</th>)}</tr></thead>
            <tbody>
              {p.areas.map((a) => (
                <tr key={a.id}>
                  <td className="font-bold">{a.name}</td>
                  <td className="text-ink2">{a.sales}</td>
                  {p.kpis.map((k) => (
                    <td key={k.id} className="num">
                      <input aria-label={`Target ${k.name} ${a.name}`} inputMode="numeric" className="input w-full min-w-[110px] text-right" value={vals[key(a.id, k.id)] ?? ''} placeholder="0" onChange={(e) => set(key(a.id, k.id), e.target.value)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>SAMPIT BIG</td><td />{p.kpis.map((k) => <td key={k.id} className="num">{fmtValue(totals[k.id], k.unit)}</td>)}</tr></tfoot>
          </table>
        </div>
        <p className="mb-0 mt-3 text-xs text-muted">Import Excel: satu baris per area, kolom pertama Area/Region, lalu satu kolom per KPI dengan judul sama seperti nama KPI. Target 0 atau kosong = area tidak diranking untuk KPI itu.</p>
      </Panel>

      <Panel>
        <PanelTitle title="Target trainer (otomatis)" right={<span className="text-sm text-muted">jumlah target area yang dipegang</span>} />
        <div className="overflow-x-auto">
          <table className="t min-w-[640px]">
            <thead><tr><th className="text-left">Trainer</th><th className="text-left">Area</th>{p.kpis.map((k) => <th key={k.id} className="num">{k.name}</th>)}</tr></thead>
            <tbody>
              {p.trainers.map((t) => (
                <tr key={t.id}>
                  <td className="font-bold">{t.name}</td>
                  <td className="text-xs text-ink2">{t.areaIds.map((id) => p.areas.find((a) => a.id === id)?.name).join(', ')}</td>
                  {p.kpis.map((k) => <td key={k.id} className="num">{fmtValue(t.areaIds.reduce((s, id) => s + parseNum(vals[key(id, k.id)] ?? ''), 0), k.unit)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
