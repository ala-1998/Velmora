import React, { useState } from 'react';
import { Lock, Moon, Shield, Sun } from 'lucide-react';
import { PinPad } from '../components/PinPad';
import { useAuth } from '../context/AuthContext';
import { LanguageSwitcher, useLanguage } from '../context/LanguageContext';

type LoginTarget = 'NHAR' | 'LIL' | 'ADMIN';

export const LoginScreen: React.FC = () => {
  const { login } = useAuth();
  const { t } = useLanguage();
  const [target, setTarget] = useState<LoginTarget>('NHAR');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePin = async (pinCode: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await login({ pinCode, shiftType: target === 'NHAR' ? 'DAY' : 'NIGHT' });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wrongPin'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!password.trim()) {
      setError(t('wrongPassword'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login({ password: password.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wrongPassword'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <img src="/logo-velmora.png" alt="Velmora" className="h-10 w-10 shrink-0 rounded-full object-cover" />
          <span className="font-display text-lg font-extrabold text-slate-900">{t('appName')}</span>
        </div>
        <LanguageSwitcher />
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center p-4 sm:p-6">
        <div className="w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="text-center">
            <h1 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">{t('loginTitle')}</h1>
            <p className="mt-2 text-sm text-slate-600">{t('loginSubtitle')}</p>
          </div>
          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button type="button" onClick={() => setTarget('NHAR')} className={`flex min-h-[72px] items-center justify-center gap-3 rounded-2xl border-2 px-4 text-base font-bold ${target === 'NHAR' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-900'}`}>
              <Sun className="h-5 w-5" /> {t('day')}
            </button>
            <button type="button" onClick={() => setTarget('LIL')} className={`flex min-h-[72px] items-center justify-center gap-3 rounded-2xl border-2 px-4 text-base font-bold ${target === 'LIL' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-900'}`}>
              <Moon className="h-5 w-5" /> {t('night')}
            </button>
            <button type="button" onClick={() => setTarget('ADMIN')} className={`flex min-h-[72px] items-center justify-center gap-3 rounded-2xl border-2 px-4 text-base font-bold ${target === 'ADMIN' ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-200 bg-white text-slate-900'}`}>
              <Shield className="h-5 w-5" /> {t('owner')}
            </button>
          </div>
          <div className="mx-auto mt-8 max-w-sm">
            {target !== 'ADMIN' ? (
              <div>
                <p className="mb-3 text-center text-xs font-bold text-slate-600">{t('pinLabel')} · {target === 'NHAR' ? t('day') : t('night')}</p>
                <PinPad onSubmit={handlePin} loading={submitting} error={error} onClearError={() => setError(null)} />
              </div>
            ) : (
              <form onSubmit={handlePassword} className="space-y-4">
                <label htmlFor="admin-password" className="block text-sm font-bold text-slate-700">{t('passwordLabel')}</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input id="admin-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t('passwordPlaceholder')} className="h-16 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 ps-12 pe-4 text-base font-semibold" />
                </div>
                {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm font-bold text-red-700">{error}</div>}
                <button type="submit" disabled={submitting} className="h-16 w-full rounded-2xl bg-teal-700 text-base font-bold text-white">{submitting ? t('loadingLogin') : t('loginButton')}</button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
