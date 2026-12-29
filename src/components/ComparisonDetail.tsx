'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from 'recharts';
import type { Comparison } from '@/lib/data';
import { growth, sumRange, sumTo, weeks } from '@/lib/calc';
import { growthText, monthShort, nf } from '@/lib/format';
import { Panel } from './ui';
import { ExportButton } from './ExportButton';

const CUR = '#2F63D1';
const PREV = '#7B5B4A';
const PALETTE: Record<string, { bg: string; fg: string }[]> = {
  HP: [{ bg: '#1F4FB8', fg: '#fff' }, { bg: '#6E96E8', fg: '#0F1F44' }, { bg: '#BFD2F7', fg: '#1E2A44' }, { bg: '#93B3F0', fg: '#1E2A44' }],
  IoT: [{ bg: '#6A4B3B', fg: '#fff' }, { bg: '#B08A72', fg: '#1E2A44' }, { bg: '#E5D3C6', fg: '#1E2A44' }, { bg: '#CDB4A3', fg: '#1E2A44' }],
};
const gColor = (g: number | null) => (g == null ? '#5A6785' : g >= 0 ? '#2350B5' : '#7B5B4A');

const btn = 'self-start min-h-11 rounded-full border-2 border-blue-line bg-white px-[18px] text-sm font-bold text-blue-dark cursor-pointer';

export function ComparisonDetail({ c, areaNames, idPrefix = 'cmp', only }: { c: Comparison; areaNames: Record<string, string>; idPrefix?: string; only?: 'HP' | 'IoT' }) {
  const [mode, setMode] = useState<'day' | 'week'>('day');
  const [showDvd, setShowDvd] = useState(false);
  const [openContrib, setOpenContrib] = useState<Record<string, boolean>>({});
  const curL = monthShort(c.cur), prevL = monthShort(c.prev);
  const range = `1–${c.n}`;

  const cats = useMemo(() => (['HP', 'IoT'] as const).filter((x) => !only || x === only).map((cat) => {
    const list = c.series.filter((s) => s.category === cat);
    const sumDaily = (src: Record<string, number[]>, len: number) => {
      const out = new Array(len).fill(0);
      list.forEach((s) => (src[s.name] ?? []).forEach((v, i) => { if (i < len) out[i] += v; }));
      return out;
    };
    const curArr = sumDaily(c.curDaily, Math.max(...Object.values(c.curDaily).map((a) => a.length), 0));
    const prevArr = sumDaily(c.prevDaily, Math.max(...Object.values(c.prevDaily).map((a) => a.length), 0));
    return {
      cat, list, curArr, prevArr,
      curN: sumTo(curArr, c.n), prevN: sumTo(prevArr, c.n), prevFull: prevArr.reduce((a, b) => a + b, 0),
      perSeries: list.map((s, i) => ({ ...s, color: PALETTE[cat][i % 4], cur: sumTo(c.curDaily[s.name] ?? [], c.n), prev: sumTo(c.prevDaily[s.name] ?? [], c.n) })),
    };
  }), [c, only]);

  const noPrev = !c.prevHasData;
  const prevNote = <p className="m-0 rounded-xl bg-brown-tint px-3 py-2 text-[13px] font-semibold text-brown">Data {prevL} belum diupload. Upload di halaman admin agar perbandingan muncul.</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2.5" role="tablist" aria-label="Tampilan grafik">
        <span className="text-[13px] font-bold text-brown">Tampilan grafik</span>
        {(['day', 'week'] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
            className={`min-h-11 rounded-full border-2 border-blue-line px-[18px] text-sm font-bold ${mode === m ? 'bg-blue text-white' : 'bg-white text-blue-dark'}`}>
            {m === 'day' ? 'Per hari' : 'Per minggu'}
          </button>
        ))}
        <span className="ml-2 inline-flex items-center gap-1.5 text-[13px]"><span className="h-1 w-4 rounded" style={{ background: CUR }} />{curL}</span>
        <span className="inline-flex items-center gap-1.5 text-[13px]"><span className="h-1 w-4 rounded" style={{ background: PREV }} />{prevL}</span>
      </div>

      {/* Grafik harian / mingguan */}
      <div className="flex flex-wrap gap-6">
        {cats.map((k) => {
          const g = growth(k.curN, k.prevN);
          const len = Math.max(k.curArr.length, k.prevArr.length);
          const dayData = Array.from({ length: len }, (_, i) => ({ d: i + 1, cur: i < c.n ? (k.curArr[i] ?? 0) : (k.curArr[i] || null), prev: k.prevArr[i] ?? null }));
          const weekData = weeks(c.n).map((w) => ({ w: `${w.label.replace('Minggu ', 'M')} (${w.from}–${w.to})`, cur: sumRange(k.curArr, w.from, w.to), prev: sumRange(k.prevArr, w.from, w.to) }));
          const id = `${idPrefix}-chart-${k.cat}`;
          return (
            <Panel key={k.cat} id={id} className="flex flex-[1_1_520px] flex-col gap-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="m-0 text-2xl font-extrabold text-blue-dark">Penjualan {k.cat} {mode === 'day' ? 'harian' : 'mingguan'}</h2>
                <span className="flex items-center gap-2">
                  <span className="rounded-xl px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: g == null ? '#8A93A6' : g >= 0 ? CUR : PREV }}>D vs D {growthText(g)}</span>
                  <ExportButton target={id} filename={`penjualan-${k.cat}-${c.cur}`} />
                </span>
              </div>
              <p className="m-0 text-[13px] text-muted">{k.cat === 'HP' ? 'A, Reno, Find Series' : 'Pad, Watch, Enco Series'} · area biru muda = tanggal yang dibandingkan ({range})</p>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {mode === 'day' ? (
                    <LineChart data={dayData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke="#D9E3F5" vertical={false} />
                      <ReferenceArea x1={1} x2={Math.max(1, c.n)} fill="#EEF3FD" fillOpacity={1} />
                      <XAxis dataKey="d" tick={{ fontSize: 11, fill: '#3A4766' }} interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 11, fill: '#5A6785' }} allowDecimals={false} />
                      <Tooltip labelFormatter={(d) => `Tanggal ${d}`} formatter={(v, name) => [nf(Number(v)), name === 'cur' ? curL : prevL]} />
                      <Line animationDuration={600} animationEasing="ease-out" type="monotone" dataKey="prev" stroke={PREV} strokeWidth={2.5} dot={false} connectNulls />
                      <Line animationDuration={600} animationEasing="ease-out" type="monotone" dataKey="cur" stroke={CUR} strokeWidth={3} dot={false} />
                    </LineChart>
                  ) : (
                    <BarChart data={weekData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke="#D9E3F5" vertical={false} />
                      <XAxis dataKey="w" tick={{ fontSize: 11, fill: '#3A4766' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#5A6785' }} allowDecimals={false} />
                      <Tooltip formatter={(v, name) => [nf(Number(v)), name === 'cur' ? curL : prevL]} />
                      <Bar animationDuration={600} animationEasing="ease-out" dataKey="prev" fill={PREV} radius={[4, 4, 0, 0]} />
                      <Bar animationDuration={600} animationEasing="ease-out" dataKey="cur" fill={CUR} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-4 text-[13px] text-ink2">
                <span>{curL} {range}: <b>{nf(k.curN)}</b> unit</span>
                <span>{prevL} {range}: <b>{noPrev ? '–' : nf(k.prevN)}</b> unit</span>
                {!noPrev && <span>{prevL} sebulan: {nf(k.prevFull)} unit</span>}
              </div>
              {noPrev && prevNote}
              <button className={`${btn} no-export`} onClick={() => setShowDvd((v) => !v)}>{showDvd ? 'Tutup Day vs Day' : 'Lihat Day vs Day'}</button>
            </Panel>
          );
        })}
      </div>

      {showDvd && <DvdTable c={c} cats={cats} areaNames={areaNames} onClose={() => setShowDvd(false)} idPrefix={idPrefix} />}

      {/* Kontribusi seri */}
      <div className="flex flex-wrap gap-6">
        {cats.map((k) => {
          const tc = k.perSeries.reduce((a, s) => a + s.cur, 0), tp = k.perSeries.reduce((a, s) => a + s.prev, 0);
          const id = `${idPrefix}-contrib-${k.cat}`;
          const rows = [{ label: `${prevL} ${range}`, total: tp, key: 'prev' as const }, { label: `${curL} ${range}`, total: tc, key: 'cur' as const }];
          return (
            <Panel key={k.cat} id={id} className="flex flex-[1_1_520px] flex-col gap-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="m-0 text-2xl font-extrabold text-blue-dark">Kontribusi {k.cat}</h2>
                <ExportButton target={id} filename={`kontribusi-${k.cat}-${c.cur}`} />
              </div>
              {rows.map((r) => (
                <div key={r.key} className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-bold">{r.label} · {nf(r.total)} unit</span>
                  {r.total === 0 ? (
                    <div className="flex h-8 items-center rounded-[10px] bg-tint px-3 text-xs text-muted">{r.key === 'prev' && noPrev ? 'Data bulan lalu belum diupload' : 'Belum ada penjualan'}</div>
                  ) : (
                    <div className="flex h-8 overflow-hidden rounded-[10px] text-xs font-bold">
                      {k.perSeries.map((s) => {
                        const v = s[r.key], w = v / r.total;
                        return w > 0 ? <div key={s.name} title={`${s.name}: ${nf(v)} (${Math.round(w * 100)}%)`} className="flex items-center justify-center overflow-hidden whitespace-nowrap" style={{ width: `${w * 100}%`, background: s.color.bg, color: s.color.fg }}>{w >= 0.08 ? `${Math.round(w * 100)}%` : ''}</div> : null;
                      })}
                    </div>
                  )}
                </div>
              ))}
              <div className="flex flex-wrap gap-3.5 text-xs text-ink2">
                {k.perSeries.map((s) => <span key={s.name} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: s.color.bg }} />{s.name}</span>)}
              </div>
              <button className={`${btn} no-export`} onClick={() => setOpenContrib((o) => ({ ...o, [k.cat]: !o[k.cat] }))}>{openContrib[k.cat] ? 'Tutup Day vs Day' : 'Lihat Day vs Day'}</button>
              {openContrib[k.cat] && (
                <div className="overflow-x-auto">
                  <table className="t compact sm:min-w-[520px]">
                    <thead><tr><th className="text-left">Seri</th><th className="num !text-brown">{prevL} {range}</th><th className="num">{curL} {range}</th><th className="text-center">Growth</th><th className="mh num !text-brown">Porsi {prevL}</th><th className="num">Porsi {curL}</th></tr></thead>
                    <tbody>
                      {k.perSeries.map((s) => {
                        const g = growth(s.cur, s.prev);
                        return <tr key={s.name}><th scope="row" className="text-left">{s.name}</th><td className="num text-muted">{noPrev ? '–' : nf(s.prev)}</td><td className="num font-bold">{nf(s.cur)}</td><td className="text-center font-bold" style={{ color: gColor(g) }}>{growthText(g)}</td><td className="mh num text-muted">{tp ? `${Math.round((s.prev / tp) * 100)}%` : '–'}</td><td className="num font-bold">{tc ? `${Math.round((s.cur / tc) * 100)}%` : '–'}</td></tr>;
                      })}
                    </tbody>
                    <tfoot><tr><td>Total</td><td className="num">{noPrev ? '–' : nf(tp)}</td><td className="num">{nf(tc)}</td><td className="text-center">{growthText(growth(tc, tp))}</td><td className="mh num">100%</td><td className="num">100%</td></tr></tfoot>
                  </table>
                </div>
              )}
            </Panel>
          );
        })}
      </div>

      {/* Per tipe / seri */}
      <Panel id={`${idPrefix}-type`}>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-2xl font-extrabold text-blue-dark">Penjualan per tipe</h2>
          <span className="flex items-center gap-2"><span className="text-[13px] text-muted">{curL} vs {prevL}, tanggal {range}</span><ExportButton target={`${idPrefix}-type`} filename={`per-tipe-${c.cur}`} /></span>
        </div>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cats.flatMap((k) => k.perSeries).map((s) => ({ name: s.name.replace(' Series', ''), prev: s.prev, cur: s.cur, g: growthText(growth(s.cur, s.prev)) }))} margin={{ top: 22, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#D9E3F5" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#3A4766' }} />
              <YAxis tick={{ fontSize: 11, fill: '#5A6785' }} allowDecimals={false} />
              <Tooltip formatter={(v, name) => [nf(Number(v)), name === 'cur' ? curL : prevL]} />
              <Legend formatter={(v) => (v === 'cur' ? `${curL} ${range}` : `${prevL} ${range}`)} />
              <Bar animationDuration={600} animationEasing="ease-out" dataKey="prev" fill={PREV} radius={[4, 4, 0, 0]} />
              <Bar animationDuration={600} animationEasing="ease-out" dataKey="cur" fill={CUR} radius={[4, 4, 0, 0]}><LabelList dataKey="g" position="top" fontSize={11} fill="#2350B5" /></Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {noPrev && prevNote}
      </Panel>
    </div>
  );
}

type Cat = { cat: string; curArr: number[]; prevArr: number[] };

function DvdTable({ c, cats, areaNames, onClose, idPrefix }: { c: Comparison; cats: Cat[]; areaNames: Record<string, string>; onClose: () => void; idPrefix: string }) {
  const curL = monthShort(c.cur), prevL = monthShort(c.prev);
  const [hp, iot] = cats;
  const rows = Array.from({ length: c.n }, (_, i) => ({ d: i + 1, hc: hp.curArr[i] || 0, hp: hp.prevArr[i] || 0, ic: iot.curArr[i] || 0, ip: iot.prevArr[i] || 0 }));
  const T = rows.reduce((a, r) => ({ hc: a.hc + r.hc, hp: a.hp + r.hp, ic: a.ic + r.ic, ip: a.ip + r.ip }), { hc: 0, hp: 0, ic: 0, ip: 0 });
  const drops = c.stores
    .map((s) => ({ ...s, cur: s.cur_hp + s.cur_iot, prev: s.prev_hp + s.prev_iot }))
    .filter((s) => s.cur < s.prev)
    .sort((a, b) => (a.cur - a.prev) - (b.cur - b.prev) || a.store.localeCompare(b.store));
  const G = ({ cur, prev }: { cur: number; prev: number }) => { const g = growth(cur, prev); return <td className="text-center font-bold" style={{ color: gColor(g) }}>{growthText(g)}</td>; };
  const id = `${idPrefix}-dvd`;
  return (
    <Panel id={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-2xl font-extrabold text-blue-dark">Day vs Day: tanggal yang sama</h2>
        <span className="flex gap-2"><ExportButton target={id} filename={`day-vs-day-${c.cur}`} /><button className={`${btn} no-export`} onClick={onClose}>Tutup</button></span>
      </div>
      <div className="overflow-x-auto">
        <table className="t compact sm:min-w-[720px]">
          <thead><tr><th className="text-left">Tgl</th><th className="num !text-brown">HP {prevL}</th><th className="num">HP {curL}</th><th className="text-center">Growth HP</th><th className="num !text-brown">IoT {prevL}</th><th className="num">IoT {curL}</th><th className="text-center">Growth IoT</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.d}>
                <th scope="row" className="text-left font-semibold"><span className="mh">{r.d} {curL} vs {r.d} {prevL}</span><span className="ms">{r.d}</span></th>
                <td className="num text-muted">{nf(r.hp)}</td><td className="num font-bold">{nf(r.hc)}</td><G cur={r.hc} prev={r.hp} />
                <td className="num text-muted">{nf(r.ip)}</td><td className="num font-bold">{nf(r.ic)}</td><G cur={r.ic} prev={r.ip} />
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td>1–{c.n}</td><td className="num">{nf(T.hp)}</td><td className="num">{nf(T.hc)}</td><td className="text-center">{growthText(growth(T.hc, T.hp))}</td><td className="num">{nf(T.ip)}</td><td className="num">{nf(T.ic)}</td><td className="text-center">{growthText(growth(T.ic, T.ip))}</td></tr></tfoot>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 text-xl font-extrabold text-brown">Toko yang turun di tanggal yang sama</h3>
        <span className="text-[13px] text-muted">{drops.length} toko · HP + IoT, tanggal 1–{c.n}</span>
      </div>
      {drops.length === 0 ? <p className="m-0 text-sm text-muted">{c.prevHasData ? 'Tidak ada toko yang turun.' : `Data ${prevL} belum diupload.`}</p> : (
        <div className="max-h-[420px] overflow-auto">
          <table className="t compact sm:min-w-[720px]">
            <thead><tr><th className="text-left">Toko</th><th className="mh text-left">Area</th><th className="num !text-brown">{prevL} 1–{c.n}</th><th className="num">{curL} 1–{c.n}</th><th className="mh num !text-brown">Selisih</th><th className="text-center !text-brown">Growth</th></tr></thead>
            <tbody>
              {drops.map((s) => (
                <tr key={s.area_id + s.store}>
                  <th scope="row" className="text-left font-bold">{s.store}<span className="block text-[11px] font-medium text-muted">HP {s.prev_hp}→{s.cur_hp} · IoT {s.prev_iot}→{s.cur_iot}</span></th>
                  <td className="mh">{areaNames[s.area_id] ?? ''}</td><td className="num text-muted">{nf(s.prev)}</td><td className="num font-bold">{nf(s.cur)}</td>
                  <td className="mh num font-bold text-brown">{nf(s.cur - s.prev)}</td><td className="text-center font-bold text-brown">{growthText(growth(s.cur, s.prev))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
