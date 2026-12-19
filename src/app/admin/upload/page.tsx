import { requireAdmin } from '@/lib/auth';
import { q } from '@/lib/db';
import { loadSeries, loadSettings } from '@/lib/data';
import { jakartaToday } from '@/lib/format';
import { UploadClient } from './UploadClient';

export const dynamic = 'force-dynamic';

export default async function UploadPage() {
  const me = await requireAdmin();
  const [areas, aliases, series, settings, kpis, uploads, months] = await Promise.all([
    q<{ id: string; name: string }>('select id, name from areas where active order by sort, name'),
    q<{ text: string; area_id: string }>('select text, area_id from aliases'),
    loadSeries(),
    loadSettings(),
    q<{ id: string; name: string; unit: string; source: string }>('select id, name, unit, source from kpis where active order by sort'),
    q<{ id: string; kind: string; period: string; kpi_id: string | null; file_name: string | null; row_count: number; as_of_day: number | null; summary: Record<string, unknown>; status: string; created_by_name: string | null; created_at: Date }>(
      `select id, kind, period, kpi_id, file_name, row_count, as_of_day, summary, status, created_by_name, created_at from uploads where status <> 'proses' order by created_at desc limit 60`),
    q<{ period: string; last_day: number }>('select period, max(day) as last_day from v_sales group by period'),
  ]);
  return (
    <UploadClient
      me={{ id: me.id, name: me.name }}
      areas={areas}
      aliases={aliases}
      series={series}
      excludePattern={settings.exclude_pattern}
      kpis={kpis.filter((k) => k.source === 'manual')}
      allKpis={kpis}
      uploads={uploads.map((u) => ({ ...u, created_at: u.created_at.toISOString() }))}
      monthStatus={Object.fromEntries(months.map((m) => [m.period, m.last_day]))}
      today={jakartaToday()}
    />
  );
}
