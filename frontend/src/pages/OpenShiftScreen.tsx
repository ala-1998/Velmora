import React, { useState } from 'react';
import type { AxiosError } from 'axios';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { ApiResponse, Shift } from '../types';
import { LanguageSwitcher, useLanguage } from '../context/LanguageContext';

export const OpenShiftScreen: React.FC = () => {
  const { user, refreshShift, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [openingCash, setOpeningCash] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cash = Number(openingCash);
    if (!Number.isFinite(cash) || cash < 0) {
      setError(t('openingCash'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post<ApiResponse<{ shift: Shift }>>('/shifts/open', { openingCash: cash });
      if (!res.data.success) throw new Error(res.data.error || t('openShift'));
      await refreshShift();
      navigate('/pos', { replace: true });
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || (err instanceof Error ? err.message : t('connectionError')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
        <div className="flex items-center gap-3">
          <img src="/logo-velmora.png" alt="Velmora" className="h-10 w-10 shrink-0 rounded-full object-cover" />
          <span className="hidden font-display text-base font-extrabold text-slate-900 sm:inline">{t('appName')}</span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <button type="button" onClick={logout} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold">
            <LogOut className="h-4 w-4" /> {t('logout')}
          </button>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center p-4">
        <form onSubmit={handleSubmit} className="w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">{t('openShift')}</h1>
          {error && (
            <div role="alert" className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
              <AlertCircle className="h-5 w-5" /> {error}
            </div>
          )}
          <label htmlFor="opening-cash" className="mt-6 block font-display text-base font-bold text-slate-900">{t('openingCash')}</label>
          <input
            id="opening-cash"
            type="number"
            inputMode="decimal"
            step="0.001"
            min="0"
            required
            value={openingCash}
            onChange={(event) => setOpeningCash(event.target.value)}
            className="mt-2 h-16 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 font-mono text-2xl font-bold tabular-nums focus:border-teal-700 focus:outline-none"
            placeholder="0.000"
          />
          <button type="submit" disabled={submitting || openingCash.trim() === ''} className="mt-8 flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-lg font-bold text-white disabled:bg-slate-200 disabled:text-slate-500">
            {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
            {t('openShiftButton')}
          </button>
        </form>
      </main>
    </div>
  );
};
