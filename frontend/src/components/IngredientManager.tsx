import React, { useState } from 'react';
import type { AxiosError } from 'axios';
import { Edit3, Loader2, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import type { ApiResponse, Ingredient, IngredientUnit } from '../types';

interface IngredientManagerProps {
  ingredients: Ingredient[];
  onRefresh: () => Promise<void>;
}

const UNIT_LABELS: Record<IngredientUnit, string> = {
  KG: 'kg',
  L: 'L',
  PIECE: 'pièces',
};

export const IngredientManager: React.FC<IngredientManagerProps> = ({
  ingredients,
  onRefresh,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<IngredientUnit>('KG');
  const [currentStock, setCurrentStock] = useState('0');
  const [alertThresholdPercent, setAlertThresholdPercent] = useState('10');
  const [pricePerUnit, setPricePerUnit] = useState('0');
  const [submitting, setSubmitting] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<Ingredient | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setUnit('KG');
    setCurrentStock('0');
    setAlertThresholdPercent('10');
    setPricePerUnit('0');
    setError(null);
    setShowModal(true);
  };

  const openEdit = (ing: Ingredient) => {
    setEditing(ing);
    setName(ing.name);
    setUnit(ing.unit);
    setCurrentStock(String(ing.currentStock));
    setAlertThresholdPercent(String(ing.alertThresholdPercent));
    setPricePerUnit(String(ing.pricePerUnit));
    setError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        unit,
        currentStock: Number(currentStock),
        alertThresholdPercent: Number(alertThresholdPercent),
        pricePerUnit: Number(pricePerUnit),
        isActive: true,
      };
      if (editing) {
        await api.put<ApiResponse<Ingredient>>(`/ingredients/${editing._id}`, payload);
      } else {
        await api.post<ApiResponse<Ingredient>>('/ingredients', payload);
      }
      setShowModal(false);
      await onRefresh();
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || 'Erreur lors de l’enregistrement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setError(null);
    setDeleting(true);
    try {
      await api.delete<ApiResponse<unknown>>(`/ingredients/${confirmDelete._id}`);
      setConfirmDelete(null);
      await onRefresh();
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || 'Suppression impossible.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="break-words font-display text-lg font-bold text-slate-900 sm:text-xl lg:text-2xl">
            Ingrédients & Stocks
          </h3>
          <p className="break-words text-xs text-slate-500">
            Stock actuel, unité de mesure et seuil de tolérance anti-vol
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] max-w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white shadow-sm hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Ajouter ingrédient
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {ingredients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Aucun ingrédient configuré.
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
          {ingredients.map((ing) => (
            <article
              key={ing._id}
              className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="break-words font-display text-base font-bold text-slate-900">
                      {ing.name}
                    </h4>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      Unité : {UNIT_LABELS[ing.unit]} · Seuil {ing.alertThresholdPercent}%
                    </div>
                  </div>
                  <div className="shrink-0 rounded-xl bg-slate-100 px-3 py-1.5 text-right">
                    <div className="text-[10px] font-semibold text-slate-500">Stock actuel</div>
                    <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {ing.currentStock.toFixed(ing.unit === 'PIECE' ? 0 : 2)}{' '}
                      {UNIT_LABELS[ing.unit]}
                    </div>
                  </div>
                </div>

                <div className="mt-3 break-words text-xs text-slate-600 tabular-nums">
                  Coût unitaire :{' '}
                  <span className="font-mono font-bold text-slate-900">
                    {ing.pricePerUnit.toFixed(3)} DT / {UNIT_LABELS[ing.unit]}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(ing)}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Modifier
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(ing)}
                  aria-label={`Supprimer ${ing.name}`}
                  className="flex min-h-[42px] w-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Ajout / Édition Ingrédient */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-2 sm:p-4">
          <div className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto rounded-3xl bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="min-w-0 break-words font-display text-lg font-bold text-slate-900 sm:text-xl">
                {editing ? `Modifier ${editing.name}` : 'Ajouter un ingrédient'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Fermer"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700">Nom</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700">Unité</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as IngredientUnit)}
                    className="mt-1 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900"
                  >
                    <option value="KG">Kilogramme (kg)</option>
                    <option value="L">Litre (L)</option>
                    <option value="PIECE">Pièce</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700">Stock actuel</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    required
                    value={currentStock}
                    onChange={(e) => setCurrentStock(e.target.value)}
                    className="mt-1 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Prix unitaire (DT)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.001"
                    min="0"
                    required
                    value={pricePerUnit}
                    onChange={(e) => setPricePerUnit(e.target.value)}
                    className="mt-1 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700">Seuil alerte (%)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="1"
                    min="0"
                    required
                    value={alertThresholdPercent}
                    onChange={(e) => setAlertThresholdPercent(e.target.value)}
                    className="mt-1 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-12 flex-1 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? 'Mettre à jour' : 'Ajouter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Suppression */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-2 sm:p-4">
          <div className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
            <h3 className="break-words font-display text-lg font-bold text-slate-900 sm:text-xl">
              Supprimer cet ingrédient ?
            </h3>
            <p className="mt-2 break-words text-sm text-slate-600">
              Voulez-vous supprimer <span className="font-bold">{confirmDelete.name}</span> ?
            </p>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="h-12 flex-1 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
