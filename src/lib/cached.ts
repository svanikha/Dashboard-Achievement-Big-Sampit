import 'server-only';
import { unstable_cache } from 'next/cache';
import { q } from './db';
import { applyRenoSellOut, programPeriods } from './renoSwap';
import { loadAreas, loadComparison, loadDashboard, loadMonthlyTrend, loadHeroes, loadHomeExtras, loadPcProduct, loadPromoterDetail, loadPromoters, loadSellIn, loadMonthlySeries, loadProductAreaQty, loadAreaDay } from './data';

/**
 * Data halaman publik disimpan di cache Vercel supaya pindah periode/KPI/area terasa instan
 * dan tidak perlu membangunkan database. Cache dibuang setiap admin menyimpan (tag DATA_TAG),
 * dan paling lama 5 menit untuk berjaga pergantian hari/bulan.
 */
export const DATA_TAG = 'dashboard-data';
const opts = { tags: [DATA_TAG], revalidate: 300 };

export const cachedDashboardRaw = unstable_cache(loadDashboard, ['dashboard'], opts);
export const cachedComparison = unstable_cache(loadComparison, ['comparison'], opts);
export const cachedMonthlyTrend = unstable_cache(loadMonthlyTrend, ['monthly-trend'], opts);
export const cachedAreas = unstable_cache((period: string) => loadAreas(period), ['areas'], opts);
export const cachedPromoters = unstable_cache(loadPromoters, ['promoters'], opts);
export const cachedPromoterDetail = unstable_cache(loadPromoterDetail, ['promoter-detail'], opts);
export const cachedPcProduct = unstable_cache(loadPcProduct, ['pc-product'], opts);
export const cachedHomeExtras = unstable_cache(loadHomeExtras, ['home-extras'], opts);
export const cachedHeroes = unstable_cache(loadHeroes, ['heroes'], opts);
export const cachedSellIn = unstable_cache(loadSellIn, ['sellin'], opts);
export const cachedProductAreaQty = unstable_cache(loadProductAreaQty, ['product-area-qty'], opts);
export const cachedAreaDay = unstable_cache(loadAreaDay, ['area-day'], opts);
export const cachedMonthlySeries = unstable_cache(loadMonthlySeries, ['monthly-series'], opts);

/** Dashboard untuk halaman publik: KPI PO ditampilkan sebagai Sell Out BK Reno 17 (lihat renoSwap.ts). */
export async function cachedDashboard(period?: string) {
  const d = await cachedDashboardRaw(period);
  return programPeriods().includes(d.period) ? applyRenoSellOut(d, await cachedHeroes(d.period)) : d;
}
export const cachedKpiNav = unstable_cache(() => q<{ code: string; name: string; source: string }>('select code, name, source from kpis where active order by sort, name'), ['kpi-nav'], opts);
