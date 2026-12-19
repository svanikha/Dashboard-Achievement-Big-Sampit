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
export type KpiData = { id: string; code: string; name: string; unit: Unit; source: KpiSource; weight: number; target: Record<string, number>; actual: Record<string, number> };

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
};
