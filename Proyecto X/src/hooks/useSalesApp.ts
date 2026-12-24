import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getMadridTimeParts } from '../lib/rankings';
import {
  DailyHistory,
  DailyHistoryKpiWinner,
  DailyHistoryStoreSale,
  DailySale,
  Kpi,
  Role,
  Store,
  User,
} from '../types';

const SESSION_STORAGE_KEY = 'proyectox_user_id';

export interface CreateUserPayload {
  ldap: string;
  display_name: string;
  role: Role;
  pin?: string | null;
  store_id: string | null;
  jornada: string;
}

export interface UpdateUserPayload {
  display_name?: string;
  role?: Role;
  pin?: string | null;
  store_id?: string | null;
  jornada?: string;
}

export function useSalesApp() {
  const [stores, setStores] = useState<Store[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [kpis, setKpis] = useState<Kpi[]>([]);
  const [sales, setSales] = useState<DailySale[]>([]);
  const [history, setHistory] = useState<DailyHistory[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const presenceChannelRef = useRef<RealtimeChannel | null>(null);
  const currentUserRef = useRef<User | null>(null);
  const lastAutoCloseDateRef = useRef<string | null>(null);
  const lastLoginAtRef = useRef<number>(0);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const storesById = useMemo(() => {
    const map = new Map<string, Store>();
    for (const s of stores) map.set(s.id, s);
    return map;
  }, [stores]);

  const fetchAllData = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    try {
      const [storesRes, usersRes, kpisRes, salesRes, historyRes, kpiWinnersRes, storeSalesRes] =
        await Promise.all([
          supabase.from('stores').select('*').order('name', { ascending: true }),
          supabase.from('users').select('*').order('display_name', { ascending: true }),
          supabase.from('kpis').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true }),
          supabase.from('daily_sales').select('*'),
          supabase.from('daily_history').select('*').order('sale_date', { ascending: false }),
          supabase.from('daily_history_kpi_winners').select('*'),
          supabase.from('daily_history_store_sales').select('*'),
        ]);

      if (storesRes.error) throw storesRes.error;
      if (usersRes.error) throw usersRes.error;
      if (kpisRes.error) throw kpisRes.error;
      if (salesRes.error) throw salesRes.error;
      if (historyRes.error) throw historyRes.error;
      if (kpiWinnersRes.error) throw kpiWinnersRes.error;
      if (storeSalesRes.error) throw storeSalesRes.error;

      const winnersByHistory = new Map<string, DailyHistoryKpiWinner[]>();
      for (const w of (kpiWinnersRes.data ?? []) as DailyHistoryKpiWinner[]) {
        const list = winnersByHistory.get(w.history_id) ?? [];
        list.push(w);
        winnersByHistory.set(w.history_id, list);
      }

      const storeSalesByHistory = new Map<string, DailyHistoryStoreSale[]>();
      for (const ss of (storeSalesRes.data ?? []) as DailyHistoryStoreSale[]) {
        const list = storeSalesByHistory.get(ss.history_id) ?? [];
        list.push(ss);
        storeSalesByHistory.set(ss.history_id, list);
      }

      const mergedHistory: DailyHistory[] = ((historyRes.data ?? []) as DailyHistory[]).map(
        (h) => ({
          ...h,
          kpi_winners: winnersByHistory.get(h.id) ?? [],
          store_sales: storeSalesByHistory.get(h.id) ?? [],
        })
      );

      setStores((storesRes.data ?? []) as Store[]);
      setUsers((usersRes.data ?? []) as User[]);
      setKpis((kpisRes.data ?? []) as Kpi[]);
      setSales((salesRes.data ?? []) as DailySale[]);
      setHistory(mergedHistory);
      setError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error cargando datos de Supabase';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // Carga inicial + suscripciones en tiempo real
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    fetchAllData();

    const dbChannel = supabase
      .channel('realtime-ventas-db')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'daily_sales' },
        () => {
          supabase
            ?.from('daily_sales')
            .select('*')
            .then(({ data }) => {
              if (data) setSales(data as DailySale[]);
            });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users' },
        () => {
          supabase
            ?.from('users')
            .select('*')
            .order('display_name', { ascending: true })
            .then(({ data }) => {
              if (data) {
                const updatedUsers = data as User[];
                setUsers(updatedUsers);
                // Sincronizar usuario actual si ha sido editado o desconectado por un Responsable/cierre
                const active = currentUserRef.current;
                if (active) {
                  const fresh = updatedUsers.find((u) => u.id === active.id);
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
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kpis' },
        () => {
          supabase
            ?.from('kpis')
            .select('*')
            .order('sort_order', { ascending: true })
            .order('name', { ascending: true })
            .then(({ data }) => {
              if (data) setKpis(data as Kpi[]);
            });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stores' },
        () => {
          supabase
            ?.from('stores')
            .select('*')
            .order('name', { ascending: true })
            .then(({ data }) => {
              if (data) setStores(data as Store[]);
            });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'daily_history' },
        () => {
          fetchAllData();
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(dbChannel);
    };
  }, [fetchAllData]);

  // Restaurar sesión de pestaña si el usuario recarga F5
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

  // Desconexión limpia al cerrar pestaña o salir
  const disconnectUserKeepalive = useCallback((userId: string) => {
    const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!url || !key) return;

    try {
      fetch(`${url}/rest/v1/rpc/set_user_connection`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ p_user_id: userId, p_connected: false }),
        keepalive: true,
      });
    } catch {
      // Silencioso al cerrar pestaña
    }
  }, []);

  // Canal de Presencia en Tiempo Real (detecta al instante quién tiene la web abierta)
  useEffect(() => {
    if (!supabase) return;

    const channel = supabase.channel('presence-ventas', {
      config: {
        presence: {
          key: currentUser?.id ?? `guest-${Math.random().toString(36).slice(2, 8)}`,
        },
      },
    });

    const syncPresence = () => {
      const state = channel.presenceState<{ user_id?: string }>();
      const ids = new Set<string>();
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
      supabase?.removeChannel(channel);
      presenceChannelRef.current = null;
    };
  }, [currentUser?.id, disconnectUserKeepalive]);

  const logout = useCallback(
    async (notice?: string) => {
      const active = currentUserRef.current;
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      if (presenceChannelRef.current) {
        await presenceChannelRef.current.untrack();
      }
      if (active && supabase) {
        await supabase.rpc('set_user_connection', {
          p_user_id: active.id,
          p_connected: false,
        });
      }
      setCurrentUser(null);
      if (notice) setSessionNotice(notice);
    },
    []
  );

  // Control automático de cierre diario a las 22:00 (Europe/Madrid) en el navegador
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

  // Login por LDAP (+ PIN si es Responsable)
  const login = useCallback(
    async (ldapInput: string, pinInput?: string): Promise<{ ok: boolean; requiresPin?: boolean; error?: string }> => {
      if (!supabase) {
        return { ok: false, error: 'Supabase no está configurado.' };
      }

      const cleanLdap = ldapInput.trim();
      if (!cleanLdap) {
        return { ok: false, error: 'Introduce tu LDAP para continuar.' };
      }

      const { data, error: queryErr } = await supabase
        .from('users')
        .select('*')
        .ilike('ldap', cleanLdap)
        .maybeSingle();

      if (queryErr) {
        return { ok: false, error: queryErr.message };
      }

      if (!data) {
        return {
          ok: false,
          error: `El LDAP "${cleanLdap}" no existe. Pide a un Responsable que lo dé de alta.`,
        };
      }

      const user = data as User;
      if (user.role === 'Responsable') {
        if (!pinInput || pinInput.trim() === '') {
          return { ok: false, requiresPin: true };
        }
        if (pinInput.trim() !== (user.pin ?? '')) {
          return { ok: false, requiresPin: true, error: 'PIN incorrecto.' };
        }
      }

      await supabase.rpc('set_user_connection', {
        p_user_id: user.id,
        p_connected: true,
      });

      lastLoginAtRef.current = Date.now();
      sessionStorage.setItem(SESSION_STORAGE_KEY, user.id);
      setSessionNotice(null);
      setCurrentUser({ ...user, is_connected: true });
      return { ok: true };
    },
    []
  );

  // Sumar o restar ventas (+1 / -1)
  const adjustSale = useCallback(
    async (kpiId: string, delta: number) => {
      if (!supabase || !currentUser) return;

      // Actualización optimista
      setSales((prev) => {
        const idx = prev.findIndex(
          (s) => s.user_id === currentUser.id && s.kpi_id === kpiId
        );
        const nowIso = new Date().toISOString();
        if (idx === -1) {
          if (delta <= 0) return prev;
          return [
            ...prev,
            {
              id: `temp-${kpiId}`,
              user_id: currentUser.id,
              kpi_id: kpiId,
              count: delta,
              updated_at: nowIso,
            },
          ];
        }
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          count: Math.max(0, next[idx].count + delta),
          updated_at: nowIso,
        };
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

  // --- Acciones del Panel Responsable ---
  const disconnectUser = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      const { error: err } = await supabase.rpc('set_user_connection', {
        p_user_id: userId,
        p_connected: false,
      });
      if (err) throw new Error(err.message);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, is_connected: false } : u))
      );
    },
    []
  );

  const addKpi = useCallback(
    async (name: string, color?: string | null, storeId?: string | null) => {
      if (!supabase) return;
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
    async (
      id: string,
      payload: { name?: string; color?: string | null; store_id?: string | null }
    ) => {
      if (!supabase) return;
      const updateBody: { name?: string; color?: string | null; store_id?: string | null } = {};
      if (payload.name !== undefined) updateBody.name = payload.name.trim();
      if (payload.color !== undefined) {
        updateBody.color = payload.color && payload.color !== 'default' ? payload.color : null;
      }
      if (payload.store_id !== undefined) {
        updateBody.store_id = payload.store_id || null;
      }
      const { error: err } = await supabase.from('kpis').update(updateBody).eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const deleteKpi = useCallback(
    async (id: string) => {
      if (!supabase) return;
      const { error: err } = await supabase.from('kpis').delete().eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const addStore = useCallback(
    async (name: string) => {
      if (!supabase) return;
      const { error: err } = await supabase.from('stores').insert({ name: name.trim() });
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const deleteStore = useCallback(
    async (id: string) => {
      if (!supabase) return;
      const { error: err } = await supabase.from('stores').delete().eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const addUser = useCallback(
    async (payload: CreateUserPayload) => {
      if (!supabase) return;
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
    async (id: string, payload: UpdateUserPayload) => {
      if (!supabase) return;
      const updateBody: UpdateUserPayload = { ...payload };
      if (updateBody.role === 'Comercial') {
        updateBody.pin = null;
      }
      const { error: err } = await supabase.from('users').update(updateBody).eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const deleteUser = useCallback(
    async (id: string) => {
      if (!supabase) return;
      const { error: err } = await supabase.from('users').delete().eq('id', id);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const deleteHistoryDay = useCallback(
    async (historyId: string) => {
      if (!supabase) return;
      const { error: err } = await supabase.from('daily_history').delete().eq('id', historyId);
      if (err) throw new Error(err.message);
      await fetchAllData();
    },
    [fetchAllData]
  );

  const clearAllHistory = useCallback(async () => {
    if (!supabase) return;
    const { error: err } = await supabase
      .from('daily_history')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (err) throw new Error(err.message);
    await fetchAllData();
  }, [fetchAllData]);

  const closeDayNow = useCallback(async () => {
    if (!supabase) return;
    const { dateStr } = getMadridTimeParts();
    const { error: err } = await supabase.rpc('close_sales_day', {
      p_target_date: dateStr,
    });
    if (err) throw new Error(err.message);
    await fetchAllData();
  }, [fetchAllData]);

  return {
    isConfigured: isSupabaseConfigured,
    loading,
    error,
    sessionNotice,
    stores,
    users,
    usersById,
    storesById,
    kpis,
    sales,
    history,
    currentUser,
    onlineUserIds,
    login,
    logout,
    disconnectUser,
    adjustSale,
    addKpi,
    updateKpi,
    deleteKpi,
    addStore,
    deleteStore,
    addUser,
    updateUser,
    deleteUser,
    deleteHistoryDay,
    clearAllHistory,
    closeDayNow,
    refresh: fetchAllData,
  };
}
