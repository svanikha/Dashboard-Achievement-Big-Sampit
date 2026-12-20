import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import { monthShort, nf } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

/** Jumlah PC yang nosell (tidak menjual HP maupun IoT) per area sales per tanggal. */
export function PcNosell({ d, nosell, days, areaIds, totalLabel = 'SAMPIT BIG', id = 'pc-nosell' }: { d: Dashboard; nosell: Record<string, number[]>; days: number; areaIds?: string[]; totalLabel?: string; id?: string }) {
  const areas = d.areas.filter((a) => nosell[a.id] && (!areaIds || areaIds.includes(a.id)));
  const tot = (a: string) => (nosell[a] ?? []).reduce((s, v) => s + v, 0);
  const sorted = [...areas].sort((a, b) => tot(b.id) / ((d.pc[b.id] || 1) * days) - tot(a.id) / ((d.pc[a.id] || 1) * days));
  const dayTotal = Array.from({ length: days }, (_, i) => areas.reduce((s, a) => s + (nosell[a.id][i] ?? 0), 0));
  const allPc = areas.reduce((s, a) => s + (d.pc[a.id] ?? 0), 0);
  const grand = dayTotal.reduce((s, v) => s + v, 0);
  const shade = (v: number, pc: number) => {
    if (!v) return { background: '#EAF6EF', color: '#2E7D4F' };
    const t = Math.min(1, v / Math.max(1, pc));
    return { background: `rgba(214,69,69,${0.12 + t * 0.78})`, color: t > 0.45 ? '#fff' : '#7A1F1F' };
  };
  const pctN = (v: number, pc: number) => (pc && days ? `${Math.round((v / (pc * days)) * 100)}%` : '–');
  return (
    <Panel id={id}>
      <PanelTitle title="PC Nosell per Hari" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Jumlah PC tanpa penjualan · 1–{days} {monthShort(d.period)}</span><ExportButton target={id} filename={`pc-nosell-${d.period}`} /></span>} />
      {areas.length === 0 || days === 0 ? (
        <p className="m-0 text-sm text-muted">Belum ada data harian promoter bulan ini. Data terisi setelah file Sell Out di-upload ulang.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="t compact">
            <thead><tr>
              <th className="text-left">Region</th><th className="num">PC</th>
              {Array.from({ length: days }, (_, i) => <th key={i} className="mh !px-1 text-center text-[11px]">{i + 1}</th>)}
              <th className="num">Total nosell</th><th className="num">Rata²/hari</th><th className="num">% nosell</th>
            </tr></thead>
            <tbody>
              {sorted.map((a) => {
                const pc = d.pc[a.id] ?? 0;
                const t = tot(a.id);
                return (
                  <tr key={a.id}>
                    <td className="font-bold"><Link href={`/area?periode=${d.period}&area=${a.id}`} className="text-ink no-underline">{a.name}</Link><span className="block text-[11px] font-medium text-muted">{a.salesName || '–'}</span></td>
                    <td className="num font-extrabold">{pc}</td>
                    {nosell[a.id].map((v, i) => <td key={i} className="mh !px-1 text-center text-xs font-bold" style={shade(v, pc)}>{v}</td>)}
                    <td className="num font-extrabold text-[#D64545]">{nf(t)}</td>
                    <td className="num">{nf(t / days, 1)}</td>
                    <td className="num font-bold">{pctN(t, pc)}</td>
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
      )}
      <p className="mb-0 mt-3 text-xs text-muted">Angka per tanggal = jumlah PC di area itu yang tidak menjual HP maupun IoT hari itu. Total nosell = jumlah semua hari. % nosell = total nosell ÷ (PC × {days} hari). Urut dari % nosell tertinggi. Di HP, kolom per tanggal disembunyikan.</p>
    </Panel>
  );
}
