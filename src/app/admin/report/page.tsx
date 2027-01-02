import Link from 'next/link';
import type { ReactNode } from 'react';
import { ExportButton } from '@/components/ExportButton';
import { Info } from '@/components/ui';
import { estActual, sumAreas } from '@/lib/calc';
import { cachedDashboard, cachedDashboardRaw, cachedHomeExtras, cachedPcProduct, cachedProductAreaQty, cachedPromoters, cachedAreaDay } from '@/lib/cached';
import { isValidPeriod } from '@/lib/data';
import { fmtValue, monthName, nf, pct } from '@/lib/format';
import { HEROES } from '@/lib/heroes';
import { isPoKpi, productOf } from '@/lib/nav';
import { tgOf } from '@/lib/rankings';
import { VALUE_TIERS, valueTier } from '@/lib/valueTiers';
import type { KpiData } from '@/lib/types';

export const dynamic = 'force-dynamic';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/* ---------- Tampilan kartu laporan (lebar tetap, rapi saat jadi PNG) ---------- */

// Tema Tahun Kambing Api 2027: awan krem/emas muda, ornamen dari lembar aset Nikha (public/report).
const BG = 'radial-gradient(70% 30% at 85% 0%, rgba(255,214,120,.45), transparent 70%), linear-gradient(180deg, #FFF9EA 0%, #FFF3D6 55%, #FCE8BC 100%)';
/* eslint-disable @next/next/no-img-element */
const Orn = ({ src, h, className = '' }: { src: string; h: number; className?: string }) => <img src={`/report/${src}.png`} alt="" style={{ height: h }} className={`pointer-events-none select-none ${className}`} />;

function Card({ id, kicker, title, sub, children, foot, width }: { id: string; kicker: string; title: string; sub: string; children: ReactNode; foot: string; width: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto pb-1">
      <div id={id} style={{ width, background: BG }} className="relative overflow-hidden rounded-2xl border-2 border-[#EFC46A] text-[13px] text-ink">
        <Orn src="cloud2" h={70} className="absolute left-[38%] top-2 opacity-40" />
        <div className="relative flex items-center gap-4 px-6 pb-2 pt-4">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C2740A]">{kicker}</div>
            <div className="text-[26px] font-extrabold leading-tight text-[#7A3300]">{title}</div>
            <div className="text-[13px] font-semibold text-[#8A5A1A]">{sub}</div>
          </div>
          <Orn src="sparkle" h={34} className="-mr-2 self-start" />
          <Orn src="y2027" h={62} />
          <Orn src="tagline" h={74} />
          <Orn src="ollie" h={124} className="-mb-2" />
        </div>
        <div className="relative px-4 pb-2">{children}</div>
        <div className="relative flex items-end justify-between gap-3 px-6 pb-2">
          <div className="pb-1 text-[11px] font-semibold text-[#8A5A1A]">{foot}</div>
          <div className="flex items-end gap-1"><Orn src="cloud3" h={30} /><Orn src="cloud1" h={38} /><Orn src="cloud2" h={34} /></div>
        </div>
      </div>
      </div>
      <div className="no-print flex justify-start"><ExportButton target={id} filename={id} /></div>
    </div>
  );
}

function Sec({ n, title, children, note, className = '' }: { n: string; title: string; children: ReactNode; note?: ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col overflow-hidden rounded-xl border border-[#EDC46B] bg-white shadow-[0_4px_14px_rgba(190,120,20,.18)] ${className}`}>
      <h3 className="m-0 bg-gradient-to-r from-[#FAD46A] via-[#F4B640] to-[#EC9A26] px-3 py-2 text-center text-[13px] font-extrabold uppercase tracking-wide text-[#4A1800]">{n}. {title}</h3>
      <div className="flex flex-1 flex-col [&>table]:h-full">{children}</div>
      {note && <p className="m-0 border-t border-[#F5E3B8] bg-[#FFFBF0] px-3 py-1.5 text-[11px] leading-snug text-muted">{note}</p>}
    </section>
  );
}

type Col = { h: string; left?: boolean };
function T({ cols, rows, total }: { cols: Col[]; rows: ReactNode[][]; total?: ReactNode[] }) {
  return (
    <table className="w-full border-collapse text-[12.5px]">
      <thead><tr className="bg-[#FFF3D1]">{cols.map((c, i) => <th key={i} className={`px-2 py-1.5 font-bold text-[#8A4500] ${c.left ? 'text-left' : 'text-center'}`}>{c.h}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => <tr key={i} className="border-t border-[#F6EBD0]">{r.map((v, j) => <td key={j} className={`px-2 py-1.5 ${cols[j]?.left ? 'text-left font-bold' : 'text-center tabular-nums'}`}>{v}</td>)}</tr>)}
        {total && <tr className="border-t-2 border-[#EDC46B] bg-[#FFF3D1] font-extrabold text-[#5A2600]">{total.map((v, j) => <td key={j} className={`px-2 py-1.5 ${cols[j]?.left ? 'text-left' : 'text-center tabular-nums'}`}>{v}</td>)}</tr>}
      </tbody>
    </table>
  );
}

const red = (v: number) => <span className={v > 0 ? 'font-bold text-[#D64545]' : 'text-muted'}>{nf(v)}</span>;
const green = (v: number) => <span className={v > 0 ? 'font-bold text-[#1F9D55]' : 'text-muted'}>{nf(v)}</span>;
const p0 = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–');

/** Report PNG khusus admin: Laporan MT semua area dan report per trainer, dari data yang sudah di-upload. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sp = await searchParams;
  const d = await cachedDashboard(isValidPeriod(sp.periode) ? sp.periode : undefined);
  const raw = await cachedDashboardRaw(d.period);
  const allIds = d.areas.map((a) => a.id);
  const poKpi = raw.kpis.find(isPoKpi) ?? null;
  const product = poKpi ? productOf(poKpi) : HEROES.name.replace(/\s*Heroes$/, '');
  const [ex, proms, pcp, prodQty] = await Promise.all([
    cachedHomeExtras(d.period, null), cachedPromoters(d.period, allIds),
    poKpi ? cachedPcProduct(d.period, product, poKpi.id) : Promise.resolve(null),
    cachedProductAreaQty(d.period, product),
  ]);

  const day = ex.soLastDay || d.lastDay;
  const areaDay = await cachedAreaDay(d.period, day);
  const [yy, mm] = d.period.split('-').map(Number);
  const dateText = day ? `${HARI[new Date(yy, mm - 1, day).getDay()]}, ${day} ${monthName(d.period)}` : monthName(d.period);
  const tg = d.timeGone;
  const totalPc = allIds.reduce((s, a) => s + (d.pc[a] ?? 0), 0);
  const nosellToday = (ids: string[]) => ids.reduce((s, a) => s + (day ? ex.nosell[a]?.[day - 1] ?? 0 : 0), 0);
  const pcOf = (ids: string[]) => ids.reduce((s, a) => s + (d.pc[a] ?? 0), 0);
  const closingToday = (ids: string[]) => pcOf(ids) - nosellToday(ids);
  const pcsIn = (ids: string[]) => proms.rows.filter((r) => ids.includes(r.areaId));
  const trainers = d.trainers.filter((t) => t.areaIds.length > 0);
  type KRow = { target: number | null; actual: number; est: number; unit: string } | null;
  const kpiRow = (k: KpiData | undefined, ids: string[]): KRow => {
    if (!k) return null;
    const s = sumAreas(ids, k.target, k.actual);
    const est = estActual(s.actual, tgOf(d, k));
    return { target: s.target, actual: s.actual, est, unit: k.unit };
  };
  const soHp = d.kpis.find((k) => k.source === 'so_hp');
  const soIot = d.kpis.find((k) => k.source === 'so_iot');
  const soBk = d.kpis.find((k) => k.swap);
  const keyOf = (a: string, n: string) => `${a}|${n.trim().toUpperCase()}`;
  const bkBy = new Map((pcp?.sales ?? []).map((r) => [keyOf(r.areaId, r.name), r]));
  const foot = `Dashboard OPPO Big Sampit · data Sell Out s/d ${day || '–'} ${monthName(d.period)}`;

  /* ---------- Laporan MT semua area ---------- */
  const mtRows = trainers.map((t) => {
    const list = pcsIn(t.areaIds);
    const bk = list.map((r) => bkBy.get(keyOf(r.areaId, r.name))?.qty ?? 0);
    return {
      t, pc: pcOf(t.areaIds), closing: closingToday(t.areaIds), nosell: nosellToday(t.areaIds),
      u0: list.filter((r) => r.hp <= 0).length, u5: list.filter((r) => r.hp > 0 && r.hp < 5).length, u10: list.filter((r) => r.hp >= 5 && r.hp < 10).length,
      bk: bk.reduce((s, x) => s + x, 0), pcBk: bk.filter((x) => x > 0).length, n: list.length,
    };
  });
  /** Klasifikasi unit & sell out produk per area sales (untuk report per trainer). */
  const areaCov = (ids: string[]) => d.areas.filter((a) => ids.includes(a.id)).map((a) => {
    const list = pcsIn([a.id]);
    const bk = list.map((r) => bkBy.get(keyOf(r.areaId, r.name))?.qty ?? 0);
    return {
      a, u0: list.filter((r) => r.hp <= 0).length, u5: list.filter((r) => r.hp > 0 && r.hp < 5).length, u10: list.filter((r) => r.hp >= 5 && r.hp < 10).length,
      bk: bk.reduce((x, y) => x + y, 0), pcBk: bk.filter((x) => x > 0).length, n: list.length,
    };
  });
  const areaCell = (a: (typeof d.areas)[number]) => <span key="a">{a.name.toUpperCase()}<span className="block text-[11px] font-semibold text-muted">{a.salesName || '–'}</span></span>;
  const sum = (f: (r: (typeof mtRows)[number]) => number) => mtRows.reduce((s, r) => s + f(r), 0);
  const areaRows = [...d.areas].map((a) => {
    const list = pcsIn([a.id]);
    const units = list.reduce((s, r) => s + r.hp, 0);
    return { a, pc: d.pc[a.id] ?? 0, units, closing: closingToday([a.id]), nosell: nosellToday([a.id]) };
  });
  const dayAll = (ids: string[]) => ids.reduce((t, a) => t + (areaDay[a]?.all ?? 0), 0);
  const dayPc = (ids: string[]) => ids.reduce((t, a) => t + (areaDay[a]?.pc ?? 0), 0);
  const totUnits = areaRows.reduce((t, r) => t + r.units, 0);
  const share = (id: string) => { const all = dayAll([id]); return all ? dayPc([id]) / all : -1; };
  const byContrib = [...areaRows].sort((x, y) => share(y.a.id) - share(x.a.id) || dayPc([y.a.id]) - dayPc([x.a.id]));

  /* ---------- Report per trainer ---------- */
  const tierRows = (ids: string[]) => {
    const list = pcsIn(ids);
    const n = list.length;
    const acv = (f: (v: number, u: number) => boolean, est: boolean) => list.filter((r) => (est ? f(r.value / tg, r.hp / tg) : f(r.value, r.hp))).length;
    const rows = VALUE_TIERS.map((t) => ({ label: t.label, n, acv: acv((v, u) => valueTier(v, u) === t.tier, false), est: acv((v, u) => valueTier(v, u) === t.tier, true), warn: t.tier === 7 }));
    rows.push({ label: 'Under 10 unit', n, acv: acv((_v, u) => u < 10, false), est: acv((_v, u) => u < 10, true), warn: true });
    return rows;
  };
  const trainerTiers = trainers.map((t) => tierRows(t.areaIds));
  const allTiers = tierRows(allIds);
  const allHasValue = proms.rows.some((r) => r.value > 0);
  const periodQ = (p: string) => `/admin/report?periode=${p}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-3xl font-extrabold tracking-tight text-blue-dark">Report PNG</h1>
        <p className="m-0 text-ink2">Laporan siap kirim dari data yang sudah di-upload. Tekan <b>PNG</b> di bawah tiap laporan untuk menyimpannya sebagai gambar. Hanya admin yang bisa membuka halaman ini.</p>
        <div className="flex flex-wrap gap-2">
          {d.periods.slice(-6).map((p) => (
            <Link key={p} href={periodQ(p)} className={`inline-flex min-h-9 items-center rounded-full border-2 border-blue-line px-3 text-[13px] font-bold no-underline ${p === d.period ? 'bg-blue text-white hover:text-white' : 'bg-white text-blue-dark'}`}>{monthName(p)}</Link>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-10">
        <Card id={`report-mt-${d.period}`} width={1280} kicker="Laporan MT · Semua Area" title="OPPO Big Sampit" sub={`${dateText} · Time Gone ${day}/${new Date(yy, mm, 0).getDate()} = ${pct(tg)} · ${nf(totalPc)} PC`} foot={foot}>
          <div className="grid grid-cols-3 items-stretch gap-3">
            <div className="flex flex-col gap-3 [&>section:last-child]:grow">
              <Sec n="1" title="Rekap PC per Trainer (hari ini)" note={`Closing = PC yang menjual ≥1 unit pada ${day} ${monthName(d.period)}. Nosell = PC yang tidak menjual apa pun hari itu.`}>
                <T cols={[{ h: 'Trainer', left: true }, { h: 'PC' }, { h: 'Closing' }, { h: 'Nosell' }]}
                  rows={mtRows.map((r) => [r.t.name, nf(r.pc), green(r.closing), red(r.nosell)])}
                  total={['TOTAL', nf(sum((r) => r.pc)), nf(sum((r) => r.closing)), nf(sum((r) => r.nosell))]} />
              </Sec>
              <Sec n="2" title="Klasifikasi Unit PC bulan ini" note="Unit HP (All Type) yang di-scan PC bulan ini. < 5 unit = 1–4 unit; < 10 unit = 5–9 unit.">
                <T cols={[{ h: 'Trainer', left: true }, { h: '0 unit' }, { h: '< 5 unit' }, { h: '< 10 unit' }]}
                  rows={mtRows.map((r) => [r.t.name, red(r.u0), red(r.u5), nf(r.u10)])}
                  total={['TOTAL', nf(sum((r) => r.u0)), nf(sum((r) => r.u5)), nf(sum((r) => r.u10))]} />
              </Sec>
              <Sec n="3" title={`PC Sell Out ${product} (bulan ini)`} note={`Sell Out = unit ${product} yang di-scan PC bulan ini. PC closing = PC yang sudah menjual ${product}; PC nosell = belum.`}>
                <T cols={[{ h: 'Trainer', left: true }, { h: 'Sell Out' }, { h: 'PC closing' }, { h: 'PC nosell' }]}
                  rows={mtRows.map((r) => [r.t.name, nf(r.bk), green(r.pcBk), red(r.n - r.pcBk)])}
                  total={['TOTAL', nf(sum((r) => r.bk)), nf(sum((r) => r.pcBk)), nf(sum((r) => r.n - r.pcBk))]} />
              </Sec>
            </div>
            <Sec n="4" className="col-span-2" title={`Per Area Sales · hari ini (${day} ${monthName(d.period)}) & bulan ini`}
              note={`Urut dari % PC tertinggi. All Type hari ini = unit HP semua karyawan; by PC = unit HP yang di-scan PC; % PC = by PC ÷ All Type. Closing/nosell = PC yang menjual / tidak menjual apa pun hari itu. Unit & Unit/PC = unit HP PC bulan ini.`}>
              <T cols={[{ h: 'Area · Sales', left: true }, { h: 'PC' }, { h: 'Closing' }, { h: 'Nosell' }, { h: 'All Type hari ini' }, { h: 'By PC hari ini' }, { h: '% PC' }, { h: 'Unit PC bln ini' }, { h: 'Unit/PC' }]}
                rows={byContrib.map((r) => [<span key="a">{r.a.name.toUpperCase()}<span className="block text-[11px] font-semibold text-muted">{r.a.salesName || '–'}</span></span>,
                  nf(r.pc), green(r.closing), red(r.nosell), nf(dayAll([r.a.id])), nf(dayPc([r.a.id])), p0(dayPc([r.a.id]), dayAll([r.a.id])), nf(r.units), r.pc ? nf(r.units / r.pc, 1) : '–'])}
                total={['TOTAL', nf(totalPc), nf(closingToday(allIds)), nf(nosellToday(allIds)), nf(dayAll(allIds)), nf(dayPc(allIds)), p0(dayPc(allIds), dayAll(allIds)), nf(totUnits), totalPc ? nf(totUnits / totalPc, 1) : '–']} />
            </Sec>
          </div>
          <div className="mt-3">
            <Sec n="5" title="Coverage Value PC (Coverage Sell-Out PC)" note={allHasValue ? 'Angka = jumlah PC di kelompok value itu saat ini (ACV). EST = bila penjualan berlanjut dengan laju yang sama sampai akhir bulan. Value = harga Highest Retail di file.' : 'Value PC belum ada: upload ulang file REPORT HARIAN supaya harga per unit tersimpan.'}>
              <T cols={[{ h: 'Kelompok value', left: true }, ...trainers.map((t) => ({ h: t.name })), { h: 'Total ACV' }, { h: '%' }, { h: 'Total EST' }, { h: '%' }]}
                rows={allTiers.map((x, i) => [<span key="l" className={x.warn ? 'text-[#D64545]' : 'text-[#8A4500]'}>{x.label}</span>, ...trainerTiers.map((tt) => nf(tt[i].acv)), <b key="a">{nf(x.acv)}</b>, p0(x.acv, x.n), nf(x.est), p0(x.est, x.n)])}
                total={['TOTAL PC', ...trainers.map((t) => nf(pcsIn(t.areaIds).length)), nf(allTiers[0]?.n ?? 0), '', '', '']} />
            </Sec>
          </div>
        </Card>

        {trainers.map((t) => {
          const ids = t.areaIds;
          const pics = d.areas.filter((a) => ids.includes(a.id)).map((a) => a.salesName).filter(Boolean);
          const rows: { label: string; r: KRow; noEst?: boolean }[] = [
            { label: 'ALL TYPE', r: kpiRow(soHp, ids) },
            { label: `SO ${product.toUpperCase()}`, r: soBk ? kpiRow(soBk, ids) : { target: null, actual: ids.reduce((s, a) => s + (prodQty[a] ?? 0), 0), est: estActual(ids.reduce((s, a) => s + (prodQty[a] ?? 0), 0), tg), unit: 'unit' } },
            { label: 'IOT', r: kpiRow(soIot, ids) },
          ];
          const tiers = tierRows(ids);
          const hasValue = pcsIn(ids).some((r) => r.value > 0);
          const cov = areaCov(ids);
          const cs = (f: (r: (typeof cov)[number]) => number) => cov.reduce((x, r) => x + f(r), 0);
          return (
            <Card key={t.id} width={1120} id={`report-${t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d.period}`} kicker={`Report ${monthName(d.period)}`} title={t.name.toUpperCase()}
              sub={`Tanggal ${day || '–'} · Time Gone ${pct(tg)} · PIC: ${pics.join(' / ') || '–'}`} foot={foot}>
              <div className="grid grid-cols-2 items-stretch gap-3">
                <div className="flex flex-col gap-3 [&>section:last-child]:grow">
                  <Sec n="1" title="PC Handle">
                    <T cols={[{ h: 'Jenis PC', left: true }, { h: 'Jumlah' }, { h: 'Nosell hari ini' }, { h: 'Closing hari ini' }]} rows={[['PC (Promoter)', nf(pcOf(ids)), red(nosellToday(ids)), green(closingToday(ids))]]} />
                  </Sec>
                  <Sec n="2" title="Coverage Area PIC" note="EST = aktual ÷ Time Gone (perkiraan akhir bulan).">
                    <T cols={[{ h: 'KPI', left: true }, { h: 'Target' }, { h: 'ACV' }, { h: '%' }, { h: 'EST' }, { h: '%' }]}
                      rows={rows.filter((x) => x.r).map(({ label, r, noEst }) => [label, r!.target ? fmtValue(r!.target, r!.unit) : '–', fmtValue(r!.actual, r!.unit), r!.target ? p0(r!.actual, r!.target) : '–', noEst ? '–' : fmtValue(r!.est, r!.unit), !noEst && r!.target ? p0(r!.est, r!.target) : '–'])} />
                  </Sec>
                </div>
                <Sec n="3" title="Coverage Sell-Out PC" note={hasValue ? 'ACV = jumlah PC di kelompok itu saat ini; EST = bila penjualan berlanjut dengan laju yang sama sampai akhir bulan. Value = harga Highest Retail di file.' : 'Value PC belum ada: upload ulang file REPORT HARIAN supaya harga per unit tersimpan.'}>
                  <T cols={[{ h: 'Kelompok value', left: true }, { h: 'Total PC' }, { h: 'ACV' }, { h: '%' }, { h: 'EST' }, { h: '%' }]}
                    rows={tiers.map((x) => [<span key="l" className={x.warn ? 'text-[#D64545]' : 'text-[#8A4500]'}>{x.label}</span>, nf(x.n), nf(x.acv), p0(x.acv, x.n), nf(x.est), p0(x.est, x.n)])} />
                </Sec>
              </div>
              <div className="mt-3 grid grid-cols-2 items-stretch gap-3">
                <Sec n="4" title="Klasifikasi Unit PC bulan ini" note="Per area sales. Unit HP (All Type) yang di-scan PC bulan ini. < 5 unit = 1–4 unit; < 10 unit = 5–9 unit.">
                  <T cols={[{ h: 'Area · Sales', left: true }, { h: '0 unit' }, { h: '< 5 unit' }, { h: '< 10 unit' }]}
                    rows={cov.map((r) => [areaCell(r.a), red(r.u0), red(r.u5), nf(r.u10)])}
                    total={['TOTAL', nf(cs((r) => r.u0)), nf(cs((r) => r.u5)), nf(cs((r) => r.u10))]} />
                </Sec>
                <Sec n="5" title={`PC Sell Out ${product} (bulan ini)`} note={`Per area sales. Sell Out = unit ${product} yang di-scan PC bulan ini. PC closing = PC yang sudah menjual ${product}; PC nosell = belum.`}>
                  <T cols={[{ h: 'Area · Sales', left: true }, { h: 'Sell Out' }, { h: 'PC closing' }, { h: 'PC nosell' }]}
                    rows={cov.map((r) => [areaCell(r.a), nf(r.bk), green(r.pcBk), red(r.n - r.pcBk)])}
                    total={['TOTAL', nf(cs((r) => r.bk)), nf(cs((r) => r.pcBk)), nf(cs((r) => r.n - r.pcBk))]} />
                </Sec>
              </div>
            </Card>
          );
        })}
      </div>

      <Info label="Belum bisa diisi dari data upload">
        Beberapa bagian di contoh laporan belum ada datanya di file yang di-upload, jadi tidak ditampilkan:
        PC masuk / offday / izin / sakit dan keaktifan laporan PC (absensi dan aplikasi laporan harian),
        MS Allbrand (penjualan merek lain), jenis PC Tradi / NKA-SBS / FL-Owner, serta target dan aktual 6JT UP.
        Bagian ini bisa ditambahkan kalau ada file atau daftar sumbernya.
      </Info>
    </div>
  );
}
