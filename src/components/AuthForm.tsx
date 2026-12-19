'use client';
import { useActionState } from 'react';
import type { FormState } from '@/app/login/actions';

type Field = { name: string; label: string; type: string; autoComplete?: string };

export function AuthForm({ action, fields, submit, initialError }: { action: (s: FormState, f: FormData) => Promise<FormState>; fields: Field[]; submit: string; initialError?: string }) {
  const [state, formAction, pending] = useActionState(action, initialError ? { error: initialError } : undefined);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      {fields.map((f) => (
        <label key={f.name} className="flex flex-col gap-1.5 text-sm font-bold text-blue-dark">
          {f.label}
          <input name={f.name} type={f.type} autoComplete={f.autoComplete} required className="input h-12" />
        </label>
      ))}
      {state?.error && <p role="alert" className="m-0 rounded-xl bg-brown-tint px-3 py-2 text-sm font-semibold text-brown">{state.error}</p>}
      <button disabled={pending} className="h-12 rounded-full bg-blue text-sm font-bold tracking-wide text-white disabled:opacity-60">{pending ? 'Memproses…' : submit}</button>
    </form>
  );
}
