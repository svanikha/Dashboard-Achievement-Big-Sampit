'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import { fmtValue, monthShort, monthShortYear, nf } from '@/lib/format';
import { xr } from '@/lib/rows';
import type { QV, SiRow } from '@/lib/sellin';

type Mode = 'value' | 'unit';
const ix = (m: Mode) => (m === 'value' ? 1 : 0);
const fmt = (n: number, m: Mode) => (m === 'value' ? fmtValue(n, 'rupiah') : `${nf(n)} unit`);
const short = (n: number) => (n >= 1e9 ? `${nf(n / 1e9, 1)} M` : n >= 1e6 ? `${nf(n / 1e6, 0)} jt` : nf(n));
const g = (c: number, p: number) => (p ? (c - p) / p : null);

function Seg<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="no-export flex flex-wrap gap-1.5" role="tablist">
      {items.map(([k, l]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={`min-h-8 rounded-full border-2 border-blue-line px-3 text-[13px] font-bold ${value === k ? 'bg-blue text-white' : 'bg-white text-blue-dark hover:bg-tint'}`}>{l}</button>
      ))}
    </div>
  );
}
const MODES: [Mode, string][] = [['value', 'Value (Rp)'], ['unit', 'Unit']];

export function Delta({ cur, prev, m }: { cur: number; prev: number; m: Mode }) {
  if (!cur && !prev) return <span className="text-muted">–</span>;
  if (!prev) return <span className="font-extrabold text-blue-dark">Baru</span>;
  if (!cur) return <span className="font-extrabold text-[#D64545]">Belum order</span>;
  const d = cur - prev, r = g(cur, prev)!;
  const up = d >= 0;
  return (
    <span className={`whitespace-nowrap font-extrabold ${up ? 'text-blue-dark' : 'text-[#D64545]'}`}>
      {up ? '▲' : '▼'} {Math.abs(Math.round(r * 100))}%
      <span className="block text-[11px] font-semibold">{up ? '+' : '−'}{m === 'value' ? short(Math.abs(d)) : nf(Math.abs(d))}</span>
    </span>
  );
}

/** Sell In harian bulan ini vs bulan lalu (tanggal yang sama), value atau unit. */
export function SellInDaily({ id, label, cur, prev, lastDay, n, daily, prevDaily }: { id: string; label: string; cur: string; prev: string; lastDay: number; n: number; daily: QV[]; prevDaily: QV[] }) {
  const [m, setM] = useState<Mode>('value');
  const i = ix(m);
  const rows = Array.from({ length: Math.max(daily.length, prevDaily.length) }, (_, d) => ({
    day: d + 1, cur: d < lastDay && d < daily.length ? daily[d][i] : null, prev: d < prevDaily.length ? prevDaily[d][i] : null,
  }));
  const total = daily.slice(0, lastDay).reduce((s, v) => s + v[i], 0);
  const cN = daily.slice(0, n).reduce((s, v) => s + v[i], 0), pN = prevDaily.slice(0, n).reduce((s, v) => s + v[i], 0);
  const gr = g(cN, pN);
  return (
    <Panel id={id} className="flex-[1_1_440px]">
      <PanelTitle title={`Sell In Harian · ${label}`} right={<div className="flex items-center gap-2"><Seg value={m} onChange={setM} items={MODES} /><ExportButton target={id} filename={`${id}-${cur}`} /></div>} />
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="text-3xl font-extrabold text-blue-dark">{fmt(total, m)} <span className="text-sm font-bold text-ink2">s/d {lastDay} {monthShort(cur)}</span></span>
        {gr != null && <span className={`text-sm font-extrabold ${gr >= 0 ? 'text-blue-dark' : 'text-[#D64545]'}`}>{gr >= 0 ? '▲' : '▼'} {Math.abs(Math.round(gr * 100))}% vs 1–{n} {monthShort(prev)} ({fmt(pN, m)})</span>}
      </div>
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, left: m === 'value' ? 0 : -18, bottom: 0 }}>
            <CartesianGrid stroke="#F2E3C0" vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#5A4630' }} interval="preserveStartEnd" minTickGap={6} />
            <YAxis tick={{ fontSize: 10, fill: '#7A6448' }} allowDecimals={false} tickFormatter={(v) => (m === 'value' ? short(Number(v)) : nf(Number(v)))} />
            <Tooltip formatter={(v, name) => [fmt(Number(v), m), String(name)]} labelFormatter={(l) => `Tanggal ${l}`} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="prev" name={monthShort(prev)} stroke="#B9A394" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls animationDuration={600} />
            <Line type="monotone" dataKey="cur" name={monthShort(cur)} stroke="#C9780A" strokeWidth={3} dot={{ r: 2.5 }} connectNulls={false} animationDuration={600} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="m-0 mt-1 text-xs text-muted">Hari tanpa order tetap terhitung 0. Garis putus-putus = bulan lalu.</p>
    </Panel>
  );
}

/** Sell In per bulan (bulan berjalan belum penuh), value atau unit. */
export function SellInMonthly({ id, label, months, totals, cur, lastDay }: { id: string; label: string; months: string[]; totals: Record<string, QV>; cur: string; lastDay: number }) {
  const [m, setM] = useState<Mode>('value');
  const i = ix(m);
  const rows = months.map((p) => ({ label: p === cur ? `${monthShort(p)} s/d ${lastDay}` : monthShortYear(p), v: totals[p][i], p }));
  return (
    <Panel id={id} className="flex-[1_1_360px]">
      <PanelTitle title={`Sell In Bulanan · ${label}`} right={<div className="flex items-center gap-2"><Seg value={m} onChange={setM} items={MODES} /><ExportButton target={id} filename={`${id}-${cur}`} /></div>} />
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 22, right: 8, left: m === 'value' ? 0 : -18, bottom: 0 }}>
            <CartesianGrid stroke="#F2E3C0" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5A4630' }} />
            <YAxis tick={{ fontSize: 10, fill: '#7A6448' }} allowDecimals={false} tickFormatter={(v) => (m === 'value' ? short(Number(v)) : nf(Number(v)))} />
            <Tooltip formatter={(v) => [fmt(Number(v), m), m === 'value' ? 'Value' : 'Unit']} />
            <Bar dataKey="v" fill="#C9780A" radius={[8, 8, 0, 0]} animationDuration={600}>
              <LabelList dataKey="v" position="top" formatter={(v: unknown) => (m === 'value' ? short(Number(v)) : nf(Number(v)))} style={{ fontSize: 11, fontWeight: 700, fill: '#2E2416' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="t compact mt-2">
        <thead><tr><th className="text-left">Bulan</th><th className="num">Value</th><th className="num">Unit</th><th className="num">Rata² / unit</th></tr></thead>
        <tbody>
          {months.map((p) => (
            <tr key={p}><td className="font-bold">{p === cur ? `${monthShort(p)} (s/d ${lastDay})` : monthShortYear(p)}</td><td className="num">{fmtValue(totals[p][1], 'rupiah')}</td><td className="num">{nf(totals[p][0])}</td><td className="num">{totals[p][0] ? fmtValue(totals[p][1] / totals[p][0], 'rupiah') : '–'}</td></tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

type Sort = 'besar' | 'naik' | 'turun';

/** Tabel riwayat: tiap bulan + bulan ini 1..N vs bulan lalu 1..N. Dipakai untuk area, tipe dan toko. */
export function SellInTable({ id, title, head, rows, months, cur, prev, n, lastDay, limit, what = 'baris', note, sortable = false }: {
  id: string; title: string; head: string; rows: SiRow[]; months: string[]; cur: string; prev: string; n: number; lastDay: number; limit?: number; what?: string; note?: string; sortable?: boolean;
}) {
  const [m, setM] = useState<Mode>('value');
  const [sort, setSort] = useState<Sort>('besar');
  const [open, setOpen] = useState(false);
  const i = ix(m);
  const d = (r: SiRow) => r.curN[i] - r.prevN[i];
  const list = [...rows].sort(sort === 'naik' ? (a, b) => d(b) - d(a) : sort === 'turun' ? (a, b) => d(a) - d(b) : (a, b) => b.months[cur][i] - a.months[cur][i] || b.prevN[i] - a.prevN[i]);
  const lim = limit && !open ? limit : Infinity;
  const tot = (f: (r: SiRow) => number) => rows.reduce((s, r) => s + f(r), 0);
  const cell = (v: number) => (v ? (m === 'value' ? short(v) : nf(v)) : '–');
  return (
    <Panel id={id}>
      <PanelTitle title={title} right={<div className="flex flex-wrap items-center gap-2">
        {sortable && <Seg value={sort} onChange={setSort} items={[['besar', 'Terbesar'], ['naik', 'Naik'], ['turun', 'Turun']]} />}
        <Seg value={m} onChange={setM} items={MODES} /><ExportButton target={id} filename={`${id}-${cur}`} />
      </div>} />
      <div className={`overflow-x-auto ${lim < list.length ? 'clip' : ''}`}>
        <table className="t compact sm:min-w-[700px] [&_td.num]:whitespace-nowrap">
          <thead><tr>
            <th className="text-left">{head}</th>
            {months.map((p) => <th key={p} className={`num ${p === cur ? '' : p === prev ? '' : 'mh'}`}>{monthShort(p)}{p === cur && <span className="block text-[10px] font-medium text-muted">s/d {lastDay}</span>}</th>)}
            <th className="num !text-brown">1–{n} {monthShort(prev)}</th>
            {n < lastDay && <th className="num !text-brown">1–{n} {monthShort(cur)}</th>}
            <th className="num">Naik / Turun</th>
          </tr></thead>
          <tbody>
            {list.map((r, k) => (
              <tr key={r.key} className={xr(k, lim)}>
                <td className="font-bold">{r.href ? <Link href={r.href} className="text-ink no-underline hover:text-blue-dark">{r.label} <span className="text-blue">›</span></Link> : r.label}{r.sub && <span className="block text-[11px] font-medium text-muted">{r.sub}</span>}</td>
                {months.map((p) => <td key={p} className={`num ${p === cur ? 'font-extrabold text-blue-dark' : p === prev ? '' : 'mh'}`}>{cell(r.months[p][i])}</td>)}
                <td className="num text-ink2">{cell(r.prevN[i])}</td>
                {n < lastDay && <td className="num font-bold">{cell(r.curN[i])}</td>}
                <td className="num"><Delta cur={r.curN[i]} prev={r.prevN[i]} m={m} /></td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr>
            <td>TOTAL</td>
            {months.map((p) => <td key={p} className={`num ${p === cur || p === prev ? '' : 'mh'}`}>{cell(tot((r) => r.months[p][i]))}</td>)}
            <td className="num">{cell(tot((r) => r.prevN[i]))}</td>
            {n < lastDay && <td className="num">{cell(tot((r) => r.curN[i]))}</td>}
            <td className="num">{(() => { const c = tot((r) => r.curN[i]), p = tot((r) => r.prevN[i]); const x = g(c, p); return x == null ? '–' : `${x >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(x * 100))}%`; })()}</td>
          </tr></tfoot>
        </table>
      </div>
      {limit && list.length > limit && (
        <div className="no-export no-print mt-3 flex justify-center">
          <button type="button" onClick={() => setOpen(!open)} className="rounded-full border-2 border-blue-line bg-white px-4 py-1.5 text-sm font-bold text-blue-dark hover:bg-tint">
            {open ? `Tampilkan ${limit} teratas saja` : `Lihat semua ${list.length} ${what}`}
          </button>
        </div>
      )}
      {note && <p className="m-0 mt-2 text-xs text-muted">{note}</p>}
    </Panel>
  );
}

/** Ringkasan toko naik / turun terbesar (value, tanggal yang sama). */
export function StoreMovers({ id, rows, cur, prev, n }: { id: string; rows: SiRow[]; cur: string; prev: string; n: number }) {
  const d = (r: SiRow) => r.curN[1] - r.prevN[1];
  const up = rows.filter((r) => d(r) > 0).sort((a, b) => d(b) - d(a));
  const down = rows.filter((r) => d(r) < 0).sort((a, b) => d(a) - d(b));
  const none = rows.filter((r) => !r.curN[1] && r.prevN[1]).length;
  const fresh = rows.filter((r) => r.curN[1] && !r.prevN[1]).length;
  const col = (title: string, list: SiRow[], tone: string) => (
    <div className="min-w-0 flex-[1_1_300px]">
      <h3 className={`m-0 mb-2 text-lg font-extrabold ${tone}`}>{title}</h3>
      {list.length === 0 ? <p className="m-0 text-sm text-muted">Tidak ada.</p> : (
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
          {list.slice(0, 5).map((r, k) => (
            <li key={r.key} className="flex items-center justify-between gap-3 rounded-xl bg-tint px-3 py-2 text-sm">
              <span className="min-w-0 font-bold"><span className="text-muted">{k + 1}.</span> {r.label}<span className="block text-[11px] font-medium text-muted">{short(r.prevN[1])} → {short(r.curN[1])} · {nf(r.prevN[0])} → {nf(r.curN[0])} unit</span></span>
              <Delta cur={r.curN[1]} prev={r.prevN[1]} m="value" />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
  return (
    <Panel id={id}>
      <PanelTitle title="Toko Naik & Turun" right={<ExportButton target={id} filename={`${id}-${cur}`} />} />
      <p className="m-0 mb-3 text-sm text-ink2">Value 1–{n} {monthShort(cur)} dibanding 1–{n} {monthShort(prev)}: <b className="text-blue-dark">{up.length} toko naik</b>, <b className="text-[#D64545]">{down.length} toko turun</b>{fresh > 0 && <>, {fresh} toko baru order</>}{none > 0 && <>, <b className="text-[#D64545]">{none} toko belum order</b> bulan ini</>}.</p>
      <div className="flex flex-wrap gap-5">
        {col('Naik terbanyak', up, 'text-blue-dark')}
        {col('Turun terbanyak', down, 'text-[#D64545]')}
      </div>
    </Panel>
  );
}
