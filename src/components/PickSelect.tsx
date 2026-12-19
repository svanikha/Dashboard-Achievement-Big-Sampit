'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { startProgress } from './TopProgress';

/** Dropdown kecil untuk HP: pindah halaman saat pilihan berubah. */
export function PickSelect({ label, value, options }: { label: string; value: string; options: { value: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="flex min-w-0 flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-brown">
      {label}
      <select className={`input h-10 w-full text-sm font-bold normal-case tracking-normal text-blue-dark ${pending ? 'opacity-60' : ''}`} value={value}
        onChange={(e) => { const v = e.target.value; startProgress(); start(() => router.push(v, { scroll: false })); }}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
