import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { Ingredient } from '../types';

interface RestockModalProps {
  open: boolean;
  ingredients: Ingredient[];
  onClose: () => void;
  onSubmit: (ingredientId: string, quantity: number) => Promise<void>;
}

export const RestockModal: React.FC<RestockModalProps> = ({
  open,
  ingredients,
  onClose,
  onSubmit,
}) => {
  const [ingredientId, setIngredientId] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && ingredients.length > 0 && !ingredientId) {
      setIngredientId(ingredients[0]._id);
    }
    if (!open) {
      setQuantity('');
      setError(null);
    }
  }, [open, ingredients, ingredientId]);

  if (!open) return null;

  const selectedIng = ingredients.find((i) => i._id === ingredientId);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!ingredientId || !Number.isFinite(qty) || qty <= 0) {
      setError('Veuillez saisir une quantité strictement positive.');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      await onSubmit(ingredientId, qty);
      setQuantity('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du réapprovisionnement.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <form
        onSubmit={handleFormSubmit}
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Réapprovisionnement (Restock)
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="restock-ingredient"
              className="block text-xs font-bold text-slate-700"
            >
              Matière première
            </label>
            <select
              id="restock-ingredient"
              value={ingredientId}
              onChange={(e) => setIngredientId(e.target.value)}
              className="mt-1.5 h-14 w-full rounded-2xl border-2 border-slate-200 bg-white px-4 text-base font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              {ingredients.map((ing) => (
                <option key={ing._id} value={ing._id}>
                  {ing.name} ({ing.unit})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="restock-qty" className="block text-xs font-bold text-slate-700">
              Quantité ajoutée {selectedIng ? `(${selectedIng.unit})` : ''}
            </label>
            <input
              id="restock-qty"
              type="number"
              inputMode="decimal"
              step={selectedIng?.unit === 'PIECE' ? '1' : '0.01'}
              min="0.01"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1.5 h-14 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 font-mono text-xl font-bold text-slate-900 tabular-nums focus:border-teal-700 focus:bg-white focus:outline-none"
              placeholder="0"
            />
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-14 flex-1 rounded-2xl border-2 border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={busy || ingredients.length === 0}
            className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Valider
          </button>
        </div>
      </form>
    </div>
  );
};
