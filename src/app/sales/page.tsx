import { requireViewer } from '@/lib/viewer';
import { PrintButton } from '@/components/ExportButton';
import { OverallTables } from '@/components/KpiRanking';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { Badge } from '@/components/ui';
import { cachedDashboard as loadDashboard } from '@/lib/cached';
import { monthName, pct } from '@/lib/format';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Daftar Sales: ranking overall, tiap nama membuka halaman masing-masing. */
export default async function SalesIndex({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  await requireViewer('/sales');
  const sp = await searchParams;
  const d = await loadDashboard(sp.periode);
  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: 'sales', kpis: d.kpis }} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5"><Badge>{monthName(d.period)} · Time Gone {pct(d.timeGone)}</Badge></div>
        <h1 className="m-0 text-4xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[52px]">Sales</h1>
        <p className="m-0 text-lg text-ink2">Ranking overall tiap sales (area) dari semua KPI. Klik nama area untuk halaman sales: semua KPI, grafik, per tipe, Day vs Day, toko yang turun, dan PC di area itu.</p>
      </section>
      <OverallTables d={d} show="sales" />
      <div className="no-print flex justify-end"><PrintButton /></div>
    </PageShell>
  );
}
