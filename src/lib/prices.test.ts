import { describe, expect, it } from 'vitest';
import { parsePrices, valueOf } from './prices';

describe('harga per tipe', () => {
  it('membaca baris harga dengan format rupiah Indonesia', () => {
    expect(parsePrices('Reno17 F = 5.999.000\nA6x\t1799000\nFind X9 : Rp 12.999.000\nkosong =\nA6c = 0')).toEqual({ RENO17F: 5999000, A6X: 1799000, FINDX9: 12999000 });
  });
  it('menghitung value dan unit tanpa harga', () => {
    const r = valueOf({ 'Reno17 F': 2, A6x: 1, 'Enco Buds3': 3 }, { RENO17F: 5_999_000, A6X: 1_799_000 });
    expect(r).toEqual({ value: 13_797_000, noPrice: 3, noPriceModels: ['Enco Buds3'] });
  });
  it('memakai harga per unit dari file lebih dulu, sisanya dari daftar harga', () => {
    const r = valueOf({ A6c: { qty: 3, value: 5_598_000, priced: 2 }, 'Enco Buds3': { qty: 1, value: 299_000, priced: 1 } }, { A6C: 2_799_000 });
    expect(r).toEqual({ value: 5_598_000 + 2_799_000 + 299_000, noPrice: 0, noPriceModels: [] });
  });
});
