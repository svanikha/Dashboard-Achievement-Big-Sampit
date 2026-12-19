import { ExportButton } from '@/components/ExportButton';
import { Panel, PanelTitle } from '@/components/ui';
import type { PromoterList } from '@/lib/data';
import { nf } from '@/lib/format';

/** Ranking promoter (PC) di area terpilih: unit HP dan IoT per seri, diurutkan dari HP terbanyak. */
export function PromoterRanking({ data, areaNames, showArea, period }: { data: PromoterList; areaNames: Record<string, string>; showArea: boolean; period: string }) {
  const used = (cat: 'HP' | 'IoT') => data.series.filter((s) => s.category === cat && data.rows.some((r) => r.series[s.name]));
  const hp = used('HP');
  const iot = used('IoT');
  const short = (n: string) => n.replace(/\s*Series$/i, '');
  const tot = (f: (r: PromoterList['rows'][number]) => number) => data.rows.reduce((s, r) => s + f(r), 0);
  const v = (n: number) => (n ? nf(n) : <span className="text-muted">–</span>);
  return (
    <Panel id="promoter-ranking">
      <PanelTitle title="Ranking Promoter (PC)" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">{data.rows.length} promoter · urut unit HP</span><ExportButton target="promoter-ranking" filename={`ranking-promoter-${period}`} /></span>} />
      {data.rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">Belum ada data promoter bulan ini. Data terisi setelah file Sell Out (Verification Data / REPORT HARIAN) di-upload.</p>
      ) : (
        <div className="max-h-[640px] overflow-auto">
          <table className="t compact min-w-[760px]">
            <thead className="sticky top-0 z-10 bg-white"><tr>
              <th className="text-center">Rank</th><th className="text-left">Promoter</th>{showArea && <th className="text-left">Area</th>}<th className="text-left">Toko</th>
              {hp.map((s) => <th key={s.name} className="num">{short(s.name)}</th>)}<th className="num !text-blue-dark">Total HP</th>
              {iot.map((s) => <th key={s.name} className="num">{short(s.name)}</th>)}<th className="num !text-brown">Total IoT</th>
            </tr></thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={`${r.areaId}|${r.name}`}>
                  <td className="text-center font-extrabold text-blue-dark">{i + 1}</td>
                  <td className="font-bold">{r.name}</td>
                  {showArea && <td>{areaNames[r.areaId] ?? '–'}</td>}
                  <td className="max-w-[220px] truncate text-xs text-ink2" title={r.store}>{r.store || '–'}</td>
                  {hp.map((s) => <td key={s.name} className="num">{v(r.series[s.name] ?? 0)}</td>)}
                  <td className={`num font-extrabold ${r.hp ? 'text-blue-dark' : 'text-brown'}`}>{nf(r.hp)}</td>
                  {iot.map((s) => <td key={s.name} className="num">{v(r.series[s.name] ?? 0)}</td>)}
                  <td className="num font-extrabold text-brown">{v(r.iot)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr>
              <td /><td className="font-extrabold">Total</td>{showArea && <td />}<td />
              {hp.map((s) => <td key={s.name} className="num">{nf(tot((r) => r.series[s.name] ?? 0))}</td>)}<td className="num">{nf(tot((r) => r.hp))}</td>
              {iot.map((s) => <td key={s.name} className="num">{nf(tot((r) => r.series[s.name] ?? 0))}</td>)}<td className="num">{nf(tot((r) => r.iot))}</td>
            </tr></tfoot>
          </table>
        </div>
      )}
      <p className="mb-0 mt-3 text-xs text-muted">Promoter = karyawan dengan posisi Promoter yang men-scan di bulan ini. Toko = toko tempat paling banyak scan. Unit DEMO dan scan sistem otomatis tidak dihitung.</p>
    </Panel>
  );
}
