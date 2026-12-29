import { ViewerChip } from './ViewerChip';
import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { Brand, PillLink } from './ui';
import { PeriodSelect } from './PeriodSelect';
import { LinkPending } from './LinkPending';
import { navItems, type NavKpi } from '@/lib/nav';

/** Kepala halaman: logo, pilihan periode, akun, lalu menu utama (Ringkasan · All Type · IoT · Sell In · Reno17 · PC · Sales · Trainer · Bulanan). */
export function SiteHeader({ period, periods, links = [], extra, nav }: { period?: string; periods?: string[]; links?: { href: string; label: string }[]; extra?: ReactNode; nav?: { active: string; kpis: NavKpi[] } }) {
  return (
    <div className="no-print flex flex-col gap-4">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <Brand />
      <div className="flex flex-wrap items-center gap-2.5">
        {period && periods && (
          <Suspense>
            <PeriodSelect value={period} periods={periods} />
          </Suspense>
        )}
        {links.map((l) => <PillLink key={l.href} href={l.href}>{l.label}</PillLink>)}
        {extra}
        <ViewerChip />
        <PillLink href="/admin" solid>ADMIN</PillLink>
      </div>
    </header>
    {nav && <MainNav active={nav.active} kpis={nav.kpis} period={period} />}
    </div>
  );
}

function MainNav({ active, kpis, period }: { active: string; kpis: NavKpi[]; period?: string }) {
  return (
    <nav aria-label="Menu utama" className="flex flex-wrap gap-1.5 rounded-[20px] border-2 border-blue-soft bg-white/80 p-1.5 sm:gap-2 sm:rounded-full">
      {navItems(kpis, period).map((it) => {
        const on = it.key === active;
        return (
          <Link key={it.key} href={it.href} aria-current={on ? 'page' : undefined}
            className={`inline-flex min-h-9 items-center rounded-full px-3 text-[13px] font-extrabold no-underline transition-colors sm:min-h-10 sm:px-4 sm:text-sm ${on ? 'bg-blue text-white hover:text-white' : 'text-blue-dark hover:bg-tint'}`}>
            {it.label}<LinkPending />
          </Link>
        );
      })}
    </nav>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex max-w-[1360px] flex-col gap-7 px-4 pb-12 pt-7 sm:px-6">{children}</div>;
}

export function SetupNeeded({ reason, detail }: { reason: 'env' | 'db'; detail?: string }) {
  return (
    <PageShell>
      <Brand />
      <div className="rounded-[26px] border-2 border-blue-line bg-white p-6">
        <h1 className="m-0 mb-3 text-3xl font-extrabold text-blue-dark">Dashboard belum siap</h1>
        {reason === 'env' ? (
          <p className="m-0 text-ink2">Database belum tersambung. Di Vercel, buka tab <b>Storage</b>, buat database <b>Neon</b>, lalu klik <b>Connect</b> ke project ini. Setelah itu isi <code>ADMIN_EMAIL</code> dan <code>ADMIN_PASSWORD</code> di Environment Variables dan klik Redeploy.</p>
        ) : (
          <p className="m-0 text-ink2">Database tidak bisa dihubungi. Coba muat ulang halaman ini dalam satu menit. Kalau tetap muncul, pastikan database Neon masih tersambung di tab Storage Vercel.<span className="mt-2 block text-xs text-muted">{detail}</span></p>
        )}
      </div>
    </PageShell>
  );
}
