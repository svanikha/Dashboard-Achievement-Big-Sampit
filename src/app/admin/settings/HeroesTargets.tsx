'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { setHeroesTargets } from '../actions';

export function HeroesTargets({ initial, title, period, kind = 'pc', programKey }: { initial: string; title: string; period: string; kind?: 'pc' | 'area'; programKey?: string }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  async function save() {
    setBusy(true);
    const r = await setHeroesTargets(text, kind, programKey);
    setBusy(false); setMsg(r);
    if (!r.error) router.refresh();
  }
  return (
    <Panel id={kind === 'area' ? `heroes-area-targets-${programKey ?? ''}` : 'heroes-targets'} className="max-w-[760px]">
      <PanelTitle title={`${kind === 'area' ? 'Target Area' : 'Target PC'} · ${title}`} />
      <div className="flex flex-col gap-3">
        {kind === 'area' ? (
          <p className="m-0 text-sm text-ink2">Dipakai untuk <b>Ranking Sales &amp; Trainer</b> ({period}). Satu area per baris: nama area lalu target unit, misalnya <code>PKY 1 = 30</code>. Target trainer = jumlah target area yang dipegangnya. Kosongkan lalu simpan untuk kembali ke target bawaan.</p>
        ) : <p className="m-0 text-sm text-ink2">Dipakai untuk ranking <b>Top Persentase</b> ({period}). Satu PC per baris: nama lalu target unit, misalnya <code>NAMA PC = 10</code>. Bisa juga tempel dua kolom (Nama, Target) langsung dari Excel. PC tanpa target tetap ikut ranking unit.</p>}
        <textarea rows={8} className="input min-h-[180px] py-2 font-normal" value={text} onChange={(e) => setText(e.target.value)} placeholder={kind === 'area' ? 'PKY 1 = 30\nLamandau = 10' : 'NAMA PC = 10\nNAMA PC = 8'} />
        {msg && <p role="status" className={`m-0 rounded-xl px-3 py-2 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>{msg.error ?? msg.ok}</p>}
        <div><button disabled={busy || text === initial} onClick={save} className="min-h-11 rounded-full bg-blue px-6 text-sm font-bold text-white disabled:opacity-50">Simpan target</button></div>
      </div>
    </Panel>
  );
}
