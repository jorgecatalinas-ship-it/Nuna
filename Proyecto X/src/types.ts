export type Role = 'Comercial' | 'Responsable';

export interface Store {
  id: string;
  name: string;
  created_at?: string;
}

export interface User {
  id: string;
  ldap: string;
  display_name: string;
  role: Role;
  pin?: string | null;
  store_id: string | null;
  jornada: string;
  is_connected: boolean;
  last_seen_at?: string | null;
  created_at?: string;
}

export interface Kpi {
  id: string;
  name: string;
  sort_order: number;
  color?: string | null;
  store_id?: string | null;
  created_at?: string;
}

export interface DailySale {
  id: string;
  user_id: string;
  kpi_id: string;
  count: number;
  updated_at: string;
}

export interface WinnerEntry {
  user_id: string;
  display_name: string;
  ldap: string;
  store_name: string;
  count: number;
}

export interface DailyHistoryKpiWinner {
  id: string;
  history_id: string;
  kpi_id: string | null;
  kpi_name: string;
  store_id?: string | null;
  winners: WinnerEntry[];
  top_count: number;
}

export interface DailyHistoryStoreSale {
  id: string;
  history_id: string;
  store_id: string | null;
  store_name: string;
  kpi_id: string | null;
  kpi_name: string;
  kpi_store_id?: string | null;
  total_count: number;
}

export interface DailyHistory {
  id: string;
  sale_date: string;
  best_volume_user_id: string | null;
  best_volume_display_name: string | null;
  best_volume_ldap: string | null;
  best_volume_store_name: string | null;
  best_volume_total: number;
  best_volume_winners: WinnerEntry[];
  total_sales_day: number;
  closed_at: string;
  kpi_winners?: DailyHistoryKpiWinner[];
  store_sales?: DailyHistoryStoreSale[];
}
