'use client';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import { monthShort, nf } from '@/lib/format';

/** Grafik penjualan harian Sampit Big: HP dan IoT di grafik terpisah, bulan ini vs bulan lalu (tanggal yang sama). */
export function HomeDaily({ period, prev, lastDay, daily, prevDaily, label = 'Sampit Big', idPrefix = 'home-daily' }: { period: string; prev: string; lastDay: number; daily: [number, number][]; prevDaily: [number, number][]; label?: string; idPrefix?: string }) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      {(['HP', 'IoT'] as const).map((cat, ci) => {
        const days = Math.max(daily.length, prevDaily.length);
        const rows = Array.from({ length: days }, (_, i) => ({
          day: i + 1,
          cur: i < lastDay && i < daily.length ? daily[i][ci] : null,
          prev: i < prevDaily.length ? prevDaily[i][ci] : null,
        }));
        const n = Math.min(lastDay, prevDaily.length);
        const cur = daily.slice(0, lastDay).reduce((s, v) => s + v[ci], 0);
        const curN = daily.slice(0, n).reduce((s, v) => s + v[ci], 0);
        const prevN = prevDaily.slice(0, n).reduce((s, v) => s + v[ci], 0);
        const g = prevN ? (curN - prevN) / prevN : null;
        const id = `${idPrefix}-${cat.toLowerCase()}`;
        return (
          <Panel key={cat} id={id} className="flex-[1_1_440px]">
            <PanelTitle title={`Penjualan Harian ${cat} · ${label}`} right={<ExportButton target={id} filename={`harian-${cat.toLowerCase()}-${period}`} />} />
            <div className="mb-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className={`text-3xl font-extrabold ${ci ? 'text-brown' : 'text-blue-dark'}`}>{nf(cur)} <span className="text-sm font-bold text-ink2">unit s/d {lastDay} {monthShort(period)}</span></span>
              {g != null && <span className={`text-sm font-extrabold ${g >= 0 ? 'text-blue-dark' : 'text-[#D64545]'}`}>{g >= 0 ? '▲' : '▼'} {Math.abs(Math.round(g * 100))}% vs 1–{n} {monthShort(prev)} ({nf(prevN)})</span>}
            </div>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#D9E3F5" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#3A4766' }} interval="preserveStartEnd" minTickGap={6} />
                  <YAxis tick={{ fontSize: 10, fill: '#5A6785' }} allowDecimals={false} />
                  <Tooltip formatter={(v, name) => [`${nf(Number(v))} unit`, String(name)]} labelFormatter={(l) => `Tanggal ${l}`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="prev" name={monthShort(prev)} stroke="#B9A394" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls animationDuration={600} />
                  <Line type="monotone" dataKey="cur" name={monthShort(period)} stroke={ci ? '#7B5B4A' : '#2F63D1'} strokeWidth={3} dot={{ r: 2.5 }} connectNulls={false} animationDuration={600} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
