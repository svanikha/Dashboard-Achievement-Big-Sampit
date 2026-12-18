import { prevPeriod } from '@/lib/calc';
import { isValidPeriod, loadAreas } from '@/lib/data';
import { jakartaToday } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { TargetGrid } from './TargetGrid';

export const dynamic = 'force-dynamic';

export default async function TargetsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sp = await searchParams;
  const period = isValidPeriod(sp.periode) ? sp.periode : jakartaToday().period;
  const sb = await createClient();
  const [{ areas, trainers }, kpis, cur, prev] = await Promise.all([
    loadAreas(sb, period),
    sb.from('kpis').select('id,name,unit').eq('active', true).order('sort'),
    sb.from('targets').select('area_id,kpi_id,value').eq('period', period),
    sb.from('targets').select('area_id,kpi_id,value').eq('period', prevPeriod(period)),
  ]);
  return (
    <TargetGrid
      key={period}
      period={period}
      areas={areas.map((a) => ({ id: a.id, name: a.name, sales: a.salesName }))}
      trainers={trainers.map((t) => ({ id: t.id, name: t.name, areaIds: t.areaIds }))}
      kpis={kpis.data ?? []}
      initial={cur.data ?? []}
      previous={prev.data ?? []}
    />
  );
}
