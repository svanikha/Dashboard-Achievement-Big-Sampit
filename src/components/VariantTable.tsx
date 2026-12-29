'use client';
import { Fragment, useState } from 'react';
import { compareModels } from '@/lib/parse';
import { nf } from '@/lib/format';
import type { VariantRow } from '@/lib/data';

type Model = { model: string; qty: number; picked: number };

const SWATCH: [RegExp, string][] = [[/blue/i, '#3D6FD6'], [/white|silver/i, '#F2F2F2'], [/brown|bronze/i, '#8B5E3C'], [/black|gr[ae]y|night/i, '#2B2B2B'], [/green|mint/i, '#3E9E6B'], [/purple|violet|lavender/i, '#8A63C9'], [/pink|rose/i, '#E58FB0'], [/gold|champagne/i, '#C9A94E'], [/red/i, '#D04848']];
const swatch = (c: string) => SWATCH.find(([re]) => re.test(c))?.[1] ?? '#9AA5B8';
const pctOf = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0);
const ramFirst = (a: string, b: string) => {
  const n = (v: string) => v.split('/').map((x) => parseInt(x, 10) || 0);
  const [ra, ma] = n(a), [rb, mb] = n(b);
  return ra - rb || ma - mb;
};

/**
 * Tabel per tipe → varian RAM/memori (mis. 8/256GB). Arahkan kursor ke varian untuk melihat warnanya,
 * atau klik/ketuk varian untuk membuka rincian per warna (Wonder Blue, Moonlight White, …).
 */
export function VariantTable({ models, variants, mode }: { models: Model[]; variants: VariantRow[]; mode: 'po' | 'so' }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const total = models.reduce((s, m) => s + m.qty, 0);
  const picked = models.reduce((s, m) => s + m.picked, 0);
  const cells = (qty: number, pk: number, cls = '') => mode === 'po'
    ? <><td className={`num ${cls}`}>{nf(qty)}</td><td className="num">{nf(pk)}</td><td className="num">{nf(qty - pk)}</td><td className="num text-muted">{pctOf(pk, qty)}%</td></>
    : <><td className={`num ${cls}`}>{nf(qty)}</td><td className="num text-muted">{pctOf(qty, total)}%</td></>;
  return (
    <table className="t compact">
      <thead><tr><th className="text-left">Tipe / varian</th>{mode === 'po' ? <><th className="num">PO</th><th className="num">Pickup</th><th className="num">Belum</th><th className="num">% Pickup</th></> : <><th className="num">Unit</th><th className="num">Porsi</th></>}</tr></thead>
      <tbody>
        {[...models].sort((a, b) => compareModels(a.model, b.model)).map((m) => {
          const vs = variants.filter((v) => v.model === m.model);
          const byVar = new Map<string, VariantRow[]>();
          for (const v of vs) byVar.set(v.variant, [...(byVar.get(v.variant) ?? []), v]);
          return (
            <Fragment key={m.model}>
              <tr><td className="font-extrabold">{m.model}</td>{cells(m.qty, m.picked, 'font-extrabold')}</tr>
              {[...byVar.entries()].sort((a, b) => ramFirst(a[0], b[0])).map(([variant, list]) => {
                const k = `${m.model}|${variant}`;
                const q = list.reduce((s, v) => s + v.qty, 0), p = list.reduce((s, v) => s + v.picked, 0);
                const colors = [...list].sort((a, b) => b.qty - a.qty || a.color.localeCompare(b.color));
                const tip = colors.map((c) => `${c.color || 'warna tidak tercatat'}: ${nf(c.qty)}`).join('\n');
                const can = colors.some((c) => c.color);
                return (
                  <Fragment key={k}>
                    <tr className={can ? 'cursor-pointer hover:bg-tint' : ''} title={can ? tip : undefined} onClick={() => can && setOpen((o) => ({ ...o, [k]: !o[k] }))}>
                      <td className="pl-6 text-ink2">
                        <span className="font-bold">{variant || 'Varian belum tercatat'}</span>
                        {can && <span className="no-export ml-2 text-[11px] font-bold text-blue">{open[k] ? '▲ warna' : '▼ warna'}</span>}
                      </td>
                      {cells(q, p)}
                    </tr>
                    {open[k] && colors.map((c) => (
                      <tr key={`${k}|${c.color}`} className="bg-tint/60 text-[12px]">
                        <td className="pl-10 text-ink2"><span className="mr-1.5 inline-block size-2.5 rounded-full border border-line2 align-middle" style={{ background: swatch(c.color) }} />{c.color || 'warna tidak tercatat'}</td>{cells(c.qty, c.picked)}
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </Fragment>
          );
        })}
      </tbody>
      <tfoot><tr><td>Total</td>{mode === 'po' ? <><td className="num">{nf(total)}</td><td className="num">{nf(picked)}</td><td className="num">{nf(total - picked)}</td><td className="num">{pctOf(picked, total)}%</td></> : <><td className="num">{nf(total)}</td><td className="num">100%</td></>}</tr></tfoot>
    </table>
  );
}
