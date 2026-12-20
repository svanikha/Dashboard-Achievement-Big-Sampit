'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import { monthShort, nf } from '@/lib/format';

type AreaRef = { id: string; name: string; salesName: string };
type Pick = { area: string; day: number | null } | null;

/** Jumlah PC yang nosell (tidak menjual HP maupun IoT) per area sales per tanggal. Klik angka untuk melihat nama PC-nya. */
export function PcNosell({ period, areas: allAreas, pc, names, days, areaIds, totalLabel = 'SAMPIT BIG', id = 'pc-nosell' }: {
  period: string; areas: AreaRef[]; pc: Record<string, number>; names: Record<string, string[][]>; days: number;
  areaIds?: string[]; totalLabel?: string; id?: string;
}) {
  const [pick, setPick] = useState<Pick>(null);
  const areas = allAreas.filter((a) => names[a.id] && (!areaIds || areaIds.includes(a.id)));
  const count = (a: string, i: number) => names[a]?.[i]?.length ?? 0;
  const tot = (a: string) => (names[a] ?? []).reduce((s, v) => s + v.length, 0);
  const rate = (a: string) => tot(a) / ((pc[a] || 1) * Math.max(1, days));
  const sorted = [...areas].sort((a, b) => rate(b.id) - rate(a.id));
  const dayTotal = Array.from({ length: days }, (_, i) => areas.reduce((s, a) => s + count(a.id, i), 0));
  const allPc = areas.reduce((s, a) => s + (pc[a.id] ?? 0), 0);
  const grand = dayTotal.reduce((s, v) => s + v, 0);
  const shade = (v: number, n: number) => {
    if (!v) return { background: '#EAF6EF', color: '#2E7D4F' };
    const t = Math.min(1, v / Math.max(1, n));
    return { background: `rgba(214,69,69,${0.12 + t * 0.78})`, color: t > 0.45 ? '#fff' : '#7A1F1F' };
  };
  const pctN = (v: number, n: number) => (n && days ? `${Math.round((v / (n * days)) * 100)}%` : '–');
  const isPick = (a: string, d: number | null) => pick?.area === a && pick.day === d;
  const toggle = (a: string, d: number | null) => setPick(isPick(a, d) ? null : { area: a, day: d });
  const ring = 'outline outline-[3px] -outline-offset-[3px] outline-blue-dark';

  // Daftar nama untuk pilihan saat ini: per tanggal (nama), atau total (nama + jumlah hari nosell).
  let detail: { title: string; list: { name: string; n?: number }[] } | null = null;
  if (pick) {
    const a = allAreas.find((x) => x.id === pick.area);
    const nm = names[pick.area] ?? [];
    if (pick.day != null) {
      detail = { title: `${a?.name ?? '–'} · ${pick.day} ${monthShort(period)}`, list: (nm[pick.day - 1] ?? []).map((name) => ({ name })) };
    } else {
      const m = new Map<string, number>();
      nm.forEach((list) => list.forEach((n) => m.set(n, (m.get(n) ?? 0) + 1)));
      detail = { title: `${a?.name ?? '–'} · 1–${days} ${monthShort(period)}`, list: [...m.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'id')).map(([name, n]) => ({ name, n })) };
    }
  }

  return (
    <Panel id={id}>
      <PanelTitle title="PC Nosell per Hari" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Jumlah PC tanpa penjualan · 1–{days} {monthShort(period)}</span><ExportButton target={id} filename={`pc-nosell-${period}`} /></span>} />
      {areas.length === 0 || days === 0 ? (
        <p className="m-0 text-sm text-muted">Belum ada data harian promoter bulan ini. Data terisi setelah file Sell Out di-upload ulang.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="t compact">
              <thead><tr>
                <th className="text-left">Region</th><th className="num">PC</th>
                {Array.from({ length: days }, (_, i) => <th key={i} className="mh !px-1 text-center text-[11px]">{i + 1}</th>)}
                <th className="num">Total nosell</th><th className="num">Rata²/hari</th><th className="num">% nosell</th>
              </tr></thead>
              <tbody>
                {sorted.map((a) => {
                  const n = pc[a.id] ?? 0;
                  const t = tot(a.id);
                  return (
                    <tr key={a.id}>
                      <td className="font-bold"><Link href={`/area?periode=${period}&area=${a.id}`} className="text-ink no-underline">{a.name}</Link><span className="block text-[11px] font-medium text-muted">{a.salesName || '–'}</span></td>
                      <td className="num font-extrabold">{n}</td>
                      {Array.from({ length: days }, (_, i) => {
                        const v = count(a.id, i);
                        return (
                          <td key={i} className={`mh !p-0 text-center text-xs font-bold ${isPick(a.id, i + 1) ? ring : ''}`} style={shade(v, n)}>
                            {v ? <button type="button" onClick={() => toggle(a.id, i + 1)} className="h-full min-h-9 w-full cursor-pointer px-1 font-bold" style={{ color: 'inherit' }} title={`Lihat ${v} PC nosell tgl ${i + 1}`}>{v}</button> : <span className="block px-1 py-2">0</span>}
                          </td>
                        );
                      })}
                      <td className={`num !p-0 ${isPick(a.id, null) ? ring : ''}`}>
                        <button type="button" onClick={() => toggle(a.id, null)} className="min-h-9 w-full cursor-pointer px-2 text-right font-extrabold text-[#D64545] underline decoration-dotted underline-offset-2" title="Lihat nama PC dan jumlah hari nosell">{nf(t)}</button>
                      </td>
                      <td className="num">{nf(t / days, 1)}</td>
                      <td className="num font-bold">{pctN(t, n)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr>
                <td className="font-extrabold">{totalLabel}</td><td className="num">{allPc}</td>
                {dayTotal.map((v, i) => <td key={i} className="mh !px-1 text-center text-xs">{v}</td>)}
                <td className="num">{nf(grand)}</td><td className="num">{nf(grand / days, 1)}</td><td className="num">{pctN(grand, allPc)}</td>
              </tr></tfoot>
            </table>
          </div>
          {detail && (
            <div className="mt-4 rounded-2xl border-2 border-[#D64545]/40 bg-[#FFF5F5] p-4" role="region" aria-label="Daftar PC nosell">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-extrabold text-[#B83232]">{detail.list.length} PC nosell · {detail.title}</span>
                <button type="button" onClick={() => setPick(null)} className="no-export min-h-9 rounded-full border-2 border-blue-soft bg-white px-4 text-sm font-bold text-blue-dark">Tutup</button>
              </div>
              {detail.list.length === 0 ? <p className="m-0 text-sm text-muted">Semua PC berjualan.</p> : (
                <ol className="m-0 grid list-decimal gap-x-6 gap-y-1 pl-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  {detail.list.map((x) => (
                    <li key={x.name}>
                      <Link href={`/promoter?nama=${encodeURIComponent(x.name)}&periode=${period}`} className="font-semibold text-ink underline decoration-blue-soft decoration-2 underline-offset-2">{x.name}</Link>
                      {x.n != null && <span className="ml-1.5 text-xs font-bold text-[#B83232]">{x.n} hari nosell</span>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </>
      )}
      <p className="mb-0 mt-3 text-xs text-muted">Klik angka per tanggal untuk melihat nama PC yang nosell hari itu, atau klik Total nosell untuk daftar PC dan jumlah hari nosell-nya. % nosell = total nosell ÷ (PC × {days} hari). Di HP, kolom per tanggal disembunyikan; pakai Total nosell.</p>
    </Panel>
  );
}
