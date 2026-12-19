'use client';
import { useActionState, useState } from 'react';
import { signInViewer } from './actions';

export function ViewerForm({ names, next }: { names: { group: string; list: string[] }[]; next: string }) {
  const [state, action, pending] = useActionState(signInViewer, undefined);
  const [name, setName] = useState(''); // tetap terisi walau password salah (form direset setelah submit)
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1.5 text-sm font-bold text-blue-dark">Nama
        {names.length > 0 ? (
          <select name="name" required value={name} onChange={(e) => setName(e.target.value)} className="input h-12">
            <option value="" disabled>Pilih nama kamu…</option>
            {names.map((g) => (
              <optgroup key={g.group} label={g.group}>{g.list.map((n) => <option key={`${g.group}-${n}`} value={n}>{n}</option>)}</optgroup>
            ))}
          </select>
        ) : (
          <input name="name" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} className="input h-12" placeholder="Tulis nama kamu" />
        )}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold text-blue-dark">Password
        <input name="password" type="password" autoComplete="current-password" required className="input h-12" />
      </label>
      {state?.error && <p role="alert" className="m-0 rounded-xl bg-brown-tint px-3 py-2 text-sm font-semibold text-brown">{state.error}</p>}
      <button disabled={pending} className="h-12 rounded-full bg-blue text-sm font-bold tracking-wide text-white disabled:opacity-60">{pending ? 'Memproses…' : 'MASUK'}</button>
    </form>
  );
}
