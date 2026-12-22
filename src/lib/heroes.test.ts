import { describe, expect, it } from 'vitest';
import { heroWinners, parseTargets } from './heroes';

describe('Reno17 Heroes', () => {
  const cfg = { minUnits: 3, tiers: [{ unit: 1, pct: 1, reward: 800 }, { unit: 1, pct: 1, reward: 500 }] };
  const r = (name: string, units: number, target: number | null = null) => ({ areaId: 'a', name, units, models: {}, target });
  it('jalur unit dulu, lalu jalur persentase dari yang belum menang; minimal 3 unit', () => {
    const res = heroWinners([r('A', 20, 40), r('B', 15, 10), r('C', 9, 5), r('D', 5, 2), r('E', 2, 1), r('F', 4, 8)], cfg);
    const by = Object.fromEntries(res.map((x) => [x.name, x]));
    expect([by.A.track, by.A.reward]).toEqual(['unit', 800]);
    expect([by.B.track, by.B.reward]).toEqual(['unit', 500]);
    // Persentase: D 250%, C 180%, B 150% (sudah menang unit), E 200% tapi < 3 unit.
    expect([by.D.track, by.D.reward]).toEqual(['pct', 800]);
    expect([by.C.track, by.C.reward]).toEqual(['pct', 500]);
    expect([by.D.pctRank, by.C.pctRank, by.B.pctRank]).toEqual([1, 2, null]);
    expect(by.E.track).toBeNull();
    expect(by.E.unitRank).toBeNull();
    expect(by.F.reward).toBe(0);
  });
  it('membaca target yang ditempel', () => {
    expect(parseTargets('Siti Aisyah = 12\nBUDI\t8\n  a an daeni ; 5 \nkosong\n')).toEqual({ 'SITI AISYAH': 12, BUDI: 8, 'A AN DAENI': 5 });
  });
});
