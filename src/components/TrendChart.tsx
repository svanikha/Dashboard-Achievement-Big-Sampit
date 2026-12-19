'use client';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { monthShortYear, nf } from '@/lib/format';

type Pt = { period: string; HP: number; IoT: number };

export function TrendChart({ data, cat, selected, compare }: { data: Pt[]; cat: 'HP' | 'IoT'; selected: string; compare: string }) {
  const rows = data.map((d) => ({ ...d, label: monthShortYear(d.period) }));
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
          <CartesianGrid stroke="#D9E3F5" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#3A4766' }} />
          <YAxis tick={{ fontSize: 11, fill: '#5A6785' }} allowDecimals={false} />
          <Tooltip formatter={(v) => [`${nf(Number(v))} unit`, cat]} />
          <Line
            animationDuration={600} animationEasing="ease-out"
            type="monotone"
            dataKey={cat}
            stroke="#2F63D1"
            strokeWidth={3}
            dot={(p: { cx?: number; cy?: number; index?: number }) => {
              const per = rows[p.index ?? 0]?.period;
              const fill = per === selected ? '#2F63D1' : per === compare ? '#7B5B4A' : '#fff';
              const r = per === selected || per === compare ? 6 : 3.5;
              return <circle key={per} cx={p.cx} cy={p.cy} r={r} fill={fill} stroke={per === compare ? '#7B5B4A' : '#2F63D1'} strokeWidth={2} />;
            }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
