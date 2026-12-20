import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import { nf, pct, rankColor } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

type Row = { id: string; area: string; sales: string; total: number; byPc: number; pc: number; contrib: number | null; prod: number | null };

/** Kontribusi PC terhadap Sell Out All Type area, dan produktivitas (unit HP PC ÷ jumlah PC). Dua ranking berdampingan. */
export function PcContribution({ d }: { d: Dashboard }) {
  const so = d.kpis.find((k) => k.source === 'so_hp');
  const rows: Row[] = d.areas.map((a) => {
    const total = so?.actual[a.id] ?? 0;
    const byPc = d.pcUnits[a.id] ?? 0;
    const pc = d.pc[a.id] ?? 0;
    return { id: a.id, area: a.name, sales: a.salesName, total, byPc, pc, contrib: total ? byPc / total : null, prod: pc ? byPc / pc : null };
  });
  const T = rows.reduce((t, r) => ({ total: t.total + r.total, byPc: t.byPc + r.byPc, pc: t.pc + r.pc }), { total: 0, byPc: 0, pc: 0 });
  const total = { contrib: T.total ? T.byPc / T.total : null, prod: T.pc ? T.byPc / T.pc : null };
  const by = (k: 'contrib' | 'prod') => [...rows].sort((a, b) => (b[k] ?? -1) - (a[k] ?? -1) || b.byPc - a.byPc);
  return (
    <div className="flex flex-wrap items-start gap-6">
      <RankPanel d={d} id="pc-contrib" title="Kontribusi PC ke All Type" sub="Urut % kontribusi terbesar" rows={by('contrib')} k="contrib" T={T} total={total} />
      <RankPanel d={d} id="pc-prod" title="Produktivitas PC" sub="Urut unit per PC tertinggi" rows={by('prod')} k="prod" T={T} total={total} />
    </div>
  );
}

function RankPanel({ d, id, title, sub, rows, k, T, total }: { d: Dashboard; id: string; title: string; sub: string; rows: Row[]; k: 'contrib' | 'prod'; T: { total: number; byPc: number; pc: number }; total: { contrib: number | null; prod: number | null } }) {
  const n = rows.filter((r) => r[k] != null).length;
  const main = (r: { contrib: number | null; prod: number | null }) => (k === 'contrib' ? pct(r.contrib) : r.prod == null ? '–' : nf(r.prod, 1));
  return (
    <Panel id={id} className="flex-[1_1_520px]">
      <PanelTitle title={title} right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">{sub}</span><ExportButton target={id} filename={`${id}-${d.period}`} /></span>} />
      <div className="overflow-x-auto">
        <table className="t compact">
          <thead><tr>
            <th className="text-center">Rank</th><th className="text-left">Region</th>
            <th className="mh num">All Type area</th><th className="mh num">All Type by PC</th>
            <th className={`${k === 'contrib' ? '' : 'mh '}text-center`}>Kontribusi</th><th className="mh num">PC</th>
            <th className={`${k === 'prod' ? '' : 'mh '}text-center`}>Unit/PC</th>
          </tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const c = r[k] != null ? rankColor(i, n) : null;
              const hl = { background: c?.bg, color: c?.fg };
              return (
                <tr key={r.id}>
                  <td className="text-center font-extrabold text-blue-dark">{r[k] != null ? i + 1 : '–'}</td>
                  <td className="font-bold"><Link href={`/area?periode=${d.period}&area=${r.id}`} className="text-ink no-underline">{r.area}</Link>
                    <span className="block text-[11px] font-medium text-muted">{r.sales || '–'}</span>
                    <span className="ms block text-[11px] font-medium text-ink2">PC {nf(r.byPc)} dari {nf(r.total)} unit · {r.pc} PC{k === 'contrib' ? ` · ${r.prod == null ? '–' : nf(r.prod, 1)}/PC` : ` · kontribusi ${pct(r.contrib)}`}</span></td>
                  <td className="mh num">{nf(r.total)}</td>
                  <td className="mh num">{nf(r.byPc)}</td>
                  <td className={`${k === 'contrib' ? 'font-extrabold' : 'mh'} text-center`} style={k === 'contrib' ? hl : undefined}>{pct(r.contrib)}</td>
                  <td className="mh num">{r.pc || '–'}</td>
                  <td className={`${k === 'prod' ? 'font-extrabold' : 'mh'} text-center`} style={k === 'prod' ? hl : undefined}>{r.prod == null ? '–' : nf(r.prod, 1)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr>
            <td /><td className="font-extrabold">SAMPIT BIG</td>
            <td className="mh num">{nf(T.total)}</td><td className="mh num">{nf(T.byPc)}</td>
            <td className={`${k === 'contrib' ? '' : 'mh '}text-center`}>{pct(total.contrib)}</td><td className="mh num">{T.pc}</td>
            <td className={`${k === 'prod' ? '' : 'mh '}text-center`}>{total.prod == null ? '–' : nf(total.prod, 1)}</td>
          </tr></tfoot>
        </table>
      </div>
      <p className="mb-0 mt-3 text-xs text-muted">{k === 'contrib' ? 'Kontribusi = unit HP yang dijual PC ÷ Sell Out All Type area.' : 'Unit/PC = unit HP yang dijual PC ÷ jumlah PC di area.'} {main({ contrib: total.contrib, prod: total.prod }) !== '–' && `Rata-rata Sampit Big ${main(total)}.`}</p>
    </Panel>
  );
}
