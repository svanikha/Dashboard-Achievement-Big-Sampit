/** Menu utama dashboard dan alamat halaman detail tiap KPI. */
export type NavKpi = { code: string; name: string; source: string; swap?: boolean };

/** KPI pre-order (mis. "PO Reno17") punya halaman produk sendiri (/reno17). */
export const isPoKpi = (k: NavKpi) => k.source === 'manual' && /^\s*(PO|PRE ?ORDER)\b/i.test(k.name);
export const productOf = (k: NavKpi) => k.name.replace(/^\s*(PO|PRE ?ORDER)\b\s*/i, '').trim();

const withPeriod = (path: string, period?: string) => (period ? `${path}${path.includes('?') ? '&' : '?'}periode=${period}` : path);

export const kpiHref = (k: NavKpi, period?: string) => withPeriod(k.swap ? '/reno17?tab=sellout' : isPoKpi(k) ? '/reno17' : `/kpi/${k.code}`, period);

/** Nama pendek untuk menu: "Sell Out All Type" → "All Type", "Sell In All Type" → "Sell In", "PO Reno17" → "Reno17". */
export function kpiLabel(k: NavKpi) {
  if (k.swap) return 'Reno17';
  if (isPoKpi(k)) return productOf(k) || k.name;
  if (k.source === 'so_hp') return 'All Type';
  if (k.source === 'so_iot') return 'IoT';
  if (/^sell in/i.test(k.name)) return 'Sell In';
  return k.name;
}

export type NavItem = { key: string; label: string; href: string };

export function navItems(kpis: NavKpi[], period?: string): NavItem[] {
  const order = (k: NavKpi) => (k.source === 'so_hp' ? 0 : k.source === 'so_iot' ? 1 : isPoKpi(k) || k.swap ? 3 : 2);
  return [
    { key: 'home', label: 'Ringkasan', href: withPeriod('/', period) },
    ...[...kpis].sort((a, b) => order(a) - order(b)).map((k) => ({ key: isPoKpi(k) || k.swap ? 'reno17' : `kpi:${k.code}`, label: kpiLabel(k), href: kpiHref(k, period) })),
    { key: 'pc', label: 'PC', href: withPeriod('/pc', period) },
    { key: 'sales', label: 'Sales', href: withPeriod('/sales', period) },
    { key: 'trainer', label: 'Trainer', href: withPeriod('/trainer', period) },
    { key: 'bulanan', label: 'Bulanan', href: '/bulanan' },
  ];
}
