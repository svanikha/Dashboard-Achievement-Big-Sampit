import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { unstable_cache } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { currentAdmin, SESSION_COOKIE } from './auth';
import { q1 } from './db';

/**
 * Login sales & trainer: satu password bersama yang diatur admin (disimpan sebagai hash di app_secrets).
 * Setelah login, cookie bertanda tangan berisi nama dan masa berlaku. Kuncinya hash password itu sendiri,
 * jadi mengganti password otomatis mengeluarkan semua orang. Selama password belum diatur, dashboard terbuka.
 */
export const VIEWER_COOKIE = 'bs_viewer';
export const VIEWER_TAG = 'viewer-auth';
export const VIEWER_DAYS = 30;

export const viewerPasswordHash = unstable_cache(
  async () => (await q1<{ value: string }>(`select value from app_secrets where key = 'viewer_password'`))?.value ?? null,
  ['viewer-password'],
  { tags: [VIEWER_TAG], revalidate: 3600 },
);

const sign = (key: string, payload: string) => createHmac('sha256', key).update(payload).digest('base64url');

export function makeViewerToken(key: string, name: string, expires: Date) {
  const payload = `${Buffer.from(name).toString('base64url')}.${Math.floor(+expires / 1000)}`;
  return `${payload}.${sign(key, payload)}`;
}

export function readViewerToken(key: string, token: string | undefined): string | null {
  if (!token) return null;
  const [n, exp, sig] = token.split('.');
  if (!n || !exp || !sig) return null;
  const good = Buffer.from(sign(key, `${n}.${exp}`));
  const got = Buffer.from(sig);
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  return Buffer.from(n, 'base64url').toString();
}

/** Nama viewer yang login, 'admin' untuk admin, atau null. open = password belum diatur (dashboard terbuka). */
export async function currentViewer(): Promise<{ open: boolean; name: string | null }> {
  const key = await viewerPasswordHash();
  if (!key) return { open: true, name: null };
  const store = await cookies();
  const name = readViewerToken(key, store.get(VIEWER_COOKIE)?.value);
  if (name) return { open: false, name };
  if (store.get(SESSION_COOKIE) && (await currentAdmin())) return { open: false, name: 'admin' };
  return { open: false, name: null };
}

/** Dipanggil di setiap halaman dashboard: arahkan ke /masuk kalau belum login. */
export async function requireViewer(next = '/') {
  const v = await currentViewer();
  if (!v.open && !v.name) redirect(`/masuk?next=${encodeURIComponent(next)}`);
  return v;
}

/** Akun lihat tambahan (manajemen, PIC, dll.) yang diatur admin, satu nama per baris. Disimpan di database, bukan di repo. */
export async function extraViewers(): Promise<string[]> {
  const row = await q1<{ value: string }>(`select value from app_secrets where key = 'viewer_extra'`).catch(() => null);
  return parseViewerList(row?.value ?? '');
}

export function parseViewerList(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const n = raw.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!n || seen.has(n.toUpperCase())) continue;
    seen.add(n.toUpperCase());
    out.push(n);
  }
  return out.slice(0, 200);
}
