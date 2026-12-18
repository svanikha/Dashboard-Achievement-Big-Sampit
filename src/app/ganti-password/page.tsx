import { AuthForm } from '@/components/AuthForm';
import { CatLogo } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { changePassword } from '../login/actions';

export const dynamic = 'force-dynamic';

export default async function ChangePasswordPage() {
  const p = await requireAdmin({ allowMustChange: true });
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-[420px] rounded-[26px] border-2 border-blue-line bg-white p-8">
        <div className="mb-4 flex items-center gap-3"><CatLogo /><div className="text-xl font-extrabold">Ganti password</div></div>
        <p className="mt-0 text-sm text-ink2">Halo {p.name}. {p.must_change_password ? 'Ini login pertama kamu, jadi buat password baru dulu.' : 'Buat password baru.'} Minimal 8 karakter.</p>
        <AuthForm action={changePassword} submit="SIMPAN PASSWORD"
          fields={[{ name: 'password', label: 'Password baru', type: 'password', autoComplete: 'new-password' }, { name: 'confirm', label: 'Ulangi password baru', type: 'password', autoComplete: 'new-password' }]} />
      </div>
    </main>
  );
}
