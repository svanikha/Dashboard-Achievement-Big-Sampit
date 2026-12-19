import { requireViewer } from '@/lib/viewer';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExportButton } from '@/components/ExportButton';
import { PcCoverage } from '@/components/PcCoverage';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { Badge, EstBadge, Panel, PanelTitle } from '@/components/ui';
import { ach, estAch, estActual } from '@/lib/calc';
import { cachedDashboard as loadDashboard } from '@/lib/cached';
import { fmtValue, monthName, pct } from '@/lib/format';
import { kpiSummary, overallRanking } from '@/lib/rankings';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function TrainerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periode?: string }> }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await requireViewer(`/trainer/${id}`);
  const d = await loadDashboard(sp.periode);
  const t = d.trainers.find((x) => x.id === id);
  if (!t) notFound();
  const areas = d.areas.filter((a) => t.areaIds.includes(a.id));
  const ov = overallRanking(d).trainers.find((x) => x.id === t.id);

  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} links={[{ href: `/?periode=${d.period}`, label: '← Beranda' }, { href: `/area?periode=${d.period}&trainer=${t.id}`, label: 'Detail Area' }]} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5">
          <Badge>{monthName(d.period)} · Time Gone {pct(d.timeGone)}</Badge>
          {ov && <Badge tone="brown">Overall rank {ov.rank ?? '–'} · skor {pct(ov.ach)}</Badge>}
        </div>
        <h1 className={`m-0 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-[52px] ${t.nonTrainer ? 'text-grey' : 'text-blue-dark'}`}>{t.name}</h1>
        <p className="m-0 text-lg text-ink2">Area yang dipegang: {areas.map((a, i) => <span key={a.id}>{i > 0 && ', '}<Link href={`/area?periode=${d.period}&area=${a.id}`}>{a.name}</Link></span>)}</p>
      </section>

      <div className="flex flex-wrap gap-3.5">
        {d.kpis.map((k) => {
          const s = kpiSummary(d, k, t.areaIds);
          return (
            <div key={k.id} className="flex flex-[1_1_220px] flex-col gap-1 rounded-[20px] border-2 border-blue-soft bg-white/95 px-4 py-3.5">
              <div className="flex justify-between gap-2"><span className="text-sm font-extrabold text-blue-dark">{k.name}</span><EstBadge est={s.est} /></div>
              <span className="text-3xl font-extrabold leading-tight">{pct(s.ach, 1)}</span>
              <span className="text-xs text-ink2">Aktual {fmtValue(s.actual, k.unit)} / target {s.target ? fmtValue(s.target, k.unit) : '–'}</span>
            </div>
          );
        })}
      </div>

      {d.kpis.map((k) => {
        const tot = kpiSummary(d, k, t.areaIds);
        const pid = `tr-${k.code}`;
        return (
          <Panel key={k.id} id={pid}>
            <PanelTitle title={k.name} right={<ExportButton target={pid} filename={`${t.name}-${k.code}-${d.period}`} />} />
            <div className="overflow-x-auto">
              <table className="t min-w-[760px]">
                <thead><tr><th className="text-left">Area</th><th className="text-left">Sales</th><th className="num">PC</th><th className="num">Target</th><th className="num">Aktual</th><th className="text-center">Ach %</th><th className="num !text-brown">Est. Aktual</th><th className="text-center !text-brown">Est. Ach %</th><th className="num">Kontribusi aktual</th><th className="num">Porsi target</th></tr></thead>
                <tbody>
                  {areas.map((a) => {
                    const tg = k.target[a.id] || 0, v = k.actual[a.id] || 0, x = ach(v, tg);
                    return (
                      <tr key={a.id}>
                        <td className="font-bold"><Link href={`/area?periode=${d.period}&area=${a.id}`} className="text-ink no-underline">{a.name}</Link></td>
                        <td>{a.salesName}</td>
                        <td className="num">{d.pc[a.id] ?? '–'}</td>
                        <td className="num">{tg ? fmtValue(tg, k.unit) : '–'}</td>
                        <td className="num">{fmtValue(v, k.unit)}</td>
                        <td className="text-center font-extrabold">{x == null ? <span className="text-xs font-normal text-muted">Target belum diisi</span> : pct(x)}</td>
                        <td className="num text-muted">{fmtValue(estActual(v, d.timeGone), k.unit)}</td>
                        <td className="text-center"><EstBadge est={estAch(x, d.timeGone)} prefix="" /></td>
                        <td className="num">{tot.actual ? pct(v / tot.actual) : '–'}</td>
                        <td className="num text-muted">{tot.target ? pct(tg / tot.target) : '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr><td>Total {t.name}</td><td /><td className="num">{areas.reduce((n, a) => n + (d.pc[a.id] ?? 0), 0) || '–'}</td><td className="num">{fmtValue(tot.target, k.unit)}</td><td className="num">{fmtValue(tot.actual, k.unit)}</td><td className="text-center">{pct(tot.ach, 1)}</td><td className="num">{fmtValue(tot.estActual, k.unit)}</td><td className="text-center">{pct(tot.est)}</td><td className="num">100%</td><td className="num">100%</td></tr></tfoot>
              </table>
            </div>
          </Panel>
        );
      })}

      <PcCoverage d={d} areaIds={t.areaIds} totalLabel={`Total ${t.name}`} />
    </PageShell>
  );
}
