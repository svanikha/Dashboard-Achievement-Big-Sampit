'use client';
import { useState } from 'react';
import { growth } from '@/lib/calc';
import { growthText, monthShort, nf } from '@/lib/format';

const gColor = (g: number | null) => (g == null ? '#5A6785' : g >= 0 ? '#2350B5' : '#7B5B4A');

/** Heatmap kalender penjualan promoter. Hijau = ada jualan HP/IoT, merah = nosell. Klik tanggal untuk Day vs Day. */
export function PromoterCalendar({ period, prev, lastDay, prevLastDay, daily, prevDaily }: {
  period: string; prev: string; lastDay: number; prevLastDay: number; daily: [number, number][]; prevDaily: [number, number][];
}) {
  const [sel, setSel] = useState<number | null>(null);
  const [y, m] = period.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Senin = 0
  const cells = [...Array(lead).fill(null), ...daily.map((v, i) => ({ d: i + 1, hp: v[0], iot: v[1] }))];
  const maxQ = Math.max(1, ...daily.slice(0, lastDay).map((v) => v[0] + v[1]));
  const curL = monthShort(period), prevL = monthShort(prev);
  const sumTo = (arr: [number, number][], d: number, k: 0 | 1) => arr.slice(0, d).reduce((s, v) => s + v[k], 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-muted sm:gap-1.5">
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((h) => <div key={h}>{h}</div>)}
        {cells.map((c, i) => {
          if (!c) return <div key={`e${i}`} />;
          const future = c.d > lastDay;
          const tot = c.hp + c.iot;
          const nosell = !future && tot === 0;
          const a = 0.35 + 0.65 * (tot / maxQ);
          const bg = future ? '#EEF1F7' : nosell ? '#D64545' : `rgba(31,153,92,${a.toFixed(2)})`;
          const fg = future ? '#9AA3B5' : nosell || a > 0.6 ? '#fff' : '#0F3D24';
          return (
            <button key={c.d} type="button" disabled={future} onClick={() => setSel(sel === c.d ? null : c.d)}
              className={`flex aspect-square min-w-0 flex-col items-center justify-center rounded-lg leading-tight transition-transform active:scale-95 sm:rounded-xl ${sel === c.d ? 'ring-[3px] ring-blue-dark ring-offset-1' : ''}`}
              style={{ background: bg, color: fg }} title={future ? 'Belum ada data' : `HP ${c.hp} · IoT ${c.iot}`}>
              <span className="text-[11px] font-extrabold sm:text-sm">{c.d}</span>
              {!future && (nosell
                ? <span className="text-[8px] font-bold uppercase sm:text-[10px]">nosell</span>
                : <span className="text-[9px] font-semibold sm:text-[11px]">{c.hp}{c.iot ? `+${c.iot}` : ''}</span>)}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-ink2">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: 'rgb(31,153,92)' }} />Ada jualan (angka = HP+IoT)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-[#D64545]" />Nosell</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-[#EEF1F7]" />Belum ada data</span>
      </div>
      {sel ? (() => {
        const has = sel <= prevDaily.length && sel <= prevLastDay;
        const c = daily[sel - 1], p = has ? prevDaily[sel - 1] : null;
        const rows = [
          { k: `HP tgl ${sel}`, cur: c[0], prev: p?.[0] ?? null },
          { k: `IoT tgl ${sel}`, cur: c[1], prev: p?.[1] ?? null },
          { k: `HP 1–${sel}`, cur: sumTo(daily, sel, 0), prev: has ? sumTo(prevDaily, sel, 0) : null },
          { k: `IoT 1–${sel}`, cur: sumTo(daily, sel, 1), prev: has ? sumTo(prevDaily, sel, 1) : null },
        ];
        return (
          <div className="rounded-2xl border-2 border-blue-line bg-tint p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <b className="text-sm text-blue-dark">Day vs Day: {sel} {curL} vs {sel} {prevL}</b>
              <button type="button" onClick={() => setSel(null)} className="rounded-full bg-white px-3 py-1 text-xs font-bold text-brown">Tutup</button>
            </div>
            <table className="t compact">
              <thead><tr><th className="text-left"> </th><th className="num !text-brown">{prevL}</th><th className="num">{curL}</th><th className="text-center">Growth</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const g = r.prev == null ? null : growth(r.cur, r.prev);
                  return <tr key={r.k}><th scope="row" className="text-left font-semibold">{r.k}</th><td className="num text-muted">{r.prev == null ? '–' : nf(r.prev)}</td><td className="num font-bold">{nf(r.cur)}</td><td className="text-center font-bold" style={{ color: gColor(g) }}>{growthText(g)}</td></tr>;
                })}
              </tbody>
            </table>
            {!has && <p className="mb-0 mt-2 text-xs text-muted">Data {prevL} untuk tanggal ini belum ada.</p>}
          </div>
        );
      })() : <p className="m-0 text-xs text-muted">Klik salah satu tanggal untuk melihat Day vs Day dengan tanggal yang sama bulan lalu.</p>}
    </div>
  );
}
