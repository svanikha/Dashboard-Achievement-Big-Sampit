import Link from 'next/link';
import { Brand } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { signOut } from '../login/actions';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const p = await requireAdmin();
  const links = [
    { href: '/admin/upload', label: 'Upload Excel' },
    { href: '/admin/report', label: 'Report PNG' },
    { href: '/admin/targets', label: 'Target' },
    { href: '/admin/master', label: 'Area & Sales' },
    { href: '/admin/kpi', label: 'KPI & Seri' },
    { href: '/admin/settings', label: 'Pengaturan' },
    ...(p.role === 'admin_utama' ? [{ href: '/admin/users', label: 'Kelola Admin' }] : []),
  ];
  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-6 px-4 pb-12 pt-7 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Brand />
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-ink2">{p.name} · <b className="text-blue-dark">{p.role === 'admin_utama' ? 'Admin Utama' : 'Admin'}</b></span>
          <Link href="/ganti-password" className="font-semibold">Ganti password</Link>
          <form action={signOut}><button className="h-10 rounded-full border-2 border-blue-line bg-white px-4 text-[13px] font-bold text-blue-dark">Keluar</button></form>
        </div>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Menu admin">
        {links.map((l) => <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-full border-2 border-blue-line bg-white px-4 text-sm font-bold text-blue-dark no-underline">{l.label}</Link>)}
        <Link href="/" className="ml-auto inline-flex min-h-11 items-center rounded-full bg-blue px-4 text-sm font-bold text-white no-underline hover:text-white">Lihat dashboard →</Link>
      </nav>
      {children}
    </div>
  );
}
