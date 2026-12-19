import { describe, expect, it } from 'vitest';
import { ach, dvdN, estAch, estActual, overallScore, rankRows, sumAreas, timeGone, weeks, workdays } from './calc';

// Data contoh Sell Out All Type (rekap 17 Des 2026).
const T: Record<string, number> = { PKY2: 325, MT: 335, PB1: 400, PB2: 220, PKY1: 535, LAM: 430, SK1: 625, PC: 210, GM: 260, KAS: 440 };
const A: Record<string, number> = { PKY2: 159, MT: 160, PB1: 190, PB2: 104, PKY1: 226, LAM: 180, SK1: 260, PC: 84, GM: 91, KAS: 152 };

describe('rumus achievement', () => {
  it('Time Gone 17 Desember = 55%', () => {
    expect(Math.round(timeGone({ period: '2026-12', lastDay: 17 }) * 100)).toBe(55);
  });
  it('Time Gone manual dan hari kerja', () => {
    expect(timeGone({ period: '2026-12', lastDay: 17, mode: 'manual', manual: 50 })).toBe(0.5);
    expect(workdays('2026-12', 31)).toBe(27); // Desember 2026 punya 4 hari Minggu
    expect(timeGone({ period: '2026-12', lastDay: 17, basis: 'workday' })).toBeCloseTo(workdays('2026-12', 17) / 27);
  });
  it('total SAMPIT BIG 3780/1606 = 42%', () => {
    const t = sumAreas(Object.keys(T), T, A);
    expect(t).toEqual({ target: 3780, actual: 1606 });
    expect(Math.round(ach(t.actual, t.target)! * 100)).toBe(42);
  });
  it('trainer = jumlah area yang dipegang', () => {
    const tr1 = sumAreas(['PB1', 'PB2', 'LAM'], T, A);
    expect(tr1).toEqual({ target: 1050, actual: 474 });
    expect(ach(tr1.actual, tr1.target)! * 100).toBeCloseTo(45.1, 1);
    const tr2 = sumAreas(['KAS', 'PKY1', 'PKY2'], T, A);
    expect(ach(tr2.actual, tr2.target)! * 100).toBeCloseTo(41.3, 1);
    const tr3 = sumAreas(['PC', 'MT', 'GM'], T, A);
    expect(ach(tr3.actual, tr3.target)! * 100).toBeCloseTo(41.6, 1);
  });
  it('estimasi akhir bulan: 1606/17×31 = 2.929, Est. Ach 77%', () => {
    const tg = timeGone({ period: '2026-12', lastDay: 17 });
    expect(Math.round(estActual(1606, tg))).toBe(2929);
    expect(Math.round(estAch(ach(1606, 3780), tg)! * 100)).toBe(77);
  });
  it('target 0/kosong tidak diranking', () => {
    expect(ach(10, 0)).toBeNull();
    expect(ach(10, null)).toBeNull();
  });
});

describe('ranking dan skor', () => {
  it('urut ach, seri pakai aktual lalu nama', () => {
    const r = rankRows([
      { label: 'B', ach: 0.5, actual: 10 },
      { label: 'A', ach: 0.5, actual: 10 },
      { label: 'C', ach: 0.5, actual: 20 },
      { label: 'D', ach: 0.9, actual: 1 },
      { label: 'E', ach: null, actual: 99 },
    ]);
    expect(r.map((x) => x.label)).toEqual(['D', 'C', 'A', 'B', 'E']);
    expect(r.map((x) => x.rank)).toEqual([1, 2, 3, 4, null]);
  });
  it('skor overall berbobot dengan batas 150%', () => {
    expect(overallScore([{ ach: 2, weight: 1 }, { ach: 0.5, weight: 1 }])).toBe(1);
    expect(overallScore([{ ach: 1, weight: 3 }, { ach: 0, weight: 1 }])).toBe(0.75);
    expect(overallScore([{ ach: null, weight: 1 }, { ach: 0.4, weight: 1 }])).toBe(0.4);
    expect(overallScore([{ ach: null, weight: 1 }])).toBeNull();
  });
});

describe('Day vs Day', () => {
  it('N dibatasi hari bulan pembanding', () => {
    expect(dvdN(17, '2026-11')).toBe(17);
    expect(dvdN(31, '2026-11')).toBe(30);
    expect(dvdN(31, '2026-02')).toBe(28);
  });
  it('minggu dipotong di N', () => {
    expect(weeks(17)).toEqual([
      { label: 'Minggu 1', from: 1, to: 7 },
      { label: 'Minggu 2', from: 8, to: 14 },
      { label: 'Minggu 3', from: 15, to: 17 },
    ]);
    expect(weeks(31).at(-1)).toEqual({ label: 'Minggu 5', from: 29, to: 31 });
  });
});
