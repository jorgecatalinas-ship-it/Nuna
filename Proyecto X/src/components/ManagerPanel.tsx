import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CalendarX,
  LogOut,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
  UserPlus,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { CreateUserPayload, UpdateUserPayload } from '../hooks/useSalesApp';
import { formatShortDate, KPI_COLOR_OPTIONS } from '../lib/rankings';
import { DailyHistory, Kpi, Role, Store, User } from '../types';

interface ManagerPanelProps {
  currentUser: User;
  stores: Store[];
  users: User[];
  kpis: Kpi[];
  history: DailyHistory[];
  onlineUserIds: Set<string>;
  onBack: () => void;
  onAddKpi: (name: string, color?: string | null, storeId?: string | null) => Promise<void>;
  onUpdateKpi: (
    id: string,
    payload: { name?: string; color?: string | null; store_id?: string | null }
  ) => Promise<void>;
  onDeleteKpi: (id: string) => Promise<void>;
  onAddStore: (name: string) => Promise<void>;
  onDeleteStore: (id: string) => Promise<void>;
  onAddUser: (payload: CreateUserPayload) => Promise<void>;
  onUpdateUser: (id: string, payload: UpdateUserPayload) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onDisconnectUser: (userId: string) => Promise<void>;
  onDeleteHistoryDay: (historyId: string) => Promise<void>;
  onClearAllHistory: () => Promise<void>;
  onCloseDayNow: () => Promise<void>;
}

type Tab = 'users' | 'stores' | 'kpis' | 'history';

export const ManagerPanel: React.FC<ManagerPanelProps> = ({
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
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('users');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form nuevo usuario
  const [newLdap, setNewLdap] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<Role>('Comercial');
  const [newPin, setNewPin] = useState('');
  const [newStoreId, setNewStoreId] = useState<string>(stores[0]?.id ?? '');
  const [newJornada, setNewJornada] = useState('40h');

  // Form nueva tienda / KPI
  const [newStoreName, setNewStoreName] = useState('');
  const [newKpiName, setNewKpiName] = useState('');
  const [newKpiColor, setNewKpiColor] = useState('default');
  const [newKpiStoreId, setNewKpiStoreId] = useState('');

  // Modal/Prompt inline para asignar PIN cuando se promociona un usuario a Responsable
  const [pinPromoteUser, setPinPromoteUser] = useState<{ id: string; ldap: string } | null>(null);
  const [promotePinValue, setPromotePinValue] = useState('');

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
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

  const handleRoleChange = async (user: User, nextRole: Role) => {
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

  const confirmPromoteWithPin = async (e: React.FormEvent) => {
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
              <ShieldCheck className="h-5 w-5 text-indigo-400" />
              Panel del Responsable
            </h1>
            <p className="text-xs text-slate-400">
              Gestión de usuarios, tiendas, KPIs e histórico
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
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

      {/* Navegación por pestañas */}
      <div className="border-b border-slate-800 bg-slate-900/40 px-4">
        <div className="max-w-6xl mx-auto flex gap-2 overflow-x-auto py-2">
          {[
            { id: 'users', label: `Usuarios (${users.length})`, icon: Users },
            { id: 'stores', label: `Tiendas (${stores.length})`, icon: Building2 },
            { id: 'kpis', label: `KPIs (${kpis.length})`, icon: Target },
            { id: 'history', label: `Histórico (${history.length})`, icon: CalendarX },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as Tab)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
        {feedback && (
          <div
            className={`rounded-xl px-4 py-3 text-sm font-medium border ${
              feedback.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* MODAL INLINE PIN PARA PROMOCIÓN */}
        {pinPromoteUser && (
          <form
            onSubmit={confirmPromoteWithPin}
            className="rounded-xl border border-indigo-500/40 bg-indigo-950/40 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="text-sm text-indigo-200">
              Asigna un PIN para <strong>{pinPromoteUser.ldap}</strong> antes de darle rol{' '}
              <strong>Responsable</strong>:
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="Ej: 123456"
                value={promotePinValue}
                onChange={(e) => setPromotePinValue(e.target.value)}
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
                onClick={() => setPinPromoteUser(null)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-300"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* PESTAÑA USUARIOS */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateUser}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 space-y-4"
            >
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-indigo-400" />
                Añadir nuevo usuario
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <input
                  type="text"
                  placeholder="LDAP (ej: mlopez)"
                  value={newLdap}
                  onChange={(e) => setNewLdap(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
                />
                <input
                  type="text"
                  placeholder="Nombre visible (ej: Marta L.)"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
                />
                <select
                  value={newStoreId}
                  onChange={(e) => setNewStoreId(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newJornada}
                  onChange={(e) => setNewJornada(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="20h">20h</option>
                  <option value="25h">25h</option>
                  <option value="30h">30h</option>
                  <option value="35h">35h</option>
                  <option value="40h">40h</option>
                </select>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="Comercial">Comercial</option>
                  <option value="Responsable">Responsable</option>
                </select>
                {newRole === 'Responsable' ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="PIN Responsable"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="rounded-xl border border-indigo-500/60 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
                  />
                ) : (
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    Crear
                  </button>
                )}
              </div>

              {newRole === 'Responsable' && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2 text-sm font-semibold text-white flex items-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    Crear Responsable
                  </button>
                </div>
              )}
            </form>

            {/* Tabla de usuarios */}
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
                    {users.map((u) => {
                      const isOnline = onlineUserIds.has(u.id) || u.is_connected;
                      return (
                      <tr key={u.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-2.5 font-medium text-white">
                          {u.display_name}
                        </td>
                        <td className="px-4 py-2.5 text-slate-300 font-mono text-xs">
                          {u.ldap}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1.5 text-xs">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                isOnline
                                  ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                                  : 'bg-slate-600'
                              }`}
                            />
                            <span className={isOnline ? 'text-emerald-300' : 'text-slate-500'}>
                              {isOnline ? 'Conectado' : 'Desconectado'}
                            </span>
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            value={u.store_id ?? ''}
                            onChange={(e) =>
                              onUpdateUser(u.id, {
                                store_id: e.target.value || null,
                              }).then(() => showMsg('ok', 'Tienda actualizada.'))
                            }
                            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                          >
                            <option value="">Sin tienda</option>
                            {stores.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            value={u.jornada}
                            onChange={(e) =>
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
                            value={u.role}
                            onChange={(e) => handleRoleChange(u, e.target.value as Role)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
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
                            {u.role === 'Comercial' && isOnline && (
                              <button
                                type="button"
                                onClick={() => {
                                  onDisconnectUser(u.id)
                                    .then(() => showMsg('ok', `Sesión cerrada para ${u.display_name}.`))
                                    .catch((e) => showMsg('err', e.message));
                                }}
                                title="Cerrar sesión del comercial"
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 text-xs text-amber-300"
                              >
                                <LogOut className="h-3.5 w-3.5" />
                                Desconectar
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={u.id === currentUser.id}
                              onClick={() => {
                                if (window.confirm(`¿Eliminar al usuario ${u.display_name} (${u.ldap})?`)) {
                                  onDeleteUser(u.id)
                                    .then(() => showMsg('ok', 'Usuario eliminado.'))
                                    .catch((e) => showMsg('err', e.message));
                                }
                              }}
                              title={
                                u.id === currentUser.id
                                  ? 'No puedes eliminarte a ti mismo'
                                  : 'Eliminar usuario'
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-30 disabled:pointer-events-none px-2.5 py-1 text-xs text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Quitar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA TIENDAS */}
        {activeTab === 'stores' && (
          <div className="space-y-5 max-w-2xl">
            <form
              onSubmit={async (e) => {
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
                value={newStoreName}
                onChange={(e) => setNewStoreName(e.target.value)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Añadir tienda
              </button>
            </form>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800">
              {stores.map((s) => (
                <div key={s.id} className="px-4 py-3 flex items-center justify-between">
                  <span className="font-medium text-white">{s.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`¿Eliminar la tienda "${s.name}"?`)) {
                        onDeleteStore(s.id)
                          .then(() => showMsg('ok', 'Tienda eliminada.'))
                          .catch((e) => showMsg('err', e.message));
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-xs text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PESTAÑA KPIs */}
        {activeTab === 'kpis' && (
          <div className="space-y-5 max-w-4xl">
            <form
              onSubmit={async (e) => {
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
                  value={newKpiName}
                  onChange={(e) => setNewKpiName(e.target.value)}
                  className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500"
                />
                <select
                  value={newKpiStoreId}
                  onChange={(e) => setNewKpiStoreId(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  aria-label="Ámbito de tienda del KPI"
                >
                  <option value="">Todas las tiendas</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      Solo: {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newKpiColor}
                  onChange={(e) => setNewKpiColor(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  aria-label="Color de fondo del KPI"
                >
                  {KPI_COLOR_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      Color: {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Añadir KPI
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800">
              {kpis.map((k) => {
                const currentColor = KPI_COLOR_OPTIONS.find((c) => c.id === (k.color ?? 'default')) ?? KPI_COLOR_OPTIONS[0];
                return (
                  <div
                    key={k.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-4 w-4 rounded-md border border-white/20 shrink-0"
                        style={{ backgroundColor: currentColor.swatch }}
                        title={`Color: ${currentColor.label}`}
                      />
                      <span className="font-medium text-white truncate">{k.name}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={k.store_id ?? ''}
                        onChange={(e) =>
                          onUpdateKpi(k.id, { store_id: e.target.value || null })
                            .then(() => showMsg('ok', `Tienda actualizada para ${k.name}.`))
                            .catch((err) => showMsg('err', err.message))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                        aria-label={`Tienda asignada a ${k.name}`}
                      >
                        <option value="">Todas las tiendas</option>
                        {stores.map((s) => (
                          <option key={s.id} value={s.id}>
                            Solo: {s.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={k.color ?? 'default'}
                        onChange={(e) =>
                          onUpdateKpi(k.id, { color: e.target.value })
                            .then(() => showMsg('ok', `Color actualizado para ${k.name}.`))
                            .catch((err) => showMsg('err', err.message))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                        aria-label={`Color de ${k.name}`}
                      >
                        {KPI_COLOR_OPTIONS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`¿Eliminar el KPI "${k.name}"?`)) {
                            onDeleteKpi(k.id)
                              .then(() => showMsg('ok', 'KPI eliminado.'))
                              .catch((e) => showMsg('err', e.message));
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-xs text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PESTAÑA HISTÓRICO */}
        {activeTab === 'history' && (
          <div className="space-y-5 max-w-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4">
              <div className="flex items-center gap-2.5 text-sm text-rose-200">
                <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0" />
                <span>
                  Puedes borrar un día concreto del histórico o limpiar todos los registros guardados.
                </span>
              </div>
              <button
                type="button"
                disabled={history.length === 0}
                onClick={() => {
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

            {history.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No hay días en el histórico.
              </p>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800">
                {history.map((h) => (
                  <div key={h.id} className="px-4 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-white">
                        {formatShortDate(h.sale_date)}
                      </p>
                      <p className="text-xs text-slate-400">
                        Total ventas: {h.total_sales_day} · Mejor volumen:{' '}
                        {h.best_volume_display_name ?? 'Sin datos'} ({h.best_volume_total})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Borrar el histórico del día ${formatShortDate(h.sale_date)}?`
                          )
                        ) {
                          onDeleteHistoryDay(h.id)
                            .then(() => showMsg('ok', 'Día eliminado del histórico.'))
                            .catch((e) => showMsg('err', e.message));
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Borrar día
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
