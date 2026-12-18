'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { createClient } from '@/lib/supabase/client';
import { monthName } from '@/lib/format';

type Area = { id: string; name: string; sort: number; active: boolean };
type Person = { id: string; name: string; kind: 'sales' | 'trainer'; active: boolean };
type Alias = { id: string; text: string; area_id: string };
type Asg = { area_id: string; sales_id: string | null; trainer_id: string | null };

const small = 'min-h-10 rounded-full px-4 text-sm font-bold disabled:opacity-50';

export function MasterClient(p: { period: string; areas: Area[]; people: Person[]; aliases: Alias[]; assignment: Asg[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const done = (error: { message: string } | null, ok: string) => { if (error) setMsg({ error: `Gagal: ${error.message}` }); else { setMsg({ ok }); router.refresh(); } };
  const sb = createClient();

  // Penugasan
  const [asg, setAsg] = useState<Record<string, Asg>>(() => Object.fromEntries(p.assignment.map((a) => [a.area_id, a])));
  const sales = p.people.filter((x) => x.kind === 'sales' && x.active);
  const trainers = p.people.filter((x) => x.kind === 'trainer' && x.active);

  // Form tambah
  const [newArea, setNewArea] = useState('');
  const [newPerson, setNewPerson] = useState({ name: '', kind: 'sales' as 'sales' | 'trainer' });
  const [newAlias, setNewAlias] = useState({ text: '', area_id: p.areas[0]?.id ?? '' });

  return (
    <div className="flex flex-col gap-6">
      {msg && <p role="status" className={`m-0 rounded-2xl px-4 py-3 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>{msg.error ?? msg.ok}</p>}

      <Panel>
        <PanelTitle title={`Penugasan ${monthName(p.period)}`} right={
          <label className="flex items-center gap-2 text-[13px] font-bold text-blue-dark">Bulan
            <input type="month" className="input" value={p.period} onChange={(e) => e.target.value && router.push(`/admin/master?periode=${e.target.value}`)} />
          </label>
        } />
        <p className="mt-0 text-sm text-ink2">Satu area punya satu sales dan satu trainer per bulan. Penugasan berlaku mulai bulan ini sampai diubah lagi, jadi ranking bulan lalu tidak ikut berubah.</p>
        <div className="overflow-x-auto">
          <table className="t min-w-[620px]">
            <thead><tr><th className="text-left">Area</th><th className="text-left">Sales</th><th className="text-left">Trainer</th></tr></thead>
            <tbody>
              {p.areas.filter((a) => a.active).map((a) => (
                <tr key={a.id}>
                  <td className="font-bold">{a.name}</td>
                  <td><select aria-label={`Sales ${a.name}`} className="input w-full" value={asg[a.id]?.sales_id ?? ''} onChange={(e) => setAsg((o) => ({ ...o, [a.id]: { ...o[a.id], area_id: a.id, sales_id: e.target.value || null, trainer_id: o[a.id]?.trainer_id ?? null } }))}>
                    <option value="">(kosong)</option>{sales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select></td>
                  <td><select aria-label={`Trainer ${a.name}`} className="input w-full" value={asg[a.id]?.trainer_id ?? ''} onChange={(e) => setAsg((o) => ({ ...o, [a.id]: { ...o[a.id], area_id: a.id, sales_id: o[a.id]?.sales_id ?? null, trainer_id: e.target.value || null } }))}>
                    <option value="">Non-Trainer</option>{trainers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className={`${small} mt-4 bg-blue text-white`} onClick={async () => {
          const rows = p.areas.filter((a) => a.active).map((a) => ({ period: p.period, area_id: a.id, sales_id: asg[a.id]?.sales_id ?? null, trainer_id: asg[a.id]?.trainer_id ?? null }));
          const { error } = await sb.from('assignments').upsert(rows);
          done(error, `Penugasan mulai ${monthName(p.period)} tersimpan.`);
        }}>Simpan penugasan</button>
      </Panel>

      <div className="flex flex-wrap items-start gap-6">
        <Panel className="flex-[1_1_420px]">
          <PanelTitle title="Area" />
          <div className="flex flex-col gap-2">
            {p.areas.map((a) => <AreaRow key={a.id} a={a} onSave={async (v) => done((await sb.from('areas').update(v).eq('id', a.id)).error, `Area ${v.name} tersimpan.`)} />)}
          </div>
          <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (!newArea.trim()) return; const { error } = await sb.from('areas').insert({ name: newArea.trim(), sort: p.areas.length + 1 }); setNewArea(''); done(error, `Area ${newArea} ditambahkan. Atur sales dan trainer-nya di Penugasan.`); }}>
            <input className="input flex-1" placeholder="Nama area baru" value={newArea} onChange={(e) => setNewArea(e.target.value)} />
            <button className={`${small} bg-blue text-white`}>Tambah area</button>
          </form>
        </Panel>

        <Panel className="flex-[1_1_420px]">
          <PanelTitle title="Sales & Trainer" />
          <div className="flex flex-col gap-2">
            {p.people.map((x) => <PersonRow key={x.id} x={x} onSave={async (v) => done((await sb.from('people').update(v).eq('id', x.id)).error, `${v.name} tersimpan.`)} />)}
          </div>
          <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (!newPerson.name.trim()) return; const { error } = await sb.from('people').insert({ name: newPerson.name.trim(), kind: newPerson.kind }); setNewPerson({ ...newPerson, name: '' }); done(error, `${newPerson.name} ditambahkan.`); }}>
            <input className="input flex-1" placeholder="Nama" value={newPerson.name} onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })} />
            <select className="input" value={newPerson.kind} onChange={(e) => setNewPerson({ ...newPerson, kind: e.target.value as 'sales' | 'trainer' })}><option value="sales">Sales</option><option value="trainer">Trainer</option></select>
            <button className={`${small} bg-blue text-white`}>Tambah</button>
          </form>
        </Panel>
      </div>

      <Panel>
        <PanelTitle title="Alias nama area di file" right={<span className="text-sm text-muted">nama di Excel → area resmi</span>} />
        <p className="mt-0 text-sm text-ink2">Nama area dicocokkan tanpa beda huruf besar/kecil. Tambahkan alias kalau file memakai ejaan lain, misalnya &quot;PKY1&quot; = PKY 1.</p>
        <div className="flex flex-wrap gap-2">
          {p.aliases.map((al) => (
            <span key={al.id} className="inline-flex items-center gap-2 rounded-full border border-line2 bg-tint px-3 py-1.5 text-sm">
              <b>{al.text}</b> → {p.areas.find((a) => a.id === al.area_id)?.name}
              <button aria-label={`Hapus alias ${al.text}`} className="font-bold text-brown" onClick={async () => done((await sb.from('aliases').delete().eq('id', al.id)).error, `Alias ${al.text} dihapus.`)}>×</button>
            </span>
          ))}
        </div>
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (!newAlias.text.trim()) return; const { error } = await sb.from('aliases').upsert({ text: newAlias.text.trim().toUpperCase(), area_id: newAlias.area_id }, { onConflict: 'text' }); setNewAlias({ ...newAlias, text: '' }); done(error, 'Alias tersimpan.'); }}>
          <input className="input" placeholder="Nama di file" value={newAlias.text} onChange={(e) => setNewAlias({ ...newAlias, text: e.target.value })} />
          <select className="input" value={newAlias.area_id} onChange={(e) => setNewAlias({ ...newAlias, area_id: e.target.value })}>{p.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <button className={`${small} bg-blue text-white`}>Tambah alias</button>
        </form>
      </Panel>
    </div>
  );
}

function AreaRow({ a, onSave }: { a: Area; onSave: (v: { name: string; sort: number; active: boolean }) => void }) {
  const [v, setV] = useState({ name: a.name, sort: a.sort, active: a.active });
  const changed = v.name !== a.name || v.sort !== a.sort || v.active !== a.active;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input aria-label="Urutan" type="number" className="input w-16" value={v.sort} onChange={(e) => setV({ ...v, sort: Number(e.target.value) })} />
      <input aria-label="Nama area" className="input flex-1" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Aktif</label>
      <button disabled={!changed} onClick={() => onSave(v)} className={`${small} border-2 border-blue-line bg-white text-blue-dark`}>Simpan</button>
    </div>
  );
}

function PersonRow({ x, onSave }: { x: Person; onSave: (v: { name: string; active: boolean }) => void }) {
  const [v, setV] = useState({ name: x.name, active: x.active });
  const changed = v.name !== x.name || v.active !== x.active;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`w-16 text-xs font-bold ${x.kind === 'trainer' ? 'text-brown' : 'text-blue-dark'}`}>{x.kind === 'trainer' ? 'Trainer' : 'Sales'}</span>
      <input aria-label="Nama" className="input flex-1" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Aktif</label>
      <button disabled={!changed} onClick={() => onSave(v)} className={`${small} border-2 border-blue-line bg-white text-blue-dark`}>Simpan</button>
    </div>
  );
}
