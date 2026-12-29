'use client';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import { fmtValue, monthShort, monthShortYear, nf } from '@/lib/format';

type Series = { name: string; category: 'HP' | 'IoT' };
type Month = { period: string; lastDay: number; units: Record<string, number>; value: Record<string, number>; hasValue: boolean; noPrice: number };
type Cat = 'HP' | 'IoT';
type Mode = 'value' | 'unit';

const short = (n: number) => (n >= 1e9 ? `${nf(n / 1e9, 1)} M` : n >= 1e6 ? `${nf(n / 1e6, 0)} jt` : n >= 1e5 ? `${nf(n / 1e6, 1)} jt` : nf(n));
const COLORS = ['#2F63D1', '#7B5B4A', '#5FA8D3', '#B9A394'];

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

const label = (m: Month, cur: string) => (m.period === cur ? `${monthShort(m.period)} s/d ${m.lastDay}` : monthShortYear(m.period));
const catTotal = (rec: Record<string, number>, series: Series[], cat: Cat) => series.filter((s) => s.category === cat).reduce((t, s) => t + (rec[s.name] ?? 0), 0);

/** Riwayat value (Rp) per bulan, HP dan IoT terpisah. Bulan dipilih biru, pembanding cokelat. */
export function YearValue({ months, series, selected, compare, current, idPrefix = 'bulanan-value' }: { months: Month[]; series: Series[]; selected: string; compare: string; current: string; idPrefix?: string }) {
  const list = months.filter((m) => m.hasValue);
  return (
    <div className="flex flex-wrap gap-6">
      {(['HP', 'IoT'] as const).map((cat) => {
        const id = `${idPrefix}-${cat.toLowerCase()}`;
        const rows = list.map((m) => ({ label: label(m, current), v: catTotal(m.value, series, cat), p: m.period }));
        return (
          <Panel key={cat} id={id} className="flex-[1_1_520px]">
            <PanelTitle title={`Value ${cat} per bulan`} right={<ExportButton target={id} filename={`${id}`} />} />
            {rows.length === 0 ? <p className="m-0 text-sm text-muted">Belum ada value. Upload ulang file Sell Out (REPORT HARIAN) supaya harga per unit ikut tersimpan.</p> : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows} margin={{ top: 22, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#D9E3F5" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#3A4766' }} interval={0} angle={rows.length > 6 ? -30 : 0} textAnchor={rows.length > 6 ? 'end' : 'middle'} height={rows.length > 6 ? 44 : 24} />
                    <YAxis tick={{ fontSize: 10, fill: '#5A6785' }} tickFormatter={(v) => short(Number(v))} />
                    <Tooltip formatter={(v) => [fmtValue(Number(v), 'rupiah'), `Value ${cat}`]} />
                    <Bar dataKey="v" radius={[6, 6, 0, 0]} animationDuration={600}>
                      {rows.map((r) => <Cell key={r.p} fill={r.p === selected ? (cat === 'HP' ? '#2F63D1' : '#7B5B4A') : r.p === compare ? '#C9A68C' : cat === 'HP' ? '#B0CBF5' : '#E3D3C6'} />)}
                      <LabelList dataKey="v" position="top" formatter={(v: unknown) => short(Number(v))} style={{ fontSize: 10, fontWeight: 700, fill: '#1E2A44' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}

/** Value bulan dipilih vs pembanding pada tanggal yang sama (1..n). */
export function ValueMvM({ a, b, n, dvd, id = 'bulanan-value-mvm' }: { a: string; b: string; n: number; dvd: { a: Record<Cat, number>; b: Record<Cat, number>; hasValue: boolean }; id?: string }) {
  if (!dvd.hasValue) return null;
  return (
    <Panel id={id}>
      <PanelTitle title={`Value ${monthShort(a)} vs ${monthShort(b)}`} right={<div className="flex items-center gap-2"><span className="text-[13px] text-muted">tanggal 1–{n}</span><ExportButton target={id} filename={`${id}-${a}-${b}`} /></div>} />
      <div className="grid gap-4 sm:grid-cols-3">
        {(['HP', 'IoT', 'Total'] as const).map((c) => {
          const va = c === 'Total' ? dvd.a.HP + dvd.a.IoT : dvd.a[c], vb = c === 'Total' ? dvd.b.HP + dvd.b.IoT : dvd.b[c];
          const g = vb ? (va - vb) / vb : null;
          const max = Math.max(va, vb, 1);
          return (
            <div key={c} className="flex flex-col gap-2 rounded-2xl bg-tint p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-extrabold text-blue-dark">Value {c}</span>
                {g != null && <span className={`text-sm font-extrabold ${g >= 0 ? 'text-blue-dark' : 'text-[#D64545]'}`}>{g >= 0 ? '▲' : '▼'} {Math.abs(Math.round(g * 100))}%</span>}
              </div>
              {([[a, va, '#2F63D1'], [b, vb, '#C9A68C']] as const).map(([p, v, col]) => (
                <div key={p} className="flex items-center gap-2 text-sm">
                  <span className="w-9 shrink-0 font-bold text-ink2">{monthShort(p)}</span>
                  <span className="h-3 rounded-full" style={{ width: `${Math.max(4, (v / max) * 100)}%`, background: col }} />
                  <span className="ml-auto shrink-0 font-extrabold">{fmtValue(v, 'rupiah')}</span>
                </div>
              ))}
              <span className="text-xs text-ink2">{va >= vb ? 'Naik' : 'Turun'} {fmtValue(Math.abs(va - vb), 'rupiah')}</span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

/** Tren per seri setiap bulan: HP (A, Reno, Find) atau IoT (Watch, Enco, Pad), unit atau value. */
export function SeriesTrend({ months, series, current, id = 'bulanan-seri' }: { months: Month[]; series: Series[]; current: string; id?: string }) {
  const [cat, setCat] = useState<Cat>('HP');
  const anyValue = months.some((m) => m.hasValue);
  const [mode, setMode] = useState<Mode>('unit');
  const m = anyValue ? mode : 'unit';
  const list = series.filter((s) => s.category === cat);
  const ms = m === 'value' ? months.filter((x) => x.hasValue) : months;
  const rows = ms.map((x) => ({ label: label(x, current), ...Object.fromEntries(list.map((s) => [s.name, (m === 'value' ? x.value : x.units)[s.name] ?? 0])) }));
  const fmt = (v: number) => (m === 'value' ? short(v) : nf(v));
  return (
    <Panel id={id}>
      <PanelTitle title="Tren per Seri setiap Bulan" right={<div className="flex flex-wrap items-center gap-2">
        <Seg value={cat} onChange={setCat} items={[['HP', 'HP: A · Reno · Find'], ['IoT', 'IoT: Watch · Enco · Pad']]} />
        {anyValue && <Seg value={m} onChange={setMode} items={[['unit', 'Unit'], ['value', 'Value (Rp)']]} />}
        <ExportButton target={id} filename={`${id}-${cat.toLowerCase()}-${m}`} />
      </div>} />
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 10, right: 12, left: m === 'value' ? 0 : -14, bottom: 0 }}>
            <CartesianGrid stroke="#D9E3F5" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#3A4766' }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 10, fill: '#5A6785' }} allowDecimals={false} tickFormatter={(v) => fmt(Number(v))} />
            <Tooltip formatter={(v, name) => [m === 'value' ? fmtValue(Number(v), 'rupiah') : `${nf(Number(v))} unit`, String(name)]} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {list.map((s, i) => <Line key={s.name} type="monotone" dataKey={s.name} stroke={COLORS[i % COLORS.length]} strokeWidth={3} dot={{ r: 3 }} animationDuration={600} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="t compact sm:min-w-[560px] [&_td.num]:whitespace-nowrap">
          <thead><tr><th className="text-left">Bulan</th>{list.map((s) => <th key={s.name} className="num">{s.name.replace(' Series', '')}</th>)}<th className="num">Total {cat}</th></tr></thead>
          <tbody>
            {[...ms].reverse().map((x) => {
              const rec = m === 'value' ? x.value : x.units;
              const tot = list.reduce((t, s) => t + (rec[s.name] ?? 0), 0);
              return (
                <tr key={x.period}>
                  <td className="font-bold">{label(x, current)}</td>
                  {list.map((s) => <td key={s.name} className="num">{rec[s.name] ? fmt(rec[s.name]) : '–'}{tot > 0 && rec[s.name] ? <span className="block text-[10px] text-muted">{Math.round((rec[s.name] / tot) * 100)}%</span> : null}</td>)}
                  <td className="num font-extrabold text-blue-dark">{fmt(tot)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {m === 'value' && months.some((x) => x.noPrice > 0) && <p className="m-0 mt-2 text-xs text-muted">Sebagian unit belum punya harga (tidak ada harga di file dan belum ada di Harga per Tipe), jadi value bulan itu sedikit di bawah aslinya.</p>}
    </Panel>
  );
}
