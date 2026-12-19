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

/** Membuat akun Admin Utama dari ADMIN_EMAIL/ADMIN_PASSWORD saat login pertama (sekali saja). */
async function bootstrapAdminUtama(email: string, password: string) {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD;
  if (!envEmail || !envPass || email !== envEmail || password !== envPass) return;
  const exists = await q1(`select 1 from admins where role = 'admin_utama'`);
  if (exists) return;
  await q(
    `insert into admins (name, email, password_hash, role, active, must_change_password)
     values ('Admin Utama', $1, $2, 'admin_utama', true, true)
     on conflict (email) do update set role = 'admin_utama', password_hash = excluded.password_hash, active = true, must_change_password = true`,
    [email, await hashPassword(password)],
  );
  await audit(null, 'buat Admin Utama', email);
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = schema.safeParse({ email: form.get('email'), password: form.get('password') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;
  try {
    await bootstrapAdminUtama(email, password);
  } catch (e) {
    return { error: `Tidak bisa tersambung ke database: ${(e as Error).message}` };
  }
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
  if (process.env.ADMIN_PASSWORD && parsed.data.password === process.env.ADMIN_PASSWORD) return { error: 'Pakai password baru yang berbeda dari password awal.' };
  await q('update admins set password_hash = $1, must_change_password = false where id = $2', [await hashPassword(parsed.data.password), me.id]);
  // Keluarkan sesi lain milik admin ini, lalu buat sesi baru.
  await q('delete from sessions where admin_id = $1', [me.id]);
  await createSession(me.id);
  redirect('/admin');
}

