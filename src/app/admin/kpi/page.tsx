import { createClient } from '@/lib/supabase/server';
import { KpiClient } from './KpiClient';

export const dynamic = 'force-dynamic';

export default async function KpiPage() {
  const sb = await createClient();
  const [kpis, series] = await Promise.all([
    sb.from('kpis').select('id,code,name,unit,source,weight,sort,active').order('sort'),
    sb.from('series').select('id,name,category,pattern,sort').order('sort'),
  ]);
  return <KpiClient kpis={kpis.data ?? []} series={series.data ?? []} />;
}
