/* Tier Value PC: kelompok promoter menurut value (rupiah) penjualan bulan ini dan, di bawah 70 juta, menurut unit HP.
 * Batas sengaja dikumpulkan di sini supaya mudah diubah. Fungsi murni (mudah dites). */

export type ValueTier = { tier: number; label: string; minValue?: number; minUnits?: number };

/** Dibaca berurutan: tier pertama yang syaratnya terpenuhi. */
export const VALUE_TIERS: ValueTier[] = [
  { tier: 1, label: '≥160 jt', minValue: 160_000_000 },
  { tier: 2, label: '130–159,9 jt', minValue: 130_000_000 },
  { tier: 3, label: '90–129,9 jt', minValue: 90_000_000 },
  { tier: 4, label: '70–89,9 jt', minValue: 70_000_000 },
  { tier: 5, label: '<70 jt, unit ≥15', minUnits: 15 },
  { tier: 6, label: '<70 jt, unit 10–14', minUnits: 10 },
  { tier: 7, label: '<70 jt, unit <10' },
];

export function valueTier(value: number, units: number, tiers: ValueTier[] = VALUE_TIERS): number {
  for (const t of tiers) {
    if (t.minValue != null && value >= t.minValue) return t.tier;
    if (t.minValue == null && (t.minUnits == null || units >= t.minUnits)) return t.tier;
  }
  return tiers[tiers.length - 1].tier;
}
