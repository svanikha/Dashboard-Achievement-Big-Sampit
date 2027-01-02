'use server';
/* Semua perubahan data oleh admin. Setiap fungsi memeriksa login admin di server lebih dulu. */
import { revalidatePath, updateTag } from 'next/cache';
import { DATA_TAG } from '@/lib/cached';
import { AREA_PROGRAMS, LONG_PROGRAM } from '@/lib/heroes';
import { OLD_UPLOAD_PAGE, UPLOAD_PARSER } from '@/lib/uploadVersion';
import { z } from 'zod';
import { audit, hashPassword, requireAdmin } from '@/lib/auth';
import { parseViewerList, VIEWER_TAG } from '@/lib/viewer';
import { q, tx } from '@/lib/db';
import { norm } from '@/lib/parse';
import { parseTargets } from '@/lib/heroes';
import { parsePrices } from '@/lib/prices';

export type Result = { error?: string; ok?: string };

const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Periode tidak valid.');
const uuid = z.string().uuid();

async function run(fn: () => Promise<string | void>): Promise<Result> {
  try {
    const ok = await fn();
    updateTag(DATA_TAG);
    revalidatePath('/', 'layout');
    return { ok: ok || 'Tersimpan.' };
  } catch (e) {
    if (e && typeof e === 'object' && 'digest' in e) throw e; // redirect dari requireAdmin
    const m = (e as Error).message;
    if (/duplicate key/.test(m)) return { error: 'Nama ini sudah ada.' };
    return { error: m };
  }
}

/* ---------- Upload Verification Data ---------- */

const monthMeta = z.object({
  period, lastDay: z.number().int().min(0).max(31), hp: z.number(), iot: z.number(), rowCount: z.number().int(),
  promoters: z.array(z.object({ area_id: uuid, name: z.string().min(1).max(120), units: z.number(), iot: z.number().default(0), series: z.record(z.string().max(80), z.number()).default({}), store: z.string().max(200).default('') })).max(5000).default([]),
});

/** Langkah 1: buat catatan upload (status "proses") per bulan. */
export async function beginVerificationUpload(input: { fileName: string; mode: 'replace' | 'append'; months: z.infer<typeof monthMeta>[]; parser?: number }): Promise<Result & { ids?: Record<string, string> }> {
  const me = await requireAdmin();
  if (input.parser !== UPLOAD_PARSER) return { error: OLD_UPLOAD_PAGE };
  const months = z.array(monthMeta).min(1).parse(input.months);
  const ids: Record<string, string> = {};
  for (const m of months) {
    const [r] = await q<{ id: string }>(
      `insert into uploads (kind, period, file_name, row_count, as_of_day, summary, status, created_by, created_by_name)
       values ('verification', $1, $2, $3, $4, $5, 'proses', $6, $7) returning id`,
      [m.period, String(input.fileName).slice(0, 200), m.rowCount, m.lastDay, { hp: m.hp, iot: m.iot, mode: input.mode }, me.id, me.name]);
    ids[m.period] = r.id;
    if (m.promoters.length) {
      await q(`insert into promoters (upload_id, period, area_id, name, units, iot, series, store)
               select $1, $2, a, n, u, i, s::jsonb, st from unnest($3::uuid[], $4::text[], $5::numeric[], $6::numeric[], $7::text[], $8::text[]) as t(a, n, u, i, s, st)`,
        [r.id, m.period, m.promoters.map((x) => x.area_id), m.promoters.map((x) => x.name), m.promoters.map((x) => x.units),
          m.promoters.map((x) => x.iot), m.promoters.map((x) => JSON.stringify(x.series)), m.promoters.map((x) => x.store)]);
    }
  }
  return { ids };
}

const dailyRow = z.object({ day: z.number().int().min(1).max(31), area_id: uuid, series: z.string().max(80), category: z.enum(['HP', 'IoT']), store: z.string().max(200), qty: z.number() });

/** Langkah 2: kirim baris harian sedikit demi sedikit. */
export async function appendDailyRows(uploadId: string, rows: z.infer<typeof dailyRow>[]): Promise<Result> {
  await requireAdmin();
  const id = uuid.parse(uploadId);
  const list = z.array(dailyRow).max(5000).parse(rows);
  const up = await q<{ period: string }>(`select period from uploads where id = $1 and status = 'proses'`, [id]);
  if (!up[0]) return { error: 'Upload tidak ditemukan atau sudah selesai.' };
  await q(
    `insert into daily_sales (upload_id, period, day, area_id, series, category, store, qty)
     select $1, $2, * from unnest($3::int[], $4::uuid[], $5::text[], $6::text[], $7::text[], $8::numeric[])`,
    [id, up[0].period, list.map((r) => r.day), list.map((r) => r.area_id), list.map((r) => r.series), list.map((r) => r.category), list.map((r) => r.store), list.map((r) => r.qty)]);
  return { ok: 'ok' };
}

const promoterDay = z.object({ area_id: uuid, name: z.string().min(1).max(120), day: z.number().int().min(1).max(31), model: z.string().max(120), series: z.string().max(80), category: z.enum(['HP', 'IoT']), qty: z.number(), value: z.number().default(0), priced: z.number().default(0), variant: z.string().max(40).default(''), color: z.string().max(60).default('') });

/** Langkah 2b: penjualan harian per promoter per tipe, sedikit demi sedikit. */
export async function appendPromoterDays(uploadId: string, rows: z.infer<typeof promoterDay>[]): Promise<Result> {
  await requireAdmin();
  const id = uuid.parse(uploadId);
  const list = z.array(promoterDay).max(5000).parse(rows);
  const up = await q<{ period: string }>(`select period from uploads where id = $1 and status = 'proses'`, [id]);
  if (!up[0]) return { error: 'Upload tidak ditemukan atau sudah selesai.' };
  await q(
    `insert into promoter_daily (upload_id, period, area_id, name, day, model, series, category, qty, value, priced, variant, color)
     select $1, $2, * from unnest($3::uuid[], $4::text[], $5::int[], $6::text[], $7::text[], $8::text[], $9::numeric[], $10::numeric[], $11::numeric[], $12::text[], $13::text[])`,
    [id, up[0].period, list.map((r) => r.area_id), list.map((r) => r.name), list.map((r) => r.day), list.map((r) => r.model), list.map((r) => r.series), list.map((r) => r.category), list.map((r) => r.qty), list.map((r) => r.value), list.map((r) => r.priced), list.map((r) => r.variant), list.map((r) => r.color)]);
  return { ok: 'ok' };
}

const modelDay = z.object({ area_id: uuid, day: z.number().int().min(1).max(31), model: z.string().max(120), category: z.enum(['HP', 'IoT']), qty: z.number(), value: z.number().default(0), priced: z.number().default(0) });

/** Langkah 2c: penjualan harian per area per tipe (semua karyawan). */
export async function appendModelDays(uploadId: string, rows: z.infer<typeof modelDay>[]): Promise<Result> {
  await requireAdmin();
  const id = uuid.parse(uploadId);
  const list = z.array(modelDay).max(5000).parse(rows);
  const up = await q<{ period: string }>(`select period from uploads where id = $1 and status = 'proses'`, [id]);
  if (!up[0]) return { error: 'Upload tidak ditemukan atau sudah selesai.' };
  await q(
    `insert into model_daily (upload_id, period, area_id, day, model, category, qty, value, priced)
     select $1, $2, * from unnest($3::uuid[], $4::int[], $5::text[], $6::text[], $7::numeric[], $8::numeric[], $9::numeric[])`,
    [id, up[0].period, list.map((r) => r.area_id), list.map((r) => r.day), list.map((r) => r.model), list.map((r) => r.category), list.map((r) => r.qty), list.map((r) => r.value), list.map((r) => r.priced)]);
  return { ok: 'ok' };
}

/** Langkah 3: aktifkan upload. Mode ganti: data lama bulan itu ditandai "diganti" dan barisnya dihapus. */
export async function finishVerificationUpload(ids: string[], mode: 'replace' | 'append'): Promise<Result> {
  await requireAdmin();
  const list = z.array(uuid).parse(ids);
  return run(async () => {
    await tx(async (c) => {
      for (const id of list) {
        const { rows } = await c.query<{ period: string }>(`update uploads set status = 'aktif' where id = $1 and status = 'proses' returning period`, [id]);
        if (!rows[0]) continue;
        if (mode === 'replace') {
          const old = await c.query<{ id: string }>(`update uploads set status = 'diganti' where kind = 'verification' and period = $1 and status = 'aktif' and id <> $2 returning id`, [rows[0].period, id]);
          if (old.rows.length) {
            await c.query('delete from daily_sales where upload_id = any($1::uuid[])', [old.rows.map((o) => o.id)]);
            await c.query('delete from promoters where upload_id = any($1::uuid[])', [old.rows.map((o) => o.id)]);
            await c.query('delete from promoter_daily where upload_id = any($1::uuid[])', [old.rows.map((o) => o.id)]);
            await c.query('delete from model_daily where upload_id = any($1::uuid[])', [old.rows.map((o) => o.id)]);
          }
        }
      }
    });
    return 'Upload tersimpan.';
  });
}

export async function abortUpload(ids: string[]): Promise<Result> {
  await requireAdmin();
  await q(`delete from uploads where id = any($1::uuid[]) and status = 'proses'`, [z.array(uuid).parse(ids)]);
  return { ok: 'Dibatalkan.' };
}

/* ---------- Upload rekap (PO / Sell In / KPI manual) ---------- */

const rekapInput = z.object({
  period, kpiId: uuid, fileName: z.string().max(200), asOf: z.number().int().min(1).max(31), mode: z.enum(['replace', 'append']), saveTargets: z.boolean(),
  rows: z.array(z.object({ area_id: uuid, actual: z.number(), target: z.number().nullable() })).min(1).max(500),
  people: z.array(z.object({ area_id: uuid, name: z.string().min(1).max(120), position: z.string().max(80), model: z.string().max(120), qty: z.number(), picked: z.number(), other: z.boolean().optional(), pickup_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(), variant: z.string().max(40).optional(), color: z.string().max(60).optional() })).max(20000).optional(),
  sellIn: z.object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    lines: z.array(z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), area_id: uuid, store: z.string().max(160), model: z.string().max(120), qty: z.number(), value: z.number() })).max(60000),
  }).optional(),
});

export async function saveRekap(input: z.infer<typeof rekapInput> & { parser?: number }): Promise<Result> {
  const me = await requireAdmin();
  if (input.parser !== UPLOAD_PARSER) return { error: OLD_UPLOAD_PAGE };
  const v = rekapInput.parse(input);
  return run(async () => {
    const agg = new Map<string, { actual: number; target: number | null }>();
    v.rows.forEach((x) => { const a = agg.get(x.area_id) ?? { actual: 0, target: null }; a.actual += x.actual; if (x.target != null) a.target = (a.target ?? 0) + x.target; agg.set(x.area_id, a); });
    await tx(async (c) => {
      const { rows } = await c.query<{ id: string }>(
        `insert into uploads (kind, period, kpi_id, file_name, row_count, as_of_day, summary, status, created_by, created_by_name)
         values ('rekap', $1, $2, $3, $4, $5, $6, 'aktif', $7, $8) returning id`,
        [v.period, v.kpiId, v.fileName, v.rows.length, v.asOf, { areas: agg.size, total: [...agg.values()].reduce((s, a) => s + a.actual, 0), mode: v.mode, ...(v.sellIn ? { sellin_from: v.sellIn.from, sellin_to: v.sellIn.to, sellin_lines: v.sellIn.lines.length } : {}) }, me.id, me.name]);
      const upId = rows[0].id;
      if (v.mode === 'replace') await c.query(`update uploads set status = 'diganti' where kind = 'rekap' and period = $1 and kpi_id = $2 and status = 'aktif' and id <> $3`, [v.period, v.kpiId, upId]);
      const sl = v.sellIn?.lines ?? [];
      for (let i = 0; i < sl.length; i += 5000) {
        const ch = sl.slice(i, i + 5000);
        await c.query(
          `insert into sellin_lines (upload_id, day, area_id, store, model, qty, value)
           select $1, * from unnest($2::date[], $3::uuid[], $4::text[], $5::text[], $6::numeric[], $7::numeric[])`,
          [upId, ch.map((x) => x.day), ch.map((x) => x.area_id), ch.map((x) => x.store), ch.map((x) => x.model), ch.map((x) => x.qty), ch.map((x) => x.value)]);
      }
      const ppl = v.people ?? [];
      for (let i = 0; i < ppl.length; i += 2000) {
        const ch = ppl.slice(i, i + 2000);
        await c.query(
          `insert into po_people (upload_id, period, kpi_id, area_id, name, position, model, qty, picked, other, pickup_date, variant, color)
           select $1, $2, $3, * from unnest($4::uuid[], $5::text[], $6::text[], $7::text[], $8::numeric[], $9::numeric[], $10::boolean[], $11::date[], $12::text[], $13::text[])`,
          [upId, v.period, v.kpiId, ch.map((x) => x.area_id), ch.map((x) => x.name), ch.map((x) => x.position), ch.map((x) => x.model), ch.map((x) => x.qty), ch.map((x) => x.picked), ch.map((x) => !!x.other), ch.map((x) => x.pickup_date ?? null), ch.map((x) => x.variant ?? ''), ch.map((x) => x.color ?? '')]);
      }
      for (const [areaId, a] of agg) {
        await c.query(
          `insert into actuals (period, area_id, kpi_id, value, as_of_day, upload_id) values ($1, $2, $3, $4, $5, $6)
           on conflict (period, area_id, kpi_id) do update set value = ${v.mode === 'append' ? 'actuals.value + ' : ''}excluded.value, as_of_day = excluded.as_of_day, upload_id = excluded.upload_id`,
          [v.period, areaId, v.kpiId, a.actual, v.asOf, upId]);
        if (v.saveTargets && a.target != null) {
          await c.query(`insert into targets (period, area_id, kpi_id, value) values ($1, $2, $3, $4) on conflict (period, area_id, kpi_id) do update set value = excluded.value`, [v.period, areaId, v.kpiId, a.target]);
        }
      }
    });
    return `Tersimpan untuk ${agg.size} area. Dashboard sudah diperbarui.`;
  });
}

export async function rollbackUpload(id: string): Promise<Result> {
  await requireAdmin();
  return run(async () => { await q('delete from uploads where id = $1', [uuid.parse(id)]); return 'Upload dibatalkan. Dashboard sudah diperbarui.'; });
}

/* ---------- Alias ---------- */

export async function addAlias(text: string, areaId: string): Promise<Result> {
  await requireAdmin();
  const t = norm(text);
  if (!t) return { error: 'Nama alias kosong.' };
  return run(async () => { await q('insert into aliases (text, area_id) values ($1, $2) on conflict (text) do update set area_id = excluded.area_id', [t, uuid.parse(areaId)]); return `Alias ${t} tersimpan.`; });
}

export async function deleteAlias(id: string): Promise<Result> {
  await requireAdmin();
  return run(async () => { await q('delete from aliases where id = $1', [uuid.parse(id)]); return 'Alias dihapus.'; });
}

/* ---------- Target ---------- */

export async function saveTargets(p: string, rows: { area_id: string; kpi_id: string; value: number }[]): Promise<Result> {
  await requireAdmin();
  const per = period.parse(p);
  const list = z.array(z.object({ area_id: uuid, kpi_id: uuid, value: z.number().min(0) })).max(2000).parse(rows);
  return run(async () => {
    await q(
      `insert into targets (period, area_id, kpi_id, value) select $1, * from unnest($2::uuid[], $3::uuid[], $4::numeric[])
       on conflict (period, area_id, kpi_id) do update set value = excluded.value`,
      [per, list.map((r) => r.area_id), list.map((r) => r.kpi_id), list.map((r) => r.value)]);
    return 'Target tersimpan. Target trainer ikut terhitung otomatis.';
  });
}

/* ---------- Master data ---------- */

export async function saveAssignments(p: string, rows: { area_id: string; sales_id: string | null; trainer_id: string | null }[]): Promise<Result> {
  await requireAdmin();
  const per = period.parse(p);
  const list = z.array(z.object({ area_id: uuid, sales_id: uuid.nullable(), trainer_id: uuid.nullable() })).parse(rows);
  return run(async () => {
    await tx(async (c) => {
      for (const r of list) {
        await c.query(`insert into assignments (period, area_id, sales_id, trainer_id) values ($1, $2, $3, $4)
                       on conflict (period, area_id) do update set sales_id = excluded.sales_id, trainer_id = excluded.trainer_id`, [per, r.area_id, r.sales_id, r.trainer_id]);
      }
    });
    return 'Penugasan tersimpan.';
  });
}

const name = z.string().trim().min(1, 'Nama wajib diisi.').max(100);

export async function saveArea(id: string, v: { name: string; sort: number; active: boolean }): Promise<Result> {
  await requireAdmin();
  return run(async () => { await q('update areas set name = $2, sort = $3, active = $4 where id = $1', [uuid.parse(id), name.parse(v.name), Math.round(v.sort) || 0, !!v.active]); return `Area ${v.name} tersimpan.`; });
}

export async function addArea(n: string): Promise<Result> {
  await requireAdmin();
  return run(async () => { await q('insert into areas (name, sort) values ($1, (select coalesce(max(sort), 0) + 1 from areas))', [name.parse(n)]); return `Area ${n} ditambahkan. Atur sales dan trainer-nya di Penugasan.`; });
}

export async function savePerson(id: string, v: { name: string; active: boolean }): Promise<Result> {
  await requireAdmin();
  return run(async () => { await q('update people set name = $2, active = $3 where id = $1', [uuid.parse(id), name.parse(v.name), !!v.active]); return `${v.name} tersimpan.`; });
}

export async function addPerson(n: string, kind: 'sales' | 'trainer'): Promise<Result> {
  await requireAdmin();
  return run(async () => { await q('insert into people (name, kind) values ($1, $2)', [name.parse(n), z.enum(['sales', 'trainer']).parse(kind)]); return `${n} ditambahkan.`; });
}

/** Isi cepat nama sales & trainer: satu baris per area, format "Area | Sales | Trainer". Berlaku untuk semua bulan
 *  yang belum punya penugasan sendiri. */
export async function importAssignments(text: string): Promise<Result> {
  await requireAdmin();
  return run(async () => {
    const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const missing: string[] = [];
    let n = 0;
    await tx(async (c) => {
      const areas = (await c.query<{ id: string; name: string }>('select id, name from areas')).rows;
      for (const line of lines) {
        const [areaName, salesName, trainerName] = line.split(/\s*[|;\t]\s*/);
        const area = areas.find((a) => norm(a.name) === norm(areaName));
        if (!area) { missing.push(areaName); continue; }
        const person = async (nm: string | undefined, kind: string) => {
          if (!nm || /^(-|non-?trainer|kosong)$/i.test(nm)) return null;
          const r = await c.query<{ id: string }>(`insert into people (name, kind) values ($1, $2) on conflict (name, kind) do update set active = true returning id`, [nm.trim(), kind]);
          return r.rows[0].id;
        };
        const s = await person(salesName, 'sales');
        const t = await person(trainerName, 'trainer');
        await c.query(`insert into assignments (period, area_id, sales_id, trainer_id) values ('2000-01', $1, $2, $3)
                       on conflict (period, area_id) do update set sales_id = excluded.sales_id, trainer_id = excluded.trainer_id`, [area.id, s, t]);
        n++;
      }
    });
    return `${n} area terisi.${missing.length ? ` Area tidak dikenal: ${missing.join(', ')}.` : ''}`;
  });
}

/* ---------- KPI & seri ---------- */

const kpiFields = z.object({ name, unit: z.enum(['unit', 'rupiah']), source: z.enum(['so_hp', 'so_iot', 'manual']), weight: z.number().min(0), sort: z.number(), active: z.boolean() });

export async function saveKpi(id: string, v: z.infer<typeof kpiFields>): Promise<Result> {
  await requireAdmin();
  const k = kpiFields.parse(v);
  return run(async () => { await q('update kpis set name = $2, unit = $3, source = $4, weight = $5, sort = $6, active = $7 where id = $1', [uuid.parse(id), k.name, k.unit, k.source, k.weight, Math.round(k.sort), k.active]); return `KPI ${k.name} tersimpan.`; });
}

export async function addKpi(v: { name: string; unit: string; source: string }): Promise<Result> {
  await requireAdmin();
  const k = kpiFields.pick({ name: true, unit: true, source: true }).parse(v);
  const code = k.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + Date.now().toString(36).slice(-4);
  return run(async () => { await q('insert into kpis (code, name, unit, source, sort) values ($1, $2, $3, $4, (select coalesce(max(sort), 0) + 1 from kpis))', [code, k.name, k.unit, k.source]); return `KPI ${k.name} ditambahkan. Isi targetnya di menu Target.`; });
}

const regex = z.string().min(1).refine((s) => { try { new RegExp(s, 'i'); return true; } catch { return false; } }, 'Pola tidak valid.');
const seriesFields = z.object({ name, category: z.enum(['HP', 'IoT']), pattern: regex, sort: z.number() });

export async function saveSeries(id: string, v: z.infer<typeof seriesFields>): Promise<Result> {
  await requireAdmin();
  const parsed = seriesFields.safeParse(v);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const s = parsed.data;
  return run(async () => {
    await tx(async (c) => {
      const old = await c.query<{ name: string }>('select name from series where id = $1', [uuid.parse(id)]);
      await c.query('update series set name = $2, category = $3, pattern = $4, sort = $5 where id = $1', [id, s.name, s.category, s.pattern, Math.round(s.sort)]);
      if (old.rows[0] && old.rows[0].name !== s.name) await c.query('update daily_sales set series = $2 where series = $1', [old.rows[0].name, s.name]);
    });
    return `Seri ${s.name} tersimpan. Pola baru berlaku untuk upload berikutnya.`;
  });
}

export async function addSeries(v: { name: string; category: string; pattern: string }): Promise<Result> {
  await requireAdmin();
  const parsed = seriesFields.omit({ sort: true }).safeParse(v);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const s = parsed.data;
  return run(async () => { await q('insert into series (name, category, pattern, sort) values ($1, $2, $3, (select coalesce(max(sort), 0) + 1 from series))', [s.name, s.category, s.pattern]); return `Seri ${s.name} ditambahkan.`; });
}

export async function deleteSeries(id: string): Promise<Result> {
  await requireAdmin();
  return run(async () => { await q('delete from series where id = $1', [uuid.parse(id)]); return 'Seri dihapus. Data yang sudah diupload tetap ada.'; });
}

/* ---------- Pengaturan ---------- */

const settingsFields = z.object({
  time_gone_mode: z.enum(['auto', 'manual']),
  time_gone_manual: z.number().gt(0).lte(1).nullable(),
  day_basis: z.enum(['calendar', 'workday']),
  score_cap: z.number().min(1).max(5),
  hide_non_trainer: z.boolean(),
  exclude_pattern: z.string().refine((s) => { try { new RegExp(s, 'i'); return true; } catch { return false; } }, 'Pola aksesoris tidak valid.'),
});

export async function saveSettings(v: z.infer<typeof settingsFields>): Promise<Result> {
  await requireAdmin();
  const parsed = settingsFields.safeParse(v);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const s = parsed.data;
  return run(async () => {
    await q(`update settings set time_gone_mode = $1, time_gone_manual = $2, day_basis = $3, score_cap = $4, hide_non_trainer = $5, exclude_pattern = $6 where id = 1`,
      [s.time_gone_mode, s.time_gone_manual, s.day_basis, s.score_cap, s.hide_non_trainer, s.exclude_pattern]);
    return 'Pengaturan tersimpan.';
  });
}

/* ---------- Login sales & trainer (password bersama) ---------- */

export async function setViewerPassword(password: string): Promise<Result> {
  const me = await requireAdmin();
  const pw = String(password ?? '');
  if (pw.length < 6) return { error: 'Password minimal 6 karakter.' };
  if (pw.length > 100) return { error: 'Password terlalu panjang.' };
  await q(`insert into app_secrets (key, value) values ('viewer_password', $1)
           on conflict (key) do update set value = excluded.value, updated_at = now()`, [await hashPassword(pw)]);
  await audit(me, 'atur password login sales & trainer', '-');
  updateTag(VIEWER_TAG);
  revalidatePath('/', 'layout');
  return { ok: 'Password tersimpan. Dashboard sekarang hanya bisa dibuka setelah login. Semua yang login sebelumnya perlu login ulang.' };
}

export async function setExtraViewers(text: string): Promise<Result> {
  const me = await requireAdmin();
  const list = parseViewerList(text);
  if (list.length) {
    await q(`insert into app_secrets (key, value) values ('viewer_extra', $1)
             on conflict (key) do update set value = excluded.value, updated_at = now()`, [list.join('\n')]);
  } else {
    await q(`delete from app_secrets where key = 'viewer_extra'`);
  }
  await audit(me, 'atur akun lihat tambahan', `${list.length} nama`);
  return { ok: list.length ? `${list.length} nama tersimpan. Mereka sekarang bisa memilih namanya di halaman login.` : 'Daftar akun tambahan dikosongkan.' };
}

export async function clearViewerPassword(): Promise<Result> {
  const me = await requireAdmin();
  await q(`delete from app_secrets where key = 'viewer_password'`);
  await audit(me, 'matikan login sales & trainer', '-');
  updateTag(VIEWER_TAG);
  revalidatePath('/', 'layout');
  return { ok: 'Login dimatikan. Dashboard terbuka untuk siapa saja yang punya link.' };
}

/* ---------- Target per PC untuk Reno17 Heroes (jalur persentase) ---------- */

export async function setHeroesTargets(text: string, kind: 'pc' | 'area' = 'pc', programKey?: string): Promise<Result> {
  const me = await requireAdmin();
  const raw = String(text ?? '').slice(0, 50_000);
  const n = Object.keys(parseTargets(raw)).length;
  const key = kind === 'area' ? ([...AREA_PROGRAMS, LONG_PROGRAM].find((p) => p.key === programKey)?.key ?? AREA_PROGRAMS[0].key) : 'heroes_targets';
  if (n) await q(`insert into app_secrets (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value, updated_at = now()`, [key, raw]);
  else await q(`delete from app_secrets where key = $1`, [key]);
  await audit(me, kind === 'area' ? 'atur target area Reno17' : 'atur target Reno17 Heroes', `${n} ${kind === 'area' ? 'area' : 'PC'}`);
  updateTag(DATA_TAG);
  if (kind === 'area') return { ok: n ? `Target ${n} area tersimpan. Ranking sales & trainer sudah diperbarui.` : 'Target area dikosongkan; kembali ke target bawaan.' };
  return { ok: n ? `Target ${n} PC tersimpan. Ranking persentase sudah diperbarui.` : 'Target dikosongkan.' };
}

/** Daftar PC yang sudah keluar: tidak lagi dibawa dari bulan lalu sebagai PC 0 unit. */
export async function setPcKeluar(text: string): Promise<Result> {
  const me = await requireAdmin();
  const list = [...new Set(String(text ?? '').split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 2000);
  if (list.length) await q(`insert into app_secrets (key, value) values ('pc_keluar', $1) on conflict (key) do update set value = excluded.value, updated_at = now()`, [list.join('\n')]);
  else await q(`delete from app_secrets where key = 'pc_keluar'`);
  await audit(me, 'atur daftar PC keluar', `${list.length} nama`);
  updateTag(DATA_TAG);
  return { ok: list.length ? `${list.length} nama PC keluar tersimpan. Mereka tidak lagi dihitung sebagai PC bulan ini.` : 'Daftar PC keluar dikosongkan.' };
}

/** Harga per tipe (Value PC), disimpan apa adanya; baris tanpa harga diabaikan saat dihitung. */
export async function setModelPrices(text: string): Promise<Result> {
  const me = await requireAdmin();
  const raw = String(text ?? '').slice(0, 50_000);
  const n = Object.keys(parsePrices(raw)).length;
  await q(`insert into app_secrets (key, value) values ('model_prices', $1) on conflict (key) do update set value = excluded.value, updated_at = now()`, [raw]);
  await audit(me, 'atur harga per tipe', `${n} tipe`);
  updateTag(DATA_TAG);
  return { ok: n ? `Harga ${n} tipe tersimpan. Value PC sudah diperbarui.` : 'Belum ada harga yang terisi.' };
}
