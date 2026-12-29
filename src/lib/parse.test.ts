import { describe, expect, it } from 'vitest';
import { cleanStore, isPreorder, parsePreorder, isReportHarian, isVerificationHeaders, parseRekap, parseVerification, toDate, isSellIn, parseSellIn, modelType, compareModels, skuVariant, type SeriesRule } from './parse';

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
  it('membaca varian RAM/memori dan warna dari nama SKU', () => {
    expect(skuVariant('OPPO Reno17 F 5G CPH3013 APAC 256GB 8GB Wonder Blue ID')).toEqual({ variant: '8/256GB', color: 'Wonder Blue' });
    expect(skuVariant('OPPO A6c CPH2895 MEA SCE 128GB 4GB Stone Brown ID', 'Stone Brown')).toEqual({ variant: '4/128GB', color: 'Stone Brown' });
    expect(skuVariant('OPPO Reno17 F 5G CPH3013 APAC 256GB 8GB MOONLIGHT WHITE ID')).toEqual({ variant: '8/256GB', color: 'Moonlight White' });
    expect(skuVariant('Paper bag')).toEqual({ variant: '', color: '' });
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

describe('REPORT HARIAN', () => {
  const series: SeriesRule[] = [
    { name: 'A Series', category: 'HP', pattern: '^A\\d' },
    { name: 'Reno Series', category: 'HP', pattern: '^Reno\\s?\\d' },
    { name: 'Find Series', category: 'HP', pattern: '^Find ' },
    { name: 'Pad', category: 'IoT', pattern: '^Pad' },
    { name: 'Watch Series', category: 'IoT', pattern: '^(Watch|Band)' },
    { name: 'Enco', category: 'IoT', pattern: '^Enco' },
  ];
  const areas = [{ id: 'a1', name: 'PKY 1' }];
  const row = (goods: string, cat: string, emp = 'BUDI', pos = 'Promoter', area = 'PKY 1') => ({
    CSC_Goods_Version: goods, Warehouse_Sales_Org_L9: area, 'Warehouse/Store_Name': 'ID-SMQ-SMQ-ERAFONE P.RAYA 03',
    CSC_Category_L1: cat, Verification_Time: '2026-11-30 21:50:27', Employee_Name: emp, Position_Name: pos,
  });
  it('mengenali header', () => {
    expect(isReportHarian(['CSC_Goods_Version', 'Warehouse_Sales_Org_L9'])).toBe(true);
    expect(isVerificationHeaders(['Sales Region', 'Verification Time', 'Marketing Name'])).toBe(true);
  });
  it('menghitung HP/IoT, keluarkan scan sistem & Sales Support, abaikan aksesoris', () => {
    const r = parseVerification([
      row('A6x 4+64', 'mobile phone'),
      row('RENO15 F 8+256', 'mobile phone'),
      row('OPPO ENCO BUDS2', 'audio'),
      row('OPPO SMARTBAND', 'wearables'),
      row('PAD AIR 4+64', 'tablet'),
      row('Protective Case Smart Cover', 'tablet'),
      row('RENO 16 X BABY MONSTER ACC', 'third-party products'),
      row('OPPO CARE', 'Self-collected'),
      row('A6c 4+64', 'mobile phone', 'SYSTEM 24 HR AUTO SOLD', 'IT Specialist'),
      row('RENO15 F 8+256 (DEMO)', 'mobile phone', 'NAOMI', 'Sales Support Specialist'),
      row('A6c 4+64', 'mobile phone', 'HERI', 'Sales Executive'),
    ], { areas, aliases: [], series, excludePattern: 'case|cover' });
    const m = r.months['2026-11'];
    expect(m.hp).toBe(3);
    expect(m.iot).toBe(3);
    expect(r.notCountedQty).toBe(3);
    expect(r.excluded['Scan otomatis SYSTEM 24 HR AUTO SOLD']).toBe(1);
    expect(r.excluded['Unit demo yang discan Sales Support']).toBe(1);
    expect(r.execs.a1).toEqual({ HERI: 1 });
    expect(m.rows.find((x) => x.series === 'Watch Series')?.store).toBe('ERAFONE P.RAYA 03');
  });
});

describe('pre-order', () => {
  const areas = [{ id: 'a1', name: 'PKY 1' }, { id: 'a2', name: 'Lamandau' }];
  const b = (act: string, area: string, time: string, status = 'Pending pick-up') => ({
    'Booking Activity Name': act, 'L9 Organization': area, 'Booking Time': time, Status: status, 'Booking Quantity': 1,
  });
  it('menghitung booking aktivitas yang cocok, bulan terbaru, tanpa yang dibatalkan', () => {
    const r = parsePreorder([
      b('(ID) PRE ORDER RENO17 SERIES', 'PKY 1', '2026-12-02 10:00:00'),
      b('(ID) PRE ORDER RENO17 SERIES', 'PKY 1', '2026-12-18 20:28:47'),
      b('(ID) PRE ORDER RENO17 SERIES', 'LAMANDAU', '2026-12-05 10:00:00', 'Cancelled'),
      b('(ID) PRE ORDER RENO17 SERIES', 'KAPUAS', '2026-12-05 10:00:00'),
      b('(ID) PRE ORDER RENO17 SERIES', 'PKY 1', '2026-11-30 10:00:00'),
      b('(ID) PRE ORDER WATCH 5', 'PKY 1', '2026-12-05 10:00:00'),
    ], { areas, aliases: [], kpiName: 'PO Reno17' });
    expect(isPreorder(['Booking Activity Name', 'L9 Organization'])).toBe(true);
    expect(r.period).toBe('2026-12');
    expect(r.lastDay).toBe(18);
    expect(r.rows.find((x) => x.area_id === 'a1')?.actual).toBe(2);
    expect(r.cancelled).toBe(1);
    expect(r.otherMonths).toBe(1);
    expect(r.unknownAreas).toEqual(['KAPUAS']);
    expect(r.otherActivities).toEqual({ '(ID) PRE ORDER WATCH 5': 1 });
  });
  it('mencatat PO per karyawan per tipe, dengan yang sudah diambil', () => {
    const p = (name: string, spu: string, status = 'Pending pick-up') => ({ ...b('(ID) PRE ORDER RENO17 SERIES', 'PKY 1', '2026-12-10 10:00:00', status), 'Employee Name': name, 'Employee Position': 'Promoter', 'Booking SPU Name': spu });
    const r = parsePreorder([
      p('SITI', 'OPPO Reno17 F 5G'), p('siti ', 'OPPO Reno17 F 5G', 'Picked up'), p('SITI', 'OPPO Reno17 5G'), p('SITI', 'OPPO Reno17 5G', 'Cancelled'), p('BUDI', 'OPPO Reno17 5G'),
    ], { areas, aliases: [], kpiName: 'PO Reno17' });
    const siti = r.people.filter((x) => x.name.toUpperCase() === 'SITI').map((x) => [x.model, x.qty, x.picked]);
    expect(siti).toEqual([['Reno17 F', 2, 1], ['Reno17', 1, 0]]);
    expect(r.people.find((x) => x.name === 'BUDI')?.qty).toBe(1);
    expect([r.counted, r.picked]).toEqual([4, 1]);
  });
  it('memisahkan pre-order lain dan barang bukan HP dari angka KPI', () => {
    const p = (act: string, spu: string, status = 'Pending pick-up') => ({ ...b(act, 'PKY 1', '2026-12-10 10:00:00', status), 'Employee Name': 'SITI', 'Employee Position': 'Promoter', 'Booking SPU Name': spu });
    const r = parsePreorder([
      p('(ID) PRE ORDER RENO17 SERIES', 'OPPO Reno17 F 5G'), p('(ID) PRE ORDER RENO17 SERIES', 'PAPER BAG OPPO', 'Picked up'),
      p('(ID) PRE ORDER WATCH 5', 'OPPO Watch 5'), p('(ID) PRE ORDER WATCH 5', 'OPPO Watch 5', 'Cancelled'),
    ], { areas, aliases: [], kpiName: 'PO Reno17' });
    expect(r.counted).toBe(1);
    expect(r.rows[0].actual).toBe(1);
    expect(Object.keys(r.otherItems)).toHaveLength(1);
    expect(r.people.filter((x) => !x.other).map((x) => [x.model, x.qty])).toEqual([['Reno17 F', 1]]);
    expect(r.people.filter((x) => x.other).map((x) => x.qty)).toEqual([1, 1]);
    expect(r.cancelled).toBe(0);
    const t = parsePreorder([{ ...p('(ID) PRE ORDER RENO17 SERIES', 'OPPO Reno17 5G', 'Pending pick-up'), 'Pickup Time': '2026-12-23 09:41:18' }], { areas, aliases: [], kpiName: 'PO Reno17' });
    expect([t.picked, t.people[0].pickup_date]).toEqual([1, '2026-12-23']);
  });
});

describe('PC (promoter)', () => {
  it('menghitung promoter unik per area per bulan', () => {
    const series: SeriesRule[] = [{ name: 'A Series', category: 'HP', pattern: '^A\\d' }];
    const row = (emp: string, pos: string, model = 'A6x 4+64') => ({ 'Sales Region': 'PKY 1', 'Verification Time': '2026-12-03 10:00:00', 'Marketing Name': model, 'Employee Name': emp, Position: pos });
    const r = parseVerification([
      row('SITI', 'Promoter'), row('siti', 'Promoter'), row('BUDI', 'Promoter', 'Paper Bag'),
      row('ANI', 'SBS Promoter'), row('HERI', 'Sales Executive'),
    ], { areas: [{ id: 'a1', name: 'PKY 1' }], aliases: [], series, excludePattern: '' });
    const list = r.months['2026-12'].promoters.a1;
    expect(list.map((x) => x.name).sort()).toEqual(['BUDI', 'SITI']);
    expect(list.find((x) => x.name === 'SITI')?.units).toBe(2);
    expect(list.find((x) => x.name === 'BUDI')?.units).toBe(0);
    expect(list.find((x) => x.name === 'SITI')?.series).toEqual({ 'A Series': 2 });
  });
});

describe('Sell In (Sales order IMEI)', () => {
  it('menjumlah Billing Piece Price unit HP, tanpa DEMO, IoT dan order batal', () => {
    const series: SeriesRule[] = [
      { name: 'A Series', category: 'HP', pattern: '^A\\d' },
      { name: 'Reno Series', category: 'HP', pattern: '^Reno\\s?\\d' },
      { name: 'Enco Series', category: 'IoT', pattern: '^Enco' },
    ];
    const row = (area: string, model: string, price: number, time = '2026-12-05 10:00:00', status = 'To be Signed') => ({
      'Receiving warehouse Sales Organization': area, 'Goods Version': model, 'Billing Piece Price': price, 'Ordering Time': time, 'Order Status': status,
    });
    const rows = [
      row('PKY 1', 'A6c 4+64', 2617000), row('PKY 1', 'RENO17 F 5G 8+128', 5999000, '2026-12-17 09:00:00'),
      row('PKY 1', 'RENO17 F 5G 8+128 (DEMO)', 5999000), row('PKY 1', 'OPPO ENCO BUDS3', 270000),
      row('PKY 1', 'A6c 4+64', 2617000, '2026-12-06 10:00:00', 'Cancelled'), row('PKY 1', 'A6c 4+64', 2617000, '2026-11-30 10:00:00'),
      row('KAPUAS', 'A6c 4+64', 2617000),
    ];
    expect(isSellIn(Object.keys(rows[0]).concat('Billing Piece Price'))).toBe(true);
    const r = parseSellIn(rows, { areas: [{ id: 'a1', name: 'PKY 1' }], aliases: [], series, excludePattern: '' });
    expect(r.period).toBe('2026-12');
    expect(r.lastDay).toBe(17);
    expect(r.rows.find((x) => x.area_id === 'a1')?.actual).toBe(2617000 + 5999000);
    expect(r.excluded['unit DEMO'].units).toBe(1);
    expect(r.excluded['Enco Series (bukan HP)'].value).toBe(270000);
    expect(r.excluded['dibatalkan'].units).toBe(1);
    expect(r.otherMonths).toBe(1);
    expect(r.unknownAreas).toEqual(['KAPUAS']);
  });

  it('menghitung jumlah unit per baris dan menyimpan riwayat semua bulan per toko', () => {
    const series: SeriesRule[] = [{ name: 'A Series', category: 'HP', pattern: '^A\\d' }];
    const row = (model: string, qty: number | string, time: string, status = 'To be Signed') => ({
      'Receiving warehouse Sales Organization': 'PKY 1', Buyer: 'SMQ-SMQ-TOKO MAJU', 'Goods Version': model, 'Billing Piece Price': 2524000,
      'Billing Quantity': qty, 'Order Quantity': qty === '' ? 3 : qty, 'Ordering Time': time, 'Order Status': status,
    });
    const rows = [row('A6c 4+64', 2, '2026-12-03 10:00:00'), row('A6c 4+64', 1, '2026-12-03 15:00:00'), row('A6c 4+64', 5, '2026-11-20 10:00:00'), row('A6c 4+64', '', '2026-12-04 10:00:00', 'Cancelled')];
    const r = parseSellIn(rows, { areas: [{ id: 'a1', name: 'PKY 1' }], aliases: [], series, excludePattern: '' });
    expect(r.units).toBe(3);
    expect(r.value).toBe(3 * 2524000);
    expect(r.excluded['dibatalkan'].units).toBe(3);
    expect(r.from).toBe('2026-11-20');
    expect(r.to).toBe('2026-12-04');
    expect(r.lines).toEqual([
      { day: '2026-12-03', area_id: 'a1', store: 'TOKO MAJU', model: 'A6c 4+64', qty: 3, value: 3 * 2524000 },
      { day: '2026-11-20', area_id: 'a1', store: 'TOKO MAJU', model: 'A6c 4+64', qty: 5, value: 5 * 2524000 },
    ]);
  });
});

describe('modelType', () => {
  it('menyeragamkan nama tipe', () => {
    expect(modelType('RENO16 F 5G 8+256')).toBe('Reno16 F');
    expect(modelType('Reno16 F 5G')).toBe('Reno16 F');
    expect(modelType('A6c 4+128')).toBe('A6c');
    expect(modelType('A7 PRO 5G 6+256 (DEMO)')).toBe('A7 Pro');
    expect(modelType('Find X9 ULTRA 12+512')).toBe('Find X9 Ultra');
    expect(modelType('OPPO ENCO BUDS3 PRO')).toBe('Enco Buds3 Pro');
    expect(modelType('Enco Buds3 Pro True Wireless Earbuds')).toBe('Enco Buds3 Pro');
    expect(modelType('PAD SE OPD2419')).toBe('Pad SE');
    expect(modelType('RENO 16 PRO 5G 12+256')).toBe('Reno16 Pro');
  });
});

describe('compareModels', () => {
  it('mengikuti urutan tim', () => {
    expect(['A7 Pro', 'A6', 'A6s', 'A6x', 'A6c'].sort(compareModels)).toEqual(['A6c', 'A6x', 'A6', 'A6s', 'A7 Pro']);
    expect(['Reno16 F', 'Reno15 F', 'Reno16'].sort(compareModels)).toEqual(['Reno15 F', 'Reno16', 'Reno16 F']);
    expect(['Find X9 Ultra', 'Find X9s', 'Find X9'].sort(compareModels)).toEqual(['Find X9', 'Find X9s', 'Find X9 Ultra']);
  });
});
