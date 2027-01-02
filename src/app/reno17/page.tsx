import { requireViewer } from '@/lib/viewer';
import { PrintButton } from '@/components/ExportButton';
import { HeroesRanking } from '@/components/HeroesRanking';
import { KpiTables } from '@/components/KpiRanking';
import { PcProductRanking } from '@/components/PcProductRanking';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import Link from 'next/link';
import { Badge, Empty, Tabs } from '@/components/ui';
import { HEROES } from '@/lib/heroes';
import { cachedDashboardRaw as loadDashboard, cachedHeroes, cachedPcProduct } from '@/lib/cached';
import { applyRenoSellOut } from '@/lib/renoSwap';
import { fmtValue, monthName, nf, pct } from '@/lib/format';
import { isPoKpi, productOf } from '@/lib/nav';
import { kpiSummary } from '@/lib/rankings';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

const TABS = [
  { key: 'po', label: 'PO' },
  { key: 'pickup', label: 'Pickup' },
  { key: 'sellout', label: 'Sell Out' },
  { key: 'bk', label: '23 Des–23 Jan' },
  { key: 'top', label: 'Top 1–30 PC' },
] as const;
type Tab = (typeof TABS)[number]['key'];

/** Semua tentang Reno17: PO (ranking sales/trainer + per PC), pickup, sell out per area/trainer, dan Top 1–30 PC. */
export default async function Reno17Page({ searchParams }: { searchParams: Promise<{ periode?: string; tab?: string }> }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  await requireViewer('/reno17');
  const sp = await searchParams;
  const d = await loadDashboard(sp.periode);
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : 'po';
  const poKpi = d.kpis.find(isPoKpi) ?? null;
  const product = poKpi ? productOf(poKpi) : HEROES.name.replace(/\s*Heroes$/, '');
  const [pc, heroes, heroesLong] = await Promise.all([
    poKpi ? cachedPcProduct(d.period, product, poKpi.id) : null,
    cachedHeroes(d.period),
    cachedHeroes(d.period, true),
  ]);
  const po = poKpi ? kpiSummary(d, poKpi) : null;
  const allPo = pc ? pc.po.reduce((s, r) => s + r.qty, 0) + pc.nonPc.reduce((s, r) => s + r.qty, 0) : 0;
  const allPicked = pc ? pc.po.reduce((s, r) => s + (r.picked ?? 0), 0) + pc.nonPc.reduce((s, r) => s + r.picked, 0) : 0;
  const soQty = Object.values(heroes.areaQty).reduce((s, v) => s + v, 0);
  const soTarget = Object.values(heroes.areaTargets).reduce((s, v) => s + v, 0);
  const longQty = Object.values(heroesLong.areaQty).reduce((s, v) => s + v, 0);
  const longTarget = Object.values(heroesLong.areaTargets).reduce((s, v) => s + v, 0);
  const href = (t: string) => `/reno17?periode=${d.period}&tab=${t}`;
  const stats: [string, string, string, Tab][] = [
    ['PO', po ? fmtValue(po.actual, 'unit') : '–', po?.target ? `${pct(po.ach)} dari target ${nf(po.target)}` : 'target belum diisi', 'po'],
    ['Pickup', nf(allPicked), allPo ? `${pct(allPicked / allPo)} dari ${nf(allPo)} PO` : 'belum ada data', 'pickup'],
    ['Sell Out', nf(soQty), soTarget ? `${pct(soQty / soTarget)} dari target ${nf(soTarget)} · ${heroes.program.title.replace(/^Reno17\s*/, '')}` : 'target belum diisi', 'sellout'],
    ['23 Des–23 Jan', nf(longQty), longTarget ? `${pct(longQty / longTarget)} dari target ${nf(longTarget)}` : 'target belum diisi', 'bk'],
    ['Top 1–30 PC', heroes.rows.length ? `${heroes.rows.length} PC` : '–', 'sudah jual Reno17 · 23 Des–23 Jan', 'top'],
  ];

  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: 'reno17', kpis: applyRenoSellOut(d, heroes).kpis }} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5"><Badge>{monthName(d.period)} · Time Gone {pct(d.timeGone)}</Badge></div>
        <h1 className="m-0 text-4xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[52px]">{product}</h1>
        <p className="m-0 text-lg text-ink2">Semua tentang {product}: pre-order, pickup, sell out per area dan trainer (bulanan dan 23 Des–23 Jan), serta Top 1–30 PC.</p>
      </section>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        {stats.map(([l, v, sub, t]) => (
          <Link key={t} href={href(t)} scroll={false} className={`flex flex-col gap-1 rounded-[18px] bg-white/90 px-3 py-3 text-ink no-underline sm:rounded-[22px] sm:px-5 sm:py-4 hover:text-ink ${tab === t ? 'border-[3px] border-blue-dark' : 'border-2 border-blue-soft'}`}>
            <span className="text-[13px] font-extrabold text-blue-dark sm:text-base">{l}</span>
            <span className="text-[26px] font-extrabold leading-none sm:text-[34px]">{v}</span>
            <span className="text-[11px] leading-snug text-ink2 sm:text-[13px]">{sub}</span>
          </Link>
        ))}
      </div>

      <Tabs active={tab} items={TABS.map((t) => ({ key: t.key, label: t.label, href: href(t.key) }))} />

      {tab === 'po' && (poKpi ? <><KpiTables d={d} kpiId={poKpi.id} />{pc && <PcProductRanking d={d} data={pc} part="po" />}</> : <Empty>KPI PO belum ada. Admin bisa menambahkannya di menu KPI.</Empty>)}
      {tab === 'pickup' && (pc ? <PcProductRanking d={d} data={pc} part="pickup" /> : <Empty>KPI PO belum ada.</Empty>)}
      {tab === 'sellout' && <HeroesRanking d={d} data={heroes} part="sellout" />}
      {tab === 'bk' && <HeroesRanking d={d} data={heroesLong} part="sellout" />}
      {tab === 'top' && <HeroesRanking d={d} data={heroes} part="top" />}
      <div className="no-print flex justify-end"><PrintButton /></div>
    </PageShell>
  );
}
