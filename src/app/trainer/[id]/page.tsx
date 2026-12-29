import { requireViewer } from '@/lib/viewer';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExportButton } from '@/components/ExportButton';
import { PcCoverage } from '@/components/PcCoverage';
import { PcValueCoverage } from '@/components/PcValueCoverage';
import { HomeDaily } from '@/components/HomeDaily';
import { PcNosell } from '@/components/PcNosell';
import { PcContribution } from '@/components/PcContribution';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { Badge, Chip, EstBadge, Panel, PanelTitle } from '@/components/ui';
import { EstNote } from '@/components/KpiRanking';
import { ach, estAch, estActual } from '@/lib/calc';
import { cachedDashboard as loadDashboard, cachedHomeExtras, cachedPromoters } from '@/lib/cached';
import { fmtValue, monthName, pct } from '@/lib/format';
import { kpiSummary, overallRanking, tgOf } from '@/lib/rankings';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function TrainerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periode?: string; kpi?: string }> }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await requireViewer(`/trainer/${id}`);
  const d = await loadDashboard(sp.periode);
  const t = d.trainers.find((x) => x.id === id);
  if (!t) notFound();
  const areas = d.areas.filter((a) => t.areaIds.includes(a.id));
  const ov = overallRanking(d).trainers.find((x) => x.id === t.id);
  const sel = d.kpis.find((k) => k.code === sp.kpi) ?? d.kpis.find((k) => k.source === 'so_hp') ?? d.kpis[0];
  const kq = (code: string) => `/trainer/${t.id}?periode=${d.period}&kpi=${code}`;
  const [ex, proms] = await Promise.all([cachedHomeExtras(d.period, t.areaIds), cachedPromoters(d.period, t.areaIds)]);

  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: 'trainer', kpis: d.kpis }} links={[{ href: `/area?periode=${d.period}&trainer=${t.id}`, label: 'Grafik & per tipe' }]} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5">
          <Badge>{monthName(d.period)} · Time Gone {pct(d.timeGone)}</Badge>
          {ov && <Badge tone="brown">Overall rank {ov.rank ?? '–'} · skor {pct(ov.ach)}</Badge>}
        </div>
        <h1 className={`m-0 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-[52px] ${t.nonTrainer ? 'text-grey' : 'text-blue-dark'}`}>{t.name}</h1>
        <p className="m-0 text-lg text-ink2">Area yang dipegang: {areas.map((a, i) => <span key={a.id}>{i > 0 && ', '}<Link href={`/area?periode=${d.period}&area=${a.id}`}>{a.name}</Link></span>)}</p>
      </section>

      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-3.5">
        {d.kpis.map((k) => {
          const s = kpiSummary(d, k, t.areaIds);
          const on = k.id === sel.id;
          return (
            <Link key={k.id} href={kq(k.code)} scroll={false} className={`flex min-w-0 flex-[1_1_220px] flex-col gap-1 rounded-[18px] bg-white/95 px-3 py-3 text-ink no-underline hover:text-ink sm:rounded-[20px] sm:px-4 sm:py-3.5 ${on ? 'border-[3px] border-blue-dark' : 'border-2 border-blue-soft'}`}>
              <div className="flex flex-wrap justify-between gap-1 sm:gap-2"><span className="text-[13px] font-extrabold leading-tight text-blue-dark sm:text-sm">{k.name}</span><EstBadge est={s.est} /></div>
              <span className="text-2xl font-extrabold leading-tight sm:text-3xl">{pct(s.ach, 1)}</span>
              <span className="text-[11px] leading-snug text-ink2 sm:text-xs">Aktual {fmtValue(s.actual, k.unit)} / target {s.target ? fmtValue(s.target, k.unit) : '–'}</span>
            </Link>
          );
        })}
      </div>

      {sel && (() => {
        const k = sel;
        const tot = kpiSummary(d, k, t.areaIds);
        const pid = `tr-${k.code}`;
        return (
          <Panel id={pid}>
            <PanelTitle title={`${k.name} per Area`} right={<ExportButton target={pid} filename={`${t.name}-${k.code}-${d.period}`} />} />
            <nav className="no-print no-export -mt-1 mb-3 flex flex-wrap gap-2" aria-label="Pilih KPI">
              {d.kpis.map((x) => <Chip key={x.id} href={kq(x.code)} active={x.id === k.id}>{x.name}</Chip>)}
            </nav>
            <div className="overflow-x-auto">
              <table className="t sm:min-w-[760px]">
                <thead><tr><th className="text-left">Area</th><th className="mh text-left">Sales</th><th className="mh num">PC</th><th className="mh num">Target</th><th className="mh num">Aktual</th><th className="text-center">Ach %</th><th className="mh num !text-brown">Est. Aktual</th><th className="text-center !text-brown">Est. Ach %</th><th className="num">Kontribusi aktual</th><th className="mh num">Porsi target</th></tr></thead>
                <tbody>
                  {areas.map((a) => {
                    const tg = k.target[a.id] || 0, v = k.actual[a.id] || 0, x = ach(v, tg);
                    return (
                      <tr key={a.id}>
                        <td className="font-bold"><Link href={`/area?periode=${d.period}&area=${a.id}`} className="text-ink no-underline">{a.name}</Link>
                          <span className="ms block text-[11px] font-medium text-muted">{a.salesName}</span>
                          <span className="ms block text-[11px] font-medium text-ink2">{fmtValue(v, k.unit)} / {tg ? fmtValue(tg, k.unit) : '–'} · PC {d.pc[a.id] ?? '–'}</span></td>
                        <td className="mh">{a.salesName}</td>
                        <td className="mh num">{d.pc[a.id] ?? '–'}</td>
                        <td className="mh num">{tg ? fmtValue(tg, k.unit) : '–'}</td>
                        <td className="mh num">{fmtValue(v, k.unit)}</td>
                        <td className="text-center font-extrabold">{x == null ? <span className="text-xs font-normal text-muted">Target belum diisi</span> : pct(x)}</td>
                        <td className="mh num text-muted">{fmtValue(estActual(v, tgOf(d, k)), k.unit)}</td>
                        <td className="text-center"><EstBadge est={estAch(x, tgOf(d, k))} prefix="" /></td>
                        <td className="num">{tot.actual ? pct(v / tot.actual) : '–'}</td>
                        <td className="mh num text-muted">{tot.target ? pct(tg / tot.target) : '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr><td>Total<span className="ms block text-[11px] font-medium">{fmtValue(tot.actual, k.unit)} / {fmtValue(tot.target, k.unit)}</span></td><td className="mh" /><td className="mh num">{areas.reduce((n, a) => n + (d.pc[a.id] ?? 0), 0) || '–'}</td><td className="mh num">{fmtValue(tot.target, k.unit)}</td><td className="mh num">{fmtValue(tot.actual, k.unit)}</td><td className="text-center">{pct(tot.ach, 1)}</td><td className="mh num">{fmtValue(tot.estActual, k.unit)}</td><td className="text-center">{pct(tot.est)}</td><td className="num">100%</td><td className="mh num">100%</td></tr></tfoot>
              </table>
            </div>
            <EstNote tg={tgOf(d, k)} />
          </Panel>
        );
      })()}

      <h2 className="m-0 text-2xl font-extrabold tracking-tight text-blue-dark sm:text-3xl">Penjualan harian & PC {t.name}</h2>
      {ex.soLastDay > 0 && <HomeDaily period={d.period} prev={ex.prev} lastDay={ex.soLastDay} daily={ex.daily} prevDaily={ex.prevDaily} label={t.name} idPrefix="trainer-daily" />}
      <PcCoverage d={d} areaIds={t.areaIds} totalLabel={`Total ${t.name}`} />
      <PcValueCoverage period={d.period} hasValue={proms.rows.some((r) => r.value > 0)} totalLabel={`Total ${t.name}`} id="trainer-pc-value"
        pcs={proms.rows.map((r) => ({ areaId: r.areaId, name: r.name, value: r.value, units: r.hp }))}
        areas={d.areas.filter((a) => t.areaIds.includes(a.id)).map((a) => ({ id: a.id, name: a.name, sub: `${a.salesName || '–'} · ${a.trainerName || '–'}`, areaIds: [a.id], href: `/area?periode=${d.period}&area=${a.id}` }))}
        trainers={[]} />
      <PcNosell period={d.period} areas={d.areas.map((a) => ({ id: a.id, name: a.name, salesName: a.salesName }))} pc={d.pc} names={ex.nosellNames} days={ex.soLastDay} areaIds={t.areaIds} totalLabel={`Total ${t.name}`} id="trainer-pc-nosell" />
      <PcContribution d={d} areaIds={t.areaIds} totalLabel={`Total ${t.name}`} idPrefix="trainer-pc" />
    </PageShell>
  );
}
