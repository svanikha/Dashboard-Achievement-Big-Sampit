import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExportButton, PrintButton } from '@/components/ExportButton';
import { PromoterCalendar } from '@/components/PromoterCalendar';
import { PromoterMonthly } from '@/components/PromoterMonthly';
import { PageShell, SetupNeeded, SiteHeader } from '@/components/SiteHeader';
import { Badge, Info, Panel, PanelTitle } from '@/components/ui';
import { cachedDashboard as loadDashboard, cachedHeroes, cachedPromoterDetail as loadPromoterDetail } from '@/lib/cached';
import { fmtDay, HEROES, heroWinners } from '@/lib/heroes';
import { compareModels } from '@/lib/parse';
import type { PromoterModel } from '@/lib/data';
import { estActual } from '@/lib/calc';
import { isConfigured } from '@/lib/db';
import { monthName, monthShort, nf, pct, fmtValue } from '@/lib/format';
import { requireViewer } from '@/lib/viewer';

export const dynamic = 'force-dynamic';

const PALETTE: Record<'HP' | 'IoT', { bg: string; fg: string }[]> = {
  HP: [{ bg: '#1F4FB8', fg: '#fff' }, { bg: '#6E96E8', fg: '#0F1F44' }, { bg: '#BFD2F7', fg: '#1E2A44' }, { bg: '#93B3F0', fg: '#1E2A44' }],
  IoT: [{ bg: '#6A4B3B', fg: '#fff' }, { bg: '#B08A72', fg: '#1E2A44' }, { bg: '#E5D3C6', fg: '#1E2A44' }, { bg: '#CDB4A3', fg: '#1E2A44' }],
};


type SeriesQty = { name: string; color: { bg: string; fg: string }; qty: number };
const pctOf = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0);

function SeriesBar({ list, total }: { list: SeriesQty[]; total: number }) {
  return (
    <div className="flex h-10 w-full overflow-hidden rounded-xl bg-line">
      {list.filter((s) => s.qty > 0).map((s) => (
        <div key={s.name} className="flex items-center justify-center text-xs font-bold" style={{ width: `${(s.qty / total) * 100}%`, background: s.color.bg, color: s.color.fg }}>
          {pctOf(s.qty, total) >= 8 ? `${pctOf(s.qty, total)}%` : ''}
        </div>
      ))}
    </div>
  );
}

/** Value satu tipe: harga per unit dari file, sisa unit memakai harga daftar; null bila ada unit tanpa harga sama sekali. */
const modelValue = (m: PromoterModel) => m.value + (m.qty > m.priced ? (m.price ? m.price * (m.qty - m.priced) : NaN) : 0);

function ModelTable({ list, total, cat, showValue }: { list: PromoterModel[]; total: number; cat: 'HP' | 'IoT'; showValue: boolean }) {
  const value = list.reduce((s, m) => s + (Number.isNaN(modelValue(m)) ? m.value : modelValue(m)), 0);
  const rp = (n: number) => fmtValue(n, 'rupiah');
  return (
    <table className="t compact">
      <thead><tr><th className="text-left">Tipe {cat}</th><th className="mh text-left">Seri</th><th className="num">Unit</th><th className="num">Porsi</th>{showValue && <th className="num !text-blue-dark">Value</th>}</tr></thead>
      <tbody>
        {list.length === 0 && <tr><td colSpan={showValue ? 5 : 4} className="text-center text-muted">Belum ada penjualan {cat}</td></tr>}
        {list.map((m) => (
          <tr key={m.model}><td className="font-bold">{m.model}<span className="ms block text-[11px] font-medium text-muted">{m.series}</span></td><td className="mh text-ink2">{m.series}</td><td className="num font-extrabold">{nf(m.qty)}</td><td className="num text-muted">{pctOf(m.qty, total)}%</td>
            {showValue && <td className="num whitespace-nowrap font-bold text-blue-dark">{!Number.isNaN(modelValue(m)) ? rp(modelValue(m)) : <span className="text-[11px] font-medium text-muted">belum ada harga</span>}</td>}</tr>
        ))}
      </tbody>
      {list.length > 0 && <tfoot><tr><td>Total {cat}</td><td className="mh" /><td className="num">{nf(total)}</td><td className="num">100%</td>{showValue && <td className="num whitespace-nowrap">{rp(value)}</td>}</tr></tfoot>}
    </table>
  );
}

type SP = Promise<{ nama?: string; periode?: string }>;

export default async function PromoterPage({ searchParams }: { searchParams: SP }) {
  if (!isConfigured()) return <SetupNeeded reason="env" />;
  const sp = await searchParams;
  const name = (sp.nama ?? '').trim();
  if (!name) notFound();
  await requireViewer(`/promoter?nama=${encodeURIComponent(name)}`);
  const d = await loadDashboard(sp.periode);
  const [p, heroes] = await Promise.all([loadPromoterDetail(name, d.period), cachedHeroes()]);
  const product = HEROES.name.replace(/\s*Heroes$/, '');
  const key = name.toUpperCase();
  const hero = heroWinners(heroes.rows).find((r) => r.name.toUpperCase() === key) ?? null;
  const shortRange = `${fmtDay(HEROES.start).replace(/\s\d{4}$/, '')} – ${fmtDay(HEROES.end)}`;
  const areaNames = Object.fromEntries(d.areas.map((a) => [a.id, a.name]));

  const hp = p.models.filter((m) => m.category === 'HP').reduce((s, m) => s + m.qty, 0);
  const iot = p.models.filter((m) => m.category === 'IoT').reduce((s, m) => s + m.qty, 0);
  const days = p.daily.slice(0, p.lastDay);
  const sellDays = days.filter((v) => v[0] + v[1] > 0).length;
  const nosell = p.lastDay - sellDays;
  let longest = 0, run = 0, longestEnd = 0;
  days.forEach((v, i) => { if (v[0] + v[1] === 0) { run++; if (run > longest) { longest = run; longestEnd = i + 1; } } else run = 0; });
  const curRun = run;
  const est = (n: number) => nf(Math.round(estActual(n, d.timeGone)));
  const showValue = p.models.some((m) => m.price != null || m.priced > 0);
  const value = p.models.reduce((s, m) => s + (Number.isNaN(modelValue(m)) ? m.value : modelValue(m)), 0);
  const noPrice = p.models.filter((m) => Number.isNaN(modelValue(m))).reduce((s, m) => s + m.qty - m.priced, 0);
  const ongoing = d.timeGone < 1;

  const bySeries = (cat: 'HP' | 'IoT') => p.series.filter((s) => s.category === cat)
    .map((s, i) => ({ name: s.name, color: PALETTE[cat][i % 4], qty: p.models.filter((m) => m.series === s.name).reduce((a, m) => a + m.qty, 0) }));
  const hpS = bySeries('HP'), iotS = bySeries('IoT');
  const all = [...hpS, ...iotS].filter((s) => s.qty > 0);
  return (
    <PageShell>
      <SiteHeader period={d.period} periods={d.periods} nav={{ active: 'pc', kpis: d.kpis }} links={[{ href: `/area?periode=${d.period}${p.areaIds[0] ? `&area=${p.areaIds[0]}` : ''}`, label: '← Halaman Sales' }]} />
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2.5">
          <Badge>Promoter (PC) · {monthName(d.period)}</Badge>
          {p.lastDay > 0 && <Badge tone="brown">Data s/d {p.lastDay} {monthShort(d.period)}</Badge>}
          {ongoing && <Badge>Time Gone {pct(d.timeGone)}</Badge>}
        </div>
        <h1 className="m-0 text-3xl font-extrabold leading-[1.05] tracking-tight text-blue-dark sm:text-[48px]">{p.name}</h1>
        <p className="m-0 text-base text-ink2 sm:text-lg">
          {p.areaIds.length ? p.areaIds.map((id, i) => <span key={id}>{i > 0 && ', '}<Link href={`/area?periode=${d.period}&area=${id}`}>{areaNames[id] ?? '–'}</Link></span>) : 'Belum ada penjualan bulan ini'}
          {p.store && <> · {p.store}</>}
        </p>
      </section>

      <div className={`grid grid-cols-2 gap-2.5 sm:gap-3.5 ${showValue ? 'sm:grid-cols-5' : 'sm:grid-cols-4'}`}>
        {[
          ...(showValue ? [{ k: 'Value', v: fmtValue(value, 'rupiah'), e: ongoing ? fmtValue(Math.round(estActual(value, d.timeGone)), 'rupiah') : null, s: noPrice ? `${nf(noPrice)} unit belum punya harga` : 'HP + IoT, harga jual tertinggi (HRP)', c: 'text-blue-dark' }] : []),
          { k: 'Total HP', v: nf(hp), e: ongoing ? est(hp) : null, s: `${sellDays} hari ada jualan`, c: 'text-blue-dark' },
          { k: 'Total IoT', v: nf(iot), e: ongoing ? est(iot) : null, s: `HP + IoT ${nf(hp + iot)} unit`, c: 'text-brown' },
          { k: 'Hari nosell', v: `${nosell}`, s: `dari ${p.lastDay} hari`, c: nosell ? 'text-[#D64545]' : 'text-blue-dark' },
          { k: 'Nosell terlama', v: `${longest} hari`, s: longest ? `berturut-turut, s/d tgl ${longestEnd}${curRun ? ` · sekarang ${curRun} hari` : ''}` : 'tidak pernah nosell', c: longest ? 'text-[#D64545]' : 'text-blue-dark' },
        ].map((x) => (
          <div key={x.k} className="flex min-w-0 flex-col gap-0.5 rounded-[18px] border-2 border-blue-soft bg-white/95 px-3 py-3 sm:px-4">
            <span className="text-[13px] font-extrabold text-blue-dark">{x.k}</span>
            <span className={`text-2xl font-extrabold leading-tight sm:text-3xl ${x.c}`}>{x.v}</span>
            {'e' in x && x.e != null && <span className="text-xs font-extrabold text-brown sm:text-sm">Est. akhir bulan {x.e}</span>}
            <span className="text-[11px] leading-snug text-ink2 sm:text-xs">{x.s}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-stretch gap-6">
        <Panel id="promoter-heatmap" className="flex-[1_1_420px]">
          <PanelTitle title="Kalender penjualan" right={<ExportButton target="promoter-heatmap" filename={`kalender-${p.name}-${d.period}`} />} />
          <PromoterCalendar period={d.period} prev={p.prev} lastDay={p.lastDay} prevLastDay={p.prevLastDay} daily={p.daily} prevDaily={p.prevDaily} />
        </Panel>

        <Panel id="promoter-contrib" className="flex flex-[1_1_420px] flex-col">
          <PanelTitle title="Kontribusi seri" right={<ExportButton target="promoter-contrib" filename={`kontribusi-${p.name}-${d.period}`} />} />
          <div className="flex flex-1 flex-col justify-evenly gap-4">
            {([['HP', hpS, hp], ['IoT', iotS, iot]] as const).map(([cat, list, total]) => (
              <div key={cat} className="flex flex-col gap-2">
                <div className="text-sm font-extrabold text-ink">{cat} · {nf(total)} unit</div>
                {total ? <SeriesBar list={list} total={total} /> : <p className="m-0 text-xs text-muted">Belum ada penjualan {cat}.</p>}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink2">
                  {list.map((s) => <span key={s.name} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: s.color.bg }} />{s.name.replace(/\s*Series$/i, '')} <b>{nf(s.qty)}</b> ({pctOf(s.qty, total)}%)</span>)}
                </div>
              </div>
            ))}
            <div className="flex flex-col gap-2 border-t border-line pt-3">
              <div className="text-sm font-extrabold text-ink">Porsi semua kategori · {nf(hp + iot)} unit</div>
              {hp + iot ? <SeriesBar list={all} total={hp + iot} /> : <p className="m-0 text-xs text-muted">Belum ada penjualan.</p>}
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink2">
                {all.map((s) => <span key={s.name} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: s.color.bg }} />{s.name.replace(/\s*Series$/i, '')} {pctOf(s.qty, hp + iot)}%</span>)}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel id="promoter-types">
        <PanelTitle title="Detail per tipe" right={<ExportButton target="promoter-types" filename={`tipe-${p.name}-${d.period}`} />} />
        <div className="grid gap-4 sm:grid-cols-2">
          <ModelTable list={p.models.filter((m) => m.category === 'HP')} total={hp} cat="HP" showValue={showValue} />
          <ModelTable list={p.models.filter((m) => m.category === 'IoT')} total={iot} cat="IoT" showValue={showValue} />
        </div>
      </Panel>

      <Panel id="promoter-reno17">
        <PanelTitle title="Detail BK" right={<ExportButton target="promoter-reno17" filename={`detail-bk-${p.name}-${d.period}`} />} />
        <p className="-mt-2 mb-3 text-sm font-bold text-brown">Produk fokus (BK / Baokhuan): {product}</p>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2">
            <h3 className="m-0 text-lg font-extrabold text-blue-dark">PO & Pickup {product}</h3>
            {p.po.length === 0 ? (
              <p className="m-0 text-sm text-muted">Belum ada PO atas nama promoter ini di {monthName(d.period)}. Data terisi dari file pre-order (Booking Order) yang di-upload.</p>
            ) : p.po.map((g) => (
              <div key={g.kpi} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-2xl font-extrabold text-blue-dark">{nf(g.total)} PO</span>
                  <span className="text-sm font-bold text-ink2">{nf(g.picked)} sudah pickup ({pctOf(g.picked, g.total)}%) · {nf(g.total - g.picked)} belum</span>
                </div>
                <table className="t compact">
                  <thead><tr><th className="text-left">Tipe</th><th className="num">PO</th><th className="num">Pickup</th><th className="num">Belum</th><th className="num">% Pickup</th></tr></thead>
                  <tbody>{g.models.map((m) => <tr key={m.model}><td className="font-bold">{m.model}</td><td className="num font-extrabold">{nf(m.qty)}</td><td className="num">{nf(m.picked)}</td><td className="num">{nf(m.qty - m.picked)}</td><td className="num text-muted">{pctOf(m.picked, m.qty)}%</td></tr>)}</tbody>
                  <tfoot><tr><td>Total</td><td className="num">{nf(g.total)}</td><td className="num">{nf(g.picked)}</td><td className="num">{nf(g.total - g.picked)}</td><td className="num">{pctOf(g.picked, g.total)}%</td></tr></tfoot>
                </table>
              </div>
            ))}
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <h3 className="m-0 text-lg font-extrabold text-blue-dark">Sell Out {product} <span className="text-sm font-bold text-brown">{shortRange}</span></h3>
            {!hero ? (
              <p className="m-0 text-sm text-muted">Belum ada penjualan {product} oleh promoter ini sejak {fmtDay(HEROES.start)}.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-2xl font-extrabold text-blue-dark">{nf(hero.units)} unit</span>
                  <span className="text-sm font-bold text-ink2">
                    {hero.target ? `target ${nf(hero.target)} · ${pct(hero.pct)}` : 'target PC belum diisi'}
                    {hero.unitRank ? ` · rank Top Unit ${hero.unitRank}` : ''}{hero.pctRank ? ` · rank Top % ${hero.pctRank}` : ''}
                  </span>
                  {hero.reward > 0 && <span className="rounded-full bg-blue px-2.5 py-0.5 text-xs font-extrabold text-white">Rp {nf(hero.reward)}</span>}
                </div>
                <table className="t compact">
                  <thead><tr><th className="text-left">Tipe</th><th className="num">Unit</th><th className="num">Porsi</th></tr></thead>
                  <tbody>{Object.entries(hero.models).sort((x, y) => compareModels(x[0], y[0])).map(([m, q]) => <tr key={m}><td className="font-bold">{m}</td><td className="num font-extrabold">{nf(q)}</td><td className="num text-muted">{pctOf(q, hero.units)}%</td></tr>)}</tbody>
                  <tfoot><tr><td>Total</td><td className="num">{nf(hero.units)}</td><td className="num">100%</td></tr></tfoot>
                </table>
                {hero.units < HEROES.minUnits && <p className="m-0 text-xs font-semibold text-brown">Belum mencapai minimal {HEROES.minUnits} unit untuk Top 1–30.</p>}
              </>
            )}
          </div>
        </div>
        <Info>PO yang dibatalkan tidak dihitung; pickup = PO yang sudah punya tanggal Pickup Time. Sell out = unit {product} (semua varian) yang di-scan promoter ini dalam periode {HEROES.name} {fmtDay(HEROES.start)} – {fmtDay(HEROES.end)}{heroes.lastDate ? `, data s/d ${fmtDay(heroes.lastDate)}` : ''}; unit demo dan scan sistem otomatis tidak dihitung.</Info>
      </Panel>

      <Panel id="promoter-monthly">
        <PanelTitle title={`Penjualan bulanan ${d.period.slice(0, 4)}`} right={<ExportButton target="promoter-monthly" filename={`bulanan-${p.name}-${d.period.slice(0, 4)}`} />} />
        <PromoterMonthly data={p.monthly} selected={d.period} />
      </Panel>
      <div className="no-print flex justify-end"><PrintButton /></div>
    </PageShell>
  );
}
