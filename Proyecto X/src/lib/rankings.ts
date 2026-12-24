import { DailySale, Kpi, Store, User } from '../types';

export interface RankedSeller {
  rank: 1 | 2 | 3;
  user: User;
  storeName: string;
  count: number;
  isConnected: boolean;
}

/**
 * Calcula el ranking de comerciales para un KPI concreto.
 * - Solo incluye comerciales con count > 0.
 * - Ordena de mayor a menor actividad; en caso de empate, prioriza al que llegó antes.
 * - Muestra hasta 3 puestos distintos (1º, 2º, 3º) y, si hay empates, todos los empatados
 *   en orden de llegada hasta un máximo de 7 comerciales por KPI.
 */
export function getTop3ForKpi(
  kpiId: string,
  sales: DailySale[],
  usersById: Map<string, User>,
  storesById: Map<string, Store>,
  onlineUserIds: Set<string>,
  filterStoreId: string | null
): RankedSeller[] {
  const candidates = sales
    .filter((s) => s.kpi_id === kpiId && s.count > 0)
    .map((s) => {
      const user = usersById.get(s.user_id);
      return user ? { sale: s, user } : null;
    })
    .filter((item): item is { sale: DailySale; user: User } => {
      if (!item) return false;
      if (filterStoreId && item.user.store_id !== filterStoreId) return false;
      return true;
    })
    .sort((a, b) => {
      if (b.sale.count !== a.sale.count) return b.sale.count - a.sale.count;
      return new Date(a.sale.updated_at).getTime() - new Date(b.sale.updated_at).getTime();
    });

  const result: RankedSeller[] = [];
  let currentRank = 0;
  let lastScore: number | null = null;

  for (const { sale, user } of candidates) {
    if (result.length >= 7) break;

    if (sale.count !== lastScore) {
      currentRank += 1;
      if (currentRank > 3) break;
      lastScore = sale.count;
    }

    const storeName = user.store_id ? storesById.get(user.store_id)?.name ?? 'Sin tienda' : 'Sin tienda';
    const isConnected = onlineUserIds.has(user.id) || user.is_connected;

    result.push({
      rank: currentRank as 1 | 2 | 3,
      user,
      storeName,
      count: sale.count,
      isConnected,
    });
  }

  return result;
}

export interface TopVolumeTodayResult {
  total: number;
  winners: Array<{
    user: User;
    storeName: string;
    total: number;
  }>;
}

/**
 * Calcula el mejor comercial en volumen del día actual (en directo).
 * - Suma todas las activaciones del día por comercial (respetando KPIs visibles y filtro de tienda).
 * - En caso de empate en la máxima cifra, devuelve hasta 3 comerciales como máximo,
 *   priorizando los 3 últimos que hayan alcanzado esa actividad.
 */
export function getTopVolumeToday(
  kpis: Kpi[],
  sales: DailySale[],
  usersById: Map<string, User>,
  storesById: Map<string, Store>,
  filterStoreId: string | null
): TopVolumeTodayResult | null {
  const allowedKpiIds = new Set(kpis.map((k) => k.id));
  const byUser = new Map<string, { user: User; total: number; lastUpdatedMs: number }>();

  for (const sale of sales) {
    if (sale.count <= 0 || !allowedKpiIds.has(sale.kpi_id)) continue;
    const user = usersById.get(sale.user_id);
    if (!user) continue;
    if (filterStoreId && user.store_id !== filterStoreId) continue;

    const updatedMs = new Date(sale.updated_at).getTime();
    const prev = byUser.get(user.id);
    if (!prev) {
      byUser.set(user.id, { user, total: sale.count, lastUpdatedMs: updatedMs });
    } else {
      prev.total += sale.count;
      if (updatedMs > prev.lastUpdatedMs) prev.lastUpdatedMs = updatedMs;
    }
  }

  let maxTotal = 0;
  for (const entry of byUser.values()) {
    if (entry.total > maxTotal) maxTotal = entry.total;
  }
  if (maxTotal <= 0) return null;

  const tiedWinners = Array.from(byUser.values())
    .filter((entry) => entry.total === maxTotal)
    .sort((a, b) => b.lastUpdatedMs - a.lastUpdatedMs)
    .slice(0, 3)
    .map((entry) => ({
      user: entry.user,
      storeName: entry.user.store_id
        ? storesById.get(entry.user.store_id)?.name ?? 'Sin tienda'
        : 'Sin tienda',
      total: entry.total,
    }));

  return {
    total: maxTotal,
    winners: tiedWinners,
  };
}

export interface TopStoreResult {
  storeName: string;
  appearances: number;
}

/**
 * Calcula la tienda que más comerciales tiene en los diferentes TOP 3 de cada KPI.
 */
export function getTopStoreInRankings(
  kpis: Kpi[],
  sales: DailySale[],
  usersById: Map<string, User>,
  storesById: Map<string, Store>,
  onlineUserIds: Set<string>,
  filterStoreId: string | null
): TopStoreResult | null {
  const countsByStore = new Map<string, number>();

  for (const kpi of kpis) {
    const top3 = getTop3ForKpi(kpi.id, sales, usersById, storesById, onlineUserIds, filterStoreId);
    for (const entry of top3) {
      countsByStore.set(entry.storeName, (countsByStore.get(entry.storeName) ?? 0) + 1);
    }
  }

  let bestStore: TopStoreResult | null = null;
  for (const [storeName, appearances] of countsByStore.entries()) {
    if (!bestStore || appearances > bestStore.appearances) {
      bestStore = { storeName, appearances };
    }
  }

  return bestStore;
}

export interface StoreKpiRankingEntry {
  rank: number;
  store: Store;
  count: number;
}

/**
 * Calcula el ranking de todas las tiendas para un KPI concreto (suma global por tienda).
 * Incluye todas las tiendas creadas, aunque tengan 0 ventas.
 */
export function getStoreRankingForKpi(
  kpiId: string,
  stores: Store[],
  sales: DailySale[],
  usersById: Map<string, User>,
  filterStoreId: string | null
): StoreKpiRankingEntry[] {
  const countsByStoreId = new Map<string, number>();
  for (const s of stores) {
    if (!filterStoreId || s.id === filterStoreId) {
      countsByStoreId.set(s.id, 0);
    }
  }

  for (const sale of sales) {
    if (sale.kpi_id !== kpiId || sale.count <= 0) continue;
    const user = usersById.get(sale.user_id);
    if (!user?.store_id) continue;
    if (filterStoreId && user.store_id !== filterStoreId) continue;
    if (!countsByStoreId.has(user.store_id)) continue;
    countsByStoreId.set(user.store_id, (countsByStoreId.get(user.store_id) ?? 0) + sale.count);
  }

  const targetStores = filterStoreId ? stores.filter((s) => s.id === filterStoreId) : stores;

  return targetStores
    .map((store) => ({
      store,
      count: countsByStoreId.get(store.id) ?? 0,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.store.name.localeCompare(b.store.name, 'es');
    })
    .map((entry, idx) => ({
      rank: idx + 1,
      store: entry.store,
      count: entry.count,
    }));
}

export interface KpiColorOption {
  id: string;
  label: string;
  swatch: string;
  cardStyle?: { backgroundColor: string; borderColor: string };
  buttonStyle?: { backgroundColor: string; color: string };
}

export const KPI_COLOR_OPTIONS: KpiColorOption[] = [
  {
    id: 'default',
    label: 'Por defecto',
    swatch: '#4f46e5',
  },
  {
    id: 'light_green',
    label: 'Verde claro',
    swatch: '#86efac',
    cardStyle: { backgroundColor: 'rgba(134, 239, 172, 0.22)', borderColor: 'rgba(134, 239, 172, 0.65)' },
    buttonStyle: { backgroundColor: '#86efac', color: '#052e16' },
  },
  {
    id: 'green',
    label: 'Verde',
    swatch: '#22c55e',
    cardStyle: { backgroundColor: 'rgba(34, 197, 94, 0.22)', borderColor: 'rgba(34, 197, 94, 0.6)' },
    buttonStyle: { backgroundColor: '#22c55e', color: '#052e16' },
  },
  {
    id: 'sky',
    label: 'Azul claro',
    swatch: '#7dd3fc',
    cardStyle: { backgroundColor: 'rgba(125, 211, 252, 0.22)', borderColor: 'rgba(125, 211, 252, 0.65)' },
    buttonStyle: { backgroundColor: '#7dd3fc', color: '#082f49' },
  },
  {
    id: 'blue',
    label: 'Azul',
    swatch: '#3b82f6',
    cardStyle: { backgroundColor: 'rgba(59, 130, 246, 0.22)', borderColor: 'rgba(59, 130, 246, 0.6)' },
    buttonStyle: { backgroundColor: '#3b82f6', color: '#ffffff' },
  },
  {
    id: 'amber',
    label: 'Amarillo',
    swatch: '#fde047',
    cardStyle: { backgroundColor: 'rgba(253, 224, 71, 0.2)', borderColor: 'rgba(253, 224, 71, 0.6)' },
    buttonStyle: { backgroundColor: '#fde047', color: '#422006' },
  },
  {
    id: 'orange',
    label: 'Naranja',
    swatch: '#fb923c',
    cardStyle: { backgroundColor: 'rgba(251, 146, 60, 0.22)', borderColor: 'rgba(251, 146, 60, 0.6)' },
    buttonStyle: { backgroundColor: '#fb923c', color: '#431407' },
  },
  {
    id: 'rose',
    label: 'Rojo',
    swatch: '#fb7185',
    cardStyle: { backgroundColor: 'rgba(251, 113, 133, 0.22)', borderColor: 'rgba(251, 113, 133, 0.6)' },
    buttonStyle: { backgroundColor: '#fb7185', color: '#4c0519' },
  },
  {
    id: 'purple',
    label: 'Morado',
    swatch: '#c084fc',
    cardStyle: { backgroundColor: 'rgba(192, 132, 252, 0.22)', borderColor: 'rgba(192, 132, 252, 0.6)' },
    buttonStyle: { backgroundColor: '#c084fc', color: '#3b0764' },
  },
  {
    id: 'pink',
    label: 'Rosa',
    swatch: '#f472b6',
    cardStyle: { backgroundColor: 'rgba(244, 114, 182, 0.22)', borderColor: 'rgba(244, 114, 182, 0.6)' },
    buttonStyle: { backgroundColor: '#f472b6', color: '#500724' },
  },
];

export function getKpiColorTheme(colorId?: string | null): KpiColorOption {
  return KPI_COLOR_OPTIONS.find((c) => c.id === colorId) ?? KPI_COLOR_OPTIONS[0];
}

/**
 * Devuelve hora y fecha actual en zona horaria Europe/Madrid.
 */
export function getMadridTimeParts(date = new Date()): {
  hour: number;
  minute: number;
  second: number;
  dateStr: string;
  timeStr: string;
} {
  const parts = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const hour = Number(get('hour'));
  const minute = Number(get('minute'));
  const second = Number(get('second'));
  const dateStr = `${get('year')}-${get('month')}-${get('day')}`;
  const timeStr = `${get('hour')}:${get('minute')}:${get('second')}`;

  return { hour, minute, second, dateStr, timeStr };
}

export function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}
