import React from 'react';
import { AlertTriangle, Coffee, DollarSign, Package, ShieldAlert } from 'lucide-react';
import type { AdminDashboardAlert } from '../types';

interface AlertCardProps {
  alerts: AdminDashboardAlert[];
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('fr-TN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

function getAlertMeta(type: AdminDashboardAlert['type']): {
  label: string;
  icon: React.ReactNode;
} {
  switch (type) {
    case 'CASH':
      return {
        label: 'Écart caisse',
        icon: <DollarSign className="h-4 w-4 text-red-600" />,
      };
    case 'COFFEE':
      return {
        label: 'Café bonn',
        icon: <Coffee className="h-4 w-4 text-red-600" />,
      };
    case 'INGREDIENT':
      return {
        label: 'Matière première',
        icon: <Package className="h-4 w-4 text-red-600" />,
      };
    case 'AUDIT':
    default:
      return {
        label: 'Audit silencieux',
        icon: <ShieldAlert className="h-4 w-4 text-red-600" />,
      };
  }
}

export const AlertCard: React.FC<AlertCardProps> = ({ alerts }) => {
  if (alerts.length === 0) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Aucune alerte active
            </h2>
            <p className="text-xs text-slate-500">
              Aucun écart ni suppression suspecte détecté sur cette journée.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Alertes actives"
      className="rounded-2xl border border-red-200 bg-red-50/60 p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
          <h2 className="font-display text-base font-bold text-red-900">
            Alertes actives
          </h2>
        </div>
        <span className="rounded-lg bg-red-600 px-2.5 py-1 font-mono text-xs font-bold text-white tabular-nums">
          {alerts.length}
        </span>
      </div>

      <div className="space-y-2.5">
        {alerts.map((alert, idx) => {
          const meta = getAlertMeta(alert.type);
          return (
            <div
              key={`${alert.type}-${alert.shiftId || 'na'}-${idx}`}
              className="flex items-start justify-between gap-3 rounded-xl border border-red-200/80 bg-white p-3 shadow-xs"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50">
                  {meta.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span className="font-bold text-red-700">{meta.label}</span>
                    {alert.cashier && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700">{alert.cashier}</span>
                      </>
                    )}
                    {alert.shiftType && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{alert.shiftType === 'DAY' ? 'Nhar' : 'Lil'}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatTime(alert.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-slate-900 break-words">
                    {alert.message}
                  </p>
                </div>
              </div>

              {alert.amountImpact !== 0 && (
                <div className="shrink-0 font-mono text-sm font-bold text-red-700 tabular-nums">
                  {alert.amountImpact > 0 ? '+' : ''}
                  {alert.amountImpact.toFixed(3)} DT
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
