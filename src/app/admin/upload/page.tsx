import { requireAdmin } from '@/lib/auth';
import { loadSeries, loadSettings } from '@/lib/data';
import { jakartaToday } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { UploadClient } from './UploadClient';

export const dynamic = 'force-dynamic';

export default async function UploadPage() {
  const me = await requireAdmin();
  const sb = await createClient();
  const [areas, aliases, series, settings, kpis, uploads, months] = await Promise.all([
    sb.from('areas').select('id,name').eq('active', true).order('sort'),
    sb.from('aliases').select('text,area_id'),
    loadSeries(sb),
    loadSettings(sb),
    sb.from('kpis').select('id,name,unit,source').eq('active', true).order('sort'),
    sb.from('uploads').select('id,kind,period,kpi_id,file_name,row_count,as_of_day,summary,status,created_by_name,created_at').order('created_at', { ascending: false }).limit(60),
    sb.from('v_period_last_day').select('period,last_day'),
  ]);
  return (
    <UploadClient
      me={{ id: me.user_id, name: me.name }}
      areas={areas.data ?? []}
      aliases={aliases.data ?? []}
      series={series}
      excludePattern={settings.exclude_pattern}
      kpis={(kpis.data ?? []).filter((k) => k.source === 'manual')}
      allKpis={kpis.data ?? []}
      uploads={uploads.data ?? []}
      monthStatus={Object.fromEntries((months.data ?? []).map((m) => [m.period, m.last_day]))}
      today={jakartaToday()}
    />
  );
}
