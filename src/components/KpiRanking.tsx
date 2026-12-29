import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { EstBadge, Info, Panel, PanelTitle } from '@/components/ui';
import { fmtValue, nf, pct, rankColor } from '@/lib/format';
import { kpiRanking, kpiSummary, overallRanking } from '@/lib/rankings';
import { isPoKpi, kpiHref } from '@/lib/nav';
import type { Dashboard } from '@/lib/types';

/** Total PC dari beberapa area. */
const pcOf = (d: Dashboard, areaIds: string[]) => areaIds.reduce((s, id) => s + (d.pc[id] ?? 0), 0);

function AchCell({ ach, i, n, tg }: { ach: number | null; i: number; n: number; tg: number }) {
  if (ach == null) return <td className="text-center text-xs text-muted">Target belum diisi</td>;
  const c = rankColor(i, n);
  return (
    <td className="text-center font-extrabold" style={{ background: c.bg, color: c.fg }}>
      {pct(ach)}{ach < tg && <span className="ml-1 text-[10px]" title="Di bawah Time Gone" style={{ color: c.fg === '#FFFFFF' ? '#F3DDBE' : '#7B5B4A' }}>▼</span>}
    </td>
  );
}

export function KpiTables({ d, kpiId }: { d: Dashboard; kpiId: string }) {
  const kpi = d.kpis.find((k) => k.id === kpiId)!;
  const r = kpiRanking(d, kpi);
  const ranked = r.sales.filter((x) => x.rank != null).length;
  const tranked = r.trainers.filter((x) => x.rank != null).length;
  const fv = (n: number) => fmtValue(n, kpi.unit);
  return (
    <div className="flex flex-wrap items-start gap-6">
      <Panel id="sales-ranking" className="flex-[999_1_640px]">
        <PanelTitle title="Sales Ranking" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">{kpi.name} · Time Gone {pct(d.timeGone)}</span><ExportButton target="sales-ranking" filename={`sales-ranking-${kpi.code}-${d.period}`} /></span>} />
        <div className="overflow-x-auto">
          <table className="t sm:min-w-[720px]">
            <thead><tr>
              <th className="w-[6%] text-center">Rank</th><th className="text-left">Region</th><th className="mh text-left">Sales</th>
              <th className="mh num" title="Jumlah promoter yang men-scan bulan ini">PC</th>
              <th className="mh num">Target</th><th className="mh num">Aktual</th><th className="text-center">Ach %</th>
              <th className="mh num !text-brown">Est. Aktual</th><th className="text-center !text-brown">Est. Ach %</th>
            </tr></thead>
            <tbody>
              {r.sales.map((s, i) => (
                <tr key={s.areaId}>
                  <td className="text-center font-extrabold text-blue-dark">{s.rank ?? '–'}</td>
                  <td className="font-bold"><Link href={`/area?periode=${d.period}&area=${s.areaId}`} className="text-ink no-underline">{s.area}</Link>
                    <span className="ms block text-[11px] font-medium text-muted">{s.sales}</span>
                    <span className="ms block text-[11px] font-medium text-ink2">{fv(s.actual)} / {s.target ? fv(s.target) : '–'} · PC {d.pc[s.areaId] ?? '–'}</span></td>
                  <td className="mh"><Link href={`/area?periode=${d.period}&area=${s.areaId}`} className="font-medium no-underline">{s.sales}</Link></td>
                  <td className="mh num">{d.pc[s.areaId] ?? '–'}</td>
                  <td className="mh num">{s.target ? fv(s.target) : '–'}</td>
                  <td className="mh num">{fv(s.actual)}</td>
                  <AchCell ach={s.ach} i={i} n={ranked} tg={d.timeGone} />
                  <td className="mh num text-muted">{fv(s.estActual)}</td>
                  <td className="text-center"><EstBadge est={s.est} prefix="" /></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr>
              <td /><td className="font-extrabold">SAMPIT BIG<span className="ms block text-[11px] font-medium">{fv(r.total.actual)} / {fv(r.total.target)}</span></td><td className="mh" />
              <td className="mh num">{pcOf(d, d.areas.map((a) => a.id)) || '–'}</td>
              <td className="mh num">{fv(r.total.target)}</td><td className="mh num">{fv(r.total.actual)}</td>
              <td className="text-center font-extrabold">{pct(r.total.ach)}</td>
              <td className="mh num">{fv(r.total.estActual)}</td><td className="text-center font-extrabold">{pct(r.total.est)}</td>
            </tr></tfoot>
          </table>
        </div>
        <EstNote tg={d.timeGone} />
      </Panel>

      <Panel id="trainer-ranking" className="flex-[1_1_400px]">
        <PanelTitle title="Trainer Ranking" right={<ExportButton target="trainer-ranking" filename={`trainer-ranking-${kpi.code}-${d.period}`} />} />
        <div className="flex flex-col gap-3">
          {r.trainers.map((t) => (
            <Link key={t.id} href={`/trainer/${t.id}?periode=${d.period}`} className="flex items-center gap-3.5 rounded-[18px] border border-line2 bg-tint px-4 py-3.5 text-ink no-underline hover:text-ink">
              <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-lg font-extrabold text-white" style={{ background: t.nonTrainer ? '#6B7385' : '#2F63D1' }}>{t.rank ?? '–'}</div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className={`text-base font-extrabold ${t.nonTrainer ? 'text-grey' : 'text-blue-dark'}`}>{t.name}</div>
                <div className="text-xs text-muted">{t.areaNames.join(', ')}</div>
                <div className="text-xs text-ink2">Target {t.target ? fv(t.target) : '–'} · Aktual {fv(t.actual)} · Est {fv(t.estActual)} · PC {pcOf(d, d.trainers.find((x) => x.id === t.id)?.areaIds ?? []) || '–'}</div>
              </div>
              <div className="flex flex-col items-end gap-1 text-right">
                <span className="text-[26px] font-extrabold leading-none">{pct(t.ach, 1)}</span>
                <EstBadge est={t.est} />
              </div>
            </Link>
          ))}
          {tranked === 0 && <p className="m-0 text-xs text-muted">Target belum diisi untuk KPI ini.</p>}
        </div>
        <Info>Target trainer = jumlah target area yang dipegang. Non-Trainer tampil abu-abu. Klik nama trainer untuk halaman trainer.</Info>
      </Panel>
    </div>
  );
}

export function OverallTables({ d, show = 'both' }: { d: Dashboard; show?: 'both' | 'sales' | 'trainer' }) {
  const o = overallRanking(d);
  const ranked = o.sales.filter((x) => x.rank != null).length;
  const short = (n: string) => n.replace('Sell Out', 'SO').replace('All Type', 'All').replace('Sell In', 'SI');
  const weights = d.kpis.map((k) => k.weight);
  const equal = weights.every((w) => w === weights[0]);
  return (
    <div className="flex flex-wrap items-start gap-6">
      {show !== 'trainer' && <Panel id="overall-sales" className="flex-[999_1_640px]">
        <PanelTitle title="Overall Ranking Sales" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Skor gabungan {d.kpis.length} KPI · {equal ? 'bobot sama' : 'berbobot'}</span><ExportButton target="overall-sales" filename={`overall-sales-${d.period}`} /></span>} />
        <div className="overflow-x-auto">
          <table className="t sm:min-w-[720px]">
            <thead><tr>
              <th className="text-center">Rank</th><th className="text-left">Region</th><th className="mh text-left">Sales</th>
              {d.kpis.map((k) => <th key={k.id} className="mh text-center">{short(k.name)}</th>)}
              <th className="text-center">Skor</th><th className="text-center !text-brown">Est. Skor</th>
            </tr></thead>
            <tbody>
              {o.sales.map((s, i) => (
                <tr key={s.id}>
                  <td className="text-center font-extrabold text-blue-dark">{s.rank ?? '–'}</td>
                  <td className="font-bold"><Link href={`/area?periode=${d.period}&area=${s.areaId}`} className="text-ink no-underline">{s.sub}</Link>
                    <span className="ms block text-[11px] font-medium text-muted">{s.name}</span>
                    <span className="ms block text-[11px] font-medium text-ink2">{d.kpis.map((k, j) => `${short(k.name)} ${pct(s.achs[j])}`).join(' · ')}</span></td>
                  <td className="mh">{s.name}</td>
                  {s.achs.map((a, j) => <td key={j} className="mh text-center">{pct(a)}</td>)}
                  <AchCell ach={s.ach} i={i} n={ranked} tg={0} />
                  <td className="text-center"><EstBadge est={s.est} prefix="" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Info>Skor = rata-rata berbobot Ach tiap KPI ({equal ? 'bobot sama' : 'berbobot'}), maks {nf((d.settings.score_cap || 1.5) * 100)}% per KPI. Est. Skor memakai Est. Ach. Klik nama area untuk halaman sales.</Info>
      </Panel>}
      {show !== 'sales' && <Panel id="overall-trainer" className="flex-[1_1_400px]">
        <PanelTitle title="Overall Trainer" right={<ExportButton target="overall-trainer" filename={`overall-trainer-${d.period}`} />} />
        <div className="flex flex-col gap-3">
          {o.trainers.map((t) => (
            <Link key={t.id} href={`/trainer/${t.id}?periode=${d.period}`} className="flex items-center gap-3.5 rounded-[18px] border border-line2 bg-tint px-4 py-3.5 text-ink no-underline hover:text-ink">
              <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-lg font-extrabold text-white" style={{ background: t.nonTrainer ? '#6B7385' : '#2F63D1' }}>{t.rank ?? '–'}</div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className={`text-base font-extrabold ${t.nonTrainer ? 'text-grey' : 'text-blue-dark'}`}>{t.name}</div>
                <div className="text-xs text-muted">{t.sub}</div>
                <div className="text-xs text-ink2">{d.kpis.map((k, j) => `${short(k.name)} ${pct(t.achs[j])}`).join(' · ')}</div>
              </div>
              <div className="flex flex-col items-end gap-1 text-right">
                <span className="text-[26px] font-extrabold leading-none">{pct(t.ach)}</span>
                <EstBadge est={t.est} />
              </div>
            </Link>
          ))}
        </div>
      </Panel>}
    </div>
  );
}

/** Keterangan warna dan rumus Est. Ach (disembunyikan di balik ⓘ). */
export function EstNote({ tg }: { tg: number }) {
  return (
    <Info>
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span><b className="text-blue-dark">Est. Ach</b> = Aktual ÷ Time Gone ({pct(tg)}) ÷ Target, proyeksi akhir bulan dengan laju yang sama.</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-blue" />Est ≥ 100%</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-brown" />Est &lt; 100%</span>
        <span className="inline-flex items-center gap-1.5"><span className="text-brown">▼</span>Ach di bawah Time Gone</span>
      </span>
    </Info>
  );
}

/** Kartu achievement per KPI. Di Ringkasan tiap kartu membuka halaman detail KPI-nya. */
export type RenoCard = { title: string; sub: string; qty: number; target: number; timeGone: number };

/** Di Ringkasan kartu PO diganti kartu Sell Out produk (program area, mis. Reno17 23–31 Des) bila `reno` diisi. */
export function KpiCards({ d, areaIds, link = true, active, reno }: { d: Dashboard; areaIds?: string[]; link?: boolean; active?: string; reno?: RenoCard }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-4">
      {d.kpis.map((k0) => {
        const swap = reno && isPoKpi(k0);
        const k = swap ? { ...k0, name: reno.title, unit: 'unit' as const } : k0;
        const tgPct = Math.round((swap ? reno.timeGone : d.timeGone) * 100);
        const s = swap
          ? (() => { const a = reno.target ? reno.qty / reno.target : null; return { actual: reno.qty, target: reno.target, ach: a, est: a != null && reno.timeGone > 0 ? a / reno.timeGone : null }; })()
          : kpiSummary(d, k0, areaIds);
        const on = active === k.code;
        const cls = `flex min-w-0 flex-[1_1_240px] flex-col gap-1.5 rounded-[18px] bg-white/90 px-3 py-3 sm:gap-2.5 sm:rounded-[22px] sm:px-5 sm:py-4 text-ink no-underline ${on ? 'border-[3px] border-blue-dark' : 'border-2 border-blue-soft'}`;
        const inner = (
          <>
            <div className="flex flex-wrap items-center justify-between gap-1 sm:gap-2">
              <span className="text-[13px] font-extrabold leading-tight text-blue-dark sm:text-base">{k.name}</span>
              <EstBadge est={s.est} />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[28px] font-extrabold leading-none sm:text-[40px]">{s.target ? pct(s.ach) : '–'}</span>
              <span className="mh text-[13px] text-muted">achievement</span>
            </div>
            <div className="relative h-2.5 rounded bg-line" aria-hidden="true">
              <div className="absolute inset-y-0 left-0 rounded bg-blue" style={{ width: `${Math.min(100, (s.ach ?? 0) * 100)}%` }} />
              <div className="absolute -inset-y-1 w-0.5 bg-brown" style={{ left: `${tgPct}%` }} />
            </div>
            <div className="text-[11px] leading-snug text-ink2 sm:text-[13px]">Aktual <b>{fmtValue(s.actual, k.unit)}</b> dari target <b>{s.target ? fmtValue(s.target, k.unit) : 'belum diisi'}</b>{swap && <> · {reno.sub}</>}</div>
            {link && <div className="mt-auto text-[11px] font-extrabold text-blue sm:text-xs">Lihat detail →</div>}
          </>
        );
        return link ? (
          <Link key={k.id} href={swap ? `/reno17?periode=${d.period}&tab=sellout` : kpiHref(k, d.period)} className={`${cls} transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:text-ink hover:shadow-[0_6px_18px_rgba(47,99,209,0.15)]`}>{inner}</Link>
        ) : <div key={k.id} className={cls}>{inner}</div>;
      })}
    </div>
  );
}
