import { q } from '@/lib/db';
import { KpiClient } from './KpiClient';

export const dynamic = 'force-dynamic';

export default async function KpiPage() {
  const [kpis, series] = await Promise.all([
    q<{ id: string; code: string; name: string; unit: string; source: string; weight: number; sort: number; active: boolean }>('select id, code, name, unit, source, weight, sort, active from kpis order by sort'),
    q<{ id: string; name: string; category: string; pattern: string; sort: number }>('select id, name, category, pattern, sort from series order by sort'),
  ]);
  return <KpiClient kpis={kpis} series={series} />;
}
