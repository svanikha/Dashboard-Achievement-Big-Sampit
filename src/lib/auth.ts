import 'server-only';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';

export type AdminProfile = { user_id: string; name: string; email: string; role: 'admin_utama' | 'admin'; active: boolean; must_change_password: boolean };

/** Memastikan pengunjung adalah admin aktif. Dipakai di layout dan setiap server action admin. */
export async function requireAdmin(opts: { allowMustChange?: boolean } = {}): Promise<AdminProfile> {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const { data: p } = await sb.from('profiles').select('user_id,name,email,role,active,must_change_password').eq('user_id', user.id).maybeSingle();
  if (!p || !p.active) {
    await sb.auth.signOut();
    redirect('/login?e=nonaktif');
  }
  if (p.must_change_password && !opts.allowMustChange) redirect('/ganti-password');
  return p as AdminProfile;
}

export async function requireAdminUtama(): Promise<AdminProfile> {
  const p = await requireAdmin();
  if (p.role !== 'admin_utama') redirect('/admin');
  return p;
}
