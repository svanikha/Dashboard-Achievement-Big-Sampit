import Link from 'next/link';
import { requireViewer } from '@/lib/viewer';
import { PrintButton } from '@/components/ExportButton';
import { PcContribution } from '@/components/PcContribution';
import { PcCoverage } from '@/components/PcCoverage';
import { PcNosell } from '@/components/PcNosell';
import { PcValueCoverage } from '@/components/PcValueCoverage';
import { PromoterRanking } from '@/components/PromoterRanking';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { Badge, Tabs } from '@/components/ui';
import { cachedDashboard as loadDashboard, cachedHomeExtras, cachedPromoters } from '@/lib/cached';
import { fmtValue, monthName, nf, pct } from '@/lib/format';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

const TABS = [
  { key: 'ranking', label: 'Ranking PC' },
  { key: 'coverage', label: 'Coverage Sell-Out' },
  { key: 'value', label: 'Coverage Value T1–T7' },
  { key: 'nosell', label: 'Nosell' },
  { key: 'kontribusi', label: 'Kontribusi & Produktivitas' },
] as const;
type Tab = (typeof TABS)[number]['key'];

/** Semua tentang PC (promoter): ranking, coverage sell-out, coverage value, nosell, kontribusi & produktivitas. */
export default async function PcPage({ searchParams }: { searchParams: Promise<{ periode?: string; tab?: string }> }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  await requireViewer('/pc');
  const sp = await searchParams;
  const d = await loadDashboard(sp.periode);
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : 'ranking';
  const ids = d.areas.map((a) => a.id);
  const [extras, proms] = await Promise.all([cachedHomeExtras(d.period, null), cachedPromoters(d.period, ids)]);
  const areaNames = Object.fromEntries(d.areas.map((a) => [a.id, a.name]));
  const pcN = ids.reduce((s, id) => s + (d.pc[id] ?? 0), 0);
  const pcUnits = ids.reduce((s, id) => s + (d.pcUnits[id] ?? 0), 0);
  const so = d.kpis.find((k) => k.source === 'so_hp');
  const soAll = so ? ids.reduce((s, id) => s + (so.actual[id] ?? 0), 0) : 0;
  const value = proms.rows.reduce((s, r) => s + r.value, 0);
  const lastNosell = extras.soLastDay > 0 ? ids.reduce((s, id) => s + (extras.nosellNames[id]?.[extras.soLastDay - 1]?.length ?? 0), 0) : null;
  const href = (t: string) => `/pc?periode=${d.period}&tab=${t}`;
  const stats: [string, string, string, Tab][] = [
    ['Jumlah PC', nf(pcN), 'promoter yang scan bulan ini', 'ranking'],
    ['Unit HP by PC', nf(pcUnits), `${nf(pcN ? pcUnits / pcN : 0, 1)} unit per PC`, 'kontribusi'],
    ['Kontribusi PC', soAll ? pct(pcUnits / soAll) : '–', `dari Sell Out All Type ${nf(soAll)}`, 'kontribusi'],
    ['Value PC', value ? fmtValue(value, 'rupiah') : '–', value ? 'harga jual HP + IoT' : 'belum ada harga', 'value'],
  ];

  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: 'pc', kpis: d.kpis }} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5">
          <Badge>{monthName(d.period)} · Time Gone {pct(d.timeGone)}</Badge>
          {lastNosell != null && <Badge tone="brown">PC nosell tgl {extras.soLastDay}: {nf(lastNosell)}</Badge>}
        </div>
        <h1 className="m-0 text-4xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[52px]">Performa PC</h1>
        <p className="m-0 text-lg text-ink2">Semua tentang promoter (PC) Sampit Big. Klik nama PC untuk halaman detailnya.</p>
      </section>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
        {stats.map(([l, v, sub, t]) => (
          <Link key={l} href={href(t)} scroll={false} className="flex flex-col gap-1 rounded-[18px] border-2 border-blue-soft bg-white/90 px-3 py-3 text-ink no-underline hover:text-ink sm:rounded-[22px] sm:px-5 sm:py-4">
            <span className="text-[13px] font-extrabold text-blue-dark sm:text-base">{l}</span>
            <span className="text-[22px] font-extrabold leading-none sm:text-[32px]">{v}</span>
            <span className="text-[11px] leading-snug text-ink2 sm:text-[13px]">{sub}</span>
          </Link>
        ))}
      </div>

      <Tabs active={tab} items={TABS.map((t) => ({ key: t.key, label: t.label, href: href(t.key) }))} />

      {tab === 'ranking' && <PromoterRanking data={proms} areaNames={areaNames} showArea period={d.period} timeGone={d.timeGone} />}
      {tab === 'coverage' && <PcCoverage d={d} />}
      {tab === 'value' && (
        <PcValueCoverage period={d.period} hasValue={proms.rows.some((r) => r.value > 0)}
          pcs={proms.rows.map((r) => ({ areaId: r.areaId, name: r.name, value: r.value, units: r.hp }))}
          areas={d.areas.map((a) => ({ id: a.id, name: a.name, sub: `${a.salesName || '–'} · ${a.trainerName || '–'}`, areaIds: [a.id], href: `/area?periode=${d.period}&area=${a.id}` }))}
          trainers={d.trainers.filter((t) => t.areaIds.length).map((t) => ({ id: t.id, name: t.name, sub: t.areaIds.map((x) => d.areas.find((a) => a.id === x)?.name).join(', '), areaIds: t.areaIds, href: t.nonTrainer ? undefined : `/trainer/${t.id}?periode=${d.period}` }))} />
      )}
      {tab === 'nosell' && <PcNosell period={d.period} areas={d.areas.map((a) => ({ id: a.id, name: a.name, salesName: a.salesName }))} pc={d.pc} names={extras.nosellNames} days={extras.soLastDay} />}
      {tab === 'kontribusi' && <PcContribution d={d} />}
      <div className="no-print flex justify-end"><PrintButton /></div>
    </PageShell>
  );
}
