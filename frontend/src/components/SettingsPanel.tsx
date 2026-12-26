import React, { useEffect, useState } from 'react';
import type { AxiosError } from 'axios';
import { CheckCircle2, Loader2, Save } from 'lucide-react';
import { api } from '../lib/api';
import type { ApiResponse, Settings } from '../types';

interface SettingsPanelProps {
  onSaved?: () => Promise<void>;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ onSaved }) => {
  const [coffeeYieldPerKg, setCoffeeYieldPerKg] = useState('115');
  const [alertThresholdPercent, setAlertThresholdPercent] = useState('10');
  const [cashAlertThresholdPercent, setCashAlertThresholdPercent] = useState('2');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get<ApiResponse<Settings>>('/settings');
        if (cancelled) return;
        if (res.data.success && res.data.data) {
          setCoffeeYieldPerKg(String(res.data.data.coffeeYieldPerKg ?? 115));
          setAlertThresholdPercent(String(res.data.data.alertThresholdPercent ?? 10));
          setCashAlertThresholdPercent(String(res.data.data.cashAlertThresholdPercent ?? 2));
        }
      } catch (err) {
        if (!cancelled) {
          const axiosErr = err as AxiosError<ApiResponse<unknown>>;
          setError(axiosErr.response?.data?.error || 'Impossible de charger les paramètres.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    setSaving(true);
    try {
      const res = await api.put<ApiResponse<Settings>>('/settings', {
        coffeeYieldPerKg: Number(coffeeYieldPerKg),
        alertThresholdPercent: Number(alertThresholdPercent),
        cashAlertThresholdPercent: Number(cashAlertThresholdPercent),
      });
      if (res.data.success && res.data.data) {
        setCoffeeYieldPerKg(String(res.data.data.coffeeYieldPerKg));
        setAlertThresholdPercent(String(res.data.data.alertThresholdPercent));
        setCashAlertThresholdPercent(String(res.data.data.cashAlertThresholdPercent));
      }
      setSavedNotice(true);
      if (onSaved) await onSaved();
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
        <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
        <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <h3 className="break-words font-display text-lg font-bold text-slate-900 sm:text-xl lg:text-2xl">
        Paramètres de contrôle anti-vol
      </h3>
      <p className="mt-1 break-words text-xs text-slate-500">
        Ces seuils déclenchent les alertes sur les clôtures et le tableau de bord patron.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 break-words rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="mt-4 flex items-start gap-2 break-words rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Paramètres sauvegardés avec succès.
        </div>
      )}

      <div className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="coffeeYieldPerKg"
            className="block break-words text-sm font-bold text-slate-800"
          >
            Rendement café bonn (doses / 1 kg)
          </label>
          <p className="break-words text-xs text-slate-500">Valeur par défaut : 115 doses par kg</p>
          <input
            id="coffeeYieldPerKg"
            type="number"
            inputMode="decimal"
            min="1"
            step="1"
            required
            value={coffeeYieldPerKg}
            onChange={(e) => setCoffeeYieldPerKg(e.target.value)}
            className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-teal-700 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="alertThresholdPercent"
            className="block break-words text-sm font-bold text-slate-800"
          >
            Seuil d’alerte ingrédients (%)
          </label>
          <p className="break-words text-xs text-slate-500">Valeur par défaut : 10%</p>
          <input
            id="alertThresholdPercent"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            required
            value={alertThresholdPercent}
            onChange={(e) => setAlertThresholdPercent(e.target.value)}
            className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-teal-700 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="cashAlertThresholdPercent"
            className="block break-words text-sm font-bold text-slate-800"
          >
            Seuil d’alerte caisse (%)
          </label>
          <p className="break-words text-xs text-slate-500">Valeur par défaut : 2%</p>
          <input
            id="cashAlertThresholdPercent"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            required
            value={cashAlertThresholdPercent}
            onChange={(e) => setCashAlertThresholdPercent(e.target.value)}
            className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-teal-700 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60 sm:w-auto"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Sauvegarder
      </button>
    </form>
  );
};
