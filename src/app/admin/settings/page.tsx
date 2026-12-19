import { loadSettings } from '@/lib/data';
import { SettingsForm } from './SettingsForm';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  return <SettingsForm s={await loadSettings()} />;
}
