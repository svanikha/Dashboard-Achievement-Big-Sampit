import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import type { HeroesData } from '@/lib/data';
import { fmtDay, HEROES, heroWinners, type HeroResult } from '@/lib/heroes';
import { compareModels } from '@/lib/parse';
import { nf, pct } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

const rp = (n: number) => `Rp ${nf(n)}`;

/** Bagian Sell Out Reno17: aturan Reno17 Heroes dan dua ranking (Top Unit, Top Persentase) per PC. */
export function HeroesRanking({ d, data }: { d: Dashboard; data: HeroesData }) {
  const res = heroWinners(data.rows);
  const area = new Map(d.areas.map((a) => [a.id, a]));
  const winners = res.filter((r) => r.track);
  const payout = winners.reduce((s, r) => s + r.reward, 0);
  const maxPayout = HEROES.tiers.reduce((s, t) => s + (t.unit + t.pct) * t.reward, 0);
  const totalUnits = res.reduce((s, r) => s + r.units, 0);
  const unitList = [...res].sort((a, b) => b.units - a.units || a.name.localeCompare(b.name, 'id'));
  // Urut: kandidat jalur persentase menurut rank, lalu pemenang jalur unit, lalu yang belum memenuhi minimal unit.
  const grp = (r: HeroResult) => (r.pctRank != null ? 0 : r.track === 'unit' ? 1 : 2);
  const pctList = res.filter((r) => r.pct != null).sort((a, b) => grp(a) - grp(b) || (a.pctRank ?? 0) - (b.pctRank ?? 0) || b.pct! - a.pct! || b.units - a.units);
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
      <Panel id="heroes-rules">
        <PanelTitle title={`Ranking 1–30 ${HEROES.name}`} right={<ExportButton target="heroes-rules" filename="reno17-heroes-aturan" />} />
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
        <p className="mb-0 mt-3 text-xs text-muted">Jalur Top Unit diisi lebih dulu (unit terbanyak). Jalur Top Persentase (unit ÷ target PC) diranking di antara PC yang belum menang di jalur unit, jadi satu PC hanya menerima satu hadiah; pemenang Top Unit tampil di bawah tabel persentase. Target PC diisi admin di Pengaturan.</p>
      </Panel>

      {!started ? (
        <Panel id="heroes-empty"><p className="m-0 text-sm text-muted">Program dimulai {fmtDay(HEROES.start)}. Ranking terisi otomatis setelah file Sell Out yang memuat penjualan Reno17 mulai tanggal itu di-upload.</p></Panel>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <Panel id="heroes-unit" className="flex-[1_1_560px]">
            <PanelTitle title="Top Unit" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Unit Reno17 terbanyak</span><ExportButton target="heroes-unit" filename="reno17-heroes-top-unit" /></span>} />
            <div className="max-h-[760px] overflow-auto">
              <table className="t compact">
                <thead className="sticky top-0 z-10 bg-white"><tr><th className="text-center">Rank</th><th className="text-left">PC</th><th className="num !text-blue-dark">Unit</th><th className="text-center">Reward</th></tr></thead>
                <tbody>{unitList.map((r) => (
                  <tr key={`${r.areaId}|${r.name}`} className={r.track === 'unit' ? 'bg-tint/60' : r.units < HEROES.minUnits ? 'opacity-60' : ''}>
                    <td className="text-center font-extrabold text-blue-dark">{r.unitRank ?? '–'}</td>
                    <td className="font-bold">{who(r)}</td>
                    <td className="num text-lg font-extrabold text-blue-dark">{nf(r.units)}</td>
                    <td className="text-center">{rewardCell(r, 'unit')}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
          <Panel id="heroes-pct" className="flex-[1_1_560px]">
            <PanelTitle title="Top Persentase" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">Pencapaian target tertinggi</span><ExportButton target="heroes-pct" filename="reno17-heroes-top-persen" /></span>} />
            {pctList.length === 0 ? (
              <p className="m-0 text-sm text-muted">{data.hasTargets ? 'Belum ada PC dengan target yang berjualan Reno17 dalam periode ini.' : 'Target per PC belum diisi. Admin bisa mengisinya di Admin → Pengaturan → Target PC · Reno17 Heroes.'}</p>
            ) : (
              <div className="max-h-[760px] overflow-auto">
                <table className="t compact">
                  <thead className="sticky top-0 z-10 bg-white"><tr><th className="text-center">Rank</th><th className="text-left">PC</th><th className="mh num">Unit</th><th className="mh num">Target</th><th className="num !text-blue-dark">Ach</th><th className="text-center">Reward</th></tr></thead>
                  <tbody>{pctList.map((r) => (
                    <tr key={`${r.areaId}|${r.name}`} className={r.track === 'pct' ? 'bg-tint/60' : r.units < HEROES.minUnits ? 'opacity-60' : ''}>
                      <td className="text-center font-extrabold text-blue-dark">{r.pctRank ?? '–'}</td>
                      <td className="font-bold">{who(r)}<span className="ms block text-[11px] font-medium text-ink2">{nf(r.units)} / {nf(r.target ?? 0)} unit</span></td>
                      <td className="mh num">{nf(r.units)}</td>
                      <td className="mh num">{nf(r.target ?? 0)}</td>
                      <td className="num text-lg font-extrabold text-blue-dark">{pct(r.pct)}</td>
                      <td className="text-center">{rewardCell(r, 'pct')}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
