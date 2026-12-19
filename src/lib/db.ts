import 'server-only';
import { Pool, types, type PoolClient, type QueryResultRow } from 'pg';
import { SCHEMA_SQL, SCHEMA_VERSION, SEED_SQL } from './schema';

// numeric & bigint dikembalikan sebagai angka, bukan teks.
types.setTypeParser(1700, (v) => parseFloat(v));
types.setTypeParser(20, (v) => Number(v));

export const DATABASE_URL = process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? '';
export const isConfigured = () => Boolean(DATABASE_URL);

const g = globalThis as unknown as { __pool?: Pool; __schema?: Promise<void> };

function pool(): Pool {
  if (!g.__pool) {
    const local = /localhost|127\.0\.0\.1/.test(DATABASE_URL);
    g.__pool = new Pool({ connectionString: DATABASE_URL, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000, ssl: local ? undefined : { rejectUnauthorized: false } });
  }
  return g.__pool;
}

/** Membuat tabel dan data awal sekali per proses (aman dijalankan berulang). */
export function ensureSchema(): Promise<void> {
  g.__schema ??= (async () => {
    let c: PoolClient;
    try {
      c = await pool().connect();
    } catch (e) {
      // Gagal tersambung (mis. database Neon baru bangun): jangan simpan kegagalan, coba lagi di permintaan berikutnya.
      g.__schema = undefined;
      throw e;
    }
    // Jalur cepat (1 query): skema sudah terbaru, tidak perlu kunci. Penting untuk server yang baru menyala.
    try {
      const v = await c.query<{ version: number }>('select version from schema_meta where id = 1');
      if ((v.rows[0]?.version ?? 0) >= SCHEMA_VERSION) { c.release(); return; }
    } catch {
      // tabel schema_meta belum ada: lanjut ke pembuatan skema
    }
    try {
      await c.query('select pg_advisory_lock(727001)');
      const has = await c.query(`select to_regclass('public.schema_meta') is not null as ok`);
      let version = 0;
      if (has.rows[0].ok) version = (await c.query('select version from schema_meta where id = 1')).rows[0]?.version ?? 0;
      if (version < SCHEMA_VERSION) {
        await c.query('begin');
        await c.query(SCHEMA_SQL);
        await c.query(SEED_SQL);
        await c.query('insert into schema_meta (id, version) values (1, $1) on conflict (id) do update set version = excluded.version', [SCHEMA_VERSION]);
        await c.query('commit');
      }
    } catch (e) {
      await c.query('rollback').catch(() => {});
      g.__schema = undefined;
      throw e;
    } finally {
      await c.query('select pg_advisory_unlock(727001)').catch(() => {});
      c.release();
    }
  })();
  return g.__schema;
}

export async function q<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const r = await pool().query<T>(text, params);
  return r.rows;
}

export async function q1<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(text, params))[0];
}

/** Menjalankan beberapa perintah dalam satu transaksi. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  await ensureSchema();
  const c = await pool().connect();
  try {
    await c.query('begin');
    const out = await fn(c);
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
