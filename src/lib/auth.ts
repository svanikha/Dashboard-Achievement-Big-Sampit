import 'server-only';
import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { q, q1 } from './db';

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export const SESSION_COOKIE = 'bs_session';
const SESSION_DAYS = 30;

export type AdminProfile = { id: string; name: string; email: string; role: 'admin_utama' | 'admin'; active: boolean; must_change_password: boolean };

/** Hash password dengan scrypt + salt acak. Format: scrypt$<salt hex>$<hash hex>. */
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, saltHex, hashHex] = stored.split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const got = await scrypt(pw, Buffer.from(saltHex, 'hex'), expected.length);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export async function createSession(adminId: string) {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await q('insert into sessions (token_hash, admin_id, expires_at) values ($1, $2, $3)', [sha(token), adminId, expires]);
  await q('delete from sessions where expires_at < now()');
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await q('delete from sessions where token_hash = $1', [sha(token)]);
  store.delete(SESSION_COOKIE);
}

/** Admin yang sedang login (atau null). Admin nonaktif dianggap tidak login. */
export async function currentAdmin(): Promise<AdminProfile | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const a = await q1<AdminProfile>(
    `select a.id, a.name, a.email, a.role, a.active, a.must_change_password
       from sessions s join admins a on a.id = s.admin_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [sha(token)],
  );
  return a && a.active ? a : null;
}

/** Memastikan pengunjung adalah admin aktif. Dipakai di layout dan setiap server action admin. */
export async function requireAdmin(opts: { allowMustChange?: boolean } = {}): Promise<AdminProfile> {
  const a = await currentAdmin();
  if (!a) redirect('/login');
  if (a.must_change_password && !opts.allowMustChange) redirect('/ganti-password');
  return a;
}

export async function requireAdminUtama(): Promise<AdminProfile> {
  const a = await requireAdmin();
  if (a.role !== 'admin_utama') redirect('/admin');
  return a;
}

export async function audit(actor: { id: string; name: string } | null, action: string, email: string) {
  await q('insert into admin_audit (actor_id, actor_name, action, target_email) values ($1, $2, $3, $4)', [actor?.id ?? null, actor?.name ?? 'Sistem', action, email]);
}
