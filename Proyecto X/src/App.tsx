import { useState } from 'react';
import { Database, AlertTriangle } from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { HistoryView } from './components/HistoryView';
import { LoginScreen } from './components/LoginScreen';
import { ManagerPanel } from './components/ManagerPanel';
import { StorePanel } from './components/StorePanel';
import { useSalesApp } from './hooks/useSalesApp';

type ViewMode = 'dashboard' | 'history' | 'manager' | 'stores';

export function App() {
  const {
    isConfigured,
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
  } = useSalesApp();

  const [view, setView] = useState<ViewMode>('dashboard');

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-amber-500/30 bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-3 text-amber-400">
            <Database className="h-6 w-6" />
            <h1 className="text-lg font-bold text-white">Falta configurar Supabase</h1>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Crea un archivo <code className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300">.env</code>{' '}
            en la raíz del proyecto (puedes copiar <code className="bg-slate-800 px-1.5 py-0.5 rounded">.env.example</code>)
            con tus variables <code className="bg-slate-800 px-1.5 py-0.5 rounded">VITE_SUPABASE_URL</code> y{' '}
            <code className="bg-slate-800 px-1.5 py-0.5 rounded">VITE_SUPABASE_ANON_KEY</code>, y ejecuta{' '}
            <code className="bg-slate-800 px-1.5 py-0.5 rounded">supabase/schema.sql</code> en el SQL Editor de Supabase.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Cargando seguimiento de ventas...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-slate-900 p-6 space-y-3">
          <div className="flex items-center gap-2 text-rose-400 font-bold">
            <AlertTriangle className="h-5 w-5" />
            Error de conexión
          </div>
          <p className="text-sm text-slate-300">{error}</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginScreen onLogin={login} sessionNotice={sessionNotice} />;
  }

  if (view === 'history') {
    return (
      <HistoryView
        history={history}
        currentUserStoreId={currentUser.store_id}
        onBack={() => setView('dashboard')}
      />
    );
  }

  if (view === 'stores' && currentUser.role === 'Responsable') {
    return (
      <StorePanel
        currentUser={currentUser}
        stores={stores}
        storesById={storesById}
        usersById={usersById}
        kpis={kpis}
        sales={sales}
        history={history}
        onBack={() => setView('dashboard')}
      />
    );
  }

  if (view === 'manager' && currentUser.role === 'Responsable') {
    return (
      <ManagerPanel
        currentUser={currentUser}
        stores={stores}
        users={users}
        kpis={kpis}
        history={history}
        onlineUserIds={onlineUserIds}
        onBack={() => setView('dashboard')}
        onAddKpi={addKpi}
        onUpdateKpi={updateKpi}
        onDeleteKpi={deleteKpi}
        onAddStore={addStore}
        onDeleteStore={deleteStore}
        onAddUser={addUser}
        onUpdateUser={updateUser}
        onDeleteUser={deleteUser}
        onDisconnectUser={disconnectUser}
        onDeleteHistoryDay={deleteHistoryDay}
        onClearAllHistory={clearAllHistory}
        onCloseDayNow={closeDayNow}
      />
    );
  }

  return (
    <Dashboard
      currentUser={currentUser}
      storesById={storesById}
      usersById={usersById}
      kpis={kpis}
      sales={sales}
      history={history}
      onlineUserIds={onlineUserIds}
      onAdjustSale={adjustSale}
      onOpenHistory={() => setView('history')}
      onOpenStores={() => setView('stores')}
      onOpenManager={() => setView('manager')}
      onLogout={() => logout()}
    />
  );
}

export default App;
