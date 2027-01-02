import { q, q1 } from '@/lib/db';
import { loadSettings, ROSTER_CTE } from '@/lib/data';
import { PcKeluar } from './PcKeluar';
import { SettingsForm } from './SettingsForm';
import { ViewerAccess } from './ViewerAccess';
import { extraViewers } from '@/lib/viewer';
import { HeroesTargets } from './HeroesTargets';
import { ModelPrices } from './ModelPrices';
import { parsePrices, priceKey } from '@/lib/prices';
import { compareModels } from '@/lib/parse';
import { AREA_PROGRAMS, HEROES, LONG_PROGRAM } from '@/lib/heroes';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const [s, secret, logins, extra, ht, at, mp, sold] = await Promise.all([
    loadSettings(),
    q1<{ updated_at: string }>(`select updated_at from app_secrets where key = 'viewer_password'`),
    q<{ name: string; at: string }>('select name, at from viewer_logins order by at desc limit 20'),
    extraViewers(),
    q1<{ value: string }>(`select value from app_secrets where key = 'heroes_targets'`),
    q<{ key: string; value: string }>(`select key, value from app_secrets where key = any($1::text[])`, [[...AREA_PROGRAMS, LONG_PROGRAM].map((p) => p.key)]),
    q1<{ value: string }>(`select value from app_secrets where key = 'model_prices'`),
    q<{ model: string; category: string }>(`select model, min(category) as category from v_promoter_daily
      where period >= to_char(now() - interval '2 months', 'YYYY-MM') and model <> '' group by 1`).catch(() => []),
  ]);
  const latest = (await q1<{ p: string | null }>(`select max(period) as p from v_promoters`).catch(() => null))?.p ?? null;
  const [pk, carried] = await Promise.all([
    q1<{ value: string }>(`select value from app_secrets where key = 'pc_keluar'`).catch(() => null),
    latest ? q<{ name: string }>(`${ROSTER_CTE} select name from roster where carried order by 1`, [latest]).catch(() => []) : Promise.resolve([]),
  ]);
  // Prefill harga: baris tersimpan + tipe yang terjual 2 bulan terakhir tapi belum ada di daftar.
  const saved = mp?.value ?? '';
  const priced = parsePrices(saved);
  const listed = new Set(saved.split(/\r?\n/).map((l) => priceKey(l.replace(/[=:;\t].*$/, '').replace(/\s+(Rp\.?\s*)?[\d.,]+\s*$/i, ''))));
  const soldSorted = [...sold].sort((a, b) => a.category.localeCompare(b.category) || compareModels(a.model, b.model));
  const extraLines = soldSorted.filter((m) => !listed.has(priceKey(m.model))).map((m) => `${m.model} = `);
  const priceText = [saved.trimEnd(), ...extraLines].filter(Boolean).join('\n');
  const missing = soldSorted.filter((m) => !priced[priceKey(m.model)]).map((m) => m.model);
  return (
    <div className="flex flex-col gap-6">
      <ViewerAccess extra={extra} active={!!secret} updatedAt={secret ? String(secret.updated_at) : null} logins={logins.map((l) => ({ name: l.name, at: String(new Date(l.at).toISOString()) }))} />
      {[LONG_PROGRAM, ...[...AREA_PROGRAMS].reverse()].map((p) => (
        <HeroesTargets key={p.key} programKey={p.key} initial={at.find((x) => x.key === p.key)?.value ?? Object.entries(p.targets).map(([k, v]) => `${k} = ${v}`).join('\n')} title={p.title} period={`${p.start} s/d ${p.end}`} kind="area" />
      ))}
      <HeroesTargets initial={ht?.value ?? ''} title={HEROES.name} period={`${HEROES.start} s/d ${HEROES.end}`} />
      <PcKeluar initial={pk?.value ?? ''} carried={carried.map((c) => c.name)} period={latest ?? '-'} />
      <ModelPrices initial={priceText} missing={missing} />
      <SettingsForm s={s} />
    </div>
  );
}
