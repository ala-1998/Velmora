import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  FileWarning,
  Package,
} from 'lucide-react';
import type { AdminShiftSummary, AuditAction, IngredientUnit } from '../types';

interface ShiftCardProps {
  shift: AdminShiftSummary;
}

const ACTION_LABELS: Record<AuditAction, string> = {
  SHIFT_OPENED: 'Ouverture shift',
  SHIFT_CLOSED: 'Clôture shift',
  ITEM_REMOVED_FROM_CART: 'Suppression article',
  CART_CLEARED: 'Panier vidé',
  COFFEE_PACK_OPENED: 'Bakou café +1kg',
  INGREDIENT_RESTOCK: 'Réapprovisionnement',
  ORDER_VOID_ATTEMPT: 'Tentative annulation',
};

const UNIT_LABELS: Record<IngredientUnit, string> = {
  KG: 'kg',
  L: 'L',
  PIECE: 'pce',
};

function formatTime(iso?: string): string {
  if (!iso) return 'En cours';
  try {
    return new Date(iso).toLocaleTimeString('fr-TN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export const ShiftCard: React.FC<ShiftCardProps> = ({ shift }) => {
  const [expanded, setExpanded] = useState(false);

  const isClosed = shift.status === 'CLOSED';
  const hasAlerts =
    shift.cashAlert ||
    shift.coffeeReport.coffeeAlert ||
    shift.ingredientAlerts.length > 0 ||
    shift.snapshots.some((s) => s.isAlert);

  const suspiciousAuditCount = shift.auditLogs.filter(
    (log) =>
      log.action === 'ITEM_REMOVED_FROM_CART' ||
      log.action === 'CART_CLEARED' ||
      log.action === 'ORDER_VOID_ATTEMPT'
  ).length;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {/* Header: Comptoiriste + Heures + Badge statut */}
      <div className="flex min-w-0 flex-col items-start justify-between gap-3 border-b border-slate-100 pb-3.5 sm:flex-row">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-words font-display text-base font-bold text-slate-900">
              {shift.cashier?.name || 'Comptoiriste'}
            </h3>
            <span className="text-xs font-medium text-slate-500">
              · {shift.shiftType === 'DAY' ? 'Comptoir Nhar' : 'Comptoir Lil'}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 break-words text-xs text-slate-500 tabular-nums">
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              {formatTime(shift.openedAt)} → {isClosed ? formatTime(shift.closedAt) : 'En cours'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{shift.ordersCount} ticket{shift.ordersCount > 1 ? 's' : ''}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-700">
              {shift.revenue.toFixed(3)} DT
            </span>
          </div>
        </div>

        <div className="shrink-0 self-start">
          {hasAlerts ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              Alerte
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Conforme
            </span>
          )}
        </div>
      </div>

      {/* Caisse: Attendu / Déclaré / Écart */}
      <div className="mt-3.5 border-b border-slate-100 pb-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600">Caisse</span>
          {isClosed && shift.cashDifference !== undefined ? (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                shift.cashAlert
                  ? 'bg-red-100 text-red-700'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {shift.cashAlert ? 'Écart ' : 'OK '}
              {shift.cashDifference >= 0 ? '+' : ''}
              {shift.cashDifference.toFixed(3)} DT
            </span>
          ) : (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              Shift ouvert
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] font-medium text-slate-500">Attendu</div>
            <div className="mt-0.5 break-all font-mono text-xs font-bold text-slate-900 tabular-nums sm:text-sm">
              {shift.expectedCash.toFixed(3)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] font-medium text-slate-500">Déclaré</div>
            <div className="mt-0.5 break-all font-mono text-xs font-bold text-slate-900 tabular-nums sm:text-sm">
              {isClosed && shift.declaredCash !== undefined
                ? shift.declaredCash.toFixed(3)
                : '—'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] font-medium text-slate-500">Écart</div>
            <div
              className={`mt-0.5 break-all font-mono text-xs font-bold tabular-nums sm:text-sm ${
                shift.cashAlert
                  ? 'text-red-600'
                  : isClosed
                  ? 'text-emerald-700'
                  : 'text-slate-400'
              }`}
            >
              {isClosed && shift.cashDifference !== undefined
                ? `${shift.cashDifference >= 0 ? '+' : ''}${shift.cashDifference.toFixed(3)}`
                : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Contrôle Café Bonn */}
      <div className="mt-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Coffee className="h-3.5 w-3.5 text-slate-500" />
            Café Bonn
          </span>
          {shift.coffeeReport.coffeeAlert && (
            <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
              <AlertTriangle className="h-3 w-3" />
              Écart café
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-center sm:grid-cols-4">
          <div className="min-w-0 rounded-xl bg-slate-50 p-2">
            <div className="break-words text-[11px] text-slate-500">Bakouwet</div>
            <div className="mt-0.5 break-words font-mono text-xs font-bold text-slate-900 tabular-nums sm:text-sm">
              {shift.coffeeReport.coffeePacksOpened} kg
            </div>
          </div>
          <div className="min-w-0 rounded-xl bg-slate-50 p-2">
            <div className="break-words text-[11px] text-slate-500">Théorique</div>
            <div className="mt-0.5 break-words font-mono text-xs font-bold text-slate-900 tabular-nums sm:text-sm">
              {shift.coffeeReport.theoreticalDoses.toFixed(0)}
            </div>
          </div>
          <div className="min-w-0 rounded-xl bg-slate-50 p-2">
            <div className="break-words text-[11px] text-slate-500">Vendues</div>
            <div className="mt-0.5 break-words font-mono text-xs font-bold text-slate-900 tabular-nums sm:text-sm">
              {shift.coffeeReport.soldCoffeeDoses.toFixed(0)}
            </div>
          </div>
          <div className="min-w-0 rounded-xl bg-slate-50 p-2">
            <div className="break-words text-[11px] text-slate-500">Écart</div>
            <div
              className={`mt-0.5 break-words font-mono text-xs font-bold tabular-nums sm:text-sm ${
                shift.coffeeReport.coffeeAlert ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {shift.coffeeReport.coffeeGap.toFixed(1)}
            </div>
          </div>
        </div>
      </div>

      {/* Expand Toggle Button */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="mt-4 flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100"
      >
        <span className="min-w-0 break-words text-start">
          {expanded
            ? 'Masquer le détail'
            : `Voir détail · ${shift.snapshots.length} matières · ${shift.auditLogs.length} audits${
                suspiciousAuditCount > 0 ? ` (${suspiciousAuditCount} suspect${suspiciousAuditCount > 1 ? 's' : ''})` : ''
              }`}
        </span>
        {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {/* Expanded Section: Ingrédients + Audit Logs */}
      {expanded && (
        <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
          {/* Ingrédients */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Package className="h-3.5 w-3.5 text-slate-500" />
              Ingrédients (Inventaire Fantôme)
            </div>
            {shift.snapshots.length === 0 ? (
              <p className="text-xs text-slate-500">Aucun snapshot enregistré.</p>
            ) : (
              <div className="space-y-2">
                {shift.snapshots.map((snap) => (
                  <div
                    key={snap._id}
                    className="flex min-w-0 flex-col justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3"
                  >
                    <div className="min-w-0">
                      <div className="break-words text-sm font-semibold text-slate-900">
                        {snap.name}
                      </div>
                      <div className="break-words font-mono text-[11px] text-slate-500 tabular-nums">
                        Ouv. {snap.openingCount.toFixed(2)} · Att. {snap.expectedClosing.toFixed(2)} ·{' '}
                        Décl.{' '}
                        {snap.declaredClosing !== undefined
                          ? snap.declaredClosing.toFixed(2)
                          : '—'}{' '}
                        {UNIT_LABELS[snap.unit]}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {snap.difference !== undefined ? (
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                            snap.isAlert
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {snap.difference >= 0 ? '+' : ''}
                          {snap.difference.toFixed(2)} {UNIT_LABELS[snap.unit]}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">En cours</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Logs chronologiques */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <FileWarning className="h-3.5 w-3.5 text-slate-500" />
              Journal d’audit du shift
            </div>
            {shift.auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500">Aucun événement enregistré sur ce shift.</p>
            ) : (
              <div className="space-y-2">
                {shift.auditLogs.map((log) => {
                  const isSuspicious =
                    log.action === 'ITEM_REMOVED_FROM_CART' ||
                    log.action === 'CART_CLEARED' ||
                    log.action === 'ORDER_VOID_ATTEMPT';
                  return (
                    <div
                      key={log._id}
                      className={`flex min-w-0 flex-col items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs sm:flex-row sm:gap-3 ${
                        isSuspicious
                          ? 'border-red-200 bg-red-50/70'
                          : 'border-slate-100 bg-slate-50/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-slate-500 tabular-nums">
                            {formatTime(log.createdAt)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-bold ${
                              isSuspicious ? 'text-red-700' : 'text-slate-800'
                            }`}
                          >
                            {ACTION_LABELS[log.action]}
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-700 break-words">{log.details}</p>
                      </div>
                      {log.amountImpact !== 0 && (
                        <span
                          className={`shrink-0 self-end font-mono font-bold tabular-nums sm:self-auto ${
                            isSuspicious ? 'text-red-700' : 'text-slate-700'
                          }`}
                        >
                          {log.amountImpact.toFixed(3)} DT
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
};
