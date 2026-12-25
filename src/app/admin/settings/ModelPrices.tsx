'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { setModelPrices } from '../actions';

/** Harga per tipe untuk value penjualan PC. Prefill: tipe yang terjual 2 bulan terakhir, dengan harga yang sudah tersimpan. */
export function ModelPrices({ initial, missing }: { initial: string; missing: string[] }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  async function save() {
    setBusy(true);
    const r = await setModelPrices(text);
    setBusy(false); setMsg(r);
    if (!r.error) router.refresh();
  }
  return (
    <Panel id="model-prices" className="max-w-[760px]">
      <PanelTitle title="Harga per Tipe (cadangan) · Value PC" />
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm text-ink2">Cadangan untuk <b>Value PC</b>. Value utama diambil dari harga per unit di file REPORT HARIAN (kolom Highest Retail Price); daftar ini hanya dipakai untuk unit yang tidak punya harga di file, misalnya dari file Verification Data. Satu tipe per baris: nama tipe lalu harga, misalnya <code>Reno17 F = 5.999.000</code>. Bisa tempel dua kolom (Tipe, Harga) dari Excel. Baris tanpa harga diabaikan.</p>
        {missing.length > 0 && <p className="m-0 rounded-xl bg-brown-tint px-3 py-2 text-sm font-semibold text-brown">Belum ada harga: {missing.join(', ')}</p>}
        <textarea rows={12} className="input min-h-[260px] py-2 font-normal" value={text} onChange={(e) => setText(e.target.value)} placeholder={'Reno17 F = 5.999.000\nA6x = 1.799.000'} />
        {msg && <p role="status" className={`m-0 rounded-xl px-3 py-2 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>{msg.error ?? msg.ok}</p>}
        <div><button disabled={busy || text === initial} onClick={save} className="min-h-11 rounded-full bg-blue px-6 text-sm font-bold text-white disabled:opacity-50">Simpan harga</button></div>
      </div>
    </Panel>
  );
}
