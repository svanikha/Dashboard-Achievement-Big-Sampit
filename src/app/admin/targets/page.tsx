import { prevPeriod } from '@/lib/calc';
import { q } from '@/lib/db';
import { isValidPeriod, loadAreas } from '@/lib/data';
import { jakartaToday } from '@/lib/format';
import { TargetGrid } from './TargetGrid';

export const dynamic = 'force-dynamic';

type T = { area_id: string; kpi_id: string; value: number };

export default async function TargetsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sp = await searchParams;
  const period = isValidPeriod(sp.periode) ? sp.periode : jakartaToday().period;
  const [{ areas, trainers }, kpis, cur, prev] = await Promise.all([
    loadAreas(period),
    q<{ id: string; name: string; unit: string }>('select id, name, unit from kpis where active order by sort'),
    q<T>('select area_id, kpi_id, value from targets where period = $1', [period]),
    q<T>('select area_id, kpi_id, value from targets where period = $1', [prevPeriod(period)]),
  ]);
  return (
    <TargetGrid
      key={period}
      period={period}
      areas={areas.map((a) => ({ id: a.id, name: a.name, sales: a.salesName }))}
      trainers={trainers.map((t) => ({ id: t.id, name: t.name, areaIds: t.areaIds }))}
      kpis={kpis}
      initial={cur}
      previous={prev}
    />
  );
}
