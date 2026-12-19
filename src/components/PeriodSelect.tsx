'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { monthName } from '@/lib/format';
import { startProgress } from './TopProgress';

export function PeriodSelect({ value, periods, param = 'periode', label = 'Periode' }: { value: string; periods: string[]; param?: string; label?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-[13px] font-semibold text-blue-dark">
      {label}
      <select
        value={value}
        onChange={(e) => {
          const q = new URLSearchParams(sp.toString());
          q.set(param, e.target.value);
          startProgress();
          router.push(`${pathname}?${q.toString()}`, { scroll: false });
        }}
        className="h-11 rounded-full border-2 border-blue-line bg-white px-3 text-ink"
      >
        {periods.map((p) => <option key={p} value={p}>{monthName(p)}</option>)}
      </select>
    </label>
  );
}
