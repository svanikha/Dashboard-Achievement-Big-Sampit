import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Panel } from '@/components/ui';
import { nf, pct, rankColor } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

type Row = { id: string; area: string; sales: string; total: number; byPc: number; pc: number; contrib: number | null; prod: number | null };
type Tot = { total: number; byPc: number; pc: number; contrib: number | null; prod: number | null };

/** Kontribusi PC terhadap Sell Out All Type area, dan produktivitas (unit HP PC ÷ jumlah PC). Dua ranking berdampingan, sama tinggi dan baris sejajar. */
export function PcContribution({ d, areaIds, totalLabel = 'SAMPIT BIG', idPrefix = 'pc' }: { d: Dashboard; areaIds?: string[]; totalLabel?: string; idPrefix?: string }) {
  const so = d.kpis.find((k) => k.source === 'so_hp');
  const rows: Row[] = d.areas.filter((a) => !areaIds || areaIds.includes(a.id)).map((a) => {
    const total = so?.actual[a.id] ?? 0;
    const byPc = d.pcUnits[a.id] ?? 0;
    const pc = d.pc[a.id] ?? 0;
    return { id: a.id, area: a.name, sales: a.salesName, total, byPc, pc, contrib: total ? byPc / total : null, prod: pc ? byPc / pc : null };
  });
  const s = rows.reduce((t, r) => ({ total: t.total + r.total, byPc: t.byPc + r.byPc, pc: t.pc + r.pc }), { total: 0, byPc: 0, pc: 0 });
  const T: Tot = { ...s, contrib: s.total ? s.byPc / s.total : null, prod: s.pc ? s.byPc / s.pc : null };
  const by = (k: 'contrib' | 'prod') => [...rows].sort((a, b) => (b[k] ?? -1) - (a[k] ?? -1) || b.byPc - a.byPc);
  return (
    <div className="flex flex-wrap items-stretch gap-6">
      <RankPanel d={d} id={`${idPrefix}-contrib`} title="Kontribusi PC ke All Type" sub="Urut % kontribusi terbesar" rows={by('contrib')} k="contrib" T={T} totalLabel={totalLabel}
        note={`Kontribusi = unit HP yang dijual PC ÷ Sell Out All Type area. Rata-rata ${pct(T.contrib)}.`} />
      <RankPanel d={d} id={`${idPrefix}-prod`} title="Produktivitas PC" sub="Urut unit per PC tertinggi" rows={by('prod')} k="prod" T={T} totalLabel={totalLabel}
        note={`Unit/PC = unit HP yang dijual PC ÷ jumlah PC di area. Rata-rata ${T.prod == null ? '–' : nf(T.prod, 1)}.`} />
    </div>
  );
}

function RankPanel({ d, id, title, sub, rows, k, T, totalLabel, note }: { d: Dashboard; id: string; title: string; sub: string; rows: Row[]; k: 'contrib' | 'prod'; T: Tot; totalLabel: string; note: string }) {
  const n = rows.filter((r) => r[k] != null).length;
  const prodTxt = (v: number | null) => (v == null ? '–' : nf(v, 1));
  const focus = (kk: 'contrib' | 'prod') => (k === kk ? 'font-extrabold' : 'mh');
  return (
    <Panel id={id} className="flex flex-[1_1_520px] flex-col">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 text-xl font-extrabold text-blue-dark sm:text-[28px]">{title}</h2>
          <span className="text-sm font-semibold text-brown">{sub}</span>
        </div>
        <ExportButton target={id} filename={`${id}-${d.period}`} />
      </div>
      <table className="t compact w-full table-fixed">
        <thead><tr className="h-12">
          <th className="w-[48px] text-center">Rank</th><th className="text-left">Region</th>
          <th className="mh num w-[84px] !whitespace-normal leading-tight">All Type<br />area</th><th className="mh num w-[84px] !whitespace-normal leading-tight">All Type<br />by PC</th>
          <th className={`${k === 'contrib' ? '' : 'mh '}w-[96px] text-center`}>Kontribusi</th><th className="mh num w-[44px]">PC</th>
          <th className={`${k === 'prod' ? '' : 'mh '}w-[76px] text-center`}>Unit/PC</th>
        </tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const c = r[k] != null ? rankColor(i, n) : null;
            const hl = c ? { background: c.bg, color: c.fg } : undefined;
            return (
              <tr key={r.id} className="h-[58px]">
                <td className="text-center font-extrabold text-blue-dark">{r[k] != null ? i + 1 : '–'}</td>
                <td className="font-bold">
                  <Link href={`/area?periode=${d.period}&area=${r.id}`} className="block truncate text-ink no-underline">{r.area}</Link>
                  <span className="block truncate text-[11px] font-medium text-muted" title={r.sales}>{r.sales || '–'}</span>
                  <span className="ms block truncate text-[11px] font-medium text-ink2">{nf(r.byPc)}/{nf(r.total)} unit · {r.pc} PC · {k === 'contrib' ? `${prodTxt(r.prod)}/PC` : pct(r.contrib)}</span>
                </td>
                <td className="mh num">{nf(r.total)}</td>
                <td className="mh num">{nf(r.byPc)}</td>
                <td className={`${focus('contrib')} text-center`} style={k === 'contrib' ? hl : undefined}>{pct(r.contrib)}</td>
                <td className="mh num">{r.pc || '–'}</td>
                <td className={`${focus('prod')} text-center`} style={k === 'prod' ? hl : undefined}>{prodTxt(r.prod)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot><tr className="h-11">
          <td /><td className="truncate font-extrabold">{totalLabel}</td>
          <td className="mh num">{nf(T.total)}</td><td className="mh num">{nf(T.byPc)}</td>
          <td className={`${k === 'contrib' ? '' : 'mh '}text-center`}>{pct(T.contrib)}</td><td className="mh num">{T.pc}</td>
          <td className={`${k === 'prod' ? '' : 'mh '}text-center`}>{prodTxt(T.prod)}</td>
        </tr></tfoot>
      </table>
      <p className="mb-0 mt-auto pt-3 text-xs text-muted">{note}</p>
    </Panel>
  );
}
