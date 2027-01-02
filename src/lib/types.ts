export type Unit = 'unit' | 'rupiah';
export type KpiSource = 'so_hp' | 'so_iot' | 'manual';

export type Settings = {
  time_gone_mode: 'auto' | 'manual';
  time_gone_manual: number | null;
  day_basis: 'calendar' | 'workday';
  score_cap: number;
  hide_non_trainer: boolean;
  exclude_pattern: string;
};

export type AreaInfo = { id: string; name: string; sort: number; salesId: string | null; salesName: string; trainerId: string | null; trainerName: string };
export type TrainerInfo = { id: string; name: string; areaIds: string[]; nonTrainer: boolean };
export type KpiData = { id: string; code: string; name: string; unit: Unit; source: KpiSource; weight: number; target: Record<string, number>; actual: Record<string, number>;
  /** Time Gone khusus KPI ini (mis. periode program Sell Out Reno17); kosong = Time Gone bulan. */ tg?: number;
  /** KPI PO yang ditampilkan sebagai Sell Out program produk (lihat lib/renoSwap.ts). */ swap?: boolean; swapLabel?: string };

export type Dashboard = {
  period: string;
  periods: string[];
  lastDay: number;
  timeGone: number;
  hasData: boolean;
  lastUpload: { at: string; label: string } | null;
  areas: AreaInfo[];
  trainers: TrainerInfo[];
  kpis: KpiData[];
  settings: Settings;
  /** Jumlah promoter (PC) per area_id di bulan ini. */
  pc: Record<string, number>;
  /** Sebaran PC per area_id menurut unit sell-out HP: [0, 1–4, 5–10, 11–15, 16–29, 30+]. */
  pcBuckets: Record<string, number[]>;
  /** Total unit HP yang di-scan PC per area_id. */
  pcUnits: Record<string, number>;
};
