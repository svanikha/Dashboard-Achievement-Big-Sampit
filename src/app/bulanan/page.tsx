import { requireViewer } from '@/lib/viewer';
import { AreaPicker, resolvePick } from '@/components/AreaPicker';
import { ComparisonDetail } from '@/components/ComparisonDetail';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { TrendChart } from '@/components/TrendChart';
import { Badge, Chip, Empty, Panel, PanelTitle } from '@/components/ui';
import { daysInMonth, prevPeriod } from '@/lib/calc';
import { isValidPeriod } from '@/lib/data';
import { cachedAreas as loadAreas, cachedComparison as loadComparison, cachedMonthlyTrend as loadMonthlyTrend, cachedKpiNav, cachedMonthlySeries } from '@/lib/cached';
import { SeriesTrend, ValueMvM, YearValue } from '@/components/MonthlyValue';
import { jakartaToday, monthName, monthShort, monthShortYear } from '@/lib/format';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

type SP = Promise<{ bulan?: string; banding?: string; trainer?: string; area?: string }>;

export default async function BulananPage({ searchParams }: { searchParams: SP }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  await requireViewer('/bulanan');
  const sp = await searchParams;
  const today = jakartaToday();
  const pickPeriod = isValidPeriod(sp.bulan) ? sp.bulan : today.period;
  const { areas, trainers } = await loadAreas(pickPeriod);
  const pick = resolvePick(areas, trainers, sp.trainer, sp.area);
  const trend = await loadMonthlyTrend(pick.areaIds);
  const periods = trend.map((t) => t.period);
  const fullMonths = periods.filter((p) => p !== today.period);
  const a = isValidPeriod(sp.bulan) ? sp.bulan : fullMonths.at(-1) ?? periods.at(-1) ?? prevPeriod(today.period);
  const b = isValidPeriod(sp.banding) ? sp.banding : prevPeriod(a);
  const lastOf = (p: string) => (p === today.period ? trend.find((t) => t.period === p)?.lastDay ?? 0 : daysInMonth(p));
  const n = Math.min(lastOf(a), lastOf(b), daysInMonth(a), daysInMonth(b));
  const [cmp, ms] = await Promise.all([loadComparison(a, b, pick.areaIds, n), cachedMonthlySeries(pick.areaIds, { a, b, n })]);
  const areaNames = Object.fromEntries(areas.map((x) => [x.id, x.name]));
  const href = (q: { bulan?: string; banding?: string; trainer?: string; area?: string }) => {
    const p = new URLSearchParams({ bulan: q.bulan ?? a, banding: q.banding ?? b });
    const tr = 'trainer' in q ? q.trainer : pick.trainer?.id;
    const ar = 'area' in q ? q.area : pick.area?.id;
    if (tr) p.set('trainer', tr);
    if (ar) p.set('area', ar);
    return `/bulanan?${p.toString()}`;
  };

  return (
    <PageShell>
      <SiteHeader nav={{ active: 'bulanan', kpis: await cachedKpiNav() }} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5">
          <Badge>Bulan dipilih: {monthName(a)}</Badge>
          <Badge tone="brown">Dibanding: {monthName(b)} · tanggal 1–{n}</Badge>
        </div>
        <h1 className="m-0 text-4xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[52px]">Perbandingan Bulanan</h1>
        <p className="m-0 text-lg text-ink2">{pick.title} · bandingkan bulan apa pun dengan bulan apa pun, pada tanggal yang sama.</p>
      </section>

      {periods.length === 0 ? <Empty>Belum ada data Sell Out. Admin bisa mengunggah histori bulan sebelumnya di halaman Upload.</Empty> : (
        <>
          <div className="flex flex-wrap gap-6">
            {(['HP', 'IoT'] as const).map((cat) => (
              <Panel key={cat} className="flex-[1_1_520px]">
                <PanelTitle title={`Tren unit ${cat} per bulan`} right={<span className="text-[13px] text-muted">titik biru = dipilih, cokelat = pembanding</span>} />
                <TrendChart data={trend} cat={cat} selected={a} compare={b} />
              </Panel>
            ))}
          </div>
          <YearValue months={ms.months} series={ms.series} selected={a} compare={b} current={today.period} />
          <SeriesTrend months={ms.months} series={ms.series} current={today.period} />
          <div className="no-print flex flex-col gap-2.5 rounded-[22px] border border-line2 bg-white/85 px-4 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-[130px] text-[13px] font-bold text-blue-dark">Bulan dipilih</span>
              {periods.map((p) => <Chip key={p} href={href({ bulan: p, banding: p === b ? prevPeriod(p) : b })} active={p === a}>{monthShortYear(p)}</Chip>)}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-[130px] text-[13px] font-bold text-brown">Dibanding dengan</span>
              {periods.filter((p) => p !== a).map((p) => <Chip key={p} href={href({ banding: p })} active={p === b}>{monthShortYear(p)}</Chip>)}
            </div>
          </div>
        </>
      )}

      <AreaPicker areas={areas} trainers={trainers} pick={pick} href={(q) => href({ trainer: q.trainer, area: q.area })} />
      <p className="m-0 text-[13px] text-muted">Membandingkan {monthShort(a)} tanggal 1–{n} dengan {monthShort(b)} tanggal 1–{n}. Bulan dengan jumlah hari berbeda memakai hari terakhir bulan yang lebih pendek.</p>
      <ValueMvM a={a} b={b} n={n} dvd={ms.dvd} />
      <ComparisonDetail c={cmp} areaNames={areaNames} idPrefix="bulanan" />
    </PageShell>
  );
}
