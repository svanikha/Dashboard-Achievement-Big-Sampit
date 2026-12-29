import { notFound, redirect } from 'next/navigation';
import { requireViewer } from '@/lib/viewer';
import { ComparisonDetail } from '@/components/ComparisonDetail';
import { PrintButton } from '@/components/ExportButton';
import { KpiTables } from '@/components/KpiRanking';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { Badge, EstBadge, Info, Panel } from '@/components/ui';
import { dvdN, prevPeriod } from '@/lib/calc';
import { cachedComparison, cachedDashboard as loadDashboard } from '@/lib/cached';
import { fmtValue, monthName, monthShort, pct } from '@/lib/format';
import { isPoKpi } from '@/lib/nav';
import { kpiSummary } from '@/lib/rankings';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Halaman detail satu KPI: ranking sales & trainer, lalu (untuk Sell Out) grafik, kontribusi seri, per tipe, D vs D dan toko yang turun. */
export default async function KpiPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ periode?: string }> }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  await requireViewer(`/kpi/${code}`);
  const d = await loadDashboard(sp.periode);
  const k = d.kpis.find((x) => x.code === code);
  if (!k) notFound();
  if (k.swap) redirect(`/reno17?periode=${d.period}&tab=sellout`);
  if (isPoKpi(k)) redirect(`/reno17?periode=${d.period}`);
  const s = kpiSummary(d, k);
  const cat = k.source === 'so_hp' ? 'HP' as const : k.source === 'so_iot' ? 'IoT' as const : null;
  const prev = prevPeriod(d.period);
  const n = dvdN(d.lastDay, prev);
  const cmp = cat ? await cachedComparison(d.period, prev, d.areas.map((a) => a.id), n) : null;
  const areaNames = Object.fromEntries(d.areas.map((a) => [a.id, a.name]));
  const desc = cat === 'HP'
    ? 'Semua tentang penjualan HP (seri A, Reno, Find): ranking, grafik harian dan mingguan, kontribusi seri, per tipe, Day vs Day, dan toko yang turun.'
    : cat === 'IoT' ? 'Semua tentang penjualan IoT (Enco, Watch, Pad): ranking, grafik, kontribusi seri, per tipe, Day vs Day, dan toko yang turun.'
    : 'Ranking sales dan trainer untuk KPI ini.';

  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: `kpi:${k.code}`, kpis: d.kpis }} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5">
          <Badge>{monthName(d.period)} · Time Gone {pct(d.timeGone)}</Badge>
          {cat && <Badge tone="brown">D vs D: 1–{n} {monthShort(d.period)} vs 1–{n} {monthShort(prev)}</Badge>}
        </div>
        <h1 className="m-0 text-4xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[52px]">{k.name}</h1>
        <p className="m-0 text-lg text-ink2">{desc}</p>
      </section>

      <Panel id="kpi-summary" ears={false}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ['Aktual', fmtValue(s.actual, k.unit)],
            ['Target', s.target ? fmtValue(s.target, k.unit) : 'belum diisi'],
            ['Achievement', s.target ? pct(s.ach) : '–'],
            ['Est. Aktual', fmtValue(s.estActual, k.unit)],
          ].map(([l, v]) => (
            <div key={l} className="flex flex-col gap-0.5"><span className="text-xs font-bold text-muted">{l}</span><span className="text-xl font-extrabold text-ink sm:text-2xl">{v}</span></div>
          ))}
          <div className="flex flex-col gap-1"><span className="text-xs font-bold text-muted">Est. Ach</span><span><EstBadge est={s.est} prefix="" /></span></div>
        </div>
      </Panel>

      <KpiTables d={d} kpiId={k.id} />

      {cmp && cat && <ComparisonDetail c={cmp} areaNames={areaNames} idPrefix={`kpi-${k.code}`} only={cat} />}
      {!cat && <Info label="Sumber data">Angka KPI ini diambil dari file rekap yang di-upload admin (bukan dari Sell Out), jadi tidak ada grafik harian.</Info>}
      <div className="no-print flex justify-end"><PrintButton /></div>
    </PageShell>
  );
}
