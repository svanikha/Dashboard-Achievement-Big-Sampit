import { q, q1 } from '@/lib/db';
import { loadSettings } from '@/lib/data';
import { SettingsForm } from './SettingsForm';
import { ViewerAccess } from './ViewerAccess';
import { extraViewers } from '@/lib/viewer';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const [s, secret, logins, extra] = await Promise.all([
    loadSettings(),
    q1<{ updated_at: string }>(`select updated_at from app_secrets where key = 'viewer_password'`),
    q<{ name: string; at: string }>('select name, at from viewer_logins order by at desc limit 20'),
    extraViewers(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <ViewerAccess extra={extra} active={!!secret} updatedAt={secret ? String(secret.updated_at) : null} logins={logins.map((l) => ({ name: l.name, at: String(new Date(l.at).toISOString()) }))} />
      <SettingsForm s={s} />
    </div>
  );
}
