import React, { useState } from 'react';
import type { AxiosError } from 'axios';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { ApiResponse } from '../types';
import { LanguageSwitcher, useLanguage } from '../context/LanguageContext';

export const CloseShiftScreen: React.FC = () => {
  const { logout, clearActiveShift, refreshShift } = useAuth();
  const { t } = useLanguage();
  const [declaredCash, setDeclaredCash] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cash = Number(declaredCash);
    if (!Number.isFinite(cash) || cash < 0) {
      setError(t('declaredCash'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post<ApiResponse<unknown>>('/shifts/close', { declaredCash: cash });
      if (!res.data.success) throw new Error(res.data.error || t('closeShift'));
      clearActiveShift();
      await refreshShift().catch(() => null);
      setSuccess(true);
      window.setTimeout(() => {
        logout();
      }, 900);
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || (err instanceof Error ? err.message : t('connectionError')));
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="flex w-full max-w-md flex-col items-center rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="h-16 w-16 text-teal-700" />
          <h1 className="mt-4 font-display text-3xl font-bold text-slate-900">{t('closeSuccess')}</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="absolute top-4 end-4"><LanguageSwitcher /></div>
      <form onSubmit={handleSubmit} className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-2xl font-bold text-slate-900">{t('closeShiftTitle')}</h1>
        {error && (
          <div role="alert" className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
            <AlertCircle className="h-5 w-5" /> {error}
          </div>
        )}
        <label htmlFor="declared-cash" className="mt-6 block font-display text-base font-bold text-slate-900">
          {t('declaredCash')}
        </label>
        <input
          id="declared-cash"
          type="number"
          inputMode="decimal"
          step="0.001"
          min="0"
          required
          value={declaredCash}
          onChange={(event) => setDeclaredCash(event.target.value)}
          className="mt-2 h-16 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 font-mono text-2xl font-bold tabular-nums focus:border-teal-700 focus:outline-none"
          placeholder="0.000"
        />
        <button type="submit" disabled={submitting || declaredCash.trim() === ''} className="mt-8 flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-lg font-bold text-white disabled:bg-slate-200 disabled:text-slate-500">
          {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
          {t('closeShiftButton')}
        </button>
      </form>
    </div>
  );
};
