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

export type AreaProgram = { title: string; product: string; start: string; end: string; targets: Record<string, number>; key: string };

/** Ranking sales (area) & trainer Reno17 per periode target area. Target trainer = jumlah target area yang dipegang.
 *  targets = bawaan (dari tabel target Nikha); admin bisa menggantinya di Pengaturan (app_secrets `key`). */
export const AREA_PROGRAMS: AreaProgram[] = [
  {
    title: 'Reno17 23–31 Desember', product: 'RENO17', start: '2026-12-23', end: '2026-12-31', key: 'heroes_area_targets',
    targets: {
      'Sampit Kota 1': 20, 'PKY 1': 30, 'Lamandau': 10, 'Pangkalanbun 2': 10, 'Pangkalanbun 1': 15,
      'Kasongan': 10, 'Puruk Cahu': 10, 'PKY 2': 15, 'Gunung Mas': 10, 'Muara Teweh': 10,
    },
  },
  {
    // Target Januari 2027 (kolom "Target Reno17 Januari" di tabel target Nikha).
    title: 'Reno17 Januari', product: 'RENO17', start: '2027-01-01', end: '2027-01-31', key: 'heroes_area_targets_2027-01',
    targets: {
      'Gunung Mas': 20, 'Kasongan': 25, 'Lamandau': 25, 'Muara Teweh': 25, 'Pangkalanbun 1': 30,
      'Pangkalanbun 2': 20, 'PKY 1': 60, 'PKY 2': 35, 'Puruk Cahu': 20, 'Sampit Kota 1': 55,
    },
  },
];

/** Pencapaian lintas bulan 23 Des–23 Jan (kolom "Target Reno17 23 Des - 23 Jan"); tab sendiri di menu Reno17. */
export const LONG_PROGRAM: AreaProgram = {
  title: 'Reno17 23 Des–23 Jan', product: 'RENO17', start: '2026-12-23', end: '2027-01-23', key: 'heroes_area_targets_long',
  targets: {
    'Gunung Mas': 25, 'Kasongan': 30, 'Lamandau': 30, 'Muara Teweh': 30, 'Pangkalanbun 1': 35,
    'Pangkalanbun 2': 25, 'PKY 1': 80, 'PKY 2': 40, 'Puruk Cahu': 25, 'Sampit Kota 1': 60,
  },
};

/** Program untuk bulan itu (null bila tidak ada). */
export const areaProgramFor = (period: string): AreaProgram | null =>
  AREA_PROGRAMS.find((p) => p.start.slice(0, 7) <= period && period <= p.end.slice(0, 7)) ?? null;

/** Program bulan itu, atau program terakhir sebelum bulan itu (dipakai halaman Reno17 di bulan tanpa program). */
export const areaProgramOrLast = (period: string): AreaProgram =>
  areaProgramFor(period) ?? [...AREA_PROGRAMS].reverse().find((p) => p.start.slice(0, 7) <= period) ?? AREA_PROGRAMS[0];

/** Hari ke-berapa dari total hari periode, menurut tanggal data terakhir (mis. 23 Des dari 23–31 Des = 1/9). */
export function periodTimeGone(start: string, end: string, last: string | null): number {
  if (!last || last < start) return 0;
  const t = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const total = (t(end) - t(start)) / 86_400_000 + 1;
  const done = (t(last > end ? end : last) - t(start)) / 86_400_000 + 1;
  return Math.min(1, done / total);
}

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
