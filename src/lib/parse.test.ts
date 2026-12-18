import { describe, expect, it } from 'vitest';
import { cleanStore, parseRekap, parseVerification, toDate } from './parse';

const areas = [{ id: 'pky1', name: 'PKY 1' }, { id: 'kas', name: 'Kasongan' }];
const aliases = [{ text: 'PKY1', area_id: 'pky1' }];
const series = [
  { name: 'A Series', category: 'HP' as const, pattern: '^A\\d' },
  { name: 'Reno Series', category: 'HP' as const, pattern: '^Reno\\s?\\d' },
  { name: 'Find Series', category: 'HP' as const, pattern: '^Find ' },
  { name: 'Pad Series', category: 'IoT' as const, pattern: '^Pad' },
  { name: 'Watch Series', category: 'IoT' as const, pattern: '^(Watch|Band)' },
  { name: 'Enco Series', category: 'IoT' as const, pattern: '^Enco' },
];
const excludePattern = 'photocard|sticker|case|vooc|adapter|power ?bank';

const row = (o: Record<string, unknown>) => ({ Indonesia: 'Indonesia', Qty: 1, 'Store Name': 'ID-SMQ-SMQ-TOKO A', Position: 'Promoter', ...o });

describe('parser Verification Data', () => {
  const rows = [
    { Indonesia: 'Total', Qty: 99 },
    row({ 'Sales Region': 'PKY 1', 'Marketing Name': 'A6c', 'Verification Time': '2026-12-01 00:19:01' }),
    row({ 'Sales Region': 'pky1', 'Marketing Name': 'Reno17 F', 'Verification Time': '2026-12-01 10:00:00', Position: 'Sales Executive', 'Employee Name': 'HERI' }),
    row({ 'Sales Region': 'KASONGAN', 'Marketing Name': 'Band 2', 'Verification Time': '2026-12-17 09:00:00' }),
    row({ 'Sales Region': 'KASONGAN', 'Marketing Name': 'Enco Buds3', 'Verification Time': '2026-11-30 09:00:00' }),
    row({ 'Sales Region': 'KASONGAN', 'Marketing Name': 'Reno17 Photocards', 'Verification Time': '2026-12-02' }),
    row({ 'Sales Region': 'KASONGAN', 'Marketing Name': '', 'Verification Time': '2026-12-02' }),
    row({ 'Sales Region': 'KASONGAN', 'Marketing Name': 'SUPERVOOC Adapter', 'Verification Time': '2026-12-02' }),
    row({ 'Sales Region': 'ANTAH', 'Marketing Name': 'A5', 'Verification Time': '2026-12-02' }),
  ];
  const r = parseVerification(rows, { areas, aliases, series, excludePattern });

  it('memisah per bulan, HP dan IoT', () => {
    expect(Object.keys(r.months).sort()).toEqual(['2026-11', '2026-12']);
    const des = r.months['2026-12'];
    expect(des.hp).toBe(2);
    expect(des.iot).toBe(1);
    expect(des.lastDay).toBe(17);
    expect(r.months['2026-11'].iot).toBe(1);
  });
  it('Band masuk Watch Series, A6c dan Reno17 jadi satu baris per hari/seri/toko', () => {
    const des = r.months['2026-12'].rows;
    expect(des.find((x) => x.series === 'Watch Series')?.area_id).toBe('kas');
    expect(des.filter((x) => x.area_id === 'pky1' && x.day === 1)).toHaveLength(2);
    expect(des[0].store).toBe('TOKO A');
  });
  it('aksesoris dan area tak dikenal dilaporkan, tidak dibuang diam-diam', () => {
    expect(r.notCountedQty).toBe(3);
    expect(r.notCounted['(kosong)']).toBe(1);
    expect(r.unknownAreas).toEqual({ ANTAH: 1 });
    expect(r.execs.pky1).toEqual({ HERI: 1 });
  });
});

describe('utilitas', () => {
  it('membersihkan nama toko', () => {
    expect(cleanStore('ID-SMQ-SMQ-GO PHONE PALANGKARAYA')).toBe('GO PHONE PALANGKARAYA');
  });
  it('membaca berbagai format tanggal', () => {
    expect(toDate('17/12/2026')).toEqual({ y: 2026, m: 12, d: 17 });
    expect(toDate(46373)).toEqual({ y: 2026, m: 12, d: 17 });
  });
});

describe('parser file rekap', () => {
  it('membaca Region, Sales, Target, Qty dan melewati total', () => {
    const r = parseRekap([
      ['Sell Out All Type'],
      ['Region', 'Sales', 'Target', 'Qty Sell Out', 'Ach'],
      ['PKY 1', 'Heri', 535, 226, '42%'],
      ['KASONGAN', 'Yunandes', '440', '152', '35%'],
      ['Planet X', 'Z', 1, 1, ''],
      ['SAMPIT BIG', '', 3780, 1606, '42%'],
    ], { areas, aliases });
    expect(r.rows).toHaveLength(3);
    expect(r.rows[1]).toMatchObject({ area_id: 'kas', target: 440, actual: 152 });
    expect(r.unknownAreas).toEqual(['Planet X']);
  });
  it('membaca angka rupiah berformat Indonesia', () => {
    const r = parseRekap([['Area', 'Target', 'Nilai'], ['PKY 1', 'Rp 1.890.000.000', '848.963.000']], { areas, aliases });
    expect(r.rows[0]).toMatchObject({ target: 1890000000, actual: 848963000 });
  });
});
