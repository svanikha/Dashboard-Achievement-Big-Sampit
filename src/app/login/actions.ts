'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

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
  const admin = createAdminClient();
  const { data: existing } = await admin.from('profiles').select('user_id').eq('role', 'admin_utama').maybeSingle();
  if (existing) return;
  let userId: string | undefined;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.data.user) userId = created.data.user.id;
  else {
    // Akun auth sudah ada (mis. dibuat manual): cari lalu set ulang password-nya.
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const u = data?.users.find((x) => x.email?.toLowerCase() === email);
    if (!u) throw new Error(created.error?.message ?? 'Gagal membuat Admin Utama.');
    userId = u.id;
    await admin.auth.admin.updateUserById(u.id, { password, email_confirm: true });
  }
  await admin.from('profiles').upsert({ user_id: userId, name: 'Admin Utama', email, role: 'admin_utama', active: true, must_change_password: true });
  await admin.from('admin_audit').insert({ actor_id: userId, actor_name: 'Sistem', action: 'buat Admin Utama', target_email: email });
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = schema.safeParse({ email: form.get('email'), password: form.get('password') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;
  try {
    await bootstrapAdminUtama(email, password);
  } catch (e) {
    return { error: `Setup Admin Utama gagal: ${(e as Error).message}` };
  }
  const sb = await createClient();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: 'Email atau password salah.' };
  const admin = createAdminClient();
  const { data: p } = await admin.from('profiles').select('active,must_change_password').eq('user_id', data.user.id).maybeSingle();
  if (!p || !p.active) {
    await sb.auth.signOut();
    return { error: p ? 'Akun ini sedang dinonaktifkan. Hubungi Admin Utama.' : 'Akun ini bukan admin dashboard.' };
  }
  await admin.from('profiles').update({ last_login: new Date().toISOString() }).eq('user_id', data.user.id);
  redirect(p.must_change_password ? '/ganti-password' : '/admin');
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect('/login');
}

const pwSchema = z.object({
  password: z.string().min(8, 'Password minimal 8 karakter.'),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { message: 'Konfirmasi password tidak sama.' });

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = pwSchema.safeParse({ password: form.get('password'), confirm: form.get('confirm') });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  if (process.env.ADMIN_PASSWORD && parsed.data.password === process.env.ADMIN_PASSWORD) return { error: 'Pakai password baru yang berbeda dari password awal.' };
  const { error } = await sb.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: `Gagal mengganti password: ${error.message}` };
  await createAdminClient().from('profiles').update({ must_change_password: false }).eq('user_id', user.id);
  redirect('/admin');
}
