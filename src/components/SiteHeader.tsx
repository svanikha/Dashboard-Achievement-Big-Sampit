import { Suspense, type ReactNode } from 'react';
import { Brand, PillLink } from './ui';
import { PeriodSelect } from './PeriodSelect';

export function SiteHeader({ period, periods, links = [], extra }: { period?: string; periods?: string[]; links?: { href: string; label: string }[]; extra?: ReactNode }) {
  return (
    <header className="no-print flex flex-wrap items-center justify-between gap-4">
      <Brand />
      <div className="flex flex-wrap items-center gap-2.5">
        {period && periods && (
          <Suspense>
            <PeriodSelect value={period} periods={periods} />
          </Suspense>
        )}
        {links.map((l) => <PillLink key={l.href} href={l.href}>{l.label}</PillLink>)}
        {extra}
        <PillLink href="/admin" solid>ADMIN</PillLink>
      </div>
    </header>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex max-w-[1360px] flex-col gap-7 px-4 pb-12 pt-7 sm:px-6">{children}</div>;
}

export function SetupNeeded({ reason }: { reason: 'env' | 'schema' }) {
  return (
    <PageShell>
      <Brand />
      <div className="rounded-[26px] border-2 border-blue-line bg-white p-6">
        <h1 className="m-0 mb-3 text-3xl font-extrabold text-blue-dark">Dashboard belum siap</h1>
        {reason === 'env' ? (
          <p className="m-0 text-ink2">Environment Variables Supabase belum diisi di Vercel. Isi <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, <code>SUPABASE_SERVICE_ROLE_KEY</code>, <code>ADMIN_EMAIL</code>, dan <code>ADMIN_PASSWORD</code>, lalu Redeploy.</p>
        ) : (
          <p className="m-0 text-ink2">Tabel database belum dibuat. Buka Supabase, menu <b>SQL Editor</b>, klik <b>New query</b>, tempel seluruh isi file <code>supabase/schema.sql</code> dari GitHub, lalu klik <b>Run</b>. Setelah itu muat ulang halaman ini.</p>
        )}
      </div>
    </PageShell>
  );
}
