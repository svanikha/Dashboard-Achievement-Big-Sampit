/* Membaca baris Excel (array objek, header di baris 1) menjadi data siap simpan.
   Dipakai di browser saat admin upload, supaya file besar tidak perlu dikirim ke server. */

export type SeriesRule = { name: string; category: 'HP' | 'IoT'; pattern: string };
export type AreaRef = { id: string; name: string };
export type AliasRef = { text: string; area_id: string };

export type DailyRow = { day: number; area_id: string; series: string; category: 'HP' | 'IoT'; store: string; qty: number };

/** units = unit HP, iot = unit IoT, series = unit per seri, store = toko tempat paling banyak scan. */
export type PromoterUnits = { name: string; units: number; iot: number; series: Record<string, number>; store: string; stores?: Record<string, number> };
/** promoters: promoter (Position = Promoter) per area_id yang men-scan di bulan itu, dengan unit HP-nya. */
/** Penjualan harian satu promoter per tipe (A6c, Reno16 F, Enco Buds3, ...). */
/** value = jumlah harga per unit dari file (Highest Retail Price, bila ada); priced = unit yang punya harga itu. */
export type PromoterDay = { area_id: string; name: string; day: number; model: string; series: string; category: 'HP' | 'IoT'; qty: number; value: number; priced: number; variant: string; color: string };
/** Penjualan harian per area per tipe, semua karyawan (setelah pengecualian demo/sistem). */
/** value = jumlah Highest Retail Price per unit dari file (bila ada); priced = unit yang punya harga itu. */
export type ModelDay = { area_id: string; day: number; model: string; category: 'HP' | 'IoT'; qty: number; value: number; priced: number };
export type MonthData = { period: string; lastDay: number; hp: number; iot: number; rows: DailyRow[]; promoters: Record<string, PromoterUnits[]>; promoterDays: PromoterDay[]; modelDays: ModelDay[] };

const VARIANT_RANK: Record<string, number> = { C: 0, X: 1, '': 2, S: 3, F: 4, PRO: 5, 'PRO MAX': 6, PLUS: 7, ULTRA: 8 };
/** Urutan tipe dalam satu seri sesuai kebiasaan tim: A6c, A6x, A6, A6s, A7 Pro · Reno15, Reno16 · Find X9, Find X9 Ultra. */
export function compareModels(a: string, b: string): number {
  const parse = (m: string) => {
    const r = m.match(/^(.*?)(\d+)([a-z]?)\b\s*(.*)$/i);
    if (!r) return { pre: m.toUpperCase(), num: Infinity, variant: '' };
    return { pre: r[1].trim().toUpperCase(), num: Number(r[2]), variant: `${r[3]} ${r[4]}`.trim().toUpperCase() };
  };
  const x = parse(a), y = parse(b);
  const rank = (v: string) => VARIANT_RANK[v] ?? 9;
  return x.pre.localeCompare(y.pre) || x.num - y.num || rank(x.variant) - rank(y.variant) || x.variant.localeCompare(y.variant);
}

/** Nama tipe tanpa OPPO, RAM/ROM, 5G, DEMO dan kode: "RENO16 F 5G 8+256" → "Reno16 F", "OPPO ENCO BUDS3 PRO" → "Enco Buds3 Pro". */
/**
 * Varian (RAM/memori internal) dan warna dari nama SKU lengkap,
 * mis. "OPPO Reno17 F 5G CPH3013 APAC 256GB 8GB Wonder Blue ID" → { variant: "8/256GB", color: "Wonder Blue" }.
 */
export function skuVariant(raw: unknown, colorCol?: unknown): { variant: string; color: string } {
  const s = String(raw ?? '').replace(/\u00a0/g, ' ').replace(/\(DEMO\)/gi, '').trim();
  const m = s.match(/(\d+)\s*(GB|TB)\s+(\d+)\s*GB\b\s*(.*)$/i);
  const titled = (c: string) => c.replace(/\s+/g, ' ').trim().replace(/\s+ID$/i, '').split(' ').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  const col = String(colorCol ?? '').trim();
  if (!m) return { variant: '', color: col ? titled(col) : '' };
  return { variant: `${m[3]}/${m[1]}${m[2].toUpperCase()}`, color: col ? titled(col) : titled(m[4]) };
}

export function modelType(raw: unknown): string {
  let s = String(raw ?? '').replace(/\u00a0/g, ' ').trim();
  s = s.replace(/^OPPO\s+/i, '').replace(/\(DEMO\)/gi, '').replace(/\b\d+\s*\+\s*\d+\s*(GB|TB|T)?\b/gi, '')
    .replace(/\b[45]G\b/gi, '').replace(/True Wireless Earbuds/i, '').replace(/\b(RENO|FIND)\s+(\d)/gi, '$1$2');
  const words = s.split(/\s+/).filter((w) => w && !/^[A-Z]{2,}\d{3,}$/i.test(w));
  return words.map((w) => (/^[A-Za-z]{1,2}$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join(' ') || '(tanpa nama)';
}

export type VerificationResult = {
  months: Record<string, MonthData>;
  unknownAreas: Record<string, number>;
  notCounted: Record<string, number>;
  notCountedQty: number;
  execs: Record<string, Record<string, number>>;
  /** Unit yang sengaja dikeluarkan (scan sistem otomatis, demo Sales Support), per alasan. */
  excluded: Record<string, number>;
  skipped: number;
  used: number;
};

export const norm = (s: unknown) => String(s ?? '').trim().toUpperCase().replace(/\s+/g, ' ');

export function cleanStore(s: unknown): string {
  return String(s ?? '').trim().replace(/^ID-/i, '').replace(/^[A-Z]{3}-[A-Z]{3}-/, '').trim() || '(tanpa nama toko)';
}

/** Tanggal dari teks "2026-12-01 00:19:01", "01/12/2026", angka serial Excel, atau Date. */
export function toDate(v: unknown): { y: number; m: number; d: number } | null {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(+v) ? null : { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() };
  if (typeof v === 'number') {
    const d = new Date(Math.round((v - 25569) * 86400000));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }
  const s = String(v).trim();
  let r = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (r) return { y: +r[1], m: +r[2], d: +r[3] };
  r = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (r) return { y: +r[3], m: +r[2], d: +r[1] };
  return null;
}

export function makeClassifier(rules: SeriesRule[], excludePattern: string) {
  const ex = excludePattern ? new RegExp(excludePattern, 'i') : null;
  const compiled = rules.map((r) => ({ ...r, re: new RegExp(r.pattern, 'i') }));
  return (model: unknown): SeriesRule | null => {
    const m = String(model ?? '').trim();
    if (!m || (ex && ex.test(m))) return null;
    return compiled.find((r) => r.re.test(m)) ?? null;
  };
}

export function makeAreaMatcher(areas: AreaRef[], aliases: AliasRef[]) {
  const map = new Map<string, string>();
  areas.forEach((a) => map.set(norm(a.name), a.id));
  aliases.forEach((a) => map.set(norm(a.text), a.area_id));
  return (name: unknown) => map.get(norm(name));
}

/* ---------- Format REPORT HARIAN (1 baris per unit, kolom pakai garis bawah) ---------- */

/** File mentah "REPORT HARIAN": Warehouse_Sales_Org_L9 = area, CSC_Goods_Version = model, CSC_Category_L1 = kategori. */
export const isReportHarian = (headers: string[]) =>
  headers.some((h) => norm(h) === 'WAREHOUSE_SALES_ORG_L9') && headers.some((h) => norm(h) === 'CSC_GOODS_VERSION');

export const isKnownHeaders = (headers: string[]) => isVerificationHeaders(headers) || isPreorder(headers) || isSellIn(headers);

export const isVerificationHeaders = (headers: string[]) =>
  isReportHarian(headers) || (headers.some((h) => /verification time/i.test(h)) && headers.some((h) => /marketing name/i.test(h)));

const stripOppo = (s: string) => s.replace(/\u00a0/g, ' ').trim().replace(/^OPPO\s+/i, '');

/** Nama model seragam supaya cocok dengan pola seri (A/Reno/Find, Enco, Pad, Watch, Band). null = bukan HP/IoT. */
export function reportHarianModel(category: unknown, goods: unknown): string | null {
  const cat = norm(category);
  const g = String(goods ?? '').trim();
  if (!g) return null;
  if (cat === 'MOBILE PHONE') return g;
  if (cat === 'AUDIO') {
    const x = stripOppo(g);
    if (/^ETI8/i.test(x)) return 'Enco Buds ' + x;
    return /^enco/i.test(x) ? 'Enco ' + x.slice(4).trim() : 'Enco ' + x;
  }
  if (cat === 'TABLET') {
    if (/case|cover/i.test(g)) return null;
    const x = stripOppo(g);
    return /^pad/i.test(x) ? 'Pad ' + x.slice(3).trim() : 'Pad ' + x;
  }
  if (cat === 'WEARABLES') {
    const x = stripOppo(g);
    if (/band/i.test(x)) return 'Band ' + x.replace(/smart\s*band/i, '').trim();
    return /^watch/i.test(x) ? 'Watch ' + x.slice(5).trim() : 'Watch ' + x;
  }
  return null;
}

/** Aturan unit yang tidak dihitung sebagai penjualan. */
export function exclusionReason(employee: unknown, position: unknown): string | null {
  if (/SYSTEM 24 ?HR/.test(norm(employee))) return 'Scan otomatis SYSTEM 24 HR AUTO SOLD';
  if (/SALES SUPPORT/.test(norm(position))) return 'Unit demo yang discan Sales Support';
  return null;
}

function getter(row: Record<string, unknown>) {
  const keys = Object.keys(row);
  return (k: string) => {
    if (k in row) return row[k];
    const f = keys.find((x) => norm(x) === norm(k));
    return f ? row[f] : undefined;
  };
}

export function parseVerification(
  rows: Record<string, unknown>[],
  opts: { areas: AreaRef[]; aliases: AliasRef[]; series: SeriesRule[]; excludePattern: string },
): VerificationResult {
  const classify = makeClassifier(opts.series, opts.excludePattern);
  const areaOf = makeAreaMatcher(opts.areas, opts.aliases);
  const months: Record<string, MonthData & { idx: Map<string, DailyRow>; pdIdx?: Map<string, PromoterDay>; mdIdx?: Map<string, ModelDay> }> = {};
  const unknownAreas: Record<string, number> = {};
  const notCounted: Record<string, number> = {};
  const execs: Record<string, Record<string, number>> = {};
  let skipped = 0, used = 0, notCountedQty = 0;

  const rh = rows.length > 0 && isReportHarian(Object.keys(rows[0]));
  const excluded: Record<string, number> = {};

  for (const r of rows) {
    const raw = getter(r);
    // Kedua format dibaca lewat nama kolom Verification Data.
    const get = rh
      ? (k: string) => {
          switch (k) {
            case 'Sales Region': return raw('Warehouse_Sales_Org_L9');
            case 'Verification Time': return raw('Verification_Time');
            case 'Store Name': return raw('Warehouse/Store_Name');
            case 'Employee Name': return raw('Employee_Name');
            case 'Position': return raw('Position_Name');
            case 'Qty': return 1;
            case 'Highest Retail Price': return raw('Highest_Retail_Price');
            case 'SKU Name': return raw('SKU_Short_Name');
            case 'Marketing Name': return reportHarianModel(raw('CSC_Category_L1'), raw('CSC_Goods_Version'))
              ?? `[${String(raw('CSC_Category_L1') ?? '').trim() || '?'}] ${String(raw('CSC_Goods_Version') ?? '').trim()}`;
            default: return raw(k);
          }
        }
      : raw;
    if (norm(get('Indonesia')) === 'TOTAL') continue;
    const region = get('Sales Region');
    if (region == null || region === '') { skipped++; continue; }
    const dt = toDate(get('Verification Time'));
    if (!dt) { skipped++; continue; }
    {
      // PC: promoter yang men-scan di area ini bulan ini (semua jenis barang, setelah pengecualian).
      const pArea = areaOf(region);
      const pName = String(get('Employee Name') ?? '').trim();
      if (pArea && pName && norm(get('Position')) === 'PROMOTER' && !exclusionReason(pName, get('Position'))) {
        const per = `${dt.y}-${String(dt.m).padStart(2, '0')}`;
        const PM = months[per] ??= { period: per, lastDay: 0, hp: 0, iot: 0, rows: [], promoters: {}, promoterDays: [], modelDays: [], idx: new Map(), pdIdx: new Map(), mdIdx: new Map() };
        const list = (PM.promoters[pArea] ??= []);
        let pr = list.find((x) => norm(x.name) === norm(pName));
        if (!pr) { pr = { name: pName, units: 0, iot: 0, series: {}, store: '', stores: {} }; list.push(pr); }
        const pq = get('Qty');
        const pn = pq == null || pq === '' ? 1 : Number(pq) || 0;
        const pr0 = classify(get('Marketing Name'));
        if (pr0) {
          const mt = modelType(get('Marketing Name'));
          const sv = skuVariant(get('SKU Name'), rh ? raw('Color') : undefined);
          const dk = `${pArea}|${norm(pName)}|${dt.d}|${mt}|${sv.variant}|${sv.color}`;
          let pd = PM.pdIdx!.get(dk);
          if (!pd) { pd = { area_id: pArea, name: pr.name, day: dt.d, model: mt, series: pr0.name, category: pr0.category, qty: 0, value: 0, priced: 0, variant: sv.variant, color: sv.color }; PM.pdIdx!.set(dk, pd); PM.promoterDays.push(pd); }
          pd.qty += pn;
          const price = Number(String(get('Highest Retail Price') ?? '').replace(/[^\d.]/g, ''));
          if (price > 0) { pd.value += price * pn; pd.priced += pn; }
          if (pr0.category === 'HP') pr.units += pn; else pr.iot += pn;
          pr.series[pr0.name] = (pr.series[pr0.name] || 0) + pn;
          const st = cleanStore(get('Store Name'));
          pr.stores![st] = (pr.stores![st] || 0) + pn;
        }
      }
    }
    const qRaw = get('Qty');
    const qty = qRaw == null || qRaw === '' ? 1 : Number(qRaw) || 0;
    const model = get('Marketing Name');
    const rule = classify(model);
    if (!rule) {
      notCountedQty += qty;
      const k = String(model == null || model === '' ? '(kosong)' : model).trim();
      notCounted[k] = (notCounted[k] || 0) + qty;
      continue;
    }
    const why = exclusionReason(get('Employee Name'), get('Position'));
    if (why) { excluded[why] = (excluded[why] || 0) + qty; continue; }
    const areaId = areaOf(region);
    if (!areaId) { const k = String(region).trim(); unknownAreas[k] = (unknownAreas[k] || 0) + qty; continue; }
    const period = `${dt.y}-${String(dt.m).padStart(2, '0')}`;
    const M = months[period] ??= { period, lastDay: 0, hp: 0, iot: 0, rows: [], promoters: {}, promoterDays: [], modelDays: [], idx: new Map(), pdIdx: new Map(), mdIdx: new Map() };
    const store = cleanStore(get('Store Name'));
    const key = `${dt.d}|${areaId}|${rule.name}|${store}`;
    let row = M.idx.get(key);
    if (!row) { row = { day: dt.d, area_id: areaId, series: rule.name, category: rule.category, store, qty: 0 }; M.idx.set(key, row); M.rows.push(row); }
    row.qty += qty;
    {
      const mt = modelType(model);
      const mk = `${dt.d}|${areaId}|${mt}`;
      let md = M.mdIdx!.get(mk);
      if (!md) { md = { area_id: areaId, day: dt.d, model: mt, category: rule.category, qty: 0, value: 0, priced: 0 }; M.mdIdx!.set(mk, md); M.modelDays.push(md); }
      md.qty += qty;
      const price = Number(String(get('Highest Retail Price') ?? '').replace(/[^\d.]/g, ''));
      if (price > 0) { md.value += price * qty; md.priced += qty; }
    }
    M.lastDay = Math.max(M.lastDay, dt.d);
    if (rule.category === 'HP') M.hp += qty; else M.iot += qty;
    used++;
    if (norm(get('Position')) === 'SALES EXECUTIVE') {
      const n = String(get('Employee Name') ?? '').trim();
      if (n) { execs[areaId] ??= {}; execs[areaId][n] = (execs[areaId][n] || 0) + 1; }
    }
  }
  const out: Record<string, MonthData> = {};
  // Bulan yang hanya berisi scan promoter tanpa penjualan HP/IoT tidak ikut (supaya tidak mengganti data bulan itu).
  for (const [k, { idx: _idx, pdIdx: _pd, mdIdx: _md, ...m }] of Object.entries(months)) {
    void _idx; void _pd; void _md;
    if (!m.rows.length) continue;
    for (const list of Object.values(m.promoters)) for (const pr of list) {
      pr.store = Object.entries(pr.stores ?? {}).sort((x, y) => y[1] - x[1])[0]?.[0] ?? '';
      delete pr.stores;
    }
    out[k] = m;
  }
  return { months: out, unknownAreas, notCounted, notCountedQty, execs, excluded, skipped, used };
}

/* ---------- File rekap (Region, Sales, Target, Qty/Aktual/Nilai) ---------- */

export type RekapRow = { region: string; area_id?: string; sales: string; target: number | null; actual: number };
export type RekapResult = { rows: RekapRow[]; unknownAreas: string[]; headerRow: number; actualColumn: string; targetColumn: string | null };

const num = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  const s = String(v).replace(/rp/i, '').replace(/\s/g, '');
  // "1.234.567" atau "1,234,567" atau "1.234,5"
  const cleaned = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/[.,](?=\d{3}(\D|$))/g, '');
  const n = Number(cleaned);
  return isNaN(n) ? null : n;
};

/** matrix = sheet sebagai array baris (header: 1). Mencari baris header yang berisi Region/Area. */
export function parseRekap(matrix: unknown[][], opts: { areas: AreaRef[]; aliases: AliasRef[] }): RekapResult {
  const areaOf = makeAreaMatcher(opts.areas, opts.aliases);
  const hi = matrix.findIndex((r) => r.some((c) => /^(region|area|sales region)$/i.test(String(c ?? '').trim())));
  if (hi < 0) throw new Error('Kolom "Region" atau "Area" tidak ditemukan di file.');
  const head = matrix[hi].map((c) => String(c ?? '').trim());
  const find = (re: RegExp) => head.findIndex((h) => re.test(h));
  const iRegion = find(/^(region|area|sales region)$/i);
  const iSales = find(/^(sales|nama sales|sales name)$/i);
  const iTarget = find(/target/i);
  let iActual = find(/^(qty|aktual|actual|achievement|nilai|value|amount)/i);
  if (iActual < 0) iActual = head.findIndex((h, i) => i !== iTarget && i !== iRegion && i !== iSales && /qty|sell|aktual|actual|nilai|value/i.test(h));
  if (iActual < 0) throw new Error('Kolom aktual (Qty / Aktual / Nilai) tidak ditemukan.');
  const rows: RekapRow[] = [];
  const unknown: string[] = [];
  for (const r of matrix.slice(hi + 1)) {
    const region = String(r[iRegion] ?? '').trim();
    if (!region || /^(total|sampit big|grand total)$/i.test(region)) continue;
    const actual = num(r[iActual]);
    if (actual == null) continue;
    const area_id = areaOf(region);
    if (!area_id) unknown.push(region);
    rows.push({ region, area_id, sales: iSales >= 0 ? String(r[iSales] ?? '').trim() : '', target: iTarget >= 0 ? num(r[iTarget]) : null, actual });
  }
  return { rows, unknownAreas: unknown, headerRow: hi + 1, actualColumn: head[iActual], targetColumn: iTarget >= 0 ? head[iTarget] : null };
}

/* ---------- File pre-order (Booking Order / 全渠道预订明细) ---------- */

export const isPreorder = (headers: string[]) =>
  headers.some((h) => norm(h) === 'BOOKING ACTIVITY NAME') && headers.some((h) => norm(h) === 'L9 ORGANIZATION');

const keyOf = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** "PO Reno17" → "RENO17", dicocokkan dengan Booking Activity Name "(ID) PRE ORDER RENO17 SERIES". */
export const preorderKey = (kpiName: string) => keyOf(kpiName.replace(/^\s*(PO|PRE ?ORDER)\b/i, ''));

/** Booking per karyawan per tipe (Booking SPU Name), untuk Detail PO di halaman promoter. picked = sudah diambil. */
export type PreorderPerson = { area_id: string; name: string; position: string; model: string; qty: number; picked: number; other?: boolean; pickup_date?: string | null; variant?: string; color?: string };
export type PreorderResult = RekapResult & { period: string; lastDay: number; counted: number; picked: number; cancelled: number; otherActivities: Record<string, number>; otherItems: Record<string, number>; otherMonths: number; people: PreorderPerson[] };

/** Satu baris = satu booking. Dihitung: aktivitas yang cocok dengan nama KPI, barang = HP produk itu (mis. Reno17 / Reno17 F),
 *  status bukan Cancelled, bulan terbaru di file. Pre-order lain (aktivitas lain, aksesori, paper bag) dicatat terpisah (other). */
export function parsePreorder(rows: Record<string, unknown>[], opts: { areas: AreaRef[]; aliases: AliasRef[]; kpiName: string }): PreorderResult {
  const areaOf = makeAreaMatcher(opts.areas, opts.aliases);
  const key = preorderKey(opts.kpiName);
  const actMatch = (g: ReturnType<typeof getter>) => !!key && keyOf(g('Booking Activity Name')).includes(key);
  const otherActivities: Record<string, number> = {};
  const otherItems: Record<string, number> = {};
  const all = rows.map((r) => { const g = getter(r); return { g, dt: toDate(g('Booking Time')), act: actMatch(g) }; });
  for (const { g, act } of all) {
    const name = String(g('Booking Activity Name') ?? '').trim();
    if (!act) otherActivities[name || '(kosong)'] = (otherActivities[name || '(kosong)'] || 0) + 1;
  }
  const period = all.filter((x) => x.act && x.dt).reduce((p, x) => { const k = `${x.dt!.y}-${String(x.dt!.m).padStart(2, '0')}`; return k > p ? k : p; }, '');
  const byArea = new Map<string, RekapRow>();
  const unknown = new Set<string>();
  const people = new Map<string, PreorderPerson>();
  let lastDay = 0, counted = 0, picked = 0, cancelled = 0, otherMonths = 0;
  for (const { g, dt, act } of all) {
    if (!dt) continue;
    if (`${dt.y}-${String(dt.m).padStart(2, '0')}` !== period) { if (act) otherMonths++; continue; }
    const status = String(g('Status') ?? '');
    if (/CANCEL/i.test(status)) { if (act) cancelled++; continue; }
    const qty = Number(g('Booking Quantity')) || 1;
    // Pickup dihitung dari kolom Pickup Time (tanggal diambil); status "Picked up" tanpa tanggal tetap dihitung diambil.
    const pt = toDate(g('Pickup Time'));
    const pickupDate = pt ? `${pt.y}-${String(pt.m).padStart(2, '0')}-${String(pt.d).padStart(2, '0')}` : null;
    const isPicked = !!pickupDate || /PICKED/i.test(status);
    const spu = String(g('Booking SPU Name') ?? g('Booking Model') ?? '').trim();
    const model = modelType(spu) || '(tanpa tipe)';
    // Di aktivitas yang cocok pun, hanya HP produk itu yang dihitung (paper bag / tempered glass tidak). Tanpa kolom barang: tetap dihitung.
    const other = !act || (!!spu && !keyOf(model).startsWith(key));
    if (act && other) otherItems[model] = (otherItems[model] || 0) + qty;
    const region = String(g('L9 Organization') ?? '').trim() || '(kosong)';
    const area_id = areaOf(region);
    if (!other) {
      if (!area_id) unknown.add(region);
      const k = area_id ?? `?${region}`;
      const row = byArea.get(k) ?? { region, area_id, sales: '', target: null, actual: 0 };
      row.actual += qty;
      byArea.set(k, row);
      lastDay = Math.max(lastDay, dt.d);
      counted += qty;
      if (isPicked) picked += qty;
    }
    const name = String(g('Employee Name') ?? '').replace(/\s+/g, ' ').trim();
    if (area_id && name) {
      const sv = skuVariant(g('Booking Model'));
      const pk = `${other ? 'o' : 'k'}|${area_id}|${name.toUpperCase()}|${model}|${pickupDate ?? ''}|${sv.variant}|${sv.color}`;
      const pp = people.get(pk) ?? { area_id, name, position: String(g('Employee Position') ?? '').trim(), model, qty: 0, picked: 0, ...(other ? { other: true } : {}), ...(pickupDate ? { pickup_date: pickupDate } : {}), ...(sv.variant || sv.color ? { variant: sv.variant, color: sv.color } : {}) };
      pp.qty += qty;
      if (isPicked) pp.picked += qty;
      people.set(pk, pp);
    }
  }
  return {
    rows: [...byArea.values()].sort((a, b) => b.actual - a.actual), unknownAreas: [...unknown], headerRow: 1,
    actualColumn: 'jumlah booking', targetColumn: null, period, lastDay, counted, picked, cancelled, otherActivities, otherItems, otherMonths, people: [...people.values()],
  };
}

/* ---------- File Sell In mentah (Sales order IMEI) ---------- */

/** File Sell In ("Sales order IMEI" 1 baris per unit, atau "Sales order details" dengan kolom jumlah): area = Receiving warehouse Sales Organization, nilai = Billing Piece Price × jumlah. */
export const isSellIn = (headers: string[]) =>
  headers.some((h) => norm(h) === 'RECEIVING WAREHOUSE SALES ORGANIZATION') && headers.some((h) => norm(h) === 'BILLING PIECE PRICE');

/** Satu baris riwayat Sell In: per tanggal, area, toko, tipe (HP saja, tanpa DEMO dan order batal). */
export type SellInLine = { day: string; area_id: string; store: string; model: string; qty: number; value: number };

export type SellInResult = RekapResult & {
  period: string; lastDay: number; units: number; value: number;
  /** Unit yang tidak dihitung, per alasan (demo, IoT/lainnya, dibatalkan). */
  excluded: Record<string, { units: number; value: number }>;
  otherMonths: number;
  /** Riwayat semua bulan di file, untuk halaman Sell In (harian, bulanan, per toko, per tipe). */
  lines: SellInLine[]; from: string; to: string;
};

/** Sell In All Type = nilai (Rp) unit HP (A/Reno/Find) di bulan terbaru file, tanpa unit DEMO dan order yang dibatalkan. */
export function parseSellIn(rows: Record<string, unknown>[], opts: { areas: AreaRef[]; aliases: AliasRef[]; series: SeriesRule[]; excludePattern: string }): SellInResult {
  const areaOf = makeAreaMatcher(opts.areas, opts.aliases);
  const classify = makeClassifier(opts.series, opts.excludePattern);
  const dated = rows.map((r) => { const g = getter(r); return { g, dt: toDate(g('Ordering Time') ?? g('Billing Time')) }; }).filter((x) => x.dt);
  const period = dated.reduce((p, x) => { const k = `${x.dt!.y}-${String(x.dt!.m).padStart(2, '0')}`; return k > p ? k : p; }, '');
  const byArea = new Map<string, RekapRow>();
  const lines = new Map<string, SellInLine>();
  const unknown = new Set<string>();
  const excluded: SellInResult['excluded'] = {};
  const skip = (why: string, u: number, v: number) => { const e = (excluded[why] ??= { units: 0, value: 0 }); e.units += u; e.value += v; };
  let lastDay = 0, units = 0, value = 0, otherMonths = 0, from = '', to = '';
  for (const { g, dt } of dated) {
    const per = `${dt!.y}-${String(dt!.m).padStart(2, '0')}`;
    const day = `${per}-${String(dt!.d).padStart(2, '0')}`;
    if (!from || day < from) from = day;
    if (day > to) to = day;
    const cur = per === period;
    if (!cur) otherMonths++;
    const price = Number(g('Billing Piece Price') ?? g('Order Piece Price')) || 0;
    // "Sales order details": satu baris bisa berisi beberapa unit (Billing/Order Quantity). File IMEI: 1 unit per baris.
    const qty = Number(g('Billing Quantity') ?? g('Order Quantity') ?? 1) || Number(g('Order Quantity')) || 1;
    const amount = price * qty;
    const model = stripOppo(String(g('Goods Version') ?? g('Goods Name') ?? ''));
    if (/CANCEL/i.test(String(g('Order Status') ?? '')) || String(g('cancel time') ?? '').trim()) { if (cur) skip('dibatalkan', qty, amount); continue; }
    if (/\bDEMO\b/i.test(model)) { if (cur) skip('unit DEMO', qty, amount); continue; }
    // Aksesoris bernama seri HP (mis. "RENO 17 TEMPERED GLASS SCREEN PROTECTOR", "RENO16 X BABY MONSTER ACC") bukan unit HP.
    if (/PROTECTOR|TEMPERED|\bGLASS\b|\bCASE\b|\bACC\b|ACCESSOR|\bCABLE\b|ADAPTER|CHARGER|\bCOVER\b/i.test(model)) { if (cur) skip('aksesoris', qty, amount); continue; }
    const rule = classify(model);
    if (rule?.category !== 'HP') { if (cur) skip(rule ? `${rule.name} (bukan HP)` : 'model lain', qty, amount); continue; }
    const region = String(g('Receiving warehouse Sales Organization') ?? '').trim() || '(kosong)';
    const area_id = areaOf(region);
    if (area_id) {
      const store = cleanStore(g('Buyer') ?? g('Receiving Warehouse'));
      const lk = `${day}|${area_id}|${store}|${model}`;
      const l = lines.get(lk) ?? { day, area_id, store, model, qty: 0, value: 0 };
      l.qty += qty; l.value += amount;
      lines.set(lk, l);
    }
    if (!cur) continue;
    if (!area_id) unknown.add(region);
    const k = area_id ?? `?${region}`;
    const row = byArea.get(k) ?? { region, area_id, sales: '', target: null, actual: 0 };
    row.actual += amount;
    byArea.set(k, row);
    lastDay = Math.max(lastDay, dt!.d);
    units += qty; value += amount;
  }
  return {
    rows: [...byArea.values()].sort((a, b) => b.actual - a.actual), unknownAreas: [...unknown], headerRow: 1,
    actualColumn: 'Billing Piece Price × jumlah (HP, tanpa DEMO)', targetColumn: null, period, lastDay, units, value, excluded, otherMonths,
    lines: [...lines.values()], from, to,
  };
}
