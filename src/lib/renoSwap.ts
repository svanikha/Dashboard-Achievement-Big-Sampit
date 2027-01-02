import type { HeroesData } from './data';
import { AREA_PROGRAMS, areaProgramFor, periodTimeGone } from './heroes';
import { isPoKpi } from './nav';
import type { Dashboard } from './types';

/** Nama KPI pengganti PO (permintaan Nikha 29 Des: PO bukan lagi prioritas). */
export const RENO_SO_NAME = 'Sell Out BK Reno 17';

/** Bulan-bulan yang tersentuh periode program area Reno17. */
export const programPeriods = () => {
  const out: string[] = [];
  for (const prog of AREA_PROGRAMS) {
    for (let p = prog.start.slice(0, 7); p <= prog.end.slice(0, 7);) {
      if (!out.includes(p)) out.push(p);
      const [y, m] = p.split('-').map(Number);
      p = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
    }
  }
  return out;
};

/**
 * Di semua halaman (kartu, ranking, pilihan KPI, skor overall) KPI PO diganti Sell Out program Reno17:
 * target per area dari program, qty = unit Reno17 terjual sejak awal program, Time Gone = hari program yang sudah lewat.
 * Hanya untuk bulan yang tersentuh program; bulan lain tetap memakai KPI PO apa adanya.
 */
export function applyRenoSellOut(d: Dashboard, h: HeroesData): Dashboard {
  if (!areaProgramFor(d.period)) return d;
  const prog = h.program;
  return {
    ...d,
    kpis: d.kpis.map((k) => (isPoKpi(k)
      ? { ...k, name: RENO_SO_NAME, unit: 'unit', target: { ...h.areaTargets }, actual: { ...h.areaQty }, tg: periodTimeGone(prog.start, prog.end, h.areaLast), swap: true, swapLabel: prog.title.replace(/^Reno17\s*/, '') }
      : k)),
  };
}
