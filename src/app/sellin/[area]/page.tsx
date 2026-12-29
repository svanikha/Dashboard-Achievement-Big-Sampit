import { notFound } from 'next/navigation';
import { requireViewer } from '@/lib/viewer';
import { PrintButton } from '@/components/ExportButton';
import { SellInDaily, SellInMonthly, SellInTable, StoreMovers } from '@/components/SellIn';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { Badge, Chip, Empty, Info, Panel } from '@/components/ui';
import { cachedDashboard as loadDashboard, cachedSellIn } from '@/lib/cached';
import { fmtValue, monthShort, nf } from '@/lib/format';
import { compareModels, modelType } from '@/lib/parse';
import { groupSellIn, growth, sellInView } from '@/lib/sellin';
import { isConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Riwayat Sell In satu area: 3 bulan terakhir sampai hari ini, per tipe dan per toko, naik/turun pada tanggal yang sama. */
export default async function SellInAreaPage({ params, searchParams }: { params: Promise<{ area: string }>; searchParams: Promise<{ periode?: string }> }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  const [{ area }, sp] = await Promise.all([params, searchParams]);
  await requireViewer(`/sellin/${area}`);
  const d = await loadDashboard(sp.periode);
  const a = d.areas.find((x) => x.id === area);
  if (!a) notFound();
  const k = d.kpis.find((x) => /^sell\s*in/i.test(x.name));
  const lines = await cachedSellIn([a.id]);
  const v = sellInView(lines);
  const q = `?periode=${d.period}`;

  const head = (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2.5">
        <Badge>Sell In · {a.name}</Badge>
        {v && <Badge tone="brown">D vs D: 1–{v.n} {monthShort(v.cur)} vs 1–{v.n} {monthShort(v.prev)}</Badge>}
      </div>
      <h1 className="m-0 text-4xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[52px]">Sell In {a.name}</h1>
      <p className="m-0 text-lg text-ink2">Sales {a.salesName || '–'}{a.trainerName ? ` · Trainer ${a.trainerName}` : ''}. Riwayat 3 bulan terakhir sampai hari ini, per tipe dan per toko.</p>
      <div className="no-print flex flex-wrap gap-2">
        {k && <Chip href={`/kpi/${k.code}${q}`} active={false}>‹ Semua area</Chip>}
        {d.areas.map((x) => <Chip key={x.id} href={`/sellin/${x.id}${q}`} active={x.id === a.id}>{x.name}</Chip>)}
      </div>
    </section>
  );

  if (!v) {
    return (
      <PageShell>
        <SiteHeader period={d.period} periods={d.periods} nav={{ active: k ? `kpi:${k.code}` : 'home', kpis: d.kpis }} />
        {head}
        <Panel><Empty>Belum ada riwayat Sell In untuk area ini. Upload ulang file Sell In (Sales order details) di Admin → Upload.</Empty></Panel>
      </PageShell>
    );
  }

  const types = groupSellIn(lines, v, (l) => modelType(l.model)).sort((x, y) => compareModels(x.key, y.key));
  const variants = groupSellIn(lines, v, (l) => `${modelType(l.model)} ${l.model.match(/\d+\s*\+\s*\d+\s*(TB)?/i)?.[0].replace(/\s+/g, '') ?? ''}`.trim());
  const stores = groupSellIn(lines, v, (l) => l.store);
  const storesNow = stores.filter((s) => s.curN[1] > 0).length, storesPrev = stores.filter((s) => s.prevN[1] > 0).length;
  const gv = growth(v.curN[1], v.prevN[1]), gu = growth(v.curN[0], v.prevN[0]);
  const stat = (l: string, val: string, sub?: string, tone = 'text-ink') => (
    <div className="flex flex-col gap-0.5"><span className="text-xs font-bold text-muted">{l}</span><span className={`text-xl font-extrabold sm:text-2xl ${tone}`}>{val}</span>{sub && <span className="text-xs text-ink2">{sub}</span>}</div>
  );
  const arrow = (x: number | null) => (x == null ? '–' : `${x >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(x * 100))}%`);
  const common = { months: v.months, cur: v.cur, prev: v.prev, n: v.n, lastDay: v.lastDay };

  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: k ? `kpi:${k.code}` : 'home', kpis: d.kpis }} />
      {head}

      <Panel id="sellin-area-summary" ears={false}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {stat(`Value s/d ${v.lastDay} ${monthShort(v.cur)}`, fmtValue(v.totals[v.cur][1], 'rupiah'))}
          {stat('Unit HP', nf(v.totals[v.cur][0]))}
          {stat('Value vs bln lalu', arrow(gv), `1–${v.n} ${monthShort(v.prev)}: ${fmtValue(v.prevN[1], 'rupiah')}`, gv != null && gv < 0 ? 'text-[#D64545]' : 'text-blue-dark')}
          {stat('Unit vs bln lalu', arrow(gu), `1–${v.n} ${monthShort(v.prev)}: ${nf(v.prevN[0])} unit`, gu != null && gu < 0 ? 'text-[#D64545]' : 'text-blue-dark')}
          {stat('Toko order', `${storesNow} toko`, `1–${v.n} ${monthShort(v.prev)}: ${storesPrev} toko`)}
        </div>
      </Panel>

      <div className="flex flex-wrap items-start gap-6">
        <SellInDaily id="sellin-area-daily" label={a.name} daily={v.daily} prevDaily={v.prevDaily} {...common} />
        <SellInMonthly id="sellin-area-monthly" label={a.name} totals={v.totals} {...common} />
      </div>

      <StoreMovers id="sellin-area-movers" rows={stores} cur={v.cur} prev={v.prev} n={v.n} />
      <SellInTable id="sellin-area-type" title="Riwayat per Tipe" head="Tipe" rows={types} {...common} sortable />
      <SellInTable id="sellin-area-variant" title="Riwayat per Varian (RAM/memori)" head="Varian" rows={variants} {...common} sortable limit={10} what="varian" />
      <SellInTable id="sellin-area-store" title="Riwayat per Toko" head="Toko" rows={stores} {...common} sortable limit={15} what="toko"
        note="Baru = belum order di tanggal yang sama bulan lalu. Belum order = bulan lalu order, bulan ini belum." />

      <Info label="Cara hitung">Unit HP seri A, Reno dan Find dari file Sell In (Sales order), tanpa unit DEMO, IoT, aksesoris dan order yang dibatalkan. Value = Billing Piece Price × jumlah unit, tanggal = Ordering Time. Naik/Turun membandingkan tanggal yang sama: 1–{v.n} {monthShort(v.cur)} vs 1–{v.n} {monthShort(v.prev)}.</Info>
      <div className="no-print flex justify-end"><PrintButton /></div>
    </PageShell>
  );
}
