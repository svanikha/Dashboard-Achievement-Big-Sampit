import { loadSettings } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { SettingsForm } from './SettingsForm';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const s = await loadSettings(await createClient());
  return <SettingsForm s={s} />;
}
