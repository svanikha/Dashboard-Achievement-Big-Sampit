import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import { PC_BUCKETS } from '@/lib/data';
import type { Dashboard } from '@/lib/types';

/** Coverage Sell-Out PC: jumlah promoter per area menurut unit HP yang di-scan bulan ini. */
const PC_SHORT = ['0', '<5', '<10', '11-15', '16-29', '30+'];

export function PcCoverage({ d, areaIds, totalLabel = 'SAMPIT BIG', id = 'pc-coverage' }: { d: Dashboard; areaIds?: string[]; totalLabel?: string; id?: string }) {
  const areas = d.areas.filter((a) => !areaIds || areaIds.includes(a.id));
  const empty = [0, 0, 0, 0, 0, 0];
  const total = areas.reduce((t, a) => t.map((v, i) => v + (d.pcBuckets[a.id]?.[i] ?? 0)), empty);
  const totalPc = areas.reduce((n, a) => n + (d.pc[a.id] ?? 0), 0);
  const cell = (v: number, i: number) => (
    <td key={i} className={`num ${v === 0 ? 'text-muted' : i === 0 ? 'font-extrabold text-brown' : ''}`}>{v || '–'}</td>
  );
  return (
    <Panel id={id}>
      <PanelTitle title="Coverage Sell-Out PC" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Jumlah promoter menurut unit HP terjual</span><ExportButton target={id} filename={`coverage-pc-${d.period}`} /></span>} />
      {totalPc === 0 ? (
        <p className="m-0 text-sm text-muted">Belum ada data promoter bulan ini. Data PC terisi setelah file Sell Out (Verification Data / REPORT HARIAN) di-upload.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="t sm:min-w-[720px]">
            <thead><tr>
              <th className="text-left">Region</th><th className="mh text-left">Sales</th><th className="num">PC</th>
              {PC_BUCKETS.map((b, i) => <th key={b} className="num"><span className="mh">{b}</span><span className="ms">{PC_SHORT[i]}</span></th>)}
            </tr></thead>
            <tbody>
              {areas.map((a) => (
                <tr key={a.id}>
                  <td className="font-bold"><Link href={`/area?periode=${d.period}&area=${a.id}`} className="text-ink no-underline">{a.name}</Link></td>
                  <td className="mh">{a.salesName || '–'}</td>
                  <td className="num font-extrabold">{d.pc[a.id] ?? '–'}</td>
                  {(d.pcBuckets[a.id] ?? empty).map(cell)}
                </tr>
              ))}
            </tbody>
            <tfoot><tr>
              <td className="font-extrabold">{totalLabel}</td><td className="mh" />
              <td className="num">{totalPc}</td>
              {total.map((v, i) => <td key={i} className="num">{v} <span className="mh text-[11px] font-normal opacity-75">({Math.round((v / totalPc) * 100)}%)</span></td>)}
            </tr></tfoot>
          </table>
        </div>
      )}
      <p className="mb-0 mt-3 text-xs text-muted">PC = karyawan dengan posisi Promoter. Unit = HP (Sell Out All Type) yang di-scan promoter tersebut. Kelompok: 0 · 1–4 · 5–10 · 11–15 · 16–29 · 30 ke atas.</p>
    </Panel>
  );
}
