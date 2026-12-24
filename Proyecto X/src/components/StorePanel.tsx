import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Filter,
  History,
  Store as StoreIcon,
} from 'lucide-react';
import { formatShortDate, getKpiColorTheme, getStoreRankingForKpi } from '../lib/rankings';
import { DailyHistory, DailyHistoryStoreSale, DailySale, Kpi, Store, User } from '../types';

interface StorePanelProps {
  currentUser: User;
  stores: Store[];
  storesById: Map<string, Store>;
  usersById: Map<string, User>;
  kpis: Kpi[];
  sales: DailySale[];
  history: DailyHistory[];
  onBack: () => void;
}

export const StorePanel: React.FC<StorePanelProps> = ({
  currentUser,
  stores,
  storesById,
  usersById,
  kpis,
  sales,
  history,
  onBack,
}) => {
  const [onlyMyStore, setOnlyMyStore] = useState(false);
  const [panelTab, setPanelTab] = useState<'live' | 'history'>('live');

  const filterStoreId = onlyMyStore ? currentUser.store_id : null;
  const myStoreName = currentUser.store_id
    ? storesById.get(currentUser.store_id)?.name ?? 'Sin tienda'
    : 'Sin tienda';

  const kpiColorById = useMemo(() => {
    const map = new Map<string, string | null | undefined>();
    for (const k of kpis) map.set(k.id, k.color);
    return map;
  }, [kpis]);

  // Si "Mostrar solo mi tienda" está activo, mostramos KPIs globales + los propios de mi tienda.
  // Si está desactivado, solo mostramos KPIs globales ("Todas").
  const visibleKpis = useMemo(() => {
    return kpis.filter((k) => {
      if (!k.store_id) return true;
      return onlyMyStore && k.store_id === currentUser.store_id;
    });
  }, [kpis, onlyMyStore, currentUser.store_id]);

  // Suma global de ventas del día (filtrada si solo mi tienda)
  const totalSalesVisible = useMemo(() => {
    const visibleKpiIds = new Set(visibleKpis.map((k) => k.id));
    let total = 0;
    for (const s of sales) {
      if (s.count <= 0 || !visibleKpiIds.has(s.kpi_id)) continue;
      if (filterStoreId) {
        const u = usersById.get(s.user_id);
        if (u?.store_id !== filterStoreId) continue;
      }
      total += s.count;
    }
    return total;
  }, [sales, visibleKpis, filterStoreId, usersById]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-white transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al directo
          </button>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="h-5 w-5 text-emerald-400" />
              Panel Tiendas
            </h1>
            <p className="text-xs text-slate-400">
              Conteo global de ventas por tienda y KPI (hoy e histórico)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {panelTab === 'live' && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
              Total {onlyMyStore ? myStoreName : 'Global'}: {totalSalesVisible} uds
            </div>
          )}

          <button
            type="button"
            onClick={() => setOnlyMyStore((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition border ${
              onlyMyStore
                ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/20'
                : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            {onlyMyStore ? `Mostrando solo ${myStoreName}` : 'Mostrar solo mi tienda'}
          </button>
        </div>
      </header>

      {/* Sub-navegación Hoy / Histórico */}
      <div className="border-b border-slate-800 bg-slate-900/40 px-4">
        <div className="max-w-7xl mx-auto flex gap-2 py-2">
          <button
            type="button"
            onClick={() => setPanelTab('live')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              panelTab === 'live'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Hoy (en directo)
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('history')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              panelTab === 'history'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <History className="h-4 w-4" />
            Histórico de tiendas ({history.length})
          </button>
        </div>
      </div>

      <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
        {panelTab === 'live' ? (
          visibleKpis.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center text-slate-500 text-sm">
              No hay KPIs disponibles para mostrar.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {visibleKpis.map((kpi) => {
                const ranking = getStoreRankingForKpi(
                  kpi.id,
                  stores,
                  sales,
                  usersById,
                  filterStoreId
                );
                const colorTheme = getKpiColorTheme(kpi.color);
                const totalKpi = ranking.reduce((acc, r) => acc + r.count, 0);

                return (
                  <div
                    key={kpi.id}
                    style={colorTheme.cardStyle}
                    className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 flex flex-col justify-between shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-800/80">
                        <div className="min-w-0">
                          <h2 className="font-bold text-sm text-white truncate">{kpi.name}</h2>
                          {kpi.store_id && (
                            <span className="inline-block mt-0.5 rounded bg-indigo-500/20 border border-indigo-500/40 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200">
                              Exclusivo {storesById.get(kpi.store_id)?.name ?? 'tienda'}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold text-slate-300 tabular-nums shrink-0">
                          {totalKpi} uds
                        </span>
                      </div>

                      {ranking.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">
                          No hay tiendas registradas
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {ranking.map((entry) => {
                            const medalColors =
                              entry.rank === 1 && entry.count > 0
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : entry.rank === 2 && entry.count > 0
                                  ? 'bg-slate-400/20 text-slate-200 border-slate-400/40'
                                  : entry.rank === 3 && entry.count > 0
                                    ? 'bg-orange-700/20 text-orange-300 border-orange-600/40'
                                    : 'bg-slate-800/70 text-slate-400 border-slate-700/60';

                            return (
                              <li
                                key={`${kpi.id}-store-${entry.store.id}`}
                                className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/65 px-2.5 py-1.5 border border-slate-800/70"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`inline-flex items-center justify-center h-5 w-5 rounded-md border text-[11px] font-bold shrink-0 ${medalColors}`}
                                  >
                                    {entry.rank}º
                                  </span>
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <StoreIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                    <span className="text-xs font-semibold text-white truncate">
                                      {entry.store.name}
                                    </span>
                                  </div>
                                </div>

                                <span
                                  className={`text-sm font-bold tabular-nums shrink-0 ${
                                    entry.count > 0 ? 'text-emerald-300' : 'text-slate-500'
                                  }`}
                                >
                                  {entry.count}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
            <Calendar className="h-10 w-10 text-slate-600 mx-auto mb-3" />
            <h2 className="text-base font-semibold text-slate-300">
              Todavía no hay días archivados
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Cada día a las 22:00 se cerrará la jornada y aparecerá aquí el total vendido por tienda.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {history.map((day) => {
              const rawStoreSales = day.store_sales ?? [];
              const filteredStoreSales = rawStoreSales.filter((ss) => {
                if (onlyMyStore) {
                  const isMyStore = ss.store_id === currentUser.store_id;
                  const isVisibleKpi = !ss.kpi_store_id || ss.kpi_store_id === currentUser.store_id;
                  return isMyStore && isVisibleKpi;
                }
                return !ss.kpi_store_id;
              });

              const totalDayFiltered = filteredStoreSales.reduce(
                (acc, ss) => acc + ss.total_count,
                0
              );

              // Totales por tienda en ese día
              const storeTotalsMap = new Map<string, { storeName: string; total: number }>();
              for (const ss of filteredStoreSales) {
                const key = ss.store_id ?? ss.store_name;
                const prev = storeTotalsMap.get(key) ?? { storeName: ss.store_name, total: 0 };
                prev.total += ss.total_count;
                storeTotalsMap.set(key, prev);
              }
              const storeTotals = Array.from(storeTotalsMap.values()).sort((a, b) => {
                if (b.total !== a.total) return b.total - a.total;
                return a.storeName.localeCompare(b.storeName, 'es');
              });

              // Agrupar por KPI
              const byKpi = new Map<
                string,
                { kpiId: string | null; kpiName: string; kpiStoreId?: string | null; rows: DailyHistoryStoreSale[] }
              >();
              for (const ss of filteredStoreSales) {
                const key = ss.kpi_id ?? ss.kpi_name;
                const group = byKpi.get(key) ?? {
                  kpiId: ss.kpi_id,
                  kpiName: ss.kpi_name,
                  kpiStoreId: ss.kpi_store_id,
                  rows: [],
                };
                group.rows.push(ss);
                byKpi.set(key, group);
              }
              const kpiGroups = Array.from(byKpi.values());

              return (
                <article
                  key={day.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                        <Calendar className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">
                          Jornada del {formatShortDate(day.sale_date)}
                        </h2>
                        <p className="text-xs text-slate-400">
                          {rawStoreSales.length > 0
                            ? `Suma total ${onlyMyStore ? myStoreName : 'todas las tiendas'}: ${totalDayFiltered} uds`
                            : `Total ventas del día: ${day.total_sales_day} uds`}
                        </p>
                      </div>
                    </div>

                    {storeTotals.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {storeTotals.map((st) => (
                          <div
                            key={`${day.id}-tot-${st.storeName}`}
                            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200"
                          >
                            {st.storeName}: <span className="text-white font-bold">{st.total}</span> uds
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {rawStoreSales.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No hay desglose por tienda guardado para este día (cierre anterior a la actualización).
                    </p>
                  ) : kpiGroups.length === 0 ? (
                    <p className="text-xs text-slate-500">Sin datos para mostrar con este filtro.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                      {kpiGroups.map((group) => {
                        const colorTheme = getKpiColorTheme(
                          group.kpiId ? kpiColorById.get(group.kpiId) : null
                        );
                        const sortedRows = [...group.rows].sort((a, b) => {
                          if (b.total_count !== a.total_count) return b.total_count - a.total_count;
                          return a.store_name.localeCompare(b.store_name, 'es');
                        });
                        const kpiTotal = sortedRows.reduce((acc, r) => acc + r.total_count, 0);

                        return (
                          <div
                            key={`${day.id}-kpi-${group.kpiName}`}
                            style={colorTheme.cardStyle}
                            className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex flex-col justify-between"
                          >
                            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800/80">
                              <span className="text-xs font-bold text-white truncate">
                                {group.kpiName}
                              </span>
                              <span className="text-xs font-bold text-slate-300 tabular-nums shrink-0">
                                {kpiTotal} uds
                              </span>
                            </div>

                            <ul className="space-y-1">
                              {sortedRows.map((row) => (
                                <li
                                  key={row.id}
                                  className="flex items-center justify-between text-xs rounded-lg bg-slate-950/60 px-2 py-1 border border-slate-800/60"
                                >
                                  <span className="font-medium text-slate-200 truncate">
                                    {row.store_name}
                                  </span>
                                  <span
                                    className={`font-bold tabular-nums ml-2 ${
                                      row.total_count > 0 ? 'text-emerald-300' : 'text-slate-500'
                                    }`}
                                  >
                                    {row.total_count}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
