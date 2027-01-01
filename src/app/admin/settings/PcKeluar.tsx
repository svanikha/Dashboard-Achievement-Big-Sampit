'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { setPcKeluar } from '../actions';

/** PC bulan lalu tetap dihitung (0 unit) sampai jualan lagi; nama di sini dikeluarkan dari daftar itu. */
export function PcKeluar({ initial, carried, period }: { initial: string; carried: string[]; period: string }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  async function save() {
    setBusy(true);
    const r = await setPcKeluar(text);
    setBusy(false); setMsg(r);
    if (!r.error) router.refresh();
  }
  return (
    <Panel id="pc-keluar" className="max-w-[760px]">
      <PanelTitle title="PC Keluar" />
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm text-ink2">Jumlah PC per trainer dan sales memakai <b>PC bulan lalu</b> ditambah PC baru bulan ini. PC yang belum jualan tetap dihitung dengan 0 unit (masuk nosell). Tulis di sini nama PC yang sudah keluar, satu nama per baris, supaya tidak dihitung lagi.</p>
        {carried.length > 0 && <p className="m-0 rounded-xl bg-tint px-3 py-2 text-sm text-blue-dark"><b>{carried.length} PC bulan lalu belum jualan di {period}:</b> {carried.join(', ')}</p>}
        <textarea rows={6} className="input min-h-[140px] py-2 font-normal" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nama PC yang sudah keluar" />
        {msg && <p role="status" className={`m-0 rounded-xl px-3 py-2 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>{msg.error ?? msg.ok}</p>}
        <div><button disabled={busy || text === initial} onClick={save} className="min-h-11 rounded-full bg-blue px-6 text-sm font-bold text-white disabled:opacity-50">Simpan daftar</button></div>
      </div>
    </Panel>
  );
}
