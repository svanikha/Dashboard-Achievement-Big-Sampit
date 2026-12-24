import { q, q1 } from '@/lib/db';
import { loadSettings } from '@/lib/data';
import { SettingsForm } from './SettingsForm';
import { ViewerAccess } from './ViewerAccess';
import { extraViewers } from '@/lib/viewer';
import { HeroesTargets } from './HeroesTargets';
import { AREA_PROGRAM, HEROES } from '@/lib/heroes';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const [s, secret, logins, extra, ht, at] = await Promise.all([
    loadSettings(),
    q1<{ updated_at: string }>(`select updated_at from app_secrets where key = 'viewer_password'`),
    q<{ name: string; at: string }>('select name, at from viewer_logins order by at desc limit 20'),
    extraViewers(),
    q1<{ value: string }>(`select value from app_secrets where key = 'heroes_targets'`),
    q1<{ value: string }>(`select value from app_secrets where key = 'heroes_area_targets'`),
  ]);
  const areaDefault = Object.entries(AREA_PROGRAM.targets).map(([k, v]) => `${k} = ${v}`).join('\n');
  return (
    <div className="flex flex-col gap-6">
      <ViewerAccess extra={extra} active={!!secret} updatedAt={secret ? String(secret.updated_at) : null} logins={logins.map((l) => ({ name: l.name, at: String(new Date(l.at).toISOString()) }))} />
      <HeroesTargets initial={at?.value ?? areaDefault} title={AREA_PROGRAM.title} period={`${AREA_PROGRAM.start} s/d ${AREA_PROGRAM.end}`} kind="area" />
      <HeroesTargets initial={ht?.value ?? ''} title={HEROES.name} period={`${HEROES.start} s/d ${HEROES.end}`} />
      <SettingsForm s={s} />
    </div>
  );
}
