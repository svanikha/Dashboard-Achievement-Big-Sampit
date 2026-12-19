'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { audit, hashPassword, requireAdminUtama } from '@/lib/auth';
import { q, q1 } from '@/lib/db';

export type ActionState = { error?: string; ok?: string } | undefined;

const addSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 huruf.').max(100),
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(8, 'Password sementara minimal 8 karakter.'),
});

export async function addAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdminUtama();
  const parsed = addSchema.safeParse({ name: form.get('name'), email: form.get('email'), password: form.get('password') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password } = parsed.data;
  if (await q1('select 1 from admins where email = $1', [email])) return { error: 'Email ini sudah terdaftar.' };
  await q(`insert into admins (name, email, password_hash, role, active, must_change_password, created_by) values ($1, $2, $3, 'admin', true, true, $4)`,
    [name, email, await hashPassword(password), me.id]);
  await audit(me, 'tambah admin', email);
  revalidatePath('/admin/users');
  return { ok: `${name} ditambahkan. Kirim email dan password sementara ke ${name} secara pribadi; ${name} wajib ganti password saat login pertama.` };
}

const target = (id: string) => q1<{ id: string; email: string; role: string; active: boolean; name: string }>(
  'select id, email, role, active, name from admins where id = $1', [z.string().uuid().parse(id)]);

export async function resetPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdminUtama();
  const password = String(form.get('password') ?? '');
  if (password.length < 8) return { error: 'Password sementara minimal 8 karakter.' };
  const t = await target(String(form.get('user_id')));
  if (!t) return { error: 'Admin tidak ditemukan.' };
  if (t.role === 'admin_utama') return { error: 'Password Admin Utama diganti lewat menu Ganti password.' };
  await q('update admins set password_hash = $2, must_change_password = true where id = $1', [t.id, await hashPassword(password)]);
  await q('delete from sessions where admin_id = $1', [t.id]);
  await audit(me, 'reset password', t.email);
  revalidatePath('/admin/users');
  return { ok: `Password ${t.name} direset. ${t.name} wajib ganti password saat login berikutnya.` };
}

export async function toggleActive(form: FormData) {
  const me = await requireAdminUtama();
  const t = await target(String(form.get('user_id')));
  if (!t || t.role === 'admin_utama') return;
  await q('update admins set active = $2 where id = $1', [t.id, !t.active]);
  if (t.active) await q('delete from sessions where admin_id = $1', [t.id]);
  await audit(me, t.active ? 'nonaktifkan admin' : 'aktifkan admin', t.email);
  revalidatePath('/admin/users');
}

export async function deleteAdmin(form: FormData) {
  const me = await requireAdminUtama();
  const t = await target(String(form.get('user_id')));
  if (!t || t.role === 'admin_utama') return;
  await q('delete from admins where id = $1', [t.id]); // riwayat upload tetap (nama pengunggah tersimpan)
  await audit(me, 'hapus admin', t.email);
  revalidatePath('/admin/users');
}
