'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdminUtama } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export type ActionState = { error?: string; ok?: string } | undefined;

const addSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 huruf.'),
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(8, 'Password sementara minimal 8 karakter.'),
});

async function audit(actor: { user_id: string; name: string }, action: string, email: string) {
  await createAdminClient().from('admin_audit').insert({ actor_id: actor.user_id, actor_name: actor.name, action, target_email: email });
}

export async function addAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdminUtama();
  const parsed = addSchema.safeParse({ name: form.get('name'), email: form.get('email'), password: form.get('password') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password } = parsed.data;
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) return { error: /already|registered|exists/i.test(error?.message ?? '') ? 'Email ini sudah terdaftar.' : `Gagal menambah admin: ${error?.message}` };
  const { error: e2 } = await admin.from('profiles').insert({ user_id: data.user.id, name, email, role: 'admin', active: true, must_change_password: true, created_by: me.user_id });
  if (e2) { await admin.auth.admin.deleteUser(data.user.id); return { error: `Gagal menyimpan profil: ${e2.message}` }; }
  await audit(me, 'tambah admin', email);
  revalidatePath('/admin/users');
  return { ok: `${name} ditambahkan. Kirim email dan password sementara ke ${name} secara pribadi; ${name} wajib ganti password saat login pertama.` };
}

async function target(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from('profiles').select('user_id,email,role,active,name').eq('user_id', userId).maybeSingle();
  return data;
}

export async function resetPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireAdminUtama();
  const userId = String(form.get('user_id'));
  const password = String(form.get('password') ?? '');
  if (password.length < 8) return { error: 'Password sementara minimal 8 karakter.' };
  const t = await target(userId);
  if (!t) return { error: 'Admin tidak ditemukan.' };
  if (t.role === 'admin_utama' && t.user_id !== me.user_id) return { error: 'Tidak bisa mereset Admin Utama.' };
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  if (error) return { error: `Gagal reset: ${error.message}` };
  await admin.from('profiles').update({ must_change_password: true }).eq('user_id', userId);
  await audit(me, 'reset password', t.email);
  revalidatePath('/admin/users');
  return { ok: `Password ${t.name} direset. ${t.name} wajib ganti password saat login berikutnya.` };
}

export async function toggleActive(form: FormData) {
  const me = await requireAdminUtama();
  const userId = String(form.get('user_id'));
  const t = await target(userId);
  if (!t || t.role === 'admin_utama') return;
  const admin = createAdminClient();
  const active = !t.active;
  await admin.from('profiles').update({ active }).eq('user_id', userId);
  // Blokir juga di sistem login supaya sesi tidak bisa diperpanjang.
  await admin.auth.admin.updateUserById(userId, { ban_duration: active ? 'none' : '876000h' });
  await audit(me, active ? 'aktifkan admin' : 'nonaktifkan admin', t.email);
  revalidatePath('/admin/users');
}

export async function deleteAdmin(form: FormData) {
  const me = await requireAdminUtama();
  const userId = String(form.get('user_id'));
  const t = await target(userId);
  if (!t || t.role === 'admin_utama') return;
  const admin = createAdminClient();
  await admin.auth.admin.deleteUser(userId); // profil ikut terhapus; riwayat upload tetap (nama pengunggah tersimpan)
  await audit(me, 'hapus admin', t.email);
  revalidatePath('/admin/users');
}
