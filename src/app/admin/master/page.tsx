import { q } from '@/lib/db';
import { isValidPeriod, loadAreas } from '@/lib/data';
import { jakartaToday } from '@/lib/format';
import { MasterClient } from './MasterClient';

export const dynamic = 'force-dynamic';

export default async function MasterPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sp = await searchParams;
  const period = isValidPeriod(sp.periode) ? sp.periode : jakartaToday().period;
  const [areas, people, aliases, current] = await Promise.all([
    q<{ id: string; name: string; sort: number; active: boolean }>('select id, name, sort, active from areas order by sort, name'),
    q<{ id: string; name: string; kind: 'sales' | 'trainer'; active: boolean }>('select id, name, kind, active from people order by kind, name'),
    q<{ id: string; text: string; area_id: string }>('select id, text, area_id from aliases order by text'),
    loadAreas(period),
  ]);
  const assignment = current.areas.map((a) => ({ area_id: a.id, sales_id: a.salesId, trainer_id: a.trainerId }));
  return (
    <MasterClient
      key={period}
      period={period}
      areas={areas}
      people={people}
      aliases={aliases}
      assignment={assignment}
    />
  );
}
