'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ExportButton } from '@/components/ExportButton';
import { Info, Panel, PanelTitle } from '@/components/ui';
import { fmtValue, nf } from '@/lib/format';
import { VALUE_TIERS, valueTier } from '@/lib/valueTiers';

export type ValuePc = { areaId: string; name: string; value: number; units: number };
type Group = { id: string; name: string; sub: string; areaIds: string[]; href?: string };
type Pick = { group: string; tier: number | null; kind: 'sales' | 'trainer' } | null;

/** Coverage Value PC: jumlah PC per tier value (Tier 1–7), per area sales dan per trainer. Klik angka untuk melihat nama PC-nya. */
export function PcValueCoverage({ period, pcs, areas, trainers, totalLabel = 'SAMPIT BIG', id = 'pc-value-coverage', hasValue }: {
  period: string; pcs: ValuePc[]; areas: Group[]; trainers: Group[]; totalLabel?: string; id?: string; hasValue: boolean;
}) {
  const [pick, setPick] = useState<Pick>(null);
  const [view, setView] = useState<'sales' | 'trainer'>('sales');
  const tiered = pcs.map((p) => ({ ...p, tier: valueTier(p.value, p.units) }));
  const inG = (g: Group) => tiered.filter((p) => g.areaIds.includes(p.areaId));
  const allIds = areas.flatMap((a) => a.areaIds);
  const all = tiered.filter((p) => allIds.includes(p.areaId));
  const counts = (list: typeof tiered) => VALUE_TIERS.map((t) => list.filter((p) => p.tier === t.tier).length);
  const isPick = (k: 'sales' | 'trainer', g: string, t: number | null) => pick?.kind === k && pick.group === g && pick.tier === t;
  const toggle = (k: 'sales' | 'trainer', g: string, t: number | null) => setPick(isPick(k, g, t) ? null : { kind: k, group: g, tier: t });
  const ring = 'outline outline-[3px] -outline-offset-[3px] outline-blue-dark';
  const tone = (tier: number, v: number) => (!v ? 'text-muted' : tier <= 2 ? 'font-extrabold text-blue-dark' : tier >= 6 ? 'font-bold text-brown' : 'font-semibold');

  let detail: { title: string; list: (ValuePc & { tier: number })[] } | null = null;
  if (pick) {
    const g = (pick.kind === 'sales' ? areas : trainers).find((x) => x.id === pick.group) ?? (pick.group === '__all' ? { name: totalLabel, areaIds: allIds } as Group : null);
    if (g) {
      const list = (pick.group === '__all' ? all : inG(g)).filter((p) => pick.tier == null || p.tier === pick.tier).sort((a, b) => b.value - a.value || b.units - a.units);
      detail = { title: `${g.name} · ${pick.tier == null ? 'semua tier' : `Tier ${pick.tier}`}`, list };
    }
  }

  const table = (kind: 'sales' | 'trainer', groups: Group[], tid: string, title: string) => (
    <Panel id={tid}>
      <PanelTitle title={title} right={<ExportButton target={tid} filename={`${tid}-${period}`} />} />
      <div className="overflow-x-auto">
        <table className="t compact sm:min-w-[760px]">
          <thead><tr>
            <th className="text-left">{kind === 'sales' ? 'Region' : 'Trainer'}</th>{kind === 'sales' && <th className="mh text-left">Sales</th>}<th className="num">PC</th>
            {VALUE_TIERS.map((t) => <th key={t.tier} className="num" title={t.label}>T{t.tier}<span className="mh block text-[10px] font-medium normal-case text-muted">{t.label}</span></th>)}
            <th className="mh num !text-blue-dark">Value</th>
          </tr></thead>
          <tbody>
            {groups.map((g) => {
              const list = inG(g);
              const c = counts(list);
              return (
                <tr key={g.id}>
                  <td className="font-bold">{g.href ? <Link href={g.href} className="text-ink no-underline">{g.name}</Link> : g.name}<span className="block text-[11px] font-medium text-muted">{g.sub}</span></td>
                  {kind === 'sales' && <td className="mh text-ink2">{g.sub.split(' · ')[0] || '–'}</td>}
                  <td className={`num cursor-pointer font-extrabold ${isPick(kind, g.id, null) ? ring : ''}`} onClick={() => toggle(kind, g.id, null)}>{list.length || '–'}</td>
                  {c.map((v, i) => (
                    <td key={i} className={`num ${tone(i + 1, v)} ${v ? 'cursor-pointer' : ''} ${isPick(kind, g.id, i + 1) ? ring : ''}`} onClick={() => v && toggle(kind, g.id, i + 1)}>{v || '–'}</td>
                  ))}
                  <td className="mh num whitespace-nowrap">{fmtValue(list.reduce((s, p) => s + p.value, 0), 'rupiah')}</td>
                </tr>
              );
            })}
          </tbody>
          {kind === 'sales' && (
            <tfoot><tr>
              <td className="font-extrabold">{totalLabel}</td><td className="mh" />
              <td className={`num cursor-pointer ${isPick(kind, '__all', null) ? ring : ''}`} onClick={() => toggle(kind, '__all', null)}>{all.length}</td>
              {counts(all).map((v, i) => <td key={i} className={`num cursor-pointer ${isPick(kind, '__all', i + 1) ? ring : ''}`} onClick={() => v && toggle(kind, '__all', i + 1)}>{v} <span className="mh text-[11px] font-normal opacity-75">({all.length ? Math.round((v / all.length) * 100) : 0}%)</span></td>)}
              <td className="mh num whitespace-nowrap">{fmtValue(all.reduce((s, p) => s + p.value, 0), 'rupiah')}</td>
            </tr></tfoot>
          )}
        </table>
      </div>
      <Info>Value = harga jual per unit (Highest Retail Price) HP + IoT bulan ini. Tier: {VALUE_TIERS.map((t) => `T${t.tier} ${t.label}`).join(' · ')}. Unit = HP yang di-scan PC. Klik angka untuk melihat nama PC-nya.</Info>
      {detail && pick?.kind === kind && (
        <div className="mt-3 rounded-2xl border-2 border-blue-soft bg-tint/50 p-3">
          <div className="mb-2 flex items-center justify-between gap-2"><b className="text-blue-dark">{detail.title} · {detail.list.length} PC</b><button onClick={() => setPick(null)} className="rounded-full border border-blue-soft bg-white px-3 py-1 text-xs font-bold text-blue-dark">Tutup</button></div>
          {detail.list.length === 0 ? <p className="m-0 text-sm text-muted">Tidak ada PC.</p> : (
            <ol className="m-0 grid gap-x-6 gap-y-1 pl-5 text-sm sm:grid-cols-2">
              {detail.list.map((p) => (
                <li key={`${p.areaId}|${p.name}`}><Link href={`/promoter?nama=${encodeURIComponent(p.name)}&periode=${period}`} className="font-semibold text-ink">{p.name}</Link> <span className="text-muted">· T{p.tier} · {fmtValue(p.value, 'rupiah')} · {nf(p.units)} unit HP</span></li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Panel>
  );

  return (
    <div id={id} className="flex flex-col gap-6">
      {!hasValue ? (
        <Panel id={`${id}-empty`}><PanelTitle title="Coverage Value PC" /><p className="m-0 text-sm text-muted">Value PC belum ada. Upload file REPORT HARIAN (yang memuat Highest Retail Price) agar tier value terisi.</p></Panel>
      ) : (
        <>
          {trainers.length > 0 && (
            <div className="no-print -mb-2 flex flex-wrap items-center gap-2" role="tablist" aria-label="Tampilkan per">
              <span className="text-[13px] font-bold text-brown">Coverage Value PC per</span>
              {(['sales', 'trainer'] as const).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => { setView(v); setPick(null); }}
                  className={`min-h-9 rounded-full border-2 border-blue-line px-4 text-sm font-bold ${view === v ? 'bg-blue text-white' : 'bg-white text-blue-dark hover:bg-tint'}`}>
                  {v === 'sales' ? 'Sales' : 'Trainer'}
                </button>
              ))}
            </div>
          )}
          {view === 'sales' || trainers.length === 0 ? table('sales', areas, `${id}-sales`, 'Coverage Value PC · per Sales') : table('trainer', trainers, `${id}-trainer`, 'Coverage Value PC · per Trainer')}
        </>
      )}
    </div>
  );
}
