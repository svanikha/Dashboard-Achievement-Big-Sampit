'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { clearViewerPassword, setViewerPassword } from '../actions';

export function ViewerAccess({ active, updatedAt, logins }: { active: boolean; updatedAt: string | null; logins: { name: string; at: string }[] }) {
  const router = useRouter();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const fmt = (s: string) => new Date(s).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  async function save() {
    setBusy(true);
    const r = await setViewerPassword(pw);
    setBusy(false); setMsg(r);
    if (!r.error) { setPw(''); router.refresh(); }
  }
  async function off() {
    if (!confirm('Matikan login? Dashboard akan bisa dibuka siapa saja yang punya link.')) return;
    setBusy(true);
    const r = await clearViewerPassword();
    setBusy(false); setMsg(r); router.refresh();
  }

  return (
    <Panel id="viewer-access" className="max-w-[760px]">
      <PanelTitle title="Login Sales & Trainer" right={<span className={`rounded-full px-3 py-1 text-xs font-bold ${active ? 'bg-tint text-blue-dark' : 'bg-brown-tint text-brown'}`}>{active ? 'Aktif' : 'Belum aktif'}</span>} />
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm text-ink2">
          {active
            ? <>Dashboard hanya bisa dibuka setelah login. Sales dan trainer memilih namanya lalu mengisi password bersama ini. Password terakhir diubah {updatedAt ? fmt(updatedAt) : '–'}.</>
            : <>Saat ini dashboard terbuka untuk siapa saja yang punya link. Isi password di bawah supaya hanya sales dan trainer yang bisa membuka dashboard.</>}
        </p>
        <label className="flex flex-col gap-1.5 text-sm font-bold text-blue-dark">{active ? 'Ganti password' : 'Password untuk semua sales & trainer'}
          <input type="password" autoComplete="new-password" className="input max-w-[320px]" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="minimal 6 karakter" />
        </label>
        {msg && <p role="status" className={`m-0 rounded-xl px-3 py-2 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>{msg.error ?? msg.ok}</p>}
        <div className="flex flex-wrap gap-3">
          <button disabled={busy || pw.length === 0} onClick={save} className="min-h-11 rounded-full bg-blue px-6 text-sm font-bold text-white disabled:opacity-50">{active ? 'Simpan password baru' : 'Aktifkan login'}</button>
          {active && <button disabled={busy} onClick={off} className="min-h-11 rounded-full border-2 border-brown px-6 text-sm font-bold text-brown">Matikan login</button>}
        </div>
        <p className="m-0 text-xs text-muted">Nama yang bisa dipilih diambil dari menu Area &amp; Sales (nama sales dan trainer). Admin yang sudah login juga bisa membuka dashboard.</p>
        {logins.length > 0 && (
          <div>
            <div className="mb-1 text-sm font-bold text-blue-dark">Login terakhir</div>
            <div className="flex flex-wrap gap-2 text-xs">{logins.map((l, i) => <span key={i} className="rounded-full bg-tint px-2.5 py-1">{l.name} · {fmt(l.at)}</span>)}</div>
          </div>
        )}
      </div>
    </Panel>
  );
}
