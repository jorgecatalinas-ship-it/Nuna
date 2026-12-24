import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Clock,
  Filter,
  History,
  LogOut,
  Minus,
  Plus,
  Settings,
  Trophy,
  Wifi,
} from 'lucide-react';
import {
  formatShortDate,
  getKpiColorTheme,
  getMadridTimeParts,
  getTop3ForKpi,
  getTopStoreInRankings,
  getTopVolumeToday,
} from '../lib/rankings';
import { DailyHistory, DailySale, Kpi, Store, User } from '../types';

interface DashboardProps {
  currentUser: User;
  storesById: Map<string, Store>;
  usersById: Map<string, User>;
  kpis: Kpi[];
  sales: DailySale[];
  history: DailyHistory[];
  onlineUserIds: Set<string>;
  onAdjustSale: (kpiId: string, delta: number) => void;
  onOpenHistory: () => void;
  onOpenStores: () => void;
  onOpenManager: () => void;
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  currentUser,
  storesById,
  usersById,
  kpis,
  sales,
  history,
  onlineUserIds,
  onAdjustSale,
  onOpenHistory,
  onOpenStores,
  onOpenManager,
  onLogout,
}) => {
  const [onlyMyStore, setOnlyMyStore] = useState(false);
  const [madridClock, setMadridClock] = useState(() => getMadridTimeParts().timeStr);

  useEffect(() => {
    const timer = setInterval(() => {
      setMadridClock(getMadridTimeParts().timeStr);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const filterStoreId = onlyMyStore ? currentUser.store_id : null;
  const myStoreName = currentUser.store_id
    ? storesById.get(currentUser.store_id)?.name ?? 'Sin tienda'
    : 'Sin tienda';

  // KPIs visibles para el usuario: globales (store_id null) o asignados a su tienda
  const visibleKpis = useMemo(
    () => kpis.filter((k) => !k.store_id || k.store_id === currentUser.store_id),
    [kpis, currentUser.store_id]
  );

  // Último día archivado (ayer o último cierre)
  const previousDay = history.length > 0 ? history[0] : null;

  // Mejor comercial en volumen del día actual (en directo)
  const topVolumeToday = useMemo(
    () => getTopVolumeToday(visibleKpis, sales, usersById, storesById, filterStoreId),
    [visibleKpis, sales, usersById, storesById, filterStoreId]
  );

  const todayVolumeText = useMemo(() => {
    if (!topVolumeToday || topVolumeToday.winners.length === 0) {
      return 'Todavía sin ventas hoy';
    }
    const names = topVolumeToday.winners
      .map((w) => `${w.user.display_name} (${w.storeName})`)
      .join(' / ');
    return `${names} · ${topVolumeToday.total} uds`;
  }, [topVolumeToday]);

  // Tienda que más comerciales tiene en los TOP 3 de cada KPI
  const topStore = useMemo(
    () =>
      getTopStoreInRankings(
        visibleKpis,
        sales,
        usersById,
        storesById,
        onlineUserIds,
        filterStoreId
      ),
    [visibleKpis, sales, usersById, storesById, onlineUserIds, filterStoreId]
  );

  // Ventas actuales del usuario conectado por KPI
  const mySalesByKpi = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sales) {
      if (s.user_id === currentUser.id) {
        map.set(s.kpi_id, s.count);
      }
    }
    return map;
  }, [sales, currentUser.id]);

  const myTotalSales = useMemo(() => {
    let total = 0;
    for (const count of mySalesByKpi.values()) total += count;
    return total;
  }, [mySalesByKpi]);

  // Mapa rápido de ganadores de ayer por KPI
  const prevDayKpiWinners = useMemo(() => {
    const map = new Map<string, { names: string; count: number }>();
    if (!previousDay?.kpi_winners) return map;
    for (const kw of previousDay.kpi_winners) {
      if (kw.winners && kw.winners.length > 0 && kw.top_count > 0) {
        const names = kw.winners.map((w) => w.display_name).join(' / ');
        map.set(kw.kpi_name, { names, count: kw.top_count });
      }
    }
    return map;
  }, [previousDay]);

  const prevVolumeText = useMemo(() => {
    if (!previousDay) return 'Sin cierre anterior';
    if (previousDay.best_volume_winners && previousDay.best_volume_winners.length > 0) {
      const names = previousDay.best_volume_winners
        .map((w) => `${w.display_name} (${w.store_name})`)
        .join(' / ');
      return `${names} · ${previousDay.best_volume_total} uds`;
    }
    if (previousDay.best_volume_display_name && previousDay.best_volume_total > 0) {
      return `${previousDay.best_volume_display_name} (${previousDay.best_volume_store_name ?? ''}) · ${previousDay.best_volume_total} uds`;
    }
    return 'Sin ventas registradas';
  }, [previousDay]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Cabecera compacta */}
      <header className="border-b border-slate-800/80 bg-slate-900/80 backdrop-blur px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <h1 className="font-bold text-base sm:text-lg text-white tracking-tight">
              Ventas en Directo
            </h1>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 rounded-lg bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300">
            <Clock className="h-3.5 w-3.5 text-indigo-400" />
            <span>{madridClock}</span>
            <span className="text-slate-500">· Cierre 22:00</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Usuario conectado */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs">
            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-semibold text-white">{currentUser.display_name}</span>
            <span className="text-slate-500">({currentUser.ldap})</span>
            <span className="hidden md:inline text-slate-400">· {myStoreName}</span>
            <span className="hidden md:inline text-slate-500">· {currentUser.jornada}</span>
            {currentUser.role === 'Responsable' && (
              <span className="rounded-md bg-indigo-500/20 border border-indigo-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                Responsable
              </span>
            )}
          </div>

          {/* Botón Ver solo mi tienda */}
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
            {onlyMyStore ? `Solo ${myStoreName}` : 'Ver solo mi tienda'}
          </button>

          {/* Botón Ver histórico */}
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition"
          >
            <History className="h-3.5 w-3.5 text-amber-400" />
            Ver histórico
          </button>

          {/* Botón Panel Tiendas (solo rol Responsable) */}
          {currentUser.role === 'Responsable' && (
            <button
              type="button"
              onClick={onOpenStores}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-600/20 hover:bg-emerald-600/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition"
            >
              <Building2 className="h-3.5 w-3.5" />
              Panel tiendas
            </button>
          )}

          {/* Botón Panel Responsable (solo rol Responsable) */}
          {currentUser.role === 'Responsable' && (
            <button
              type="button"
              onClick={onOpenManager}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-600/20 hover:bg-indigo-600/30 px-3 py-1.5 text-xs font-semibold text-indigo-200 transition"
            >
              <Settings className="h-3.5 w-3.5" />
              Panel Responsable
            </button>
          )}

          {/* Botón Cerrar sesión */}
          <button
            type="button"
            onClick={onLogout}
            title="Finalizar turno / Cerrar sesión"
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-300 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cerrar sesión</span>
          </button>
        </div>
      </header>

      {/* PARTE SUPERIOR (~70%): Rankings TOP 3 por KPI + Destacados */}
      <main className="flex-1 flex flex-col justify-between">
        <section className="flex-[7] p-3 sm:p-4 flex flex-col gap-3 overflow-y-auto">
          {/* Barra de destacados: Mejor volumen ayer + Mejor volumen hoy + Tienda líder */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-amber-500/25 bg-gradient-to-r from-amber-500/10 via-slate-900 to-slate-900 px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                  <Trophy className="h-4 w-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-amber-300/80 font-semibold">
                    Mejor comercial volumen {previousDay ? `(${formatShortDate(previousDay.sale_date)})` : 'día anterior'}
                  </p>
                  <p className="text-sm font-semibold text-white truncate">{prevVolumeText}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-indigo-500/25 bg-gradient-to-r from-indigo-500/10 via-slate-900 to-slate-900 px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-indigo-500/20 flex items-center justify-center shrink-0">
                  <Award className="h-4 w-4 text-indigo-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-indigo-300/80 font-semibold">
                    Mejor comercial volumen hoy {onlyMyStore ? '(mi tienda)' : '(en directo)'}
                  </p>
                  <p className="text-sm font-semibold text-white truncate" title={todayVolumeText}>
                    {todayVolumeText}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-gradient-to-r from-emerald-500/10 via-slate-900 to-slate-900 px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-emerald-500/20 flex items-center justify-center shrink-0">
                  <Building2 className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-emerald-300/80 font-semibold">
                    Tienda líder en los TOP 3 {onlyMyStore ? '(filtro activo)' : ''}
                  </p>
                  <p className="text-sm font-semibold text-white truncate">
                    {topStore
                      ? `${topStore.storeName} · ${topStore.appearances} ${topStore.appearances === 1 ? 'presencia' : 'presencias'} en TOP 3`
                      : 'Todavía sin ventas hoy'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Grid de KPIs con su TOP 3 */}
          {visibleKpis.length === 0 ? (
            <div className="flex-1 flex items-center justify-center rounded-2xl border border-dashed border-slate-800 p-8 text-slate-500 text-sm">
              No hay KPIs configurados. Un Responsable debe añadirlos desde el Panel Responsable.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 flex-1">
              {visibleKpis.map((kpi) => {
                const top3 = getTop3ForKpi(
                  kpi.id,
                  sales,
                  usersById,
                  storesById,
                  onlineUserIds,
                  filterStoreId
                );
                const prevBest = prevDayKpiWinners.get(kpi.name);
                const colorTheme = getKpiColorTheme(kpi.color);

                return (
                  <div
                    key={kpi.id}
                    style={colorTheme.cardStyle}
                    className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 flex flex-col justify-between shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-800">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h2 className="font-bold text-sm text-white truncate">{kpi.name}</h2>
                          {kpi.store_id && (
                            <span className="rounded bg-indigo-500/20 border border-indigo-500/40 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200 shrink-0">
                              Tienda
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">
                          TOP 3
                        </span>
                      </div>

                      {top3.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">
                          Sin ventas registradas hoy
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {top3.map((entry) => {
                            const medalColors =
                              entry.rank === 1
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : entry.rank === 2
                                  ? 'bg-slate-400/20 text-slate-200 border-slate-400/40'
                                  : 'bg-orange-700/20 text-orange-300 border-orange-600/40';

                            return (
                              <li
                                key={`${kpi.id}-${entry.user.id}`}
                                className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 px-2.5 py-1.5 border border-slate-800/70"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`inline-flex items-center justify-center h-5 w-5 rounded-md border text-[11px] font-bold shrink-0 ${medalColors}`}
                                  >
                                    {entry.rank}º
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        title={
                                          entry.isConnected
                                            ? 'Conectado (en turno)'
                                            : 'Desconectado'
                                        }
                                        className={`h-2 w-2 rounded-full shrink-0 ${
                                          entry.isConnected
                                            ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                                            : 'bg-slate-600'
                                        }`}
                                      />
                                      <span className="text-xs font-semibold text-white truncate">
                                        {entry.user.display_name}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-400 truncate pl-3.5">
                                      {entry.storeName} ·{' '}
                                      {entry.isConnected ? 'Conectado' : 'Desconectado'}
                                    </p>
                                  </div>
                                </div>

                                <span className="text-sm font-bold text-indigo-300 tabular-nums shrink-0">
                                  {entry.count}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>

                    {/* Mejor comercial de ayer en este KPI */}
                    <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Award className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">
                        Ayer:{' '}
                        {prevBest ? (
                          <span className="text-slate-200 font-medium">
                            {prevBest.names} ({prevBest.count})
                          </span>
                        ) : (
                          <span className="text-slate-500">Sin datos</span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* PARTE INFERIOR (~30%): Botonera de KPIs para sumar/restar ventas */}
        <section className="flex-[3] border-t border-slate-800 bg-slate-900/95 backdrop-blur px-3 sm:px-4 py-3">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-300">
                Mis ventas de hoy
              </h2>
              <span className="rounded-full bg-indigo-500/20 border border-indigo-500/30 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                Total: {myTotalSales}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Pulsa + para añadir o - para corregir una venta
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {visibleKpis.map((kpi) => {
              const myCount = mySalesByKpi.get(kpi.id) ?? 0;
              const colorTheme = getKpiColorTheme(kpi.color);
              return (
                <div
                  key={`control-${kpi.id}`}
                  className="rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-200 truncate" title={kpi.name}>
                      {kpi.name}
                    </span>
                    <span className="text-base font-extrabold text-white tabular-nums">
                      {myCount}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={myCount <= 0}
                      onClick={() => onAdjustSale(kpi.id, -1)}
                      aria-label={`Restar venta en ${kpi.name}`}
                      className="h-9 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-rose-600/25 hover:border-rose-500/50 hover:text-rose-200 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center text-slate-300 transition active:scale-95"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustSale(kpi.id, 1)}
                      aria-label={`Sumar venta en ${kpi.name}`}
                      style={colorTheme.buttonStyle}
                      className="h-9 rounded-lg bg-indigo-600 hover:opacity-90 flex items-center justify-center text-white font-bold transition shadow-sm active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
