import React, { useState } from 'react';
import type { AxiosError } from 'axios';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { ApiResponse, Product } from '../types';

interface ProductManagerProps {
  products: Product[];
  onRefresh: () => Promise<void>;
}

export const ProductManager: React.FC<ProductManagerProps> = ({ products, onRefresh }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Cafés');
  const [isAvailable, setIsAvailable] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const createProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSavingId('new');
    try {
      await api.post<ApiResponse<Product>>('/products', {
        name: name.trim(),
        price: Number(price),
        category: category.trim(),
        isAvailable,
        coffeeDoses: 0,
        trackStock: false,
        ingredients: [],
      });
      setShowAdd(false);
      setName('');
      setPrice('');
      await onRefresh();
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || 'Impossible de créer le produit.');
    } finally {
      setSavingId(null);
    }
  };

  const toggleAvailable = async (product: Product) => {
    setSavingId(product._id);
    setError(null);
    try {
      await api.put(`/products/${product._id}`, { isAvailable: !product.isAvailable });
      await onRefresh();
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || 'Erreur de mise à jour.');
    } finally {
      setSavingId(null);
    }
  };

  const deleteProduct = async (product: Product) => {
    if (!window.confirm(`Supprimer ${product.name} ?`)) return;
    setSavingId(product._id);
    try {
      await api.delete(`/products/${product._id}`);
      await onRefresh();
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || 'Suppression impossible.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="break-words font-display text-lg font-bold text-slate-900 sm:text-xl lg:text-2xl">Produits</h2>
        <button type="button" onClick={() => setShowAdd(true)} className="flex min-h-[44px] max-w-full items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white">
          <Plus className="h-4 w-4" /> Ajouter
        </button>
      </div>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}
      {showAdd && (
        <form onSubmit={createProduct} className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom" className="h-12 min-w-0 w-full rounded-xl border border-slate-300 px-3" />
          <input required type="number" min="0" step="0.001" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Prix DT" className="h-12 min-w-0 w-full rounded-xl border border-slate-300 px-3" />
          <input required value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Catégorie" className="h-12 min-w-0 w-full rounded-xl border border-slate-300 px-3" />
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={savingId === 'new'} className="h-12 flex-1 rounded-xl bg-teal-700 text-sm font-bold text-white">
              {savingId === 'new' ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : 'Ajouter'}
            </button>
            <button type="button" onClick={() => setShowAdd(false)} className="h-12 rounded-xl border border-slate-300 px-3 text-sm font-bold">Annuler</button>
          </div>
          <label className="flex min-h-10 items-center gap-2 break-words text-sm font-semibold sm:col-span-2 lg:col-span-4">
            <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} /> Disponible
          </label>
        </form>
      )}
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
        {products.map((product) => (
          <article key={product._id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="break-words font-display font-bold text-slate-900">{product.name}</div>
            <div className="mt-1 break-words text-sm text-slate-500">{product.category} · {product.price.toFixed(3)} DT</div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => toggleAvailable(product)} disabled={savingId === product._id} className={`min-h-[44px] w-full rounded-xl px-3 text-sm font-bold break-words ${product.isAvailable ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500'}`}>
                {product.isAvailable ? 'Disponible' : 'Indisponible'}
              </button>
              <button type="button" onClick={() => deleteProduct(product)} aria-label={`Supprimer ${product.name}`} className="flex h-11 w-full items-center justify-center rounded-xl border border-red-200 text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
