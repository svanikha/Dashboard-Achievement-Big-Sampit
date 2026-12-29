import Link from 'next/link';
import type { ReactNode } from 'react';
import { estColor, pct } from '@/lib/format';
import { LinkPending } from './LinkPending';

export function CatLogo({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
      <path d="M8 16 L8 4 L18 11 L26 11 L36 4 L36 16 C40 20 40 34 34 38 C28 42 16 42 10 38 C4 34 4 20 8 16 Z" fill="#2F63D1" />
      <circle cx="16" cy="25" r="2.6" fill="#fff" />
      <circle cx="28" cy="25" r="2.6" fill="#fff" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-4 no-underline">
      <CatLogo />
      <div className="border-l-2 border-ink pl-4">
        <div className="text-[22px] font-extrabold text-ink">OPPO Big Sampit</div>
        <div className="text-xs font-semibold tracking-[0.14em] text-blue">TRAINING TEAM · KALIMANTAN TENGAH</div>
      </div>
    </Link>
  );
}

/** Kartu putih berbingkai biru dengan hiasan telinga kucing. */
export function Panel({ children, className = '', id, ears = true }: { children: ReactNode; className?: string; id?: string; ears?: boolean }) {
  return (
    <section id={id} className={`relative min-w-0 rounded-[22px] border-2 border-blue-line bg-white/95 p-3.5 sm:rounded-[26px] sm:p-6 ${className}`}>
      {ears && (
        <svg width="56" height="16" viewBox="0 0 56 16" aria-hidden="true" className="absolute left-10 -top-[14px]">
          <path d="M2 16 L10 2 L18 16 Z M38 16 L46 2 L54 16 Z" fill="#4D7BE0" />
        </svg>
      )}
      {children}
    </section>
  );
}

export function PanelTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="m-0 text-xl font-extrabold text-blue-dark sm:text-[28px]">{title}</h2>
      {right}
    </div>
  );
}

export function PillLink({ href, children, solid = false }: { href: string; children: ReactNode; solid?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex h-9 items-center rounded-full px-3.5 text-xs font-bold sm:h-11 sm:px-[18px] sm:text-[13px] no-underline transition-colors duration-200 active:scale-[0.97] ${solid ? 'bg-blue text-white tracking-wide hover:text-white' : 'border-2 border-blue-line bg-white text-blue-dark'}`}
    >
      {children}
      <LinkPending />
    </Link>
  );
}

export function Chip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={`inline-flex min-h-9 items-center rounded-full border-2 border-blue-line px-3 text-[13px] font-bold sm:min-h-11 sm:px-4 sm:text-sm no-underline transition-colors duration-200 active:scale-[0.97] ${active ? 'bg-blue text-white hover:text-white' : 'bg-white text-blue-dark hover:bg-tint'}`}
    >
      {children}
      <LinkPending />
    </Link>
  );
}

export function EstBadge({ est, prefix = 'EST ' }: { est: number | null; prefix?: string }) {
  return (
    <span className="inline-block rounded-xl px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white" style={{ background: estColor(est) }}>
      {prefix}{pct(est)}
    </span>
  );
}

export function Badge({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'brown' | 'outline' | 'soft' }) {
  const cls = {
    blue: 'bg-blue text-white',
    brown: 'bg-brown text-white',
    outline: 'border-2 border-blue-line bg-white text-blue-dark',
    soft: 'border border-[#E5D3C6] bg-brown-tint text-brown',
  }[tone];
  return <span className={`rounded-2xl px-3.5 py-1.5 text-[13px] font-bold ${cls}`}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="m-0 rounded-2xl border border-dashed border-line2 bg-tint px-4 py-6 text-center text-sm text-muted">{children}</p>;
}

/** Catatan cara hitung yang disembunyikan di balik ikon ⓘ (klik untuk membuka). Tidak ikut di gambar PNG. */
export function Info({ children, label = 'Cara hitung', className = '' }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <details className={`info no-export group mt-3 text-xs text-muted ${className}`}>
      <summary className="inline-flex items-center gap-1.5 rounded-full border border-line2 bg-white px-2.5 py-1 font-bold text-blue-dark hover:bg-tint">
        <span aria-hidden="true" className="inline-flex size-4 items-center justify-center rounded-full bg-blue text-[10px] font-extrabold text-white">i</span>{label}
      </summary>
      <div className="mt-2 rounded-xl bg-tint px-3 py-2 leading-relaxed text-ink2">{children}</div>
    </details>
  );
}

/** Tab halaman (pakai ?tab=). */
export function Tabs({ items, active }: { items: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <nav className="no-print flex flex-wrap gap-2" aria-label="Pilih bagian">
      {items.map((t) => <Chip key={t.key} href={t.href} active={t.key === active}>{t.label}</Chip>)}
    </nav>
  );
}
