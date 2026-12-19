'use client';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { monthShort, nf } from '@/lib/format';

/** Penjualan promoter per bulan (Jan–Des): HP dan IoT. */
export function PromoterMonthly({ data, selected }: { data: { period: string; HP: number; IoT: number }[]; selected: string }) {
  const rows = data.map((d) => ({ ...d, label: monthShort(d.period) }));
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 10, right: 4, left: -22, bottom: 0 }}>
          <CartesianGrid stroke="#D9E3F5" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#3A4766' }} interval={0} />
          <YAxis tick={{ fontSize: 10, fill: '#5A6785' }} allowDecimals={false} />
          <Tooltip formatter={(v, n) => [`${nf(Number(v))} unit`, String(n)]} labelFormatter={(l) => `${l}${rows.find((r) => r.label === l)?.period === selected ? ' (bulan dipilih)' : ''}`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="HP" fill="#2F63D1" radius={[4, 4, 0, 0]} animationDuration={600} />
          <Bar dataKey="IoT" fill="#7B5B4A" radius={[4, 4, 0, 0]} animationDuration={600} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
