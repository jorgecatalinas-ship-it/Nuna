import React, { useState } from 'react';
import { KeyRound, LogIn, ShieldCheck, UserCheck, AlertCircle } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (
    ldap: string,
    pin?: string
  ) => Promise<{ ok: boolean; requiresPin?: boolean; error?: string }>;
  sessionNotice?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, sessionNotice }) => {
  const [ldap, setLdap] = useState('');
  const [pin, setPin] = useState('');
  const [requiresPin, setRequiresPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await onLogin(ldap, requiresPin ? pin : undefined);
      if (res.requiresPin) {
        setRequiresPin(true);
      }
      if (res.error) {
        setError(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/40 via-slate-950 to-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <UserCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              Seguimiento de Ventas
            </h1>
            <p className="text-xs text-slate-400">
              Acceso en tiempo real · Cierre diario 22:00h
            </p>
          </div>
        </div>

        {sessionNotice && (
          <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-400" />
            <span>{sessionNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="ldap-input"
              className="block text-sm font-medium text-slate-300 mb-1.5"
            >
              Introduce tu LDAP
            </label>
            <input
              id="ldap-input"
              type="text"
              autoFocus
              autoComplete="username"
              value={ldap}
              onChange={(e) => {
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

          {requiresPin && (
            <div className="animate-fadeIn">
              <label
                htmlFor="pin-input"
                className="flex items-center gap-1.5 text-sm font-medium text-indigo-300 mb-1.5"
              >
                <ShieldCheck className="h-4 w-4" />
                PIN de Responsable
              </label>
              <div className="relative">
                <KeyRound className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="pin-input"
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setError(null);
                  }}
                  placeholder="Introduce tu PIN"
                  className="w-full rounded-xl border border-indigo-500/50 bg-slate-950 pl-10 pr-4 py-3 text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !ldap.trim()}
            className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-3 font-semibold text-white transition flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20"
          >
            <LogIn className="h-4 w-4" />
            {submitting
              ? 'Conectando...'
              : requiresPin
                ? 'Verificar PIN y entrar'
                : 'Entrar'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Los comerciales acceden únicamente con su LDAP. Si eres Responsable se solicitará tu PIN.
        </p>
      </div>
    </div>
  );
};
