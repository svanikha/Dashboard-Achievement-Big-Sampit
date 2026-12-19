/* Rumus achievement, estimasi, skor, ranking, dan Day vs Day. Semua fungsi murni (mudah dites). */

export const NON_TRAINER = 'Non-Trainer';

export function daysInMonth(period: string): number {
  const [y, m] = period.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function prevPeriod(period: string): string {
  const [y, m] = period.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Jumlah hari kerja (Senin–Sabtu) dari tanggal 1 sampai `upto`. */
export function workdays(period: string, upto: number): number {
  const [y, m] = period.split('-').map(Number);
  let n = 0;
  for (let d = 1; d <= upto; d++) if (new Date(y, m - 1, d).getDay() !== 0) n++;
  return n;
}

export type TimeGoneOpts = {
  period: string;
  lastDay: number;
  mode?: 'auto' | 'manual';
  manual?: number | null;
  basis?: 'calendar' | 'workday';
};

/** Time Gone sebagai pecahan 0..1. */
export function timeGone({ period, lastDay, mode = 'auto', manual, basis = 'calendar' }: TimeGoneOpts): number {
  if (mode === 'manual' && manual != null && manual > 0) return manual > 1 ? manual / 100 : manual;
  const days = daysInMonth(period);
  const last = Math.max(0, Math.min(lastDay, days));
  if (basis === 'workday') {
    const total = workdays(period, days);
    return total ? workdays(period, last) / total : 0;
  }
  return last / days;
}

/** Ach = aktual / target. null jika target kosong atau 0 (tidak diranking). */
export function ach(actual: number, target: number | null | undefined): number | null {
  if (!target || target <= 0) return null;
  return actual / target;
}

/** Est. Ach = Ach / Time Gone. */
export function estAch(a: number | null, tg: number): number | null {
  if (a == null || tg <= 0) return null;
  return a / tg;
}

/** Est. Aktual = aktual / Time Gone (= aktual / tanggal data × hari dalam bulan untuk mode kalender). */
export function estActual(actual: number, tg: number): number {
  return tg > 0 ? actual / tg : actual;
}

export type Rankable = { ach: number | null; actual: number; label: string };

/** Urut Ach tertinggi; seri -> aktual terbesar -> nama A-Z. Baris tanpa target di bawah tanpa rank. */
export function rankRows<T extends Rankable>(rows: T[]): (T & { rank: number | null })[] {
  const ranked = rows.filter((r) => r.ach != null);
  const unranked = rows.filter((r) => r.ach == null);
  ranked.sort((a, b) => (b.ach! - a.ach!) || (b.actual - a.actual) || a.label.localeCompare(b.label, 'id'));
  unranked.sort((a, b) => a.label.localeCompare(b.label, 'id'));
  return [...ranked.map((r, i) => ({ ...r, rank: i + 1 })), ...unranked.map((r) => ({ ...r, rank: null }))];
}

/** Skor overall = Σ(bobot × min(Ach, cap)) / Σ bobot, hanya KPI yang punya target. */
export function overallScore(items: { ach: number | null; weight: number }[], cap = 1.5): number | null {
  let sw = 0, s = 0;
  for (const it of items) {
    if (it.ach == null || !(it.weight > 0)) continue;
    sw += it.weight;
    s += it.weight * Math.min(it.ach, cap);
  }
  return sw > 0 ? s / sw : null;
}

/** Jumlah target & aktual beberapa area (trainer / total). */
export function sumAreas(ids: string[], target: Record<string, number>, actual: Record<string, number>) {
  let t = 0, v = 0;
  for (const id of ids) { t += target[id] || 0; v += actual[id] || 0; }
  return { target: t, actual: v };
}

export function growth(cur: number, prev: number): number | null {
  return prev > 0 ? (cur - prev) / prev : null;
}

/** N untuk Day vs Day: tanggal data terakhir bulan ini, dibatasi jumlah hari bulan pembanding. */
export function dvdN(curLastDay: number, comparePeriod: string): number {
  return Math.max(0, Math.min(curLastDay, daysInMonth(comparePeriod)));
}

export type Week = { label: string; from: number; to: number };

/** Minggu 1 = 1–7, 2 = 8–14, 3 = 15–21, 4 = 22–28, 5 = 29–akhir; dipotong di N. */
export function weeks(n: number): Week[] {
  const out: Week[] = [];
  for (let i = 0; i < 5; i++) {
    const from = i * 7 + 1;
    if (from > n) break;
    const to = i === 4 ? n : Math.min(from + 6, n);
    out.push({ label: `Minggu ${i + 1}`, from, to });
  }
  return out;
}

/** Jumlahkan array harian (index 0 = tgl 1) dari tanggal 1..n. */
export function sumTo(daily: number[], n: number): number {
  let s = 0;
  for (let i = 0; i < Math.min(n, daily.length); i++) s += daily[i] || 0;
  return s;
}

export function sumRange(daily: number[], from: number, to: number): number {
  let s = 0;
  for (let d = from; d <= to; d++) s += daily[d - 1] || 0;
  return s;
}
