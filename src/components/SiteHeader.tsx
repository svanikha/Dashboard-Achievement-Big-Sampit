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
    <div className="no-print relative flex flex-col gap-4">
    <Deco />
    <header className="relative flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-5">
        <Brand />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/report/y2027.png" alt="2027" className="mh h-[46px] w-auto" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/report/tagline.png" alt="This time we become the GOAT" className="mh hidden h-[54px] w-auto xl:block" />
      </div>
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

/** Hiasan awan emas di belakang kepala halaman (tidak menutupi isi). */
function Deco() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-6 h-0">
      {/* eslint-disable @next/next/no-img-element */}
      <img src="/report/cloud1.png" alt="" className="absolute -left-10 top-0 h-[70px] w-auto opacity-50" />
      <img src="/report/cloud2.png" alt="" className="mh absolute left-[46%] top-1 h-[56px] w-auto opacity-40" />
      <img src="/report/sparkle.png" alt="" className="mh absolute right-[30%] top-3 h-[28px] w-auto opacity-80" />
      {/* eslint-enable @next/next/no-img-element */}
    </div>
  );
}

function MainNav({ active, kpis, period }: { active: string; kpis: NavKpi[]; period?: string }) {
  return (
    <nav aria-label="Menu utama" className="relative flex flex-wrap gap-1.5 rounded-[20px] border-2 border-blue-soft bg-white/85 p-1.5 shadow-[0_4px_14px_rgba(190,120,20,.12)] sm:gap-2 sm:rounded-full">
      {navItems(kpis, period).map((it) => {
        const on = it.key === active;
        return (
          <Link key={it.key} href={it.href} aria-current={on ? 'page' : undefined}
            className={`inline-flex min-h-9 items-center rounded-full px-3 text-[13px] font-extrabold no-underline transition-colors sm:min-h-10 sm:px-4 sm:text-sm ${on ? 'bg-gradient-to-r from-[#E9A62A] to-[#C9700A] text-white hover:text-white' : 'text-blue-dark hover:bg-tint'}`}>
            {it.label}<LinkPending />
          </Link>
        );
      })}
    </nav>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-7 px-4 pb-6 pt-7 sm:px-6">
      {children}
      <div aria-hidden="true" className="no-print pointer-events-none flex items-end justify-end gap-1 opacity-70">
        {/* eslint-disable @next/next/no-img-element */}
        <img src="/report/cloud3.png" alt="" className="h-[34px] w-auto" />
        <img src="/report/cloud1.png" alt="" className="h-[44px] w-auto" />
        <img src="/report/cloud2.png" alt="" className="h-[38px] w-auto" />
        {/* eslint-enable @next/next/no-img-element */}
      </div>
    </div>
  );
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
