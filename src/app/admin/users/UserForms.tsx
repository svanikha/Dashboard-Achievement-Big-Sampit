'use client';
import { useActionState, useState, type ReactNode } from 'react';
import { addAdmin, resetPassword } from './actions';

const msgCls = (e?: string) => `m-0 rounded-xl px-3 py-2 text-sm font-semibold ${e ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`;

export function AddAdminForm() {
  const [state, action, pending] = useActionState(addAdmin, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-[1_1_200px] flex-col gap-1 text-sm font-bold text-blue-dark">Nama<input name="name" required className="input" /></label>
        <label className="flex flex-[1_1_220px] flex-col gap-1 text-sm font-bold text-blue-dark">Email<input name="email" type="email" required className="input" /></label>
        <label className="flex flex-[1_1_200px] flex-col gap-1 text-sm font-bold text-blue-dark">Password sementara<input name="password" type="text" minLength={8} required className="input" autoComplete="off" /></label>
      </div>
      {(state?.error || state?.ok) && <p role="status" className={msgCls(state.error)}>{state.error ?? state.ok}</p>}
      <button disabled={pending} className="self-start min-h-11 rounded-full bg-blue px-6 text-sm font-bold text-white disabled:opacity-60">{pending ? 'Menambah…' : 'Tambah admin'}</button>
    </form>
  );
}

export function ResetForm({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(resetPassword, undefined);
  if (!open) return <button onClick={() => setOpen(true)} className="min-h-9 rounded-full border-2 border-blue-line bg-white px-3 text-xs font-bold text-blue-dark">Reset password</button>;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="user_id" value={userId} />
      <input name="password" type="text" minLength={8} required placeholder="Password sementara" className="input h-9 w-44 text-sm" autoComplete="off" />
      <button disabled={pending} className="min-h-9 rounded-full bg-blue px-3 text-xs font-bold text-white">Simpan</button>
      <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted">Batal</button>
      {(state?.error || state?.ok) && <span className={`text-xs ${state.error ? 'text-brown' : 'text-blue-dark'}`}>{state.error ?? state.ok}</span>}
    </form>
  );
}

export function ConfirmButton({ message, children }: { message: string; children: ReactNode }) {
  return <button onClick={(e) => { if (!confirm(message)) e.preventDefault(); }} className="min-h-9 rounded-full border border-brown px-3 text-xs font-bold text-brown">{children}</button>;
}
