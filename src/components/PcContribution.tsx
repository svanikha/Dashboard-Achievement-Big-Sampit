import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Info, Panel, PanelTitle } from '@/components/ui';
import { nf, pct, rankColor } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

type Row = { id: string; area: string; sales: string; total: number; byPc: number; pc: number; contrib: number | null; prod: number | null };

/**
 * Kontribusi & Produktivitas PC dalam satu tabel: diurut menurut % kontribusi PC ke Sell Out All Type area,
 * dengan kolom Unit/PC (unit HP PC ÷ jumlah PC) dan rank-nya sendiri. Warna tiap kolom mengikuti rank kolom itu.
 */
export function PcContribution({ d, areaIds, totalLabel = 'SAMPIT BIG', idPrefix = 'pc' }: { d: Dashboard; areaIds?: string[]; totalLabel?: string; idPrefix?: string }) {
  const so = d.kpis.find((k) => k.source === 'so_hp');
  const rows: Row[] = d.areas.filter((a) => !areaIds || areaIds.includes(a.id)).map((a) => {
    const total = so?.actual[a.id] ?? 0;
    const byPc = d.pcUnits[a.id] ?? 0;
    const pc = d.pc[a.id] ?? 0;
    return { id: a.id, area: a.name, sales: a.salesName, total, byPc, pc, contrib: total ? byPc / total : null, prod: pc ? byPc / pc : null };
  });
  const s = rows.reduce((t, r) => ({ total: t.total + r.total, byPc: t.byPc + r.byPc, pc: t.pc + r.pc }), { total: 0, byPc: 0, pc: 0 });
  const T = { ...s, contrib: s.total ? s.byPc / s.total : null, prod: s.pc ? s.byPc / s.pc : null };
  const sorted = (k: 'contrib' | 'prod') => [...rows].sort((a, b) => (b[k] ?? -1) - (a[k] ?? -1) || b.byPc - a.byPc);
  const list = sorted('contrib');
  const rankOf = (k: 'contrib' | 'prod') => new Map(sorted(k).filter((r) => r[k] != null).map((r, i) => [r.id, i]));
  const rc = rankOf('contrib'), rp = rankOf('prod');
  const nc = rc.size, np = rp.size;
  const color = (m: Map<string, number>, n: number, id: string) => { const i = m.get(id); if (i == null) return undefined; const c = rankColor(i, n); return { background: c.bg, color: c.fg }; };
  const prodTxt = (v: number | null) => (v == null ? '–' : nf(v, 1));
  const id = `${idPrefix}-contrib`;
  return (
    <Panel id={id}>
      <PanelTitle title="Kontribusi & Produktivitas PC" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Urut % kontribusi · rata-rata {pct(T.contrib)} · {prodTxt(T.prod)} unit/PC</span><ExportButton target={id} filename={`${id}-${d.period}`} /></span>} />
      <div className="overflow-x-auto">
        <table className="t compact sm:min-w-[760px]">
          <thead><tr>
            <th className="w-[48px] text-center">Rank</th><th className="text-left">Region</th>
            <th className="mh num">All Type area</th><th className="mh num">All Type by PC</th>
            <th className="text-center">Kontribusi</th><th className="mh num">PC</th>
            <th className="text-center">Unit/PC</th><th className="mh text-center">Rank Unit/PC</th>
          </tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td className="text-center font-extrabold text-blue-dark">{rc.has(r.id) ? rc.get(r.id)! + 1 : '–'}</td>
                <td className="font-bold">
                  <Link href={`/area?periode=${d.period}&area=${r.id}`} className="text-ink no-underline">{r.area}</Link>
                  <span className="block text-[11px] font-medium text-muted">{r.sales || '–'}</span>
                  <span className="ms block text-[11px] font-medium text-ink2">{nf(r.byPc)}/{nf(r.total)} unit · {r.pc} PC · rank unit/PC {rp.has(r.id) ? rp.get(r.id)! + 1 : '–'}</span>
                </td>
                <td className="mh num">{nf(r.total)}</td>
                <td className="mh num">{nf(r.byPc)}</td>
                <td className="text-center font-extrabold" style={color(rc, nc, r.id)}>{pct(r.contrib)}</td>
                <td className="mh num">{r.pc || '–'}</td>
                <td className="text-center font-extrabold" style={color(rp, np, r.id)}>{prodTxt(r.prod)}</td>
                <td className="mh text-center font-bold text-blue-dark">{rp.has(r.id) ? rp.get(r.id)! + 1 : '–'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr>
            <td /><td className="font-extrabold">{totalLabel}</td>
            <td className="mh num">{nf(T.total)}</td><td className="mh num">{nf(T.byPc)}</td>
            <td className="text-center">{pct(T.contrib)}</td><td className="mh num">{T.pc}</td>
            <td className="text-center">{prodTxt(T.prod)}</td><td className="mh" />
          </tr></tfoot>
        </table>
      </div>
      <Info>Kontribusi = unit HP yang dijual PC ÷ Sell Out All Type area. Unit/PC (produktivitas) = unit HP yang dijual PC ÷ jumlah PC di area. Warna kolom Kontribusi dan Unit/PC masing-masing mengikuti rank kolomnya.</Info>
    </Panel>
  );
}
