'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { createClient } from '@/lib/supabase/client';

type Kpi = { id: string; code: string; name: string; unit: string; source: string; weight: number; sort: number; active: boolean };
type Series = { id: string; name: string; category: string; pattern: string; sort: number };
const small = 'min-h-10 rounded-full px-4 text-sm font-bold disabled:opacity-50';
const SOURCES: Record<string, string> = { so_hp: 'Verification Data: HP (A/Reno/Find)', so_iot: 'Verification Data: IoT (Pad/Watch/Enco)', manual: 'File rekap / PO / Sell In' };

const validRegex = (s: string) => { try { new RegExp(s, 'i'); return true; } catch { return false; } };

export function KpiClient(p: { kpis: Kpi[]; series: Series[] }) {
  const router = useRouter();
  const sb = createClient();
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const done = (error: { message: string } | null, ok: string) => { if (error) setMsg({ error: `Gagal: ${error.message}` }); else { setMsg({ ok }); router.refresh(); } };
  const [nk, setNk] = useState({ name: '', unit: 'unit', source: 'manual' });
  const [ns, setNs] = useState({ name: '', category: 'HP', pattern: '' });

  return (
    <div className="flex flex-col gap-6">
      {msg && <p role="status" className={`m-0 rounded-2xl px-4 py-3 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>{msg.error ?? msg.ok}</p>}
      <Panel>
        <PanelTitle title="KPI" right={<span className="text-sm text-muted">bobot dipakai untuk Overall Ranking</span>} />
        <div className="overflow-x-auto">
          <table className="t min-w-[860px]">
            <thead><tr><th className="text-left">Urutan</th><th className="text-left">Nama</th><th className="text-left">Satuan</th><th className="text-left">Sumber data</th><th className="text-left">Bobot</th><th className="text-left">Aktif</th><th /></tr></thead>
            <tbody>{p.kpis.map((k) => <KpiRow key={k.id} k={k} onSave={async (v) => done((await sb.from('kpis').update(v).eq('id', k.id)).error, `KPI ${v.name} tersimpan.`)} />)}</tbody>
          </table>
        </div>
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (e) => {
          e.preventDefault();
          if (!nk.name.trim()) return;
          const code = nk.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + Date.now().toString(36).slice(-4);
          const { error } = await sb.from('kpis').insert({ ...nk, name: nk.name.trim(), code, sort: p.kpis.length + 1 });
          setNk({ ...nk, name: '' });
          done(error, `KPI ${nk.name} ditambahkan. Isi targetnya di menu Target.`);
        }}>
          <input className="input flex-1" placeholder="Nama KPI baru, mis. PO Find X9" value={nk.name} onChange={(e) => setNk({ ...nk, name: e.target.value })} />
          <select className="input" value={nk.unit} onChange={(e) => setNk({ ...nk, unit: e.target.value })}><option value="unit">Unit</option><option value="rupiah">Rupiah</option></select>
          <select className="input" value={nk.source} onChange={(e) => setNk({ ...nk, source: e.target.value })}>{Object.entries(SOURCES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button className={`${small} bg-blue text-white`}>Tambah KPI</button>
        </form>
      </Panel>

      <Panel>
        <PanelTitle title="Seri produk" right={<span className="text-sm text-muted">pola nama di kolom Marketing Name</span>} />
        <p className="mt-0 text-sm text-ink2">Pola memakai format regex tanpa beda huruf besar/kecil. Contoh: <code>^A\d</code> = diawali A lalu angka (A6c, A5), <code>^(Watch|Band)</code> = diawali Watch atau Band. Model yang tidak cocok dengan pola mana pun dianggap aksesoris dan tidak dihitung.</p>
        <div className="flex flex-col gap-2">
          {p.series.map((s) => <SeriesRow key={s.id} s={s}
            onSave={async (v) => {
              if (!validRegex(v.pattern)) return setMsg({ error: `Pola "${v.pattern}" tidak valid.` });
              const { error } = await sb.from('series').update(v).eq('id', s.id);
              if (!error && v.name !== s.name) await sb.from('daily_sales').update({ series: v.name }).eq('series', s.name);
              done(error, `Seri ${v.name} tersimpan. Berlaku untuk upload berikutnya.`);
            }}
            onDelete={async () => { if (confirm(`Hapus seri ${s.name}? Data yang sudah diupload tetap ada.`)) done((await sb.from('series').delete().eq('id', s.id)).error, `Seri ${s.name} dihapus.`); }} />)}
        </div>
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (e) => {
          e.preventDefault();
          if (!ns.name.trim() || !ns.pattern.trim()) return;
          if (!validRegex(ns.pattern)) return setMsg({ error: `Pola "${ns.pattern}" tidak valid.` });
          const { error } = await sb.from('series').insert({ ...ns, name: ns.name.trim(), sort: p.series.length + 1 });
          setNs({ ...ns, name: '', pattern: '' });
          done(error, `Seri ${ns.name} ditambahkan.`);
        }}>
          <input className="input" placeholder="Nama seri" value={ns.name} onChange={(e) => setNs({ ...ns, name: e.target.value })} />
          <select className="input" value={ns.category} onChange={(e) => setNs({ ...ns, category: e.target.value })}><option value="HP">HP</option><option value="IoT">IoT</option></select>
          <input className="input flex-1" placeholder="Pola, mis. ^K\d" value={ns.pattern} onChange={(e) => setNs({ ...ns, pattern: e.target.value })} />
          <button className={`${small} bg-blue text-white`}>Tambah seri</button>
        </form>
      </Panel>
    </div>
  );
}

function KpiRow({ k, onSave }: { k: Kpi; onSave: (v: Omit<Kpi, 'id' | 'code'>) => void }) {
  const [v, setV] = useState({ name: k.name, unit: k.unit, source: k.source, weight: Number(k.weight), sort: k.sort, active: k.active });
  const changed = JSON.stringify(v) !== JSON.stringify({ name: k.name, unit: k.unit, source: k.source, weight: Number(k.weight), sort: k.sort, active: k.active });
  return (
    <tr>
      <td><input aria-label="Urutan" type="number" className="input w-16" value={v.sort} onChange={(e) => setV({ ...v, sort: Number(e.target.value) })} /></td>
      <td><input aria-label="Nama KPI" className="input w-full min-w-[160px]" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></td>
      <td><select aria-label="Satuan" className="input" value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}><option value="unit">Unit</option><option value="rupiah">Rupiah</option></select></td>
      <td><select aria-label="Sumber" className="input" value={v.source} onChange={(e) => setV({ ...v, source: e.target.value })}>{Object.entries(SOURCES).map(([s, l]) => <option key={s} value={s}>{l}</option>)}</select></td>
      <td><input aria-label="Bobot" type="number" step="0.1" min={0} className="input w-20" value={v.weight} onChange={(e) => setV({ ...v, weight: Number(e.target.value) })} /></td>
      <td><input aria-label="Aktif" type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /></td>
      <td><button disabled={!changed} onClick={() => onSave(v)} className={`${small} border-2 border-blue-line bg-white text-blue-dark`}>Simpan</button></td>
    </tr>
  );
}

function SeriesRow({ s, onSave, onDelete }: { s: Series; onSave: (v: Omit<Series, 'id'>) => void; onDelete: () => void }) {
  const [v, setV] = useState({ name: s.name, category: s.category, pattern: s.pattern, sort: s.sort });
  const changed = v.name !== s.name || v.category !== s.category || v.pattern !== s.pattern || v.sort !== s.sort;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input aria-label="Urutan" type="number" className="input w-16" value={v.sort} onChange={(e) => setV({ ...v, sort: Number(e.target.value) })} />
      <input aria-label="Nama seri" className="input w-44" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      <select aria-label="Kategori" className="input" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}><option value="HP">HP</option><option value="IoT">IoT</option></select>
      <input aria-label="Pola" className="input flex-1 font-mono" value={v.pattern} onChange={(e) => setV({ ...v, pattern: e.target.value })} />
      <button disabled={!changed} onClick={() => onSave(v)} className={`${small} border-2 border-blue-line bg-white text-blue-dark`}>Simpan</button>
      <button onClick={onDelete} className={`${small} border border-brown text-brown`}>Hapus</button>
    </div>
  );
}
