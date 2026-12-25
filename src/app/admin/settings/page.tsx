import { q, q1 } from '@/lib/db';
import { loadSettings } from '@/lib/data';
import { SettingsForm } from './SettingsForm';
import { ViewerAccess } from './ViewerAccess';
import { extraViewers } from '@/lib/viewer';
import { HeroesTargets } from './HeroesTargets';
import { ModelPrices } from './ModelPrices';
import { parsePrices, priceKey } from '@/lib/prices';
import { compareModels } from '@/lib/parse';
import { AREA_PROGRAM, HEROES } from '@/lib/heroes';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const [s, secret, logins, extra, ht, at, mp, sold] = await Promise.all([
    loadSettings(),
    q1<{ updated_at: string }>(`select updated_at from app_secrets where key = 'viewer_password'`),
    q<{ name: string; at: string }>('select name, at from viewer_logins order by at desc limit 20'),
    extraViewers(),
    q1<{ value: string }>(`select value from app_secrets where key = 'heroes_targets'`),
    q1<{ value: string }>(`select value from app_secrets where key = 'heroes_area_targets'`),
    q1<{ value: string }>(`select value from app_secrets where key = 'model_prices'`),
    q<{ model: string; category: string }>(`select model, min(category) as category from v_promoter_daily
      where period >= to_char(now() - interval '2 months', 'YYYY-MM') and model <> '' group by 1`).catch(() => []),
  ]);
  // Prefill harga: baris tersimpan + tipe yang terjual 2 bulan terakhir tapi belum ada di daftar.
  const saved = mp?.value ?? '';
  const priced = parsePrices(saved);
  const listed = new Set(saved.split(/\r?\n/).map((l) => priceKey(l.replace(/[=:;\t].*$/, '').replace(/\s+(Rp\.?\s*)?[\d.,]+\s*$/i, ''))));
  const soldSorted = [...sold].sort((a, b) => a.category.localeCompare(b.category) || compareModels(a.model, b.model));
  const extraLines = soldSorted.filter((m) => !listed.has(priceKey(m.model))).map((m) => `${m.model} = `);
  const priceText = [saved.trimEnd(), ...extraLines].filter(Boolean).join('\n');
  const missing = soldSorted.filter((m) => !priced[priceKey(m.model)]).map((m) => m.model);
  const areaDefault = Object.entries(AREA_PROGRAM.targets).map(([k, v]) => `${k} = ${v}`).join('\n');
  return (
    <div className="flex flex-col gap-6">
      <ViewerAccess extra={extra} active={!!secret} updatedAt={secret ? String(secret.updated_at) : null} logins={logins.map((l) => ({ name: l.name, at: String(new Date(l.at).toISOString()) }))} />
      <HeroesTargets initial={at?.value ?? areaDefault} title={AREA_PROGRAM.title} period={`${AREA_PROGRAM.start} s/d ${AREA_PROGRAM.end}`} kind="area" />
      <HeroesTargets initial={ht?.value ?? ''} title={HEROES.name} period={`${HEROES.start} s/d ${HEROES.end}`} />
      <ModelPrices initial={priceText} missing={missing} />
      <SettingsForm s={s} />
    </div>
  );
}
