import { requireViewer } from '@/lib/viewer';
import { AreaPicker, resolvePick } from '@/components/AreaPicker';
import { ComparisonDetail } from '@/components/ComparisonDetail';
import { PrintButton } from '@/components/ExportButton';
import { PromoterRanking } from '@/components/PromoterRanking';
import { PcCoverage } from '@/components/PcCoverage';
import { PcNosell } from '@/components/PcNosell';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { Badge, EstBadge } from '@/components/ui';
import { dvdN, prevPeriod } from '@/lib/calc';
import { cachedComparison as loadComparison, cachedDashboard as loadDashboard, cachedPromoters as loadPromoters, cachedHomeExtras } from '@/lib/cached';
import { fmtValue, monthName, monthShort, pct } from '@/lib/format';
import { kpiSummary } from '@/lib/rankings';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

type SP = Promise<{ periode?: string; trainer?: string; area?: string }>;

export default async function AreaPage({ searchParams }: { searchParams: SP }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  await requireViewer('/area');
  const sp = await searchParams;
  const d = await loadDashboard(sp.periode);
  const pick = resolvePick(d.areas, d.trainers, sp.trainer, sp.area);
  const prev = prevPeriod(d.period);
  const n = dvdN(d.lastDay, prev);
  const [cmp, promoters, extras] = await Promise.all([loadComparison(d.period, prev, pick.areaIds, n), loadPromoters(d.period, pick.areaIds), cachedHomeExtras(d.period, pick.areaIds)]);
  const href = (q: { trainer?: string; area?: string }) => {
    const p = new URLSearchParams({ periode: d.period });
    if (q.trainer) p.set('trainer', q.trainer);
    if (q.area) p.set('area', q.area);
    return `/area?${p.toString()}`;
  };
  const areaNames = Object.fromEntries(d.areas.map((a) => [a.id, a.name]));
  const subtitle = pick.area
    ? `Sales ${pick.area.salesName} · Trainer ${pick.area.trainerName}`
    : `${pick.areaIds.length} area: ${pick.areaIds.map((id) => areaNames[id]).join(', ')}`;

  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: 'sales', kpis: d.kpis }} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5">
          <Badge>{monthName(d.period)} · Time Gone {pct(d.timeGone)}</Badge>
          <Badge tone="brown">D vs D: 1–{n} {monthShort(d.period)} vs 1–{n} {monthShort(prev)}</Badge>
        </div>
        <h1 className="m-0 text-4xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[52px]">{pick.title}</h1>
        <p className="m-0 text-lg text-ink2">{subtitle}</p>
      </section>

      <AreaPicker areas={d.areas} trainers={d.trainers} pick={pick} href={href} />

      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-3.5">
        {d.kpis.map((k) => {
          const s = kpiSummary(d, k, pick.areaIds);
          return (
            <div key={k.id} className="flex min-w-0 flex-[1_1_220px] flex-col gap-1 rounded-[18px] border-2 border-blue-soft bg-white/95 px-3 py-3 sm:rounded-[20px] sm:px-4 sm:py-3.5">
              <div className="flex flex-wrap justify-between gap-1 sm:gap-2"><span className="text-[13px] font-extrabold leading-tight text-blue-dark sm:text-sm">{k.name}</span><EstBadge est={s.est} /></div>
              <span className="text-2xl font-extrabold leading-tight sm:text-3xl">{s.target ? pct(s.ach) : '–'}</span>
              <span className="text-[11px] leading-snug text-ink2 sm:text-xs">{s.target ? `Aktual ${fmtValue(s.actual, k.unit)} / target ${fmtValue(s.target, k.unit)} · Est ${fmtValue(s.estActual, k.unit)}` : `Aktual ${fmtValue(s.actual, k.unit)} · target belum diisi`}</span>
            </div>
          );
        })}
      </div>

      <ComparisonDetail c={cmp} areaNames={areaNames} idPrefix="area" />
      <h2 className="m-0 text-2xl font-extrabold tracking-tight text-blue-dark sm:text-3xl">PC {pick.title}</h2>
      <PcCoverage d={d} areaIds={pick.areaIds} totalLabel={`Total ${pick.title}`} id="area-pc-coverage" />
      <PcNosell period={d.period} areas={d.areas.map((a) => ({ id: a.id, name: a.name, salesName: a.salesName }))} pc={d.pc} names={extras.nosellNames} days={extras.soLastDay} areaIds={pick.areaIds} totalLabel={`Total ${pick.title}`} id="area-pc-nosell" />
      <PromoterRanking data={promoters} areaNames={areaNames} showArea={pick.areaIds.length > 1} period={d.period} timeGone={d.timeGone} />
      <div className="no-print flex justify-end"><PrintButton /></div>
    </PageShell>
  );
}
