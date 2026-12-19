import { Panel, PanelTitle } from '@/components/ui';
import { requireAdminUtama } from '@/lib/auth';
import { fmtDateTime } from '@/lib/format';
import { q } from '@/lib/db';
import { AddAdminForm, ConfirmButton, ResetForm } from './UserForms';
import { deleteAdmin, toggleActive } from './actions';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const me = await requireAdminUtama();
  const [list, log] = await Promise.all([
    q<{ id: string; name: string; email: string; role: string; active: boolean; last_login: Date | null; must_change_password: boolean }>(
      'select id, name, email, role, active, last_login, must_change_password from admins order by created_at'),
    q<{ actor_name: string; action: string; target_email: string; at: Date }>('select actor_name, action, target_email, at from admin_audit order by at desc limit 20'),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <PanelTitle title="Tambah admin" />
        <AddAdminForm />
      </Panel>
      <Panel>
        <PanelTitle title="Daftar admin" right={<span className="text-sm text-muted">{list?.length ?? 0} akun</span>} />
        <div className="overflow-x-auto">
          <table className="t min-w-[900px]">
            <thead><tr><th className="text-left">Nama</th><th className="text-left">Email</th><th className="text-left">Peran</th><th className="text-left">Status</th><th className="text-left">Login terakhir</th><th className="text-left">Aksi</th></tr></thead>
            <tbody>
              {(list ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="font-bold">{u.name}{u.id === me.id && <span className="ml-1 text-xs font-normal text-muted">(kamu)</span>}</td>
                  <td>{u.email}</td>
                  <td>{u.role === 'admin_utama' ? <b className="text-blue-dark">Admin Utama</b> : 'Admin'}</td>
                  <td>{u.active ? <span className="font-bold text-blue-dark">Aktif</span> : <span className="font-bold text-brown">Nonaktif</span>}{u.must_change_password && <span className="block text-xs text-muted">belum ganti password</span>}</td>
                  <td className="text-sm">{u.last_login ? fmtDateTime(u.last_login.toISOString()) : '–'}</td>
                  <td>
                    {u.role === 'admin_utama' ? <span className="text-xs text-muted">Tidak bisa dihapus atau dinonaktifkan</span> : (
                      <div className="flex flex-wrap items-center gap-2">
                        <ResetForm userId={u.id} />
                        <form action={toggleActive}><input type="hidden" name="user_id" value={u.id} /><button className="min-h-9 rounded-full border-2 border-blue-line bg-white px-3 text-xs font-bold text-blue-dark">{u.active ? 'Nonaktifkan' : 'Aktifkan'}</button></form>
                        <form action={deleteAdmin}><input type="hidden" name="user_id" value={u.id} /><ConfirmButton message={`Hapus admin ${u.name}? Riwayat upload-nya tetap tersimpan.`}>Hapus</ConfirmButton></form>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel>
        <PanelTitle title="Catatan aktivitas" />
        {(log ?? []).length === 0 ? <p className="m-0 text-sm text-muted">Belum ada aktivitas.</p> : (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            {(log ?? []).map((l, i) => <li key={i}><span className="text-muted">{fmtDateTime(l.at.toISOString())}</span> · <b>{l.actor_name}</b> {l.action} <span className="text-ink2">{l.target_email}</span></li>)}
          </ul>
        )}
      </Panel>
    </div>
  );
}
