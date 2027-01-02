import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Info, Panel, PanelTitle } from '@/components/ui';
import { ShowAll } from '@/components/ShowAll';
import { xr } from '@/lib/rows';
import type { HeroesData } from '@/lib/data';
import { fmtDay, HEROES, heroWinners, periodTimeGone, type HeroResult } from '@/lib/heroes';
import { compareModels } from '@/lib/parse';
import { nf, pct } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

const rp = (n: number) => `Rp ${nf(n)}`;
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
/** "2026-12-23" → "23 Des". */
const shortDay = (iso: string) => `${+iso.slice(8, 10)} ${BLN[+iso.slice(5, 7) - 1]}`;
const achTone = (r: number | null) => (r == null ? 'text-muted' : r >= 1 ? 'text-blue-dark' : r >= 0.5 ? 'text-ink' : 'text-brown');

/** Ranking sales (per area) dan trainer untuk Reno17 dalam periode target area: target, qty sell out (semua karyawan), Ach %. */
function AreaTrainerRanking({ d, data }: { d: Dashboard; data: HeroesData }) {
  const AREA_PROGRAM = data.program;
  const tg = periodTimeGone(AREA_PROGRAM.start, AREA_PROGRAM.end, data.areaLast);
  const ach = (q: number, t: number) => (t > 0 ? q / t : null);
  const areas = d.areas.map((a) => ({ a, t: data.areaTargets[a.id] ?? 0, q: data.areaQty[a.id] ?? 0 }))
    .filter((x) => x.t > 0 || x.q > 0)
    .sort((x, y) => (ach(y.q, y.t) ?? -1) - (ach(x.q, x.t) ?? -1) || y.q - x.q);
  const tot = areas.reduce((s, x) => ({ t: s.t + x.t, q: s.q + x.q }), { t: 0, q: 0 });
  const name = new Map(d.areas.map((a) => [a.id, a.name]));
  const trainers = d.trainers.map((tr) => ({
    tr, t: tr.areaIds.reduce((s, id) => s + (data.areaTargets[id] ?? 0), 0), q: tr.areaIds.reduce((s, id) => s + (data.areaQty[id] ?? 0), 0),
  })).filter((x) => x.tr.areaIds.length > 0).sort((x, y) => (ach(y.q, y.t) ?? -1) - (ach(x.q, x.t) ?? -1) || y.q - x.q);
  const head = (id: string, title: string) => (
    <>
      <PanelTitle title={title} right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Time Gone {pct(tg)}</span><ExportButton target={id} filename={`reno17-${id}`} /></span>} />
      <p className="-mt-2 mb-3 text-sm font-bold text-brown">{AREA_PROGRAM.title}{data.areaLast ? ` · data s/d ${fmtDay(data.areaLast)}` : ''}</p>
    </>
  );
  const achCell = (q: number, t: number) => { const r = ach(q, t); return <td className={`num text-lg font-extrabold ${achTone(r)}`}>{pct(r)}</td>; };
  return (
    <>
      <h2 className="m-0 text-2xl font-extrabold tracking-tight text-blue-dark sm:text-3xl">{AREA_PROGRAM.title}</h2>
      {!data.areaLast && (
        <p className="m-0 rounded-xl bg-brown-tint px-3 py-2 text-sm font-semibold text-brown">Belum ada penjualan Reno17 mulai {fmtDay(AREA_PROGRAM.start)}. Ranking terisi setelah file Sell Out yang memuat tanggal itu di-upload (upload ulang file Sell Out bila sudah pernah di-upload sebelum fitur ini ada).</p>
      )}
      <div className="flex flex-wrap items-start gap-6">
        <Panel id="area-reno17-sales" className="flex-[1_1_560px]">
          {head('area-reno17-sales', 'Ranking Sales')}
          <table className="t compact">
            <thead><tr><th className="text-center">Rank</th><th className="text-left">Area</th><th className="mh text-left">Sales</th><th className="num">Target</th><th className="num !text-blue-dark">Qty</th><th className="num !text-brown">Ach %</th></tr></thead>
            <tbody>{areas.map((x, i) => (
              <tr key={x.a.id}>
                <td className="text-center font-extrabold text-blue-dark">{i + 1}</td>
                <td className="font-bold"><Link href={`/area?periode=${d.period}&area=${x.a.id}`} className="text-ink no-underline">{x.a.name}</Link><span className="ms block text-[11px] font-medium text-muted">{x.a.salesName || '–'}</span></td>
                <td className="mh text-ink2">{x.a.salesName || '–'}</td>
                <td className="num">{nf(x.t)}</td><td className="num font-extrabold text-blue-dark">{nf(x.q)}</td>{achCell(x.q, x.t)}
              </tr>
            ))}</tbody>
            <tfoot><tr><td /><td className="font-extrabold">Sampit Big</td><td className="mh" /><td className="num">{nf(tot.t)}</td><td className="num">{nf(tot.q)}</td><td className="num">{pct(ach(tot.q, tot.t))}</td></tr></tfoot>
          </table>
        </Panel>
        <Panel id="area-reno17-trainer" className="flex-[1_1_420px]">
          {head('area-reno17-trainer', 'Ranking Trainer')}
          <table className="t compact">
            <thead><tr><th className="text-center">Rank</th><th className="text-left">Trainer</th><th className="num">Target</th><th className="num !text-blue-dark">Qty</th><th className="num !text-brown">Ach %</th></tr></thead>
            <tbody>{trainers.map((x, i) => (
              <tr key={x.tr.id}>
                <td className="text-center font-extrabold text-blue-dark">{i + 1}</td>
                <td className="font-bold">{x.tr.nonTrainer ? x.tr.name : <Link href={`/trainer/${x.tr.id}?periode=${d.period}`} className="text-ink no-underline">{x.tr.name}</Link>}
                  <span className="block text-[11px] font-medium text-muted">{x.tr.areaIds.map((id) => name.get(id)).join(', ')}</span></td>
                <td className="num">{nf(x.t)}</td><td className="num font-extrabold text-blue-dark">{nf(x.q)}</td>{achCell(x.q, x.t)}
              </tr>
            ))}</tbody>
          </table>
        </Panel>
      </div>
      <Info className="-mt-3">Periode {fmtDay(AREA_PROGRAM.start)} – {fmtDay(AREA_PROGRAM.end)}{data.areaLast ? `, data s/d ${fmtDay(data.areaLast)}` : ''}. Qty = unit Reno17 (semua varian) yang terjual di area itu oleh semua karyawan, tanpa unit demo dan scan sistem otomatis. Ach % = Qty ÷ Target. Target trainer = jumlah target area yang dipegang. Target area bisa diubah admin di Pengaturan.</Info>
    </>
  );
}

/** Bagian Sell Out Reno17: aturan Reno17 Heroes dan dua ranking (Top Unit, Top Persentase) per PC. */
export function HeroesRanking({ d, data, part }: { d: Dashboard; data: HeroesData; part: 'sellout' | 'top' }) {
  if (part === 'sellout') return <div className="flex flex-col gap-6"><AreaTrainerRanking d={d} data={data} /></div>;
  const res = heroWinners(data.rows);
  const area = new Map(d.areas.map((a) => [a.id, a]));
  const winners = res.filter((r) => r.track);
  const payout = winners.reduce((s, r) => s + r.reward, 0);
  const maxPayout = HEROES.tiers.reduce((s, t) => s + (t.unit + t.pct) * t.reward, 0);
  const totalUnits = res.reduce((s, r) => s + r.units, 0);
  const unitList = [...res].sort((a, b) => b.units - a.units || a.name.localeCompare(b.name, 'id'));
  // Urut: kandidat jalur persentase menurut rank, lalu pemenang jalur unit, lalu yang belum memenuhi minimal unit.
  const grp = (r: HeroResult) => (r.pctRank != null ? 0 : r.track === 'unit' ? 1 : 2);
  const pctList = res.filter((r) => r.pct != null && r.track !== 'unit').sort((a, b) => grp(a) - grp(b) || (a.pctRank ?? 0) - (b.pctRank ?? 0) || b.pct! - a.pct! || b.units - a.units);
  const types = (r: HeroResult) => Object.entries(r.models).sort((a, b) => compareModels(a[0], b[0])).map(([m, q]) => `${m} ${nf(q)}`).join(' · ');
  const who = (r: HeroResult) => {
    const a = area.get(r.areaId);
    return (
      <>
        <Link href={`/promoter?nama=${encodeURIComponent(r.name)}&periode=${d.period}`} className="text-ink underline decoration-blue-soft decoration-2 underline-offset-2">{r.name}</Link>
        <span className="block text-[11px] font-medium text-muted">{a?.name ?? '–'} · {a?.salesName || '–'} · {a?.trainerName || '–'}</span>
        <span className="block text-[11px] font-medium text-ink2">{types(r)}</span>
      </>
    );
  };
  const rewardCell = (r: HeroResult, track: 'unit' | 'pct') => r.track === track
    ? <span className="inline-block rounded-full bg-blue px-2.5 py-1 text-xs font-extrabold text-white">{rp(r.reward)}</span>
    : r.track ? <span className="text-[11px] font-semibold text-brown">Menang Top {r.track === 'unit' ? 'Unit' : '%'}</span>
    : r.units < HEROES.minUnits ? <span className="text-[11px] text-muted">Belum {HEROES.minUnits} unit</span> : <span className="text-muted">–</span>;
  const started = !!data.lastDate;

  return (
    <div className="flex flex-col gap-6">
      <h2 className="m-0 text-2xl font-extrabold tracking-tight text-blue-dark sm:text-3xl">Top 1–30 Reno 17 <span className="text-brown">({shortDay(HEROES.start)}–{shortDay(HEROES.end)})</span></h2>
      <Panel id="heroes-rules">
        <PanelTitle title={`Aturan ${HEROES.name}`} right={<ExportButton target="heroes-rules" filename="reno17-heroes-aturan" />} />
        <div className="flex flex-wrap items-start gap-6">
          <table className="t compact max-w-[520px] flex-[1_1_360px]">
            <thead><tr><th className="text-center">Top Unit</th><th className="text-center">Top Persentase</th><th className="num">Reward / orang</th></tr></thead>
            <tbody>{HEROES.tiers.map((t, i) => {
              const u0 = HEROES.tiers.slice(0, i).reduce((s, x) => s + x.unit, 0), p0 = HEROES.tiers.slice(0, i).reduce((s, x) => s + x.pct, 0);
              return <tr key={i}><td className="text-center font-bold">Top {t.unit} <span className="text-xs font-medium text-muted">(rank {u0 + 1}–{u0 + t.unit})</span></td><td className="text-center font-bold">Top {t.pct} <span className="text-xs font-medium text-muted">(rank {p0 + 1}–{p0 + t.pct})</span></td><td className="num font-extrabold text-blue-dark">{rp(t.reward)}</td></tr>;
            })}</tbody>
          </table>
          <div className="flex min-w-[240px] flex-[1_1_260px] flex-col gap-2 text-sm text-ink2">
            <div><b className="text-blue-dark">Periode:</b> {fmtDay(HEROES.start)} – {fmtDay(HEROES.end)}</div>
            <div><b className="text-blue-dark">Syarat:</b> minimal {HEROES.minUnits} unit Reno17 (semua varian), posisi Promoter.</div>
            <div><b className="text-blue-dark">Data s/d:</b> {data.lastDate ? fmtDay(data.lastDate) : 'belum ada penjualan dalam periode'}</div>
            <div><b className="text-blue-dark">Saat ini:</b> {nf(totalUnits)} unit oleh {res.length} PC · {winners.length} PC masuk hadiah · {rp(payout)} dari maks {rp(maxPayout)}</div>
          </div>
        </div>
        <Info>Jalur Top Unit diisi lebih dulu (unit terbanyak). Jalur Top Persentase (unit ÷ target PC) diranking di antara PC yang belum menang di jalur unit, jadi satu PC hanya menerima satu hadiah; pemenang Top Unit tidak tampil di tabel Top Persentase dan tempatnya diisi PC berikutnya. Target PC diisi admin di Pengaturan.</Info>
      </Panel>

      {!started ? (
        <Panel id="heroes-empty"><p className="m-0 text-sm text-muted">Program dimulai {fmtDay(HEROES.start)}. Ranking terisi otomatis setelah file Sell Out yang memuat penjualan Reno17 mulai tanggal itu di-upload.</p></Panel>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <Panel id="heroes-unit" className="flex-[1_1_560px]">
            <PanelTitle title="Top Unit" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Unit Reno17 terbanyak</span><ExportButton target="heroes-unit" filename="reno17-heroes-top-unit" /></span>} />
            <p className="-mt-2 mb-3 text-sm font-bold text-brown">Top 1–30 Reno 17 ({shortDay(HEROES.start)}–{shortDay(HEROES.end)}){data.lastDate ? ` · data s/d ${fmtDay(data.lastDate)}` : ''}</p>
            <ShowAll total={unitList.length} limit={30} what="PC">
              <table className="t compact">
                <thead><tr><th className="text-center">Rank</th><th className="text-left">PC</th><th className="num !text-blue-dark">Unit</th><th className="text-center">Reward</th></tr></thead>
                <tbody>{unitList.map((r, i) => (
                  <tr key={`${r.areaId}|${r.name}`} className={`${xr(i, 30)} ` + (r.track === 'unit' ? 'bg-tint/60' : r.units < HEROES.minUnits ? 'opacity-60' : '')}>
                    <td className="text-center font-extrabold text-blue-dark">{r.unitRank ?? '–'}</td>
                    <td className="font-bold">{who(r)}</td>
                    <td className="num text-lg font-extrabold text-blue-dark">{nf(r.units)}</td>
                    <td className="text-center">{rewardCell(r, 'unit')}</td>
                  </tr>
                ))}</tbody>
              </table>
            </ShowAll>
          </Panel>
          <Panel id="heroes-pct" className="flex-[1_1_560px]">
            <PanelTitle title="Top Persentase" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Pencapaian target tertinggi</span><ExportButton target="heroes-pct" filename="reno17-heroes-top-persen" /></span>} />
            <p className="-mt-2 mb-3 text-sm font-bold text-brown">Top 1–30 Reno 17 ({shortDay(HEROES.start)}–{shortDay(HEROES.end)}){data.lastDate ? ` · data s/d ${fmtDay(data.lastDate)}` : ''}</p>
            {pctList.length === 0 ? (
              <p className="m-0 text-sm text-muted">{data.hasTargets ? 'Belum ada PC dengan target yang berjualan Reno17 dalam periode ini.' : 'Target per PC belum diisi. Admin bisa mengisinya di Admin → Pengaturan → Target PC · Reno17 Heroes.'}</p>
            ) : (
              <ShowAll total={pctList.length} limit={30} what="PC">
                <table className="t compact">
                  <thead><tr><th className="text-center">Rank</th><th className="text-left">PC</th><th className="mh num">Unit</th><th className="mh num">Target</th><th className="num !text-blue-dark">Ach</th><th className="text-center">Reward</th></tr></thead>
                  <tbody>{pctList.map((r, i) => (
                    <tr key={`${r.areaId}|${r.name}`} className={`${xr(i, 30)} ` + (r.track === 'pct' ? 'bg-tint/60' : r.units < HEROES.minUnits ? 'opacity-60' : '')}>
                      <td className="text-center font-extrabold text-blue-dark">{r.pctRank ?? '–'}</td>
                      <td className="font-bold">{who(r)}<span className="ms block text-[11px] font-medium text-ink2">{nf(r.units)} / {nf(r.target ?? 0)} unit</span></td>
                      <td className="mh num">{nf(r.units)}</td>
                      <td className="mh num">{nf(r.target ?? 0)}</td>
                      <td className="num text-lg font-extrabold text-blue-dark">{pct(r.pct)}</td>
                      <td className="text-center">{rewardCell(r, 'pct')}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </ShowAll>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
