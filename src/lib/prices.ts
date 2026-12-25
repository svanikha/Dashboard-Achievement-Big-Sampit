/* Harga per tipe (diisi admin) untuk menghitung value penjualan PC. Fungsi murni (mudah dites). */

export const priceKey = (model: string) => String(model ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** "Reno17 F = 5.999.000", "Reno17 F\t5999000", "A6x : Rp 1.799.000" → { RENO17F: 5999000, A6X: 1799000 }. Angka terakhir di baris = harga. */
export function parsePrices(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = line.match(/^(.*?)[\s=:;\t-]*(?:Rp\.?\s*)?(\d[\d.,]*)\s*$/i);
    if (!m) continue;
    const key = priceKey(m[1]);
    const v = Number(m[2].replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'));
    if (key && v > 0) out[key] = Math.round(v);
  }
  return out;
}

export type ModelSale = { qty: number; value?: number; priced?: number };

/** Nilai rupiah per tipe: harga per unit dari file (value/priced) dulu, sisa unit tanpa harga file memakai daftar harga admin.
 *  Unit yang tetap tanpa harga dihitung terpisah (noPrice). */
export function valueOf(models: Record<string, number | ModelSale>, prices: Record<string, number>): { value: number; noPrice: number; noPriceModels: string[] } {
  let value = 0, noPrice = 0;
  const miss = new Set<string>();
  for (const [m, x] of Object.entries(models)) {
    const s: ModelSale = typeof x === 'number' ? { qty: x } : x;
    value += s.value ?? 0;
    const rest = s.qty - (s.priced ?? 0);
    if (rest <= 0) continue;
    const p = prices[priceKey(m)];
    if (p) value += p * rest; else { noPrice += rest; miss.add(m); }
  }
  return { value, noPrice, noPriceModels: [...miss] };
}
