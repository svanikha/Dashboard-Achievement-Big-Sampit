'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { audit, createSession, destroySession, hashPassword, requireAdmin, verifyPassword } from '@/lib/auth';
import { q, q1 } from '@/lib/db';

export type FormState = { error?: string; ok?: string } | undefined;

const schema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

/** Nilai env tanpa spasi dan tanda kutip di ujung (sering ikut tertempel di Vercel). */
function envValue(name: string) {
  const v = process.env[name]?.trim();
  return v ? v.replace(/^(["'])(.*)\1$/, '$2').trim() : undefined;
}

/**
 * Membuat akun Admin Utama dari ADMIN_EMAIL/ADMIN_PASSWORD saat login pertama.
 * Dengan ADMIN_RESET=ya, login memakai pasangan env itu juga mereset password Admin Utama (untuk lupa password).
 * Mengembalikan pesan bantuan kalau login pertama gagal karena env, supaya penyebabnya jelas.
 */
async function bootstrapAdminUtama(email: string, password: string): Promise<string | undefined> {
  const envEmail = envValue('ADMIN_EMAIL')?.toLowerCase();
  const envPass = envValue('ADMIN_PASSWORD');
  const utama = await q1<{ id: string }>(`select id from admins where role = 'admin_utama'`);
  const reset = /^(ya|yes|true|1)$/i.test(envValue('ADMIN_RESET') ?? '');
  if (utama && !reset) return;
  if (!envEmail || !envPass) {
    return utama ? undefined : 'Web belum membaca ADMIN_EMAIL / ADMIN_PASSWORD. Di Vercel: Settings → Environment Variables, pastikan keduanya ada dan dicentang Production, lalu Redeploy.';
  }
  if (email !== envEmail) return utama ? undefined : 'Email ini tidak sama dengan ADMIN_EMAIL di Vercel. Cek ejaannya.';
  if (password !== envPass) return utama ? undefined : 'Password tidak sama dengan ADMIN_PASSWORD di Vercel. Cek huruf besar/kecil dan spasi.';
  await q(
    `insert into admins (name, email, password_hash, role, active, must_change_password)
     values ('Admin Utama', $1, $2, 'admin_utama', true, true)
     on conflict (email) do update set role = 'admin_utama', password_hash = excluded.password_hash, active = true, must_change_password = true`,
    [email, await hashPassword(password)],
  );
  if (utama) await q(`update admins set role = 'admin' where role = 'admin_utama' and email <> $1`, [email]);
  await audit(null, utama ? 'reset Admin Utama (ADMIN_RESET)' : 'buat Admin Utama', email);
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = schema.safeParse({ email: form.get('email'), password: form.get('password') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;
  let hint: string | undefined;
  try {
    hint = await bootstrapAdminUtama(email, password);
  } catch (e) {
    return { error: `Tidak bisa tersambung ke database. Di Vercel buka Storage dan pastikan database Neon sudah di-Connect ke project ini, lalu Redeploy. (${(e as Error).message})` };
  }
  if (hint) return { error: hint };
  const a = await q1<{ id: string; password_hash: string; active: boolean; must_change_password: boolean }>(
    'select id, password_hash, active, must_change_password from admins where email = $1', [email]);
  if (!a || !(await verifyPassword(password, a.password_hash))) return { error: 'Email atau password salah.' };
  if (!a.active) return { error: 'Akun ini sedang dinonaktifkan. Hubungi Admin Utama.' };
  await createSession(a.id);
  await q('update admins set last_login = now() where id = $1', [a.id]);
  redirect(a.must_change_password ? '/ganti-password' : '/admin');
}

export async function signOut() {
  await destroySession();
  redirect('/login');
}

const pwSchema = z.object({
  password: z.string().min(8, 'Password minimal 8 karakter.'),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { message: 'Konfirmasi password tidak sama.' });

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = pwSchema.safeParse({ password: form.get('password'), confirm: form.get('confirm') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const me = await requireAdmin({ allowMustChange: true });
  if (envValue('ADMIN_PASSWORD') && parsed.data.password === envValue('ADMIN_PASSWORD')) return { error: 'Pakai password baru yang berbeda dari password awal.' };
  await q('update admins set password_hash = $1, must_change_password = false where id = $2', [await hashPassword(parsed.data.password), me.id]);
  // Keluarkan sesi lain milik admin ini, lalu buat sesi baru.
  await q('delete from sessions where admin_id = $1', [me.id]);
  await createSession(me.id);
  redirect('/admin');
}

