/* Program Reno17 Heroes: ranking sell-out Reno17 per PC dalam periode program, dengan dua jalur hadiah. Fungsi murni (mudah dites). */

export const HEROES = {
  name: 'Reno17 Heroes',
  product: 'RENO17',
  start: '2026-12-23',
  end: '2027-01-23',
  minUnits: 3,
  /** Per tingkat: jumlah pemenang jalur unit, jumlah pemenang jalur persentase, hadiah. */
  tiers: [
    { unit: 3, pct: 2, reward: 800_000 },
    { unit: 6, pct: 4, reward: 500_000 },
    { unit: 8, pct: 7, reward: 300_000 },
  ],
} as const;

export type HeroRow = { areaId: string; name: string; units: number; models: Record<string, number>; target: number | null };
export type HeroResult = HeroRow & { pct: number | null; unitRank: number | null; pctRank: number | null; reward: number; track: 'unit' | 'pct' | null };

const byUnits = (a: HeroRow, b: HeroRow) => b.units - a.units || a.name.localeCompare(b.name, 'id');

/** Pemenang hadiah: jalur unit diisi dulu (unit terbanyak), lalu jalur persentase dari PC yang belum menang. Syarat minimal unit berlaku untuk keduanya. */
export function heroWinners(rows: HeroRow[], cfg: { minUnits: number; tiers: readonly { unit: number; pct: number; reward: number }[] } = HEROES): HeroResult[] {
  const res: HeroResult[] = rows.map((r) => ({ ...r, pct: r.target && r.target > 0 ? r.units / r.target : null, unitRank: null, pctRank: null, reward: 0, track: null }));
  const ok = res.filter((r) => r.units >= cfg.minUnits);
  const unitSorted = [...ok].sort(byUnits);
  unitSorted.forEach((r, i) => { r.unitRank = i + 1; });
  const unitPrizes = cfg.tiers.flatMap((t) => Array<number>(t.unit).fill(t.reward));
  unitSorted.slice(0, unitPrizes.length).forEach((r, i) => { r.reward = unitPrizes[i]; r.track = 'unit'; });
  const pctSorted = ok.filter((r) => r.pct != null).sort((a, b) => b.pct! - a.pct! || byUnits(a, b));
  const pctPrizes = cfg.tiers.flatMap((t) => Array<number>(t.pct).fill(t.reward));
  let k = 0;
  // Rank persentase dihitung di antara PC yang belum menang jalur unit.
  for (const r of pctSorted) {
    if (r.track) continue;
    r.pctRank = ++k;
    if (k <= pctPrizes.length) { r.reward = pctPrizes[k - 1]; r.track = 'pct'; }
  }
  return res;
}

/** Target per PC dari teks yang ditempel admin: satu PC per baris, angka terakhir di baris = target. "SITI AISYAH = 12", "SITI AISYAH\t12". */
export function parseTargets(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = line.match(/^(.*?)[\s=:;,\t-]*(\d+(?:[.,]\d+)?)\s*$/);
    if (!m) continue;
    const name = m[1].replace(/\s+/g, ' ').trim().toUpperCase();
    const v = Number(m[2].replace(',', '.'));
    if (name && v > 0) out[name] = v;
  }
  return out;
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
/** "2026-12-23" → "23 Des 2026". */
export const fmtDay = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${BULAN[m - 1]} ${y}`; };
