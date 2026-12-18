'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { createClient } from '@/lib/supabase/client';
import type { Settings } from '@/lib/types';

export function SettingsForm({ s }: { s: Settings }) {
  const router = useRouter();
  const [v, setV] = useState({ ...s, time_gone_manual: s.time_gone_manual == null ? '' : String(Math.round((s.time_gone_manual > 1 ? s.time_gone_manual / 100 : s.time_gone_manual) * 100)), score_cap: String(Math.round(s.score_cap * 100)) });
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const row = 'flex flex-col gap-1.5 text-sm font-bold text-blue-dark';

  async function save() {
    try { if (v.exclude_pattern) new RegExp(v.exclude_pattern, 'i'); } catch { return setMsg({ error: 'Pola aksesoris tidak valid.' }); }
    const manual = v.time_gone_manual === '' ? null : Number(v.time_gone_manual) / 100;
    if (v.time_gone_mode === 'manual' && !(manual && manual > 0 && manual <= 1)) return setMsg({ error: 'Isi Time Gone manual antara 1 dan 100.' });
    const { error } = await createClient().from('settings').update({
      time_gone_mode: v.time_gone_mode, time_gone_manual: manual, day_basis: v.day_basis,
      score_cap: Number(v.score_cap) / 100 || 1.5, hide_non_trainer: v.hide_non_trainer, exclude_pattern: v.exclude_pattern,
    }).eq('id', 1);
    if (error) setMsg({ error: `Gagal: ${error.message}` }); else { setMsg({ ok: 'Pengaturan tersimpan.' }); router.refresh(); }
  }

  return (
    <Panel className="max-w-[760px]">
      <PanelTitle title="Pengaturan" />
      <div className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1 text-sm font-bold text-blue-dark">Time Gone</legend>
          <label className="flex items-center gap-2 text-sm"><input type="radio" checked={v.time_gone_mode === 'auto'} onChange={() => setV({ ...v, time_gone_mode: 'auto' })} /> Otomatis dari tanggal data terakhir</label>
          <label className="flex items-center gap-2 text-sm"><input type="radio" checked={v.time_gone_mode === 'manual'} onChange={() => setV({ ...v, time_gone_mode: 'manual' })} /> Manual:
            <input type="number" min={1} max={100} className="input w-24" value={v.time_gone_manual} onChange={(e) => setV({ ...v, time_gone_manual: e.target.value, time_gone_mode: 'manual' })} /> %
          </label>
        </fieldset>
        <fieldset className="flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1 text-sm font-bold text-blue-dark">Hitungan hari (mode otomatis)</legend>
          <label className="flex items-center gap-2 text-sm"><input type="radio" checked={v.day_basis === 'calendar'} onChange={() => setV({ ...v, day_basis: 'calendar' })} /> Hari kalender (17 Des = 17/31 = 55%)</label>
          <label className="flex items-center gap-2 text-sm"><input type="radio" checked={v.day_basis === 'workday'} onChange={() => setV({ ...v, day_basis: 'workday' })} /> Hari kerja (Senin–Sabtu, Minggu tidak dihitung)</label>
        </fieldset>
        <label className={row}>Batas atas Ach per KPI untuk skor overall (%)
          <input type="number" min={100} max={500} className="input w-32" value={v.score_cap} onChange={(e) => setV({ ...v, score_cap: e.target.value })} />
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.hide_non_trainer} onChange={(e) => setV({ ...v, hide_non_trainer: e.target.checked })} /> Sembunyikan Non-Trainer dari Trainer Ranking</label>
        <label className={row}>Kata aksesoris yang tidak dihitung (regex)
          <input className="input font-mono" value={v.exclude_pattern} onChange={(e) => setV({ ...v, exclude_pattern: e.target.value })} />
          <span className="text-xs font-normal text-muted">Model yang mengandung kata ini tidak dihitung walau diawali Reno/A/Find (mis. &quot;Reno16 Photocards&quot;). Pisahkan dengan |.</span>
        </label>
        {msg && <p role="status" className={`m-0 rounded-xl px-3 py-2 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>{msg.error ?? msg.ok}</p>}
        <button onClick={save} className="self-start min-h-11 rounded-full bg-blue px-6 text-sm font-bold text-white">Simpan pengaturan</button>
      </div>
    </Panel>
  );
}
