import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CatLogo } from '@/components/ui';
import { cachedAreas } from '@/lib/cached';
import { isConfigured } from '@/lib/db';
import { jakartaToday } from '@/lib/format';
import { currentViewer, extraViewers } from '@/lib/viewer';
import { ViewerForm } from './ViewerForm';

export const dynamic = 'force-dynamic';

export default async function ViewerLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (!isConfigured()) redirect('/');
  const v = await currentViewer();
  if (v.open || v.name) redirect(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
  const [{ areas, trainers }, extra] = await Promise.all([cachedAreas(jakartaToday().period), extraViewers()]);
  const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter((x) => x && x !== '–'))].sort((a, b) => a.localeCompare(b));
  const names = [
    { group: 'Sales', list: uniq(areas.map((a) => a.salesName)) },
    { group: 'Trainer', list: uniq(trainers.filter((t) => !t.nonTrainer).map((t) => t.name)) },
    { group: 'Manajemen & PIC', list: extra },
  ].filter((g) => g.list.length);
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="relative w-full max-w-[420px] rounded-[26px] border-2 border-blue-line bg-white p-8">
        <div className="mb-6 flex items-center gap-3"><CatLogo /><div><div className="text-xl font-extrabold">Masuk Dashboard</div><div className="text-xs font-semibold tracking-[0.14em] text-blue">OPPO BIG SAMPIT</div></div></div>
        <ViewerForm names={names} next={next ?? '/'} />
        <p className="mb-0 mt-5 text-xs text-muted">Khusus tim OPPO Big Sampit. Password diberikan oleh admin. Nama tidak ada di daftar? Hubungi admin. <Link href="/login">Login admin</Link></p>
      </div>
    </main>
  );
}
