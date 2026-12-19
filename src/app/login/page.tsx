import { AuthForm } from '@/components/AuthForm';
import { CatLogo } from '@/components/ui';
import { signIn } from './actions';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="relative w-full max-w-[420px] rounded-[26px] border-2 border-blue-line bg-white p-8">
        <div className="mb-6 flex items-center gap-3"><CatLogo /><div><div className="text-xl font-extrabold">Login Admin</div><div className="text-xs font-semibold tracking-[0.14em] text-blue">OPPO BIG SAMPIT</div></div></div>
        <AuthForm action={signIn} submit="MASUK" initialError={e === 'nonaktif' ? 'Akun tidak aktif atau bukan admin.' : undefined}
          fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'email' }, { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' }]} />
        <p className="mb-0 mt-5 text-xs text-muted">Halaman ini khusus admin. Sales dan trainer masuk lewat halaman Masuk Dashboard. Lupa password? Minta Admin Utama untuk reset.</p>
      </div>
    </main>
  );
}
