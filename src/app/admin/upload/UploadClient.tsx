'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { createClient } from '@/lib/supabase/client';
import { parseRekap, parseVerification, type AliasRef, type AreaRef, type RekapResult, type SeriesRule, type VerificationResult } from '@/lib/parse';
import { fmtDateTime, fmtValue, monthName, monthShortYear, nf } from '@/lib/format';
import { daysInMonth } from '@/lib/calc';

type Kpi = { id: string; name: string; unit: string; source: string };
type Upload = { id: string; kind: string; period: string; kpi_id: string | null; file_name: string | null; row_count: number; as_of_day: number | null; summary: Record<string, unknown>; status: string; created_by_name: string | null; created_at: string };
type Props = {
  me: { id: string; name: string };
  areas: AreaRef[];
  aliases: AliasRef[];
  series: SeriesRule[];
  excludePattern: string;
  kpis: Kpi[];
  allKpis: Kpi[];
  uploads: Upload[];
  monthStatus: Record<string, number>;
  today: { period: string; day: number };
};

type Loaded = { file: File; rows: Record<string, unknown>[]; matrix: unknown[][]; headers: string[] };

const btn = 'min-h-11 rounded-full px-5 text-sm font-bold disabled:opacity-50';

async function readFile(file: File): Promise<Loaded> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: true });
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true });
  return { file, rows, matrix, headers: (matrix[0] ?? []).map((h) => String(h)) };
}

/** Simpan file asli di Supabase Storage (bucket privat). Gagal simpan file tidak menggagalkan upload data. */
async function storeFile(sb: ReturnType<typeof createClient>, f: File, prefix: string) {
  const path = `${prefix}/${Date.now()}-${f.name.replace(/[^\w.\-]+/g, '_')}`;
  const { error } = await sb.storage.from('uploads').upload(path, f, { upsert: false });
  return error ? null : path;
}

export function UploadClient(props: Props) {
  const router = useRouter();
  const [aliases, setAliases] = useState(props.aliases);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);

  const last12 = useMemo(() => {
    const out: string[] = [];
    const [y, m] = props.today.period.split('-').map(Number);
    for (let i = 0; i < 12; i++) { const d = new Date(y, m - 1 - i, 1); out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
    return out.reverse();
  }, [props.today.period]);

  async function addAlias(text: string, areaId: string) {
    const sb = createClient();
    const { error } = await sb.from('aliases').upsert({ text: text.trim().toUpperCase(), area_id: areaId }, { onConflict: 'text' });
    if (error) { setMsg({ error: `Gagal menyimpan alias: ${error.message}` }); return; }
    setAliases((a) => [...a.filter((x) => x.text.toUpperCase() !== text.trim().toUpperCase()), { text: text.trim().toUpperCase(), area_id: areaId }]);
  }

  async function rollback(u: Upload) {
    if (!confirm(`Batalkan upload "${u.file_name ?? u.kind}" untuk ${monthName(u.period)}? Data dari upload ini akan dihapus dari dashboard.`)) return;
    const sb = createClient();
    const { error } = await sb.from('uploads').delete().eq('id', u.id);
    if (error) setMsg({ error: `Gagal membatalkan: ${error.message}` });
    else { setMsg({ ok: 'Upload dibatalkan. Dashboard sudah diperbarui.' }); router.refresh(); }
  }

  const kpiName = (id: string | null) => props.allKpis.find((k) => k.id === id)?.name ?? '';

  return (
    <div className="flex flex-col gap-6">
      {msg && (
        <p role="status" className={`m-0 rounded-2xl px-4 py-3 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>
          {msg.error ?? msg.ok}
        </p>
      )}

      <Panel>
        <PanelTitle title="Upload Excel" right={<span className="text-sm text-muted">.xlsx / .xls / .csv</span>} />
        <Uploader {...props} aliases={aliases} onAlias={addAlias} onDone={(t) => { setMsg({ ok: t }); router.refresh(); }} onError={(t) => setMsg({ error: t })} />
      </Panel>

      <Panel>
        <PanelTitle title="Data bulan sebelumnya" right={<span className="text-sm text-muted">sumber perbandingan Day vs Day</span>} />
        <p className="mt-0 text-sm text-ink2">Upload Verification Data bulan lalu (misalnya November) di kotak <b>Upload Excel</b> di atas. Satu file boleh berisi banyak bulan: otomatis dipecah per bulan berdasarkan Verification Time. Status 12 bulan terakhir:</p>
        <div className="flex flex-wrap gap-2">
          {last12.map((p) => {
            const d = props.monthStatus[p];
            return (
              <div key={p} className={`flex min-w-[96px] flex-col rounded-2xl border-2 px-3 py-2 text-xs ${d ? 'border-blue-line bg-white' : 'border-dashed border-line2 bg-tint'}`}>
                <span className="font-extrabold text-blue-dark">{monthShortYear(p)}</span>
                <span className={d ? 'text-ink2' : 'text-muted'}>{d ? `Ada · s/d tgl ${d}${d >= daysInMonth(p) ? ' (lengkap)' : ''}` : 'Belum ada'}</span>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <PanelTitle title="Riwayat upload" />
        {props.uploads.length === 0 ? <p className="m-0 text-sm text-muted">Belum ada upload.</p> : (
          <div className="overflow-x-auto">
            <table className="t compact min-w-[860px]">
              <thead><tr><th className="text-left">Waktu</th><th className="text-left">Periode</th><th className="text-left">Jenis</th><th className="text-left">File</th><th className="num">Baris</th><th className="text-left">Ringkasan</th><th className="text-left">Oleh</th><th /></tr></thead>
              <tbody>
                {props.uploads.map((u) => (
                  <tr key={u.id} className={u.status === 'diganti' ? 'opacity-55' : ''}>
                    <td>{fmtDateTime(u.created_at)}</td>
                    <td>{monthShortYear(u.period)}</td>
                    <td>{u.kind === 'verification' ? 'Verification Data' : `Rekap ${kpiName(u.kpi_id)}`}</td>
                    <td className="max-w-[220px] truncate" title={u.file_name ?? ''}>{u.file_name}</td>
                    <td className="num">{nf(u.row_count)}</td>
                    <td className="text-xs">{u.kind === 'verification' ? `HP ${nf(Number(u.summary.hp ?? 0))} · IoT ${nf(Number(u.summary.iot ?? 0))} · s/d tgl ${u.as_of_day ?? '–'}` : `${nf(Number(u.summary.areas ?? 0))} area · s/d tgl ${u.as_of_day ?? '–'}`}{u.status === 'diganti' && ' · diganti upload baru'}</td>
                    <td>{u.created_by_name}</td>
                    <td className="text-right">{u.status === 'aktif' && <button onClick={() => rollback(u)} className="rounded-full border border-brown px-3 py-1 text-xs font-bold text-brown">Batalkan</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function Uploader(p: Props & { onAlias: (t: string, a: string) => Promise<void>; onDone: (t: string) => void; onError: (t: string) => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [kind, setKind] = useState<'verification' | 'rekap'>('verification');
  const [mode, setMode] = useState<'replace' | 'append'>('replace');
  const [kpiId, setKpiId] = useState(p.kpis[0]?.id ?? '');
  const [period, setPeriod] = useState(p.today.period);
  const [asOf, setAsOf] = useState(Math.max(1, p.today.day - 1));
  const [saveTargets, setSaveTargets] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [showAcc, setShowAcc] = useState(false);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setBusy('Membaca file…');
    try {
      const l = await readFile(f);
      setLoaded(l);
      const isVer = l.headers.some((h) => /verification time/i.test(h)) && l.headers.some((h) => /marketing name/i.test(h));
      setKind(isVer ? 'verification' : 'rekap');
    } catch (e) {
      p.onError(`File tidak bisa dibaca: ${(e as Error).message}`);
    } finally { setBusy(null); }
  }

  const ver: VerificationResult | null = useMemo(() => {
    if (!loaded || kind !== 'verification') return null;
    return parseVerification(loaded.rows, { areas: p.areas, aliases: p.aliases, series: p.series, excludePattern: p.excludePattern });
  }, [loaded, kind, p.areas, p.aliases, p.series, p.excludePattern]);

  const rek: { r?: RekapResult; error?: string } | null = useMemo(() => {
    if (!loaded || kind !== 'rekap') return null;
    try { return { r: parseRekap(loaded.matrix, { areas: p.areas, aliases: p.aliases }) }; } catch (e) { return { error: (e as Error).message }; }
  }, [loaded, kind, p.areas, p.aliases]);

  const unknown = ver ? Object.keys(ver.unknownAreas) : rek?.r?.unknownAreas ?? [];
  const months = ver ? Object.values(ver.months).sort((a, b) => a.period.localeCompare(b.period)) : [];

  async function saveVerification() {
    if (!loaded || !ver || months.length === 0) return;
    const sb = createClient();
    setBusy('Menyimpan file asli…');
    const path = await storeFile(sb, loaded.file, months.length === 1 ? months[0].period : 'multi');
    for (const m of months) {
      setBusy(`Menyimpan ${monthName(m.period)}…`);
      const { data: up, error } = await sb.from('uploads').insert({
        kind: 'verification', period: m.period, file_name: loaded.file.name, storage_path: path, row_count: m.rows.length,
        as_of_day: m.lastDay, summary: { hp: m.hp, iot: m.iot, mode }, created_by: p.me.id, created_by_name: p.me.name,
      }).select('id').single();
      if (error || !up) return p.onError(`Gagal menyimpan ${monthName(m.period)}: ${error?.message}`);
      if (mode === 'replace') {
        const { data: old } = await sb.from('uploads').select('id').eq('kind', 'verification').eq('period', m.period).eq('status', 'aktif').neq('id', up.id);
        const ids = (old ?? []).map((o) => o.id);
        if (ids.length) {
          const del = await sb.from('daily_sales').delete().in('upload_id', ids);
          if (del.error) { await sb.from('uploads').delete().eq('id', up.id); return p.onError(`Gagal mengganti data lama: ${del.error.message}`); }
          await sb.from('uploads').update({ status: 'diganti' }).in('id', ids);
        }
      }
      for (let i = 0; i < m.rows.length; i += 500) {
        const chunk = m.rows.slice(i, i + 500).map((r) => ({ ...r, upload_id: up.id, period: m.period }));
        const { error: e2 } = await sb.from('daily_sales').insert(chunk);
        if (e2) { await sb.from('uploads').delete().eq('id', up.id); return p.onError(`Gagal menyimpan baris ${monthName(m.period)}: ${e2.message}`); }
      }
    }
    setLoaded(null); setBusy(null);
    p.onDone(`Tersimpan: ${months.map((m) => `${monthName(m.period)} (HP ${nf(m.hp)}, IoT ${nf(m.iot)})`).join(', ')}. Dashboard sudah diperbarui.`);
  }

  async function saveRekap() {
    const r = rek?.r;
    if (!loaded || !r || !kpiId) return;
    const rows = r.rows.filter((x) => x.area_id);
    const sb = createClient();
    setBusy('Menyimpan…');
    const path = await storeFile(sb, loaded.file, period);
    const { data: up, error } = await sb.from('uploads').insert({
      kind: 'rekap', period, kpi_id: kpiId, file_name: loaded.file.name, storage_path: path, row_count: r.rows.length, as_of_day: asOf,
      summary: { areas: rows.length, total: rows.reduce((s, x) => s + x.actual, 0) }, created_by: p.me.id, created_by_name: p.me.name,
    }).select('id').single();
    if (error || !up) { setBusy(null); return p.onError(`Gagal menyimpan: ${error?.message}`); }
    if (mode === 'replace') {
      await sb.from('uploads').update({ status: 'diganti' }).eq('kind', 'rekap').eq('period', period).eq('kpi_id', kpiId).eq('status', 'aktif').neq('id', up.id);
    }
    // Gabungkan baris area yang sama (mode tambah menjumlahkan dengan nilai lama).
    const agg = new Map<string, { actual: number; target: number | null }>();
    rows.forEach((x) => { const a = agg.get(x.area_id!) ?? { actual: 0, target: null }; a.actual += x.actual; if (x.target != null) a.target = (a.target ?? 0) + x.target; agg.set(x.area_id!, a); });
    let base: Record<string, number> = {};
    if (mode === 'append') {
      const { data } = await sb.from('actuals').select('area_id,value').eq('period', period).eq('kpi_id', kpiId);
      base = Object.fromEntries((data ?? []).map((d) => [d.area_id, Number(d.value)]));
    }
    const { error: e2 } = await sb.from('actuals').upsert([...agg].map(([area_id, a]) => ({ period, area_id, kpi_id: kpiId, value: a.actual + (base[area_id] ?? 0), as_of_day: asOf, upload_id: up.id })));
    if (e2) { await sb.from('uploads').delete().eq('id', up.id); setBusy(null); return p.onError(`Gagal menyimpan aktual: ${e2.message}`); }
    if (saveTargets) {
      const t = [...agg].filter(([, a]) => a.target != null).map(([area_id, a]) => ({ period, area_id, kpi_id: kpiId, value: a.target! }));
      if (t.length) await sb.from('targets').upsert(t);
    }
    setLoaded(null); setBusy(null);
    p.onDone(`Tersimpan: ${p.kpis.find((k) => k.id === kpiId)?.name} ${monthName(period)} untuk ${agg.size} area. Dashboard sudah diperbarui.`);
  }

  const canSave = !busy && loaded && (kind === 'verification' ? months.length > 0 : !!rek?.r && rek.r.rows.some((x) => x.area_id) && !!kpiId);

  return (
    <div className="flex flex-col gap-4">
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed px-4 py-10 text-center ${drag ? 'border-blue bg-tint' : 'border-blue-soft bg-white'}`}
      >
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#2F63D1" strokeWidth="2" aria-hidden="true"><path d="M12 16V4m0 0l-5 5m5-5l5 5M4 20h16" /></svg>
        <span className="text-base font-extrabold text-blue-dark">{loaded ? loaded.file.name : 'Tarik file ke sini, atau klik untuk memilih'}</span>
        <span className="text-xs text-muted">Verification Data (Sell Out) terbaca otomatis. File rekap PO / Sell In: kolom Region, Sales, Target, Qty / Nilai.</span>
        <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>

      {busy && <p className="m-0 text-sm font-semibold text-blue-dark">{busy}</p>}

      {loaded && (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1 text-[13px] font-bold text-blue-dark">Jenis file
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as 'verification' | 'rekap')}>
                <option value="verification">Verification Data (Sell Out All Type + IoT)</option>
                <option value="rekap">Rekap: Region, Sales, Target, Qty (PO / Sell In / lainnya)</option>
              </select>
            </label>
            {kind === 'rekap' && (
              <>
                <label className="flex flex-col gap-1 text-[13px] font-bold text-blue-dark">KPI
                  <select className="input" value={kpiId} onChange={(e) => setKpiId(e.target.value)}>
                    {p.kpis.length === 0 && <option value="">Tidak ada KPI manual</option>}
                    {p.kpis.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-bold text-blue-dark">Periode
                  <input type="month" className="input" value={period} onChange={(e) => setPeriod(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-bold text-blue-dark">Data s/d tanggal
                  <input type="number" min={1} max={31} className="input w-24" value={asOf} onChange={(e) => setAsOf(Number(e.target.value))} />
                </label>
                <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={saveTargets} onChange={(e) => setSaveTargets(e.target.checked)} /> Simpan kolom Target juga</label>
              </>
            )}
            <fieldset className="flex flex-col gap-1 border-0 p-0 text-[13px]">
              <legend className="mb-1 font-bold text-blue-dark">Cara simpan</legend>
              <label className="flex items-center gap-2"><input type="radio" checked={mode === 'replace'} onChange={() => setMode('replace')} /> Ganti data bulan itu (file kumulatif)</label>
              <label className="flex items-center gap-2"><input type="radio" checked={mode === 'append'} onChange={() => setMode('append')} /> Tambahkan (file harian)</label>
            </fieldset>
          </div>

          {unknown.length > 0 && (
            <div className="rounded-2xl border-2 border-brown/40 bg-brown-tint p-4">
              <p className="mt-0 text-sm font-bold text-brown">{unknown.length} nama area di file belum dikenal. Pilih area yang dimaksud, nanti diingat untuk upload berikutnya:</p>
              <div className="flex flex-col gap-2">
                {unknown.map((u) => (
                  <label key={u} className="flex flex-wrap items-center gap-3 text-sm">
                    <b className="min-w-[160px]">{u}</b>{ver && <span className="text-xs text-muted">{nf(ver.unknownAreas[u])} unit</span>}
                    <select className="input" defaultValue="" onChange={(e) => e.target.value && p.onAlias(u, e.target.value)}>
                      <option value="">Pilih area…</option>
                      {p.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              <p className="mb-0 mt-2 text-xs text-muted">Baris dengan area yang belum dipetakan tidak ikut disimpan. Nama area baru bisa ditambahkan di menu Area & Sales.</p>
            </div>
          )}

          {ver && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-3">
                {months.map((m) => (
                  <div key={m.period} className="rounded-2xl border-2 border-blue-soft bg-white px-4 py-3 text-sm">
                    <div className="font-extrabold text-blue-dark">{monthName(m.period)}</div>
                    <div>HP <b>{nf(m.hp)}</b> · IoT <b>{nf(m.iot)}</b> · s/d tgl <b>{m.lastDay}</b></div>
                    {p.monthStatus[m.period] && <div className="text-xs text-brown">Sudah ada data bulan ini (s/d tgl {p.monthStatus[m.period]}){mode === 'replace' ? ', akan diganti' : ', akan ditambah'}</div>}
                  </div>
                ))}
                {months.length === 0 && <p className="m-0 text-sm text-brown">Tidak ada baris HP/IoT yang terbaca. Pastikan ini file Verification Data.</p>}
              </div>
              <p className="m-0 text-xs text-muted">
                {nf(loaded.rows.length)} baris terbaca · {nf(ver.used)} unit HP/IoT dihitung · {nf(ver.notCountedQty)} unit aksesoris / model lain tidak dihitung
                {ver.skipped > 0 && ` · ${nf(ver.skipped)} baris tanpa area/tanggal dilewati`}.{' '}
                <button className="font-bold text-blue-dark underline" onClick={() => setShowAcc((v) => !v)}>{showAcc ? 'Sembunyikan' : 'Lihat'} daftar model tidak dihitung</button>
              </p>
              {showAcc && (
                <div className="max-h-60 overflow-auto rounded-xl border border-line2 bg-tint p-3 text-xs">
                  {Object.entries(ver.notCounted).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k}>{k} · {nf(v)}</div>)}
                  <p className="mb-0 mt-2 text-muted">Ada model HP/IoT baru yang masuk sini? Tambahkan polanya di menu KPI & Seri.</p>
                </div>
              )}
              {Object.keys(ver.execs).length > 0 && (
                <p className="m-0 text-xs text-muted">Sales Executive di file: {Object.entries(ver.execs).map(([aid, names]) => `${p.areas.find((a) => a.id === aid)?.name}: ${Object.keys(names).join(', ')}`).join(' · ')}</p>
              )}
            </div>
          )}

          {rek?.error && <p className="m-0 rounded-xl bg-brown-tint px-3 py-2 text-sm font-semibold text-brown">{rek.error}</p>}
          {rek?.r && (
            <div className="overflow-x-auto">
              <p className="mt-0 text-xs text-muted">Header di baris {rek.r.headerRow} · kolom aktual: <b>{rek.r.actualColumn}</b>{rek.r.targetColumn && <> · kolom target: <b>{rek.r.targetColumn}</b></>}</p>
              <table className="t compact min-w-[560px]">
                <thead><tr><th className="text-left">Region di file</th><th className="text-left">Area</th><th className="text-left">Sales</th><th className="num">Target</th><th className="num">Aktual</th></tr></thead>
                <tbody>
                  {rek.r.rows.slice(0, 30).map((x, i) => (
                    <tr key={i}><td>{x.region}</td><td className={x.area_id ? '' : 'font-bold text-brown'}>{p.areas.find((a) => a.id === x.area_id)?.name ?? 'belum dikenal'}</td><td>{x.sales}</td><td className="num">{x.target == null ? '–' : fmtValue(x.target, p.kpis.find((k) => k.id === kpiId)?.unit ?? 'unit')}</td><td className="num">{fmtValue(x.actual, p.kpis.find((k) => k.id === kpiId)?.unit ?? 'unit')}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <details className="text-sm">
            <summary className="cursor-pointer font-bold text-blue-dark">Pratinjau 20 baris pertama file</summary>
            <div className="mt-2 max-h-80 overflow-auto rounded-xl border border-line2">
              <table className="t compact">
                <tbody>
                  {loaded.matrix.slice(0, 21).map((r, i) => (
                    <tr key={i}>{(r as unknown[]).slice(0, 21).map((c, j) => i === 0 ? <th key={j} className="text-left">{String(c)}</th> : <td key={j} className="whitespace-nowrap">{String(c)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <div className="flex flex-wrap gap-3">
            <button disabled={!canSave} onClick={kind === 'verification' ? saveVerification : saveRekap} className={`${btn} bg-blue text-white`}>Simpan & perbarui dashboard</button>
            <button disabled={!!busy} onClick={() => setLoaded(null)} className={`${btn} border-2 border-blue-line bg-white text-blue-dark`}>Batal</button>
          </div>
        </>
      )}
    </div>
  );
}
