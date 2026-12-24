import React from 'react';
import { ArrowLeft, Award, Calendar, Trophy } from 'lucide-react';
import { formatShortDate } from '../lib/rankings';
import { DailyHistory } from '../types';

interface HistoryViewProps {
  history: DailyHistory[];
  currentUserStoreId: string | null;
  onBack: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  currentUserStoreId,
  onBack,
}) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-4 py-3 flex items-center justify-between gap-4">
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
            <h1 className="text-lg font-bold text-white">Histórico de Ventas</h1>
            <p className="text-xs text-slate-400">
              Mejores comerciales por KPI y volumen de días cerrados
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
            <Calendar className="h-10 w-10 text-slate-600 mx-auto mb-3" />
            <h2 className="text-base font-semibold text-slate-300">
              Todavía no hay días archivados
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Cada día a las 22:00 se cerrará la jornada y aparecerán aquí los ganadores.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {history.map((day) => {
              const volWinners =
                day.best_volume_winners && day.best_volume_winners.length > 0
                  ? day.best_volume_winners
                  : day.best_volume_display_name
                    ? [
                        {
                          user_id: day.best_volume_user_id ?? '',
                          display_name: day.best_volume_display_name,
                          ldap: day.best_volume_ldap ?? '',
                          store_name: day.best_volume_store_name ?? 'Sin tienda',
                          count: day.best_volume_total,
                        },
                      ]
                    : [];

              return (
                <article
                  key={day.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                        <Calendar className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">
                          Jornada del {formatShortDate(day.sale_date)}
                        </h2>
                        <p className="text-xs text-slate-400">
                          Total ventas del día: {day.total_sales_day}
                        </p>
                      </div>
                    </div>

                    {/* Mejor comercial en volumen */}
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 flex items-center gap-2.5">
                      <Trophy className="h-5 w-5 text-amber-400 shrink-0" />
                      <div>
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                          Mejor en Volumen
                        </p>
                        {volWinners.length > 0 && day.best_volume_total > 0 ? (
                          <p className="text-sm font-bold text-white">
                            {volWinners
                              .map((w) => `${w.display_name} (${w.store_name})`)
                              .join(' / ')}{' '}
                            · <span className="text-amber-300">{day.best_volume_total} uds</span>
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400">Sin ventas registradas</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Mejores por cada KPI */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {(day.kpi_winners ?? [])
                      .filter((kw) => !kw.store_id || kw.store_id === currentUserStoreId)
                      .map((kw) => (
                      <div
                        key={kw.id}
                        className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-semibold text-slate-300 truncate">
                            {kw.kpi_name}
                          </span>
                          <Award className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                        </div>

                        {kw.winners && kw.winners.length > 0 && kw.top_count > 0 ? (
                          <div className="space-y-1">
                            {kw.winners.map((w, idx) => (
                              <div
                                key={`${kw.id}-${w.user_id}-${idx}`}
                                className="flex items-center justify-between text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-white truncate">
                                    {w.display_name}
                                  </p>
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {w.store_name}
                                  </p>
                                </div>
                                <span className="font-bold text-indigo-300 tabular-nums ml-2">
                                  {w.count}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">Sin ventas</p>
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
