const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const monthName = (period: string) => { const [y, m] = period.split('-').map(Number); return `${BULAN[m - 1]} ${y}`; };
export const monthShort = (period: string) => BLN[Number(period.split('-')[1]) - 1];
export const monthShortYear = (period: string) => `${monthShort(period)} ${period.slice(2, 4)}`;

export const nf = (n: number, d = 0) => n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });

export function fmtValue(n: number | null | undefined, unit: string): string {
  if (n == null) return '–';
  if (unit !== 'rupiah') return nf(Math.round(n));
  const a = Math.abs(n);
  if (a >= 1e9) return `Rp ${nf(n / 1e9, 2)} M`;
  if (a >= 1e6) return `Rp ${nf(n / 1e6, 1)} jt`;
  return `Rp ${nf(Math.round(n))}`;
}

export const pct = (x: number | null | undefined, d = 0) => (x == null ? '–' : `${nf(x * 100, d)}%`);
export const growthText = (g: number | null) => (g == null ? '–' : `${g >= 0 ? '+' : ''}${nf(g * 100, 0)}%`);

/** Periode berjalan menurut zona waktu Jakarta. */
export function jakartaToday(): { period: string; day: number } {
  const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const [y, m, d] = s.split('-');
  return { period: `${y}-${m}`, day: Number(d) };
}

export function fmtDateTime(iso: string | Date): string {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/* Warna sel Ach: biru tua (tertinggi) -> biru muda -> krem (terendah), seperti rekap Excel. */
const STOPS = [[35, 80, 181], [176, 203, 245], [243, 221, 190]];
export function rankColor(i: number, n: number): { bg: string; fg: string } {
  const t = n > 1 ? i / (n - 1) : 0;
  const [a, b, f] = t < 0.5 ? [STOPS[0], STOPS[1], t * 2] : [STOPS[1], STOPS[2], (t - 0.5) * 2];
  const c = a.map((v, k) => Math.round(v + (b[k] - v) * f));
  const lum = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  const L = 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2];
  return { bg: `rgb(${c.join(',')})`, fg: L < 0.2 ? '#FFFFFF' : '#1E2A44' };
}
export const estColor = (e: number | null) => (e == null ? '#8A93A6' : e >= 1 ? '#2F63D1' : '#7B5B4A');
