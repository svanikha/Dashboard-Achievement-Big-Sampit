import { isValidPeriod, loadAreas } from '@/lib/data';
import { jakartaToday } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { MasterClient } from './MasterClient';

export const dynamic = 'force-dynamic';

export default async function MasterPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sp = await searchParams;
  const period = isValidPeriod(sp.periode) ? sp.periode : jakartaToday().period;
  const sb = await createClient();
  const [areas, people, aliases, current] = await Promise.all([
    sb.from('areas').select('id,name,sort,active').order('sort'),
    sb.from('people').select('id,name,kind,active').order('name'),
    sb.from('aliases').select('id,text,area_id').order('text'),
    loadAreas(sb, period),
  ]);
  return (
    <MasterClient
      key={period}
      period={period}
      areas={areas.data ?? []}
      people={people.data ?? []}
      aliases={aliases.data ?? []}
      assignment={current.areas.map((a) => ({ area_id: a.id, sales_id: a.salesId, trainer_id: a.trainerId }))}
    />
  );
}
