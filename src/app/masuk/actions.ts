'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyPassword } from '@/lib/auth';
import { q } from '@/lib/db';
import { makeViewerToken, VIEWER_COOKIE, VIEWER_DAYS, viewerPasswordHash } from '@/lib/viewer';
import type { FormState } from '@/app/login/actions';

const safeNext = (n: unknown) => (typeof n === 'string' && /^\/(?!\/)/.test(n) && !n.startsWith('/admin') ? n : '/');

export async function signInViewer(_: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get('name') ?? '').trim().slice(0, 120);
  const password = String(form.get('password') ?? '');
  if (!name) return { error: 'Pilih nama kamu dulu.' };
  if (!password) return { error: 'Password wajib diisi.' };
  const hash = await viewerPasswordHash();
  if (!hash) redirect('/');
  if (!(await verifyPassword(password, hash))) return { error: 'Password salah.' };
  const expires = new Date(Date.now() + VIEWER_DAYS * 86400_000);
  (await cookies()).set(VIEWER_COOKIE, makeViewerToken(hash, name, expires), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires });
  await q('insert into viewer_logins (name) values ($1)', [name]).catch(() => undefined);
  redirect(safeNext(form.get('next')));
}

export async function signOutViewer() {
  (await cookies()).delete(VIEWER_COOKIE);
  redirect('/masuk');
}
