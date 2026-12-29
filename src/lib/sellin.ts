/** Riwayat Sell In: olah baris per tanggal/area/toko/tipe menjadi harian, bulanan, dan perbandingan tanggal yang sama (D vs D). */
export type SiLine = { day: string; area_id: string; store: string; model: string; qty: number; value: number };
/** [unit, nilai Rp] */
export type QV = [number, number];
export type SiRow = { key: string; label: string; sub?: string; href?: string; months: Record<string, QV>; curN: QV; prevN: QV };

export type SellInView = {
  months: string[]; cur: string; prev: string; lastDay: number; n: number;
  daily: QV[]; prevDaily: QV[];
  totals: Record<string, QV>; curN: QV; prevN: QV;
};

const per = (day: string) => day.slice(0, 7);
const dom = (day: string) => Number(day.slice(8, 10));
const daysIn = (p: string) => { const [y, m] = p.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const prevOf = (p: string) => { const [y, m] = p.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const add = (a: QV, l: SiLine) => { a[0] += l.qty; a[1] += l.value; };

/** Bulan yang ditampilkan: bulan terakhir di data dan sampai 3 bulan sebelumnya. */
export function sellInView(lines: SiLine[]): SellInView | null {
  if (!lines.length) return null;
  const last = lines.reduce((m, l) => (l.day > m ? l.day : m), '');
  const cur = per(last);
  const prev = prevOf(cur);
  const months = [prevOf(prevOf(prev)), prevOf(prev), prev, cur].filter((m) => lines.some((l) => per(l.day) === m));
  const lastDay = dom(last);
  const n = Math.min(lastDay, daysIn(prev));
  const daily: QV[] = Array.from({ length: daysIn(cur) }, () => [0, 0]);
  const prevDaily: QV[] = Array.from({ length: daysIn(prev) }, () => [0, 0]);
  const totals: Record<string, QV> = Object.fromEntries(months.map((m) => [m, [0, 0] as QV]));
  const curN: QV = [0, 0], prevN: QV = [0, 0];
  for (const l of lines) {
    const p = per(l.day), d = dom(l.day);
    if (totals[p]) add(totals[p], l);
    if (p === cur) { add(daily[d - 1], l); if (d <= n) add(curN, l); }
    if (p === prev) { add(prevDaily[d - 1], l); if (d <= n) add(prevN, l); }
  }
  return { months, cur, prev, lastDay, n, daily, prevDaily, totals, curN, prevN };
}

/** Kelompokkan per area / tipe / toko: tiap bulan + bulan ini 1..N vs bulan lalu 1..N. */
export function groupSellIn(lines: SiLine[], v: SellInView, keyOf: (l: SiLine) => string, labelOf: (key: string) => Omit<SiRow, 'key' | 'months' | 'curN' | 'prevN'> = (k) => ({ label: k })): SiRow[] {
  const m = new Map<string, SiRow>();
  for (const l of lines) {
    const p = per(l.day);
    if (!v.months.includes(p)) continue;
    const k = keyOf(l);
    let r = m.get(k);
    if (!r) { r = { key: k, ...labelOf(k), months: Object.fromEntries(v.months.map((x) => [x, [0, 0] as QV])), curN: [0, 0], prevN: [0, 0] }; m.set(k, r); }
    add(r.months[p], l);
    if (dom(l.day) <= v.n) { if (p === v.cur) add(r.curN, l); if (p === v.prev) add(r.prevN, l); }
  }
  return [...m.values()].sort((a, b) => b.months[v.cur][1] - a.months[v.cur][1] || b.prevN[1] - a.prevN[1]);
}

export const growth = (cur: number, prev: number) => (prev ? (cur - prev) / prev : null);
