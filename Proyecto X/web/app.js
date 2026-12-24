import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  CalendarX,
  Clock,
  Database,
  Filter,
  History,
  KeyRound,
  LogIn,
  LogOut,
  Minus,
  Plus,
  Settings,
  ShieldCheck,
  Target,
  Trash2,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Wifi,
} from './icons.js';
import {
  formatShortDate,
  getKpiColorTheme,
  getMadridTimeParts,
  getStoreRankingForKpi,
  getTop3ForKpi,
  getTopStoreInRankings,
  getTopVolumeToday,
  KPI_COLOR_OPTIONS,
} from './rankings.js';

const React = window.React;
const ReactDOM = window.ReactDOM;
const htm = window.htm;
const supabaseLib = window.supabase;

if (!React || !ReactDOM || !htm || !supabaseLib) {
  throw new Error(
    'Faltan librerías base (React, ReactDOM, HTM o Supabase). Revisa tu conexión a internet o los bloqueadores de scripts.'
  );
}

const { useCallback, useEffect, useMemo, useRef, useState } = React;
const html = htm.bind(React.createElement);
const SESSION_STORAGE_KEY = 'proyectox_user_id';

const cfg = window.APP_CONFIG || {};
const SUPABASE_URL = (cfg.SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (cfg.SUPABASE_ANON_KEY || '').trim();

const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('tu-proyecto.supabase.co') &&
    !SUPABASE_ANON_KEY.includes('tu-clave-anon-publica')
);

const supabase = isSupabaseConfigured
  ? supabaseLib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      realtime: { params: { eventsPerSecond: 20 } },
    })
  : null;

/* ============================================================================
 * ERROR BOUNDARY (Muestra cualquier fallo de React en pantalla)
 * ========================================================================== */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error && error.stack ? error.stack : String(error),
    };
  }

  render() {
    if (this.state.hasError) {
      return html`
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-xl w-full rounded-2xl border border-rose-500/40 bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-lg">
              <${AlertTriangle} className="h-5 w-5" />
              Error en la interfaz
            </div>
            <pre className="text-xs text-rose-200 bg-slate-950 border border-slate-800 rounded-xl p-4 whitespace-pre-wrap break-words">
              ${this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick=${() => window.location.reload()}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
            >
              Recargar página
            </button>
          </div>
        </div>
      `;
    }
    return this.props.children;
  }
}

/* ============================================================================
 * PANTALLA DE LOGIN (LDAP + PIN si es Responsable)
 * ========================================================================== */
function LoginScreen({ onLogin, sessionNotice }) {
  const [ldap, setLdap] = useState('');
  const [pin, setPin] = useState('');
  const [requiresPin, setRequiresPin] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await onLogin(ldap, requiresPin ? pin : undefined);
      if (res.requiresPin) setRequiresPin(true);
      if (res.error) setError(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return html`
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/40 via-slate-950 to-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <${UserCheck} className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Seguimiento de Ventas</h1>
            <p className="text-xs text-slate-400">Acceso en tiempo real · Cierre diario 22:00h</p>
          </div>
        </div>

        ${sessionNotice &&
        html`
          <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200 flex items-start gap-2.5">
            <${AlertCircle} className="h-4 w-4 mt-0.5 shrink-0 text-amber-400" />
            <span>${sessionNotice}</span>
          </div>
        `}

        <form onSubmit=${handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ldap-input" className="block text-sm font-medium text-slate-300 mb-1.5">
              Introduce tu LDAP
            </label>
            <input
              id="ldap-input"
              type="text"
              autoFocus
              autoComplete="username"
              value=${ldap}
              onChange=${(e) => {
                setLdap(e.target.value);
                if (requiresPin) {
                  setRequiresPin(false);
                  setPin('');
                }
                setError(null);
              }}
              placeholder="Ej: Jcatalim"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          ${requiresPin &&
          html`
            <div>
              <label
                htmlFor="pin-input"
                className="flex items-center gap-1.5 text-sm font-medium text-indigo-300 mb-1.5"
              >
                <${ShieldCheck} className="h-4 w-4" />
                PIN de Responsable
              </label>
              <div className="relative">
                <${KeyRound} className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="pin-input"
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value=${pin}
                  onChange=${(e) => {
                    setPin(e.target.value);
                    setError(null);
                  }}
                  placeholder="Introduce tu PIN"
                  className="w-full rounded-xl border border-indigo-500/50 bg-slate-950 pl-10 pr-4 py-3 text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>
          `}

          ${error &&
          html`
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
              ${error}
            </div>
          `}

          <button
            type="submit"
            disabled=${submitting || !ldap.trim()}
            className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-3 font-semibold text-white transition flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20"
          >
            <${LogIn} className="h-4 w-4" />
            ${submitting ? 'Conectando...' : requiresPin ? 'Verificar PIN y entrar' : 'Entrar'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Los comerciales acceden únicamente con su LDAP. Si eres Responsable se solicitará tu PIN.
        </p>
      </div>
    </div>
  `;
}

/* ============================================================================
 * DASHBOARD PRINCIPAL (70% Rankings TOP 3 / 30% Botonera KPIs)
 * ========================================================================== */
function Dashboard({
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
}) {
  const [onlyMyStore, setOnlyMyStore] = useState(false);
  const [madridClock, setMadridClock] = useState(() => getMadridTimeParts().timeStr);

  useEffect(() => {
    const timer = setInterval(() => setMadridClock(getMadridTimeParts().timeStr), 1000);
    return () => clearInterval(timer);
  }, []);

  const filterStoreId = onlyMyStore ? currentUser.store_id : null;
  const myStoreName = currentUser.store_id
    ? storesById.get(currentUser.store_id)?.name ?? 'Sin tienda'
    : 'Sin tienda';

  const visibleKpis = useMemo(
    () => kpis.filter((k) => !k.store_id || k.store_id === currentUser.store_id),
    [kpis, currentUser.store_id]
  );

  const previousDay = history.length > 0 ? history[0] : null;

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

  const topStore = useMemo(
    () => getTopStoreInRankings(visibleKpis, sales, usersById, storesById, onlineUserIds, filterStoreId),
    [visibleKpis, sales, usersById, storesById, onlineUserIds, filterStoreId]
  );

  const mySalesByKpi = useMemo(() => {
    const map = new Map();
    for (const s of sales) {
      if (s.user_id === currentUser.id) map.set(s.kpi_id, s.count);
    }
    return map;
  }, [sales, currentUser.id]);

  const myTotalSales = useMemo(() => {
    let total = 0;
    for (const count of mySalesByKpi.values()) total += count;
    return total;
  }, [mySalesByKpi]);

  const prevDayKpiWinners = useMemo(() => {
    const map = new Map();
    if (!previousDay?.kpi_winners) return map;
    for (const kw of previousDay.kpi_winners) {
      if (kw.winners && kw.winners.length > 0 && kw.top_count > 0) {
        map.set(kw.kpi_name, {
          names: kw.winners.map((w) => w.display_name).join(' / '),
          count: kw.top_count,
        });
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

  return html`
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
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
            <${Clock} className="h-3.5 w-3.5 text-indigo-400" />
            <span>${madridClock}</span>
            <span className="text-slate-500">· Cierre 22:00</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs">
            <${Wifi} className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-semibold text-white">${currentUser.display_name}</span>
            <span className="text-slate-500">(${currentUser.ldap})</span>
            <span className="hidden md:inline text-slate-400">· ${myStoreName}</span>
            <span className="hidden md:inline text-slate-500">· ${currentUser.jornada}</span>
            ${currentUser.role === 'Responsable' &&
            html`
              <span className="rounded-md bg-indigo-500/20 border border-indigo-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                Responsable
              </span>
            `}
          </div>

          <button
            type="button"
            onClick=${() => setOnlyMyStore((prev) => !prev)}
            className=${`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition border ${
              onlyMyStore
                ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/20'
                : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <${Filter} className="h-3.5 w-3.5" />
            ${onlyMyStore ? `Solo ${myStoreName}` : 'Ver solo mi tienda'}
          </button>

          <button
            type="button"
            onClick=${onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition"
          >
            <${History} className="h-3.5 w-3.5 text-amber-400" />
            Ver histórico
          </button>

          ${currentUser.role === 'Responsable' &&
          html`
            <button
              type="button"
              onClick=${onOpenStores}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-600/20 hover:bg-emerald-600/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition"
            >
              <${Building2} className="h-3.5 w-3.5" />
              Panel tiendas
            </button>
          `}

          ${currentUser.role === 'Responsable' &&
          html`
            <button
              type="button"
              onClick=${onOpenManager}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-600/20 hover:bg-indigo-600/30 px-3 py-1.5 text-xs font-semibold text-indigo-200 transition"
            >
              <${Settings} className="h-3.5 w-3.5" />
              Panel Responsable
            </button>
          `}

          <button
            type="button"
            onClick=${onLogout}
            title="Finalizar turno / Cerrar sesión"
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-300 transition"
          >
            <${LogOut} className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cerrar sesión</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-between">
        <section className="flex-[7] p-3 sm:p-4 flex flex-col gap-3 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-amber-500/25 bg-gradient-to-r from-amber-500/10 via-slate-900 to-slate-900 px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                  <${Trophy} className="h-4 w-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-amber-300/80 font-semibold">
                    Mejor comercial volumen ${previousDay ? `(${formatShortDate(previousDay.sale_date)})` : 'día anterior'}
                  </p>
                  <p className="text-sm font-semibold text-white truncate">${prevVolumeText}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-indigo-500/25 bg-gradient-to-r from-indigo-500/10 via-slate-900 to-slate-900 px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-indigo-500/20 flex items-center justify-center shrink-0">
                  <${Award} className="h-4 w-4 text-indigo-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-indigo-300/80 font-semibold">
                    Mejor comercial volumen hoy ${onlyMyStore ? '(mi tienda)' : '(en directo)'}
                  </p>
                  <p className="text-sm font-semibold text-white truncate" title=${todayVolumeText}>
                    ${todayVolumeText}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-gradient-to-r from-emerald-500/10 via-slate-900 to-slate-900 px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-emerald-500/20 flex items-center justify-center shrink-0">
                  <${Building2} className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-emerald-300/80 font-semibold">
                    Tienda líder en los TOP 3 ${onlyMyStore ? '(filtro activo)' : ''}
                  </p>
                  <p className="text-sm font-semibold text-white truncate">
                    ${topStore
                      ? `${topStore.storeName} · ${topStore.appearances} ${topStore.appearances === 1 ? 'presencia' : 'presencias'} en TOP 3`
                      : 'Todavía sin ventas hoy'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          ${visibleKpis.length === 0
            ? html`
                <div className="flex-1 flex items-center justify-center rounded-2xl border border-dashed border-slate-800 p-8 text-slate-500 text-sm">
                  No hay KPIs configurados. Un Responsable debe añadirlos desde el Panel Responsable.
                </div>
              `
            : html`
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 flex-1">
                  ${visibleKpis.map((kpi) => {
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

                    return html`
                      <div
                        key=${kpi.id}
                        style=${colorTheme.cardStyle}
                        className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 flex flex-col justify-between shadow-sm"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-800">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h2 className="font-bold text-sm text-white truncate">${kpi.name}</h2>
                              ${kpi.store_id &&
                              html`
                                <span className="rounded bg-indigo-500/20 border border-indigo-500/40 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200 shrink-0">
                                  Tienda
                                </span>
                              `}
                            </div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">
                              TOP 3
                            </span>
                          </div>

                          ${top3.length === 0
                            ? html`
                                <p className="text-xs text-slate-500 py-4 text-center">
                                  Sin ventas registradas hoy
                                </p>
                              `
                            : html`
                                <ul className="space-y-1.5">
                                  ${top3.map((entry) => {
                                    const medalColors =
                                      entry.rank === 1
                                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                        : entry.rank === 2
                                          ? 'bg-slate-400/20 text-slate-200 border-slate-400/40'
                                          : 'bg-orange-700/20 text-orange-300 border-orange-600/40';

                                    return html`
                                      <li
                                        key=${`${kpi.id}-${entry.user.id}`}
                                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 px-2.5 py-1.5 border border-slate-800/70"
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span
                                            className=${`inline-flex items-center justify-center h-5 w-5 rounded-md border text-[11px] font-bold shrink-0 ${medalColors}`}
                                          >
                                            ${entry.rank}º
                                          </span>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                              <span
                                                title=${entry.isConnected
                                                  ? 'Conectado (en turno)'
                                                  : 'Desconectado'}
                                                className=${`h-2 w-2 rounded-full shrink-0 ${
                                                  entry.isConnected
                                                    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                                                    : 'bg-slate-600'
                                                }`}
                                              />
                                              <span className="text-xs font-semibold text-white truncate">
                                                ${entry.user.display_name}
                                              </span>
                                            </div>
                                            <p className="text-[10px] text-slate-400 truncate pl-3.5">
                                              ${entry.storeName} · ${entry.isConnected ? 'Conectado' : 'Desconectado'}
                                            </p>
                                          </div>
                                        </div>

                                        <span className="text-sm font-bold text-indigo-300 tabular-nums shrink-0">
                                          ${entry.count}
                                        </span>
                                      </li>
                                    `;
                                  })}
                                </ul>
                              `}
                        </div>

                        <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center gap-1.5 text-[11px] text-slate-400">
                          <${Award} className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          <span className="truncate">
                            Ayer:${' '}
                            ${prevBest
                              ? html`<span className="text-slate-200 font-medium">${prevBest.names} (${prevBest.count})</span>`
                              : html`<span className="text-slate-500">Sin datos</span>`}
                          </span>
                        </div>
                      </div>
                    `;
                  })}
                </div>
              `}
        </section>

        <section className="flex-[3] border-t border-slate-800 bg-slate-900/95 backdrop-blur px-3 sm:px-4 py-3">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-300">
                Mis ventas de hoy
              </h2>
              <span className="rounded-full bg-indigo-500/20 border border-indigo-500/30 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                Total: ${myTotalSales}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Pulsa + para añadir o - para corregir una venta
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
            ${visibleKpis.map((kpi) => {
              const myCount = mySalesByKpi.get(kpi.id) ?? 0;
              const colorTheme = getKpiColorTheme(kpi.color);
              return html`
                <div
                  key=${`control-${kpi.id}`}
                  className="rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-200 truncate" title=${kpi.name}>
                      ${kpi.name}
                    </span>
                    <span className="text-base font-extrabold text-white tabular-nums">
                      ${myCount}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled=${myCount <= 0}
                      onClick=${() => onAdjustSale(kpi.id, -1)}
                      aria-label=${`Restar venta en ${kpi.name}`}
                      className="h-9 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-rose-600/25 hover:border-rose-500/50 hover:text-rose-200 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center text-slate-300 transition active:scale-95"
                    >
                      <${Minus} className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick=${() => onAdjustSale(kpi.id, 1)}
                      aria-label=${`Sumar venta en ${kpi.name}`}
                      style=${colorTheme.buttonStyle}
                      className="h-9 rounded-lg bg-indigo-600 hover:opacity-90 flex items-center justify-center text-white font-bold transition shadow-sm active:scale-95"
                    >
                      <${Plus} className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              `;
            })}
          </div>
        </section>
      </main>
    </div>
  `;
}

/* ============================================================================
 * VISTA DE HISTÓRICO
 * ========================================================================== */
function HistoryView({ history, currentUserStoreId, onBack }) {
  return html`
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick=${onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-white transition"
          >
            <${ArrowLeft} className="h-4 w-4" />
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
        ${history.length === 0
          ? html`
              <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
                <${Calendar} className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                <h2 className="text-base font-semibold text-slate-300">
                  Todavía no hay días archivados
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Cada día a las 22:00 se cerrará la jornada y aparecerán aquí los ganadores.
                </p>
              </div>
            `
          : html`
              <div className="space-y-5">
                ${history.map((day) => {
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

                  return html`
                    <article
                      key=${day.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800">
                        <div className="flex items-center gap-2.5">
                          <div className="h-9 w-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                            <${Calendar} className="h-4 w-4" />
                          </div>
                          <div>
                            <h2 className="text-base font-bold text-white">
                              Jornada del ${formatShortDate(day.sale_date)}
                            </h2>
                            <p className="text-xs text-slate-400">
                              Total ventas del día: ${day.total_sales_day}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 flex items-center gap-2.5">
                          <${Trophy} className="h-5 w-5 text-amber-400 shrink-0" />
                          <div>
                            <p className="text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                              Mejor en Volumen
                            </p>
                            ${volWinners.length > 0 && day.best_volume_total > 0
                              ? html`
                                  <p className="text-sm font-bold text-white">
                                    ${volWinners
                                      .map((w) => `${w.display_name} (${w.store_name})`)
                                      .join(' / ')} · <span className="text-amber-300">${day.best_volume_total} uds</span>
                                  </p>
                                `
                              : html`<p className="text-xs text-slate-400">Sin ventas registradas</p>`}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        ${(day.kpi_winners ?? [])
                          .filter((kw) => !kw.store_id || kw.store_id === currentUserStoreId)
                          .map(
                          (kw) => html`
                            <div
                              key=${kw.id}
                              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex flex-col justify-between"
                            >
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="text-xs font-semibold text-slate-300 truncate">
                                  ${kw.kpi_name}
                                </span>
                                <${Award} className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                              </div>

                              ${kw.winners && kw.winners.length > 0 && kw.top_count > 0
                                ? html`
                                    <div className="space-y-1">
                                      ${kw.winners.map(
                                        (w, idx) => html`
                                          <div
                                            key=${`${kw.id}-${w.user_id}-${idx}`}
                                            className="flex items-center justify-between text-xs"
                                          >
                                            <div className="min-w-0">
                                              <p className="font-semibold text-white truncate">
                                                ${w.display_name}
                                              </p>
                                              <p className="text-[10px] text-slate-400 truncate">
                                                ${w.store_name}
                                              </p>
                                            </div>
                                            <span className="font-bold text-indigo-300 tabular-nums ml-2">
                                              ${w.count}
                                            </span>
                                          </div>
                                        `
                                      )}
                                    </div>
                                  `
                                : html`<p className="text-xs text-slate-500">Sin ventas</p>`}
                            </div>
                          `
                        )}
                      </div>
                    </article>
                  `;
                })}
              </div>
            `
          : history.length === 0
            ? html`
                <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
                  <${Calendar} className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                  <h2 className="text-base font-semibold text-slate-300">
                    Todavía no hay días archivados
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Cada día a las 22:00 se cerrará la jornada y aparecerá aquí el total vendido por tienda.
                  </p>
                </div>
              `
            : html`
                <div className="space-y-5">
                  ${history.map((day) => {
                    const rawStoreSales = day.store_sales ?? [];
                    const filteredStoreSales = rawStoreSales.filter((ss) => {
                      if (onlyMyStore) {
                        const isMyStore = ss.store_id === currentUser.store_id;
                        const isVisibleKpi =
                          !ss.kpi_store_id || ss.kpi_store_id === currentUser.store_id;
                        return isMyStore && isVisibleKpi;
                      }
                      return !ss.kpi_store_id;
                    });

                    const totalDayFiltered = filteredStoreSales.reduce(
                      (acc, ss) => acc + ss.total_count,
                      0
                    );

                    const storeTotalsMap = new Map();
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

                    const byKpi = new Map();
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

                    return html`
                      <article
                        key=${day.id}
                        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                          <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                              <${Calendar} className="h-4 w-4" />
                            </div>
                            <div>
                              <h2 className="text-base font-bold text-white">
                                Jornada del ${formatShortDate(day.sale_date)}
                              </h2>
                              <p className="text-xs text-slate-400">
                                ${rawStoreSales.length > 0
                                  ? `Suma total ${onlyMyStore ? myStoreName : 'todas las tiendas'}: ${totalDayFiltered} uds`
                                  : `Total ventas del día: ${day.total_sales_day} uds`}
                              </p>
                            </div>
                          </div>

                          ${storeTotals.length > 0 &&
                          html`
                            <div className="flex flex-wrap gap-2">
                              ${storeTotals.map(
                                (st) => html`
                                  <div
                                    key=${`${day.id}-tot-${st.storeName}`}
                                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200"
                                  >
                                    ${st.storeName}: <span className="text-white font-bold">${st.total}</span> uds
                                  </div>
                                `
                              )}
                            </div>
                          `}
                        </div>

                        ${rawStoreSales.length === 0
                          ? html`
                              <p className="text-xs text-slate-500">
                                No hay desglose por tienda guardado para este día (cierre anterior a la actualización).
                              </p>
                            `
                          : kpiGroups.length === 0
                            ? html`<p className="text-xs text-slate-500">Sin datos para mostrar con este filtro.</p>`
                            : html`
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                                  ${kpiGroups.map((group) => {
                                    const colorTheme = getKpiColorTheme(
                                      group.kpiId ? kpiColorById.get(group.kpiId) : null
                                    );
                                    const sortedRows = [...group.rows].sort((a, b) => {
                                      if (b.total_count !== a.total_count) return b.total_count - a.total_count;
                                      return a.store_name.localeCompare(b.store_name, 'es');
                                    });
                                    const kpiTotal = sortedRows.reduce((acc, r) => acc + r.total_count, 0);

                                    return html`
                                      <div
                                        key=${`${day.id}-kpi-${group.kpiName}`}
                                        style=${colorTheme.cardStyle}
                                        className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex flex-col justify-between"
                                      >
                                        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800/80">
                                          <span className="text-xs font-bold text-white truncate">
                                            ${group.kpiName}
                                          </span>
                                          <span className="text-xs font-bold text-slate-300 tabular-nums shrink-0">
                                            ${kpiTotal} uds
                                          </span>
                                        </div>

                                        <ul className="space-y-1">
                                          ${sortedRows.map(
                                            (row) => html`
                                              <li
                                                key=${row.id}
                                                className="flex items-center justify-between text-xs rounded-lg bg-slate-950/60 px-2 py-1 border border-slate-800/60"
                                              >
                                                <span className="font-medium text-slate-200 truncate">
                                                  ${row.store_name}
                                                </span>
                                                <span
                                                  className=${`font-bold tabular-nums ml-2 ${
                                                    row.total_count > 0 ? 'text-emerald-300' : 'text-slate-500'
                                                  }`}
                                                >
                                                  ${row.total_count}
                                                </span>
                                              </li>
                                            `
                                          )}
                                        </ul>
                                      </div>
                                    `;
                                  })}
                                </div>
                              `}
                      </article>
                    `;
                  })}
                </div>
              `}
      </main>
    </div>
  `;
}

/* ============================================================================
 * PANEL TIENDAS (SOLO RESPONSABLES)
 * ========================================================================== */
function StorePanel({
  currentUser,
  stores,
  storesById,
  usersById,
  kpis,
  sales,
  history,
  onBack,
}) {
  const [onlyMyStore, setOnlyMyStore] = useState(false);
  const [panelTab, setPanelTab] = useState('live');

  const filterStoreId = onlyMyStore ? currentUser.store_id : null;
  const myStoreName = currentUser.store_id
    ? storesById.get(currentUser.store_id)?.name ?? 'Sin tienda'
    : 'Sin tienda';

  const kpiColorById = useMemo(() => {
    const map = new Map();
    for (const k of kpis) map.set(k.id, k.color);
    return map;
  }, [kpis]);

  const visibleKpis = useMemo(() => {
    return kpis.filter((k) => {
      if (!k.store_id) return true;
      return onlyMyStore && k.store_id === currentUser.store_id;
    });
  }, [kpis, onlyMyStore, currentUser.store_id]);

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

  return html`
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick=${onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-white transition"
          >
            <${ArrowLeft} className="h-4 w-4" />
            Volver al directo
          </button>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <${Building2} className="h-5 w-5 text-emerald-400" />
              Panel Tiendas
            </h1>
            <p className="text-xs text-slate-400">
              Conteo global de ventas por tienda y KPI (hoy e histórico)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          ${panelTab === 'live' &&
          html`
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
              Total ${onlyMyStore ? myStoreName : 'Global'}: ${totalSalesVisible} uds
            </div>
          `}

          <button
            type="button"
            onClick=${() => setOnlyMyStore((prev) => !prev)}
            className=${`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition border ${
              onlyMyStore
                ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/20'
                : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <${Filter} className="h-3.5 w-3.5" />
            ${onlyMyStore ? `Mostrando solo ${myStoreName}` : 'Mostrar solo mi tienda'}
          </button>
        </div>
      </header>

      <div className="border-b border-slate-800 bg-slate-900/40 px-4">
        <div className="max-w-7xl mx-auto flex gap-2 py-2">
          <button
            type="button"
            onClick=${() => setPanelTab('live')}
            className=${`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              panelTab === 'live'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <${Building2} className="h-4 w-4" />
            Hoy (en directo)
          </button>
          <button
            type="button"
            onClick=${() => setPanelTab('history')}
            className=${`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              panelTab === 'history'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <${History} className="h-4 w-4" />
            Histórico de tiendas (${history.length})
          </button>
        </div>
      </div>

      <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
        ${panelTab === 'live'
          ? visibleKpis.length === 0
            ? html`
                <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center text-slate-500 text-sm">
                  No hay KPIs disponibles para mostrar.
                </div>
              `
            : html`
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                ${visibleKpis.map((kpi) => {
                  const ranking = getStoreRankingForKpi(
                    kpi.id,
                    stores,
                    sales,
                    usersById,
                    filterStoreId
                  );
                  const colorTheme = getKpiColorTheme(kpi.color);
                  const totalKpi = ranking.reduce((acc, r) => acc + r.count, 0);

                  return html`
                    <div
                      key=${kpi.id}
                      style=${colorTheme.cardStyle}
                      className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 flex flex-col justify-between shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-800/80">
                          <div className="min-w-0">
                            <h2 className="font-bold text-sm text-white truncate">${kpi.name}</h2>
                            ${kpi.store_id &&
                            html`
                              <span className="inline-block mt-0.5 rounded bg-indigo-500/20 border border-indigo-500/40 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200">
                                Exclusivo ${storesById.get(kpi.store_id)?.name ?? 'tienda'}
                              </span>
                            `}
                          </div>
                          <span className="text-xs font-bold text-slate-300 tabular-nums shrink-0">
                            ${totalKpi} uds
                          </span>
                        </div>

                        ${ranking.length === 0
                          ? html`
                              <p className="text-xs text-slate-500 py-4 text-center">
                                No hay tiendas registradas
                              </p>
                            `
                          : html`
                              <ul className="space-y-1.5">
                                ${ranking.map((entry) => {
                                  const medalColors =
                                    entry.rank === 1 && entry.count > 0
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                      : entry.rank === 2 && entry.count > 0
                                        ? 'bg-slate-400/20 text-slate-200 border-slate-400/40'
                                        : entry.rank === 3 && entry.count > 0
                                          ? 'bg-orange-700/20 text-orange-300 border-orange-600/40'
                                          : 'bg-slate-800/70 text-slate-400 border-slate-700/60';

                                  return html`
                                    <li
                                      key=${`${kpi.id}-store-${entry.store.id}`}
                                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/65 px-2.5 py-1.5 border border-slate-800/70"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span
                                          className=${`inline-flex items-center justify-center h-5 w-5 rounded-md border text-[11px] font-bold shrink-0 ${medalColors}`}
                                        >
                                          ${entry.rank}º
                                        </span>
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <${Building2} className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                          <span className="text-xs font-semibold text-white truncate">
                                            ${entry.store.name}
                                          </span>
                                        </div>
                                      </div>

                                      <span
                                        className=${`text-sm font-bold tabular-nums shrink-0 ${
                                          entry.count > 0 ? 'text-emerald-300' : 'text-slate-500'
                                        }`}
                                      >
                                        ${entry.count}
                                      </span>
                                    </li>
                                  `;
                                })}
                              </ul>
                            `}
                      </div>
                    </div>
                  `;
                })}
              </div>
            `
          : history.length === 0
            ? html`
                <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
                  <${Calendar} className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                  <h2 className="text-base font-semibold text-slate-300">
                    Todavía no hay días archivados
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Cada día a las 22:00 se cerrará la jornada y aparecerá aquí el total vendido por tienda.
                  </p>
                </div>
              `
            : html`
                <div className="space-y-5">
                  ${history.map((day) => {
                    const rawStoreSales = day.store_sales ?? [];
                    const filteredStoreSales = rawStoreSales.filter((ss) => {
                      if (onlyMyStore) {
                        const isMyStore = ss.store_id === currentUser.store_id;
                        const isVisibleKpi =
                          !ss.kpi_store_id || ss.kpi_store_id === currentUser.store_id;
                        return isMyStore && isVisibleKpi;
                      }
                      return !ss.kpi_store_id;
                    });

                    const totalDayFiltered = filteredStoreSales.reduce(
                      (acc, ss) => acc + ss.total_count,
                      0
                    );

                    const storeTotalsMap = new Map();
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

                    const byKpi = new Map();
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

                    return html`
                      <article
                        key=${day.id}
                        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                          <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                              <${Calendar} className="h-4 w-4" />
                            </div>
                            <div>
                              <h2 className="text-base font-bold text-white">
                                Jornada del ${formatShortDate(day.sale_date)}
                              </h2>
                              <p className="text-xs text-slate-400">
                                ${rawStoreSales.length > 0
                                  ? `Suma total ${onlyMyStore ? myStoreName : 'todas las tiendas'}: ${totalDayFiltered} uds`
                                  : `Total ventas del día: ${day.total_sales_day} uds`}
                              </p>
                            </div>
                          </div>

                          ${storeTotals.length > 0 &&
                          html`
                            <div className="flex flex-wrap gap-2">
                              ${storeTotals.map(
                                (st) => html`
                                  <div
                                    key=${`${day.id}-tot-${st.storeName}`}
                                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200"
                                  >
                                    ${st.storeName}: <span className="text-white font-bold">${st.total}</span> uds
                                  </div>
                                `
                              )}
                            </div>
                          `}
                        </div>

                        ${rawStoreSales.length === 0
                          ? html`
                              <p className="text-xs text-slate-500">
                                No hay desglose por tienda guardado para este día (cierre anterior a la actualización).
                              </p>
                            `
                          : kpiGroups.length === 0
                            ? html`<p className="text-xs text-slate-500">Sin datos para mostrar con este filtro.</p>`
                            : html`
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                                  ${kpiGroups.map((group) => {
                                    const colorTheme = getKpiColorTheme(
                                      group.kpiId ? kpiColorById.get(group.kpiId) : null
                                    );
                                    const sortedRows = [...group.rows].sort((a, b) => {
                                      if (b.total_count !== a.total_count) return b.total_count - a.total_count;
                                      return a.store_name.localeCompare(b.store_name, 'es');
                                    });
                                    const kpiTotal = sortedRows.reduce((acc, r) => acc + r.total_count, 0);

                                    return html`
                                      <div
                                        key=${`${day.id}-kpi-${group.kpiName}`}
                                        style=${colorTheme.cardStyle}
                                        className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex flex-col justify-between"
                                      >
                                        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800/80">
                                          <span className="text-xs font-bold text-white truncate">
                                            ${group.kpiName}
                                          </span>
                                          <span className="text-xs font-bold text-slate-300 tabular-nums shrink-0">
                                            ${kpiTotal} uds
                                          </span>
                                        </div>

                                        <ul className="space-y-1">
                                          ${sortedRows.map(
                                            (row) => html`
                                              <li
                                                key=${row.id}
                                                className="flex items-center justify-between text-xs rounded-lg bg-slate-950/60 px-2 py-1 border border-slate-800/60"
                                              >
                                                <span className="font-medium text-slate-200 truncate">
                                                  ${row.store_name}
                                                </span>
                                                <span
                                                  className=${`font-bold tabular-nums ml-2 ${
                                                    row.total_count > 0 ? 'text-emerald-300' : 'text-slate-500'
                                                  }`}
                                                >
                                                  ${row.total_count}
                                                </span>
                                              </li>
                                            `
                                          )}
                                        </ul>
                                      </div>
                                    `;
                                  })}
                                </div>
                              `}
                      </article>
                    `;
                  })}
                </div>
              `}
      </main>
    </div>
  `;
}

/* ============================================================================
 * PANEL DEL RESPONSABLE
 * ========================================================================== */
function ManagerPanel({
  currentUser,
  stores,
  users,
  kpis,
  history,
  onlineUserIds,
  onBack,
  onAddKpi,
  onUpdateKpi,
  onDeleteKpi,
  onAddStore,
  onDeleteStore,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onDisconnectUser,
  onDeleteHistoryDay,
  onClearAllHistory,
  onCloseDayNow,
}) {
  const [activeTab, setActiveTab] = useState('users');
  const [feedback, setFeedback] = useState(null);

  const [newLdap, setNewLdap] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState('Comercial');
  const [newPin, setNewPin] = useState('');
  const [newStoreId, setNewStoreId] = useState(stores[0]?.id ?? '');
  const [newJornada, setNewJornada] = useState('40h');

  const [newStoreName, setNewStoreName] = useState('');
  const [newKpiName, setNewKpiName] = useState('');
  const [newKpiColor, setNewKpiColor] = useState('default');
  const [newKpiStoreId, setNewKpiStoreId] = useState('');

  const [pinPromoteUser, setPinPromoteUser] = useState(null);
  const [promotePinValue, setPromotePinValue] = useState('');

  const showMsg = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newLdap.trim() || !newDisplayName.trim()) {
      showMsg('err', 'LDAP y Nombre visible son obligatorios.');
      return;
    }
    if (newRole === 'Responsable' && !newPin.trim()) {
      showMsg('err', 'Los usuarios con rol Responsable deben tener un PIN.');
      return;
    }
    try {
      await onAddUser({
        ldap: newLdap.trim(),
        display_name: newDisplayName.trim(),
        role: newRole,
        pin: newRole === 'Responsable' ? newPin.trim() : null,
        store_id: newStoreId || stores[0]?.id || null,
        jornada: newJornada,
      });
      setNewLdap('');
      setNewDisplayName('');
      setNewPin('');
      setNewRole('Comercial');
      showMsg('ok', 'Usuario creado correctamente.');
    } catch (err) {
      showMsg('err', err instanceof Error ? err.message : 'Error al crear usuario.');
    }
  };

  const handleRoleChange = async (user, nextRole) => {
    if (user.id === currentUser.id && nextRole === 'Comercial') {
      showMsg('err', 'No puedes quitarte el rol de Responsable a ti mismo.');
      return;
    }
    if (nextRole === 'Responsable' && !user.pin) {
      setPinPromoteUser({ id: user.id, ldap: user.ldap });
      setPromotePinValue('');
      return;
    }
    try {
      await onUpdateUser(user.id, { role: nextRole });
      showMsg('ok', `Rol actualizado para ${user.display_name}.`);
    } catch (err) {
      showMsg('err', err instanceof Error ? err.message : 'Error actualizando rol.');
    }
  };

  const confirmPromoteWithPin = async (e) => {
    e.preventDefault();
    if (!pinPromoteUser || !promotePinValue.trim()) return;
    try {
      await onUpdateUser(pinPromoteUser.id, {
        role: 'Responsable',
        pin: promotePinValue.trim(),
      });
      setPinPromoteUser(null);
      setPromotePinValue('');
      showMsg('ok', 'Usuario promocionado a Responsable con PIN.');
    } catch (err) {
      showMsg('err', err instanceof Error ? err.message : 'Error asignando PIN.');
    }
  };

  const tabs = [
    { id: 'users', label: `Usuarios (${users.length})`, icon: Users },
    { id: 'stores', label: `Tiendas (${stores.length})`, icon: Building2 },
    { id: 'kpis', label: `KPIs (${kpis.length})`, icon: Target },
    { id: 'history', label: `Histórico (${history.length})`, icon: CalendarX },
  ];

  return html`
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick=${onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-white transition"
          >
            <${ArrowLeft} className="h-4 w-4" />
            Volver al directo
          </button>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <${ShieldCheck} className="h-5 w-5 text-indigo-400" />
              Panel del Responsable
            </h1>
            <p className="text-xs text-slate-400">Gestión de usuarios, tiendas, KPIs e histórico</p>
          </div>
        </div>

        <button
          type="button"
          onClick=${async () => {
            if (
              window.confirm(
                '¿Cerrar y archivar el día actual ahora? Se guardarán los ganadores en el histórico, se pondrán las ventas a 0 y se desconectará a todos los usuarios.'
              )
            ) {
              try {
                await onCloseDayNow();
                showMsg('ok', 'Jornada archivada y ventas reiniciadas.');
              } catch (err) {
                showMsg('err', err instanceof Error ? err.message : 'Error cerrando el día.');
              }
            }
          }}
          className="rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-1.5 text-xs font-semibold text-amber-200 transition"
        >
          Cerrar y archivar día ahora
        </button>
      </header>

      <div className="border-b border-slate-800 bg-slate-900/40 px-4">
        <div className="max-w-6xl mx-auto flex gap-2 overflow-x-auto py-2">
          ${tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return html`
              <button
                key=${tab.id}
                type="button"
                onClick=${() => setActiveTab(tab.id)}
                className=${`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <${Icon} className="h-4 w-4" />
                ${tab.label}
              </button>
            `;
          })}
        </div>
      </div>

      <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
        ${feedback &&
        html`
          <div
            className=${`rounded-xl px-4 py-3 text-sm font-medium border ${
              feedback.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            ${feedback.text}
          </div>
        `}

        ${pinPromoteUser &&
        html`
          <form
            onSubmit=${confirmPromoteWithPin}
            className="rounded-xl border border-indigo-500/40 bg-indigo-950/40 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="text-sm text-indigo-200">
              Asigna un PIN para <strong>${pinPromoteUser.ldap}</strong> antes de darle rol <strong>Responsable</strong>:
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="Ej: 123456"
                value=${promotePinValue}
                onChange=${(e) => setPromotePinValue(e.target.value)}
                className="rounded-lg border border-indigo-500/50 bg-slate-950 px-3 py-1.5 text-sm text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick=${() => setPinPromoteUser(null)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-300"
              >
                Cancelar
              </button>
            </div>
          </form>
        `}

        ${activeTab === 'users' &&
        html`
          <div className="space-y-6">
            <form
              onSubmit=${handleCreateUser}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 space-y-4"
            >
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <${UserPlus} className="h-4 w-4 text-indigo-400" />
                Añadir nuevo usuario
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <input
                  type="text"
                  placeholder="LDAP (ej: mlopez)"
                  value=${newLdap}
                  onChange=${(e) => setNewLdap(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
                />
                <input
                  type="text"
                  placeholder="Nombre visible (ej: Marta L.)"
                  value=${newDisplayName}
                  onChange=${(e) => setNewDisplayName(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
                />
                <select
                  value=${newStoreId}
                  onChange=${(e) => setNewStoreId(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  ${stores.map((s) => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}
                </select>
                <select
                  value=${newJornada}
                  onChange=${(e) => setNewJornada(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="20h">20h</option>
                  <option value="25h">25h</option>
                  <option value="30h">30h</option>
                  <option value="35h">35h</option>
                  <option value="40h">40h</option>
                </select>
                <select
                  value=${newRole}
                  onChange=${(e) => setNewRole(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="Comercial">Comercial</option>
                  <option value="Responsable">Responsable</option>
                </select>
                ${newRole === 'Responsable'
                  ? html`
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="PIN Responsable"
                        value=${newPin}
                        onChange=${(e) => setNewPin(e.target.value)}
                        className="rounded-xl border border-indigo-500/60 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
                      />
                    `
                  : html`
                      <button
                        type="submit"
                        className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white flex items-center justify-center gap-1.5"
                      >
                        <${Plus} className="h-4 w-4" />
                        Crear
                      </button>
                    `}
              </div>

              ${newRole === 'Responsable' &&
              html`
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2 text-sm font-semibold text-white flex items-center gap-1.5"
                  >
                    <${Plus} className="h-4 w-4" />
                    Crear Responsable
                  </button>
                </div>
              `}
            </form>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-900 text-xs uppercase text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-3">Nombre visible</th>
                      <th className="px-4 py-3">LDAP</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3">Tienda</th>
                      <th className="px-4 py-3">Jornada</th>
                      <th className="px-4 py-3">Rol</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    ${users.map((u) => {
                      const isOnline = onlineUserIds.has(u.id) || u.is_connected;
                      return html`
                        <tr key=${u.id} className="hover:bg-slate-800/30">
                          <td className="px-4 py-2.5 font-medium text-white">${u.display_name}</td>
                          <td className="px-4 py-2.5 text-slate-300 font-mono text-xs">${u.ldap}</td>
                          <td className="px-4 py-2.5">
                            <span className="inline-flex items-center gap-1.5 text-xs">
                              <span
                                className=${`h-2 w-2 rounded-full ${
                                  isOnline
                                    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                                    : 'bg-slate-600'
                                }`}
                              />
                              <span className=${isOnline ? 'text-emerald-300' : 'text-slate-500'}>
                                ${isOnline ? 'Conectado' : 'Desconectado'}
                              </span>
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              value=${u.store_id ?? ''}
                              onChange=${(e) =>
                                onUpdateUser(u.id, { store_id: e.target.value || null }).then(() =>
                                  showMsg('ok', 'Tienda actualizada.')
                                )
                              }
                              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                            >
                              <option value="">Sin tienda</option>
                              ${stores.map((s) => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}
                            </select>
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              value=${u.jornada}
                              onChange=${(e) =>
                                onUpdateUser(u.id, { jornada: e.target.value }).then(() =>
                                  showMsg('ok', 'Jornada actualizada.')
                                )
                              }
                              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                            >
                              <option value="20h">20h</option>
                              <option value="25h">25h</option>
                              <option value="30h">30h</option>
                              <option value="35h">35h</option>
                              <option value="40h">40h</option>
                            </select>
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              value=${u.role}
                              onChange=${(e) => handleRoleChange(u, e.target.value)}
                              className=${`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                                u.role === 'Responsable'
                                  ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                                  : 'border-slate-700 bg-slate-950 text-slate-200'
                              }`}
                            >
                              <option value="Comercial">Comercial</option>
                              <option value="Responsable">Responsable</option>
                            </select>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              ${u.role === 'Comercial' &&
                              isOnline &&
                              html`
                                <button
                                  type="button"
                                  onClick=${() => {
                                    onDisconnectUser(u.id)
                                      .then(() => showMsg('ok', `Sesión cerrada para ${u.display_name}.`))
                                      .catch((e) => showMsg('err', e.message));
                                  }}
                                  title="Cerrar sesión del comercial"
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 text-xs text-amber-300"
                                >
                                  <${LogOut} className="h-3.5 w-3.5" />
                                  Desconectar
                                </button>
                              `}
                              <button
                                type="button"
                                disabled=${u.id === currentUser.id}
                                onClick=${() => {
                                  if (window.confirm(`¿Eliminar al usuario ${u.display_name} (${u.ldap})?`)) {
                                    onDeleteUser(u.id)
                                      .then(() => showMsg('ok', 'Usuario eliminado.'))
                                      .catch((e) => showMsg('err', e.message));
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-30 disabled:pointer-events-none px-2.5 py-1 text-xs text-rose-300"
                              >
                                <${Trash2} className="h-3.5 w-3.5" />
                                Quitar
                              </button>
                            </div>
                          </td>
                        </tr>
                      `;
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        `}

        ${activeTab === 'stores' &&
        html`
          <div className="space-y-5 max-w-2xl">
            <form
              onSubmit=${async (e) => {
                e.preventDefault();
                if (!newStoreName.trim()) return;
                try {
                  await onAddStore(newStoreName);
                  setNewStoreName('');
                  showMsg('ok', 'Tienda añadida.');
                } catch (err) {
                  showMsg('err', err instanceof Error ? err.message : 'Error añadiendo tienda.');
                }
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                placeholder="Nombre de la nueva tienda"
                value=${newStoreName}
                onChange=${(e) => setNewStoreName(e.target.value)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white flex items-center gap-1.5"
              >
                <${Plus} className="h-4 w-4" />
                Añadir tienda
              </button>
            </form>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800">
              ${stores.map(
                (s) => html`
                  <div key=${s.id} className="px-4 py-3 flex items-center justify-between">
                    <span className="font-medium text-white">${s.name}</span>
                    <button
                      type="button"
                      onClick=${() => {
                        if (window.confirm(`¿Eliminar la tienda "${s.name}"?`)) {
                          onDeleteStore(s.id)
                            .then(() => showMsg('ok', 'Tienda eliminada.'))
                            .catch((e) => showMsg('err', e.message));
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-xs text-rose-300"
                    >
                      <${Trash2} className="h-3.5 w-3.5" />
                      Quitar
                    </button>
                  </div>
                `
              )}
            </div>
          </div>
        `}

        ${activeTab === 'kpis' &&
        html`
          <div className="space-y-5 max-w-4xl">
            <form
              onSubmit=${async (e) => {
                e.preventDefault();
                if (!newKpiName.trim()) return;
                try {
                  await onAddKpi(newKpiName, newKpiColor, newKpiStoreId || null);
                  setNewKpiName('');
                  setNewKpiColor('default');
                  setNewKpiStoreId('');
                  showMsg('ok', 'KPI añadido.');
                } catch (err) {
                  showMsg('err', err instanceof Error ? err.message : 'Error añadiendo KPI.');
                }
              }}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  placeholder="Nombre del nuevo KPI"
                  value=${newKpiName}
                  onChange=${(e) => setNewKpiName(e.target.value)}
                  className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500"
                />
                <select
                  value=${newKpiStoreId}
                  onChange=${(e) => setNewKpiStoreId(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  aria-label="Ámbito de tienda del KPI"
                >
                  <option value="">Todas las tiendas</option>
                  ${stores.map((s) => html`<option key=${s.id} value=${s.id}>Solo: ${s.name}</option>`)}
                </select>
                <select
                  value=${newKpiColor}
                  onChange=${(e) => setNewKpiColor(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  aria-label="Color de fondo del KPI"
                >
                  ${KPI_COLOR_OPTIONS.map((c) => html`<option key=${c.id} value=${c.id}>Color: ${c.label}</option>`)}
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white flex items-center gap-1.5"
                >
                  <${Plus} className="h-4 w-4" />
                  Añadir KPI
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800">
              ${kpis.map((k) => {
                const currentColor = KPI_COLOR_OPTIONS.find((c) => c.id === (k.color ?? 'default')) ?? KPI_COLOR_OPTIONS[0];
                return html`
                  <div key=${k.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-4 w-4 rounded-md border border-white/20 shrink-0"
                        style=${{ backgroundColor: currentColor.swatch }}
                        title=${`Color: ${currentColor.label}`}
                      />
                      <span className="font-medium text-white truncate">${k.name}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value=${k.store_id ?? ''}
                        onChange=${(e) =>
                          onUpdateKpi(k.id, { store_id: e.target.value || null })
                            .then(() => showMsg('ok', `Tienda actualizada para ${k.name}.`))
                            .catch((err) => showMsg('err', err.message))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                      >
                        <option value="">Todas las tiendas</option>
                        ${stores.map((s) => html`<option key=${s.id} value=${s.id}>Solo: ${s.name}</option>`)}
                      </select>

                      <select
                        value=${k.color ?? 'default'}
                        onChange=${(e) =>
                          onUpdateKpi(k.id, { color: e.target.value })
                            .then(() => showMsg('ok', `Color actualizado para ${k.name}.`))
                            .catch((err) => showMsg('err', err.message))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                      >
                        ${KPI_COLOR_OPTIONS.map((c) => html`<option key=${c.id} value=${c.id}>${c.label}</option>`)}
                      </select>

                      <button
                        type="button"
                        onClick=${() => {
                          if (window.confirm(`¿Eliminar el KPI "${k.name}"?`)) {
                            onDeleteKpi(k.id)
                              .then(() => showMsg('ok', 'KPI eliminado.'))
                              .catch((e) => showMsg('err', e.message));
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-xs text-rose-300"
                      >
                        <${Trash2} className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    </div>
                  </div>
                `;
              })}
            </div>
          </div>
        `}

        ${activeTab === 'history' &&
        html`
          <div className="space-y-5 max-w-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4">
              <div className="flex items-center gap-2.5 text-sm text-rose-200">
                <${AlertTriangle} className="h-5 w-5 text-rose-400 shrink-0" />
                <span>
                  Puedes borrar un día concreto del histórico o limpiar todos los registros guardados.
                </span>
              </div>
              <button
                type="button"
                disabled=${history.length === 0}
                onClick=${() => {
                  if (
                    window.confirm(
                      '¿Seguro que quieres LIMPIAR TODO el histórico de mejores comerciales? Esta acción no se puede deshacer.'
                    )
                  ) {
                    onClearAllHistory()
                      .then(() => showMsg('ok', 'Todo el histórico ha sido eliminado.'))
                      .catch((e) => showMsg('err', e.message));
                  }
                }}
                className="rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white"
              >
                Limpiar todo el histórico
              </button>
            </div>

            ${history.length === 0
              ? html`<p className="text-sm text-slate-500 py-6 text-center">No hay días en el histórico.</p>`
              : html`
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800">
                    ${history.map(
                      (h) => html`
                        <div key=${h.id} className="px-4 py-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="font-semibold text-white">${formatShortDate(h.sale_date)}</p>
                            <p className="text-xs text-slate-400">
                              Total ventas: ${h.total_sales_day} · Mejor volumen: ${h.best_volume_display_name ?? 'Sin datos'} (${h.best_volume_total})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick=${() => {
                              if (window.confirm(`¿Borrar el histórico del día ${formatShortDate(h.sale_date)}?`)) {
                                onDeleteHistoryDay(h.id)
                                  .then(() => showMsg('ok', 'Día eliminado del histórico.'))
                                  .catch((e) => showMsg('err', e.message));
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs text-rose-300"
                          >
                            <${Trash2} className="h-3.5 w-3.5" />
                            Borrar día
                          </button>
                        </div>
                      `
                    )}
                  </div>
                `}
          </div>
        `}
      </main>
    </div>
  `;
}

/* ============================================================================
 * APP PRINCIPAL Y ESTADO EN TIEMPO REAL
 * ========================================================================== */
function App() {
  const [stores, setStores] = useState([]);
  const [users, setUsers] = useState([]);
  const [kpis, setKpis] = useState([]);
  const [sales, setSales] = useState([]);
  const [history, setHistory] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sessionNotice, setSessionNotice] = useState(null);
  const [view, setView] = useState('dashboard');

  const presenceChannelRef = useRef(null);
  const currentUserRef = useRef(null);
  const lastAutoCloseDateRef = useRef(null);
  const lastLoginAtRef = useRef(0);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const usersById = useMemo(() => {
    const map = new Map();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const storesById = useMemo(() => {
    const map = new Map();
    for (const s of stores) map.set(s.id, s);
    return map;
  }, [stores]);

  const fetchAllData = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    try {
      const [storesRes, usersRes, kpisRes, salesRes, historyRes, kpiWinnersRes, storeSalesRes] = await Promise.all([
        supabase.from('stores').select('*').order('name', { ascending: true }),
        supabase.from('users').select('*').order('display_name', { ascending: true }),
        supabase.from('kpis').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true }),
        supabase.from('daily_sales').select('*'),
        supabase.from('daily_history').select('*').order('sale_date', { ascending: false }),
        supabase.from('daily_history_kpi_winners').select('*'),
        supabase.from('daily_history_store_sales').select('*'),
      ]);

      if (storesRes.error) throw new Error(`[stores] ${storesRes.error.message}`);
      if (usersRes.error) throw new Error(`[users] ${usersRes.error.message}`);
      if (kpisRes.error) throw new Error(`[kpis] ${kpisRes.error.message}`);
      if (salesRes.error) throw new Error(`[daily_sales] ${salesRes.error.message}`);
      if (historyRes.error) throw new Error(`[daily_history] ${historyRes.error.message}`);
      if (kpiWinnersRes.error) throw new Error(`[daily_history_kpi_winners] ${kpiWinnersRes.error.message}`);
      if (storeSalesRes.error) throw new Error(`[daily_history_store_sales] ${storeSalesRes.error.message}`);

      const winnersByHistory = new Map();
      for (const w of kpiWinnersRes.data ?? []) {
        const list = winnersByHistory.get(w.history_id) ?? [];
        list.push(w);
        winnersByHistory.set(w.history_id, list);
      }

      const storeSalesByHistory = new Map();
      for (const ss of storeSalesRes.data ?? []) {
        const list = storeSalesByHistory.get(ss.history_id) ?? [];
        list.push(ss);
        storeSalesByHistory.set(ss.history_id, list);
      }

      const mergedHistory = (historyRes.data ?? []).map((h) => ({
        ...h,
        kpi_winners: winnersByHistory.get(h.id) ?? [],
        store_sales: storeSalesByHistory.get(h.id) ?? [],
      }));

      setStores(storesRes.data ?? []);
      setUsers(usersRes.data ?? []);
      setKpis(kpisRes.data ?? []);
      setSales(salesRes.data ?? []);
      setHistory(mergedHistory);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }
    fetchAllData();

    const dbChannel = supabase
      .channel('realtime-ventas-db')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_sales' }, () => {
        supabase
          .from('daily_sales')
          .select('*')
          .then(({ data }) => {
            if (data) setSales(data);
          });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
        supabase
          .from('users')
          .select('*')
          .order('display_name', { ascending: true })
          .then(({ data }) => {
            if (data) {
              setUsers(data);
              const active = currentUserRef.current;
              if (active) {
                const fresh = data.find((u) => u.id === active.id);
                if (!fresh) {
                  sessionStorage.removeItem(SESSION_STORAGE_KEY);
                  presenceChannelRef.current?.untrack();
                  setCurrentUser(null);
                } else if (
                  active.is_connected &&
                  !fresh.is_connected &&
                  Date.now() - lastLoginAtRef.current > 3000
                ) {
                  sessionStorage.removeItem(SESSION_STORAGE_KEY);
                  presenceChannelRef.current?.untrack();
                  setCurrentUser(null);
                  setSessionNotice('Tu sesión ha sido cerrada por un Responsable.');
                } else {
                  setCurrentUser(fresh);
                }
              }
            }
          });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kpis' }, () => {
        supabase
          .from('kpis')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('name', { ascending: true })
          .then(({ data }) => {
            if (data) setKpis(data);
          });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stores' }, () => {
        supabase
          .from('stores')
          .select('*')
          .order('name', { ascending: true })
          .then(({ data }) => {
            if (data) setStores(data);
          });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_history' }, () => {
        fetchAllData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(dbChannel);
    };
  }, [fetchAllData]);

  useEffect(() => {
    if (!users.length || currentUser) return;
    const savedId = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!savedId) return;
    const found = users.find((u) => u.id === savedId);
    if (found) {
      lastLoginAtRef.current = Date.now();
      setCurrentUser({ ...found, is_connected: true });
      supabase?.rpc('set_user_connection', { p_user_id: found.id, p_connected: true });
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [users, currentUser]);

  const disconnectUserKeepalive = useCallback((userId) => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    try {
      fetch(`${SUPABASE_URL}/rest/v1/rpc/set_user_connection`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ p_user_id: userId, p_connected: false }),
        keepalive: true,
      });
    } catch {
      // Silencioso al cerrar pestaña
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const channel = supabase.channel('presence-ventas', {
      config: {
        presence: { key: currentUser?.id ?? `guest-${Math.random().toString(36).slice(2, 8)}` },
      },
    });

    const syncPresence = () => {
      const state = channel.presenceState();
      const ids = new Set();
      for (const entries of Object.values(state)) {
        for (const entry of entries) {
          if (entry.user_id) ids.add(entry.user_id);
        }
      }
      setOnlineUserIds(ids);
    };

    channel
      .on('presence', { event: 'sync' }, syncPresence)
      .on('presence', { event: 'join' }, syncPresence)
      .on('presence', { event: 'leave' }, syncPresence)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && currentUser) {
          await channel.track({
            user_id: currentUser.id,
            ldap: currentUser.ldap,
            online_at: new Date().toISOString(),
          });
        }
      });

    presenceChannelRef.current = channel;

    const handlePageExit = () => {
      if (currentUserRef.current) {
        disconnectUserKeepalive(currentUserRef.current.id);
      }
    };

    window.addEventListener('beforeunload', handlePageExit);
    window.addEventListener('pagehide', handlePageExit);

    return () => {
      window.removeEventListener('beforeunload', handlePageExit);
      window.removeEventListener('pagehide', handlePageExit);
      channel.untrack();
      supabase.removeChannel(channel);
      presenceChannelRef.current = null;
    };
  }, [currentUser?.id, disconnectUserKeepalive]);

  const logout = useCallback(async (notice) => {
    const active = currentUserRef.current;
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    if (presenceChannelRef.current) await presenceChannelRef.current.untrack();
    if (active && supabase) {
      await supabase.rpc('set_user_connection', { p_user_id: active.id, p_connected: false });
    }
    setCurrentUser(null);
    setView('dashboard');
    if (notice) setSessionNotice(notice);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const { hour, minute, dateStr } = getMadridTimeParts();
      if (
        currentUserRef.current &&
        hour === 22 &&
        minute === 0 &&
        lastAutoCloseDateRef.current !== dateStr
      ) {
        lastAutoCloseDateRef.current = dateStr;
        logout(
          'Son las 22:00 (cierre de tiendas). Se ha archivado la jornada y cerrado tu sesión automáticamente.'
        );
        fetchAllData();
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [logout, fetchAllData]);

  const login = useCallback(async (ldapInput, pinInput) => {
    if (!supabase) return { ok: false, error: 'Supabase no está configurado.' };
    const cleanLdap = ldapInput.trim();
    if (!cleanLdap) return { ok: false, error: 'Introduce tu LDAP para continuar.' };

    const { data, error: queryErr } = await supabase
      .from('users')
      .select('*')
      .ilike('ldap', cleanLdap)
      .maybeSingle();

    if (queryErr) return { ok: false, error: queryErr.message };
    if (!data) {
      return {
        ok: false,
        error: `El LDAP "${cleanLdap}" no existe. Pide a un Responsable que lo dé de alta.`,
      };
    }

    if (data.role === 'Responsable') {
      if (!pinInput || pinInput.trim() === '') return { ok: false, requiresPin: true };
      if (pinInput.trim() !== (data.pin ?? '')) {
        return { ok: false, requiresPin: true, error: 'PIN incorrecto.' };
      }
    }

    await supabase.rpc('set_user_connection', { p_user_id: data.id, p_connected: true });
    lastLoginAtRef.current = Date.now();
    sessionStorage.setItem(SESSION_STORAGE_KEY, data.id);
    setSessionNotice(null);
    setCurrentUser({ ...data, is_connected: true });
    return { ok: true };
  }, []);

  const adjustSale = useCallback(
    async (kpiId, delta) => {
      if (!supabase || !currentUser) return;
      setSales((prev) => {
        const idx = prev.findIndex((s) => s.user_id === currentUser.id && s.kpi_id === kpiId);
        const nowIso = new Date().toISOString();
        if (idx === -1) {
          if (delta <= 0) return prev;
          return [...prev, { id: `temp-${kpiId}`, user_id: currentUser.id, kpi_id: kpiId, count: delta, updated_at: nowIso }];
        }
        const next = [...prev];
        next[idx] = { ...next[idx], count: Math.max(0, next[idx].count + delta), updated_at: nowIso };
        return next;
      });
      const { error: rpcErr } = await supabase.rpc('adjust_sale', {
        p_user_id: currentUser.id,
        p_kpi_id: kpiId,
        p_delta: delta,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        fetchAllData();
      }
    },
    [currentUser, fetchAllData]
  );

  const disconnectUser = useCallback(async (userId) => {
    const { error: err } = await supabase.rpc('set_user_connection', {
      p_user_id: userId,
      p_connected: false,
    });
    if (err) throw new Error(err.message);
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, is_connected: false } : u))
    );
  }, []);

  const addKpi = useCallback(
    async (name, color, storeId) => {
      const maxOrder = kpis.reduce((acc, k) => Math.max(acc, k.sort_order), 0);
      const { error: err } = await supabase.from('kpis').insert({
        name: name.trim(),
        sort_order: maxOrder + 1,
        color: color && color !== 'default' ? color : null,
        store_id: storeId || null,
      });
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [kpis, fetchAllData]
  );

  const updateKpi = useCallback(
    async (id, payload) => {
      const body = {};
      if (payload.name !== undefined) body.name = payload.name.trim();
      if (payload.color !== undefined) {
        body.color = payload.color && payload.color !== 'default' ? payload.color : null;
      }
      if (payload.store_id !== undefined) {
        body.store_id = payload.store_id || null;
      }
      const { error: err } = await supabase.from('kpis').update(body).eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const deleteKpi = useCallback(
    async (id) => {
      const { error: err } = await supabase.from('kpis').delete().eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const addStore = useCallback(
    async (name) => {
      const { error: err } = await supabase.from('stores').insert({ name: name.trim() });
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const deleteStore = useCallback(
    async (id) => {
      const { error: err } = await supabase.from('stores').delete().eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const addUser = useCallback(
    async (payload) => {
      const { error: err } = await supabase.from('users').insert({
        ldap: payload.ldap.trim(),
        display_name: payload.display_name.trim(),
        role: payload.role,
        pin: payload.role === 'Responsable' ? payload.pin?.trim() ?? null : null,
        store_id: payload.store_id,
        jornada: payload.jornada.trim() || '40h',
      });
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const updateUser = useCallback(
    async (id, payload) => {
      const body = { ...payload };
      if (body.role === 'Comercial') body.pin = null;
      const { error: err } = await supabase.from('users').update(body).eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const deleteUser = useCallback(
    async (id) => {
      const { error: err } = await supabase.from('users').delete().eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const deleteHistoryDay = useCallback(
    async (historyId) => {
      const { error: err } = await supabase.from('daily_history').delete().eq('id', historyId);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const clearAllHistory = useCallback(async () => {
    const { error: err } = await supabase
      .from('daily_history')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (err) throw new Error(err.message);
    await fetchAllData();
  }, [fetchAllData]);

  const closeDayNow = useCallback(async () => {
    const { dateStr } = getMadridTimeParts();
    const { error: err } = await supabase.rpc('close_sales_day', { p_target_date: dateStr });
    if (err) throw new Error(err.message);
    await fetchAllData();
  }, [fetchAllData]);

  if (!isSupabaseConfigured) {
    return html`
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-amber-500/30 bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-3 text-amber-400">
            <${Database} className="h-6 w-6" />
            <h1 className="text-lg font-bold text-white">Falta configurar web/config.js</h1>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Abre el archivo <code className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300">web/config.js</code> y pega tu{' '}
            <code className="bg-slate-800 px-1.5 py-0.5 rounded">SUPABASE_URL</code> y{' '}
            <code className="bg-slate-800 px-1.5 py-0.5 rounded">SUPABASE_ANON_KEY</code> antes de subir la carpeta a Netlify Drop.
          </p>
        </div>
      </div>
    `;
  }

  if (loading) {
    return html`
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Cargando seguimiento de ventas...
      </div>
    `;
  }

  if (error) {
    return html`
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-rose-500/30 bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-2 text-rose-400 font-bold text-lg">
            <${AlertTriangle} className="h-5 w-5" />
            Error de conexión con Supabase
          </div>
          <p className="text-sm text-slate-300 bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs break-words">
            ${error}
          </p>
          <p className="text-xs text-slate-400">
            Comprueba que hayas ejecutado el script SQL completo en Supabase y que la URL y clave anon en <code className="text-slate-200">config.js</code> sean correctas.
          </p>
          <button
            type="button"
            onClick=${() => {
              setLoading(true);
              fetchAllData();
            }}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
          >
            Reintentar conexión
          </button>
        </div>
      </div>
    `;
  }

  if (!currentUser) {
    return html`<${LoginScreen} onLogin=${login} sessionNotice=${sessionNotice} />`;
  }

  if (view === 'history') {
    return html`
      <${HistoryView}
        history=${history}
        currentUserStoreId=${currentUser.store_id}
        onBack=${() => setView('dashboard')}
      />
    `;
  }

  if (view === 'stores' && currentUser.role === 'Responsable') {
    return html`
      <${StorePanel}
        currentUser=${currentUser}
        stores=${stores}
        storesById=${storesById}
        usersById=${usersById}
        kpis=${kpis}
        sales=${sales}
        history=${history}
        onBack=${() => setView('dashboard')}
      />
    `;
  }

  if (view === 'manager' && currentUser.role === 'Responsable') {
    return html`
      <${ManagerPanel}
        currentUser=${currentUser}
        stores=${stores}
        users=${users}
        kpis=${kpis}
        history=${history}
        onlineUserIds=${onlineUserIds}
        onBack=${() => setView('dashboard')}
        onAddKpi=${addKpi}
        onUpdateKpi=${updateKpi}
        onDeleteKpi=${deleteKpi}
        onAddStore=${addStore}
        onDeleteStore=${deleteStore}
        onAddUser=${addUser}
        onUpdateUser=${updateUser}
        onDeleteUser=${deleteUser}
        onDisconnectUser=${disconnectUser}
        onDeleteHistoryDay=${deleteHistoryDay}
        onClearAllHistory=${clearAllHistory}
        onCloseDayNow=${closeDayNow}
      />
    `;
  }

  return html`
    <${Dashboard}
      currentUser=${currentUser}
      storesById=${storesById}
      usersById=${usersById}
      kpis=${kpis}
      sales=${sales}
      history=${history}
      onlineUserIds=${onlineUserIds}
      onAdjustSale=${adjustSale}
      onOpenHistory=${() => setView('history')}
      onOpenStores=${() => setView('stores')}
      onOpenManager=${() => setView('manager')}
      onLogout=${() => logout()}
    />
  `;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  html`<${ErrorBoundary}><${App} /></${ErrorBoundary}>`
);
