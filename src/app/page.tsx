import { redirect } from 'next/navigation';
import { currentViewer } from '@/lib/viewer';
import { Badge, Empty } from '@/components/ui';
import { PrintButton } from '@/components/ExportButton';
import { HomeDaily } from '@/components/HomeDaily';
import { KpiCards, OverallTables } from '@/components/KpiRanking';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { cachedDashboard as loadDashboard, cachedHeroes, cachedHomeExtras } from '@/lib/cached';
import { AREA_PROGRAM, HEROES, periodTimeGone } from '@/lib/heroes';
import { fmtDateTime, monthName, monthShort, nf } from '@/lib/format';
import { isPoKpi } from '@/lib/nav';
import { isConfigured } from '@/lib/db';
import type { Dashboard } from '@/lib/types';

export const dynamic = 'force-dynamic';

type SP = Promise<{ periode?: string; kpi?: string }>;

/** Ringkasan: kartu tiap KPI (klik untuk detail), ranking overall sales & trainer, grafik harian Sampit Big. */
export default async function Home({ searchParams }: { searchParams: SP }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  const sp = await searchParams;
  let v: Awaited<ReturnType<typeof currentViewer>>;
  try {
    v = await currentViewer();
  } catch (e) {
    return <SetupNeeded reason="db" detail={(e as Error).message} />;
  }
  if (!v.open && !v.name) redirect('/masuk');
  let d: Dashboard;
  try {
    d = await loadDashboard(sp.periode);
  } catch (e) {
    return <SetupNeeded reason="db" detail={(e as Error).message} />;
  }
  // Alamat lama (?kpi=...) diarahkan ke halaman barunya.
  if (sp.kpi && sp.kpi !== 'overall') {
    const p = `periode=${d.period}`;
    if (sp.kpi === 'pc') redirect(`/reno17?${p}`);
    if (sp.kpi === 'heroes') redirect(`/reno17?tab=sellout&${p}`);
    const k = d.kpis.find((x) => x.code === sp.kpi);
    if (k) redirect(isPoKpi(k) ? `/reno17?${p}` : `/kpi/${k.code}?${p}`);
  }
  const [extras, heroes] = await Promise.all([cachedHomeExtras(d.period, null), cachedHeroes()]);
  const reno = {
    title: `Sell Out ${HEROES.name.replace(/\s*Heroes$/, '')}`,
    sub: AREA_PROGRAM.title.replace(/^Reno17\s*/, ''),
    qty: Object.values(heroes.areaQty).reduce((s, v) => s + v, 0),
    target: Object.values(heroes.areaTargets).reduce((s, v) => s + v, 0),
    timeGone: periodTimeGone(AREA_PROGRAM.start, AREA_PROGRAM.end, heroes.areaLast),
  };

  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: 'home', kpis: d.kpis }} />

      <section className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone="brown">{d.hasData ? `Data s/d ${d.lastDay} ${monthShort(d.period)} ${d.period.slice(0, 4)}` : 'Belum ada data bulan ini'}</Badge>
          <Badge tone="outline">Time Gone {Math.round(d.timeGone * 100)}%</Badge>
          {d.lastUpload && <span className="text-[13px] text-muted">Upload terakhir: {fmtDateTime(d.lastUpload.at)} ({d.lastUpload.label})</span>}
        </div>
        <h1 className="m-0 text-4xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[52px]">Achievement KPI Sampit Big</h1>
        <p className="m-0 text-lg text-ink2">Ringkasan {monthName(d.period)}. Klik kartu KPI untuk detailnya; menu PC, Sales dan Trainer punya halaman sendiri.</p>
      </section>

      {d.kpis.length === 0 ? <Empty>Belum ada KPI aktif. Admin bisa menambahkannya di menu KPI.</Empty> : <KpiCards d={d} reno={reno} />}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-2xl font-extrabold tracking-tight text-blue-dark sm:text-3xl">Ranking Overall</h2>
        <PrintButton />
      </div>
      <OverallTables d={d} />

      {extras.soLastDay > 0 && <HomeDaily period={d.period} prev={extras.prev} lastDay={extras.soLastDay} daily={extras.daily} prevDaily={extras.prevDaily} />}

      <footer className="flex flex-wrap justify-between gap-2 text-xs text-muted">
        <span>Sell Out dari Verification Data / REPORT HARIAN; PO dan Sell In dari file rekap. Skor overall maks {nf((d.settings.score_cap || 1.5) * 100)}% per KPI.</span>
        <span className="font-bold text-blue-dark">© OPPO Big Sampit · {monthName(d.period)}</span>
      </footer>
    </PageShell>
  );
}
