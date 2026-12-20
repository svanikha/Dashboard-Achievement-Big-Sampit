import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import { estActual } from '@/lib/calc';
import type { PcProduct, PcProductRow } from '@/lib/data';
import { compareModels } from '@/lib/parse';
import { nf, pct } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

/** Dua ranking berdampingan: penjualan produk (mis. Reno17) per PC dan PO produk itu per PC, lengkap dengan area, sales, trainer. */
export function PcProductRanking({ d, data }: { d: Dashboard; data: PcProduct }) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <RankTable d={d} id="pc-product-sales" title={`Ranking Penjualan ${data.product} by PC`} unit="unit" rows={data.sales}
        empty={`Belum ada penjualan ${data.product} oleh promoter di bulan ini. Data dari file Sell Out (Verification Data).`} />
      <RankTable d={d} id="pc-product-po" title={`Ranking PO ${data.product} by PC`} unit="PO" rows={data.po} po
        empty={`Belum ada PO ${data.product} atas nama promoter di bulan ini. Data dari file pre-order (Booking Order); upload ulang file itu bila perlu.`} />
    </div>
  );
}

function RankTable({ d, id, title, unit, rows, po, empty }: { d: Dashboard; id: string; title: string; unit: string; rows: PcProductRow[]; po?: boolean; empty: string }) {
  const area = new Map(d.areas.map((a) => [a.id, a]));
  const est = (n: number) => Math.round(estActual(n, d.timeGone));
  const ongoing = d.timeGone < 1;
  const total = rows.reduce((s, r) => s + r.qty, 0);
  const types = (r: PcProductRow) => Object.entries(r.models).sort((a, b) => compareModels(a[0], b[0])).map(([m, q]) => `${m} ${nf(q)}`).join(' · ');
  return (
    <Panel id={id} className="flex-[1_1_520px]">
      <PanelTitle title={title} right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">{rows.length} PC · {nf(total)} {unit}</span><ExportButton target={id} filename={`${id}-${d.period}`} /></span>} />
      {rows.length === 0 ? <p className="m-0 text-sm text-muted">{empty}</p> : (
        <div className="max-h-[720px] overflow-auto">
          <table className="t compact">
            <thead className="sticky top-0 z-10 bg-white"><tr>
              <th className="text-center">Rank</th><th className="text-left">PC</th><th className="mh text-left">Area</th><th className="mh text-left">Sales</th><th className="mh text-left">Trainer</th>
              <th className="num !text-blue-dark">{po ? 'PO' : 'Unit'}</th>{po && <th className="mh num">Diambil</th>}{ongoing && <th className="mh num !text-brown">Est.</th>}
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const a = area.get(r.areaId);
                return (
                  <tr key={`${r.areaId}|${r.name}`}>
                    <td className="text-center font-extrabold text-blue-dark">{i + 1}</td>
                    <td className="font-bold">
                      <Link href={`/promoter?nama=${encodeURIComponent(r.name)}&periode=${d.period}`} className="text-ink underline decoration-blue-soft decoration-2 underline-offset-2">{r.name}</Link>
                      <span className="ms block text-[11px] font-medium text-muted">{a?.name ?? '–'} · {a?.salesName || '–'} · {a?.trainerName || '–'}</span>
                      <span className="block text-[11px] font-medium text-ink2">{types(r)}</span>
                    </td>
                    <td className="mh"><Link href={`/area?periode=${d.period}&area=${r.areaId}`} className="font-medium text-ink no-underline">{a?.name ?? '–'}</Link></td>
                    <td className="mh text-ink2">{a?.salesName || '–'}</td>
                    <td className="mh text-ink2">{a?.trainerName || '–'}</td>
                    <td className="num font-extrabold text-blue-dark">{nf(r.qty)}{ongoing && <span className="ms block text-[11px] font-semibold text-brown">est {nf(est(r.qty))}</span>}</td>
                    {po && <td className="mh num">{nf(r.picked ?? 0)}</td>}
                    {ongoing && <td className="mh num font-bold text-brown">{nf(est(r.qty))}</td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr>
              <td /><td className="font-extrabold">Total</td><td className="mh" /><td className="mh" /><td className="mh" />
              <td className="num">{nf(total)}</td>{po && <td className="mh num">{nf(rows.reduce((s, r) => s + (r.picked ?? 0), 0))}</td>}{ongoing && <td className="mh num">{nf(est(total))}</td>}
            </tr></tfoot>
          </table>
        </div>
      )}
      <p className="mb-0 mt-3 text-xs text-muted">PC = karyawan dengan posisi Promoter. {po ? 'PO yang dibatalkan tidak dihitung. ' : 'Unit DEMO dan scan sistem otomatis tidak dihitung. '}{ongoing && `Est. = perkiraan akhir bulan (aktual ÷ Time Gone ${pct(d.timeGone)}). `}Klik nama PC untuk detailnya.</p>
    </Panel>
  );
}
