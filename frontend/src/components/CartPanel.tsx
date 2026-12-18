import React from 'react';
import { CheckCircle2, Coffee, Minus, Plus, Trash2 } from 'lucide-react';
import type { Product } from '../types';
import { useLanguage } from '../context/LanguageContext';

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartPanelProps {
  items: CartItem[];
  totalAmount: number;
  submitting: boolean;
  saleConfirmed: boolean;
  onIncrement: (product: Product) => void;
  onDecrement: (item: CartItem) => void;
  onRemoveLine: (item: CartItem) => void;
  onClearCart: () => void;
  onCheckout: () => void;
}

export const CartPanel: React.FC<CartPanelProps> = ({
  items,
  totalAmount,
  submitting,
  saleConfirmed,
  onIncrement,
  onDecrement,
  onRemoveLine,
  onClearCart,
  onCheckout,
}) => {
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const { t, currency, category } = useLanguage();

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 shrink-0">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">{t('cart')}</h2>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            {totalCount} {t('emptyCart').replace('0 ', '')}
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <Trash2 className="h-4 w-4" />
            {t('clearCart')}
          </button>
        )}
      </div>

      {/* Scrollable Items */}
      <div className="flex-1 overflow-y-auto px-4 py-2">
        {items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            {saleConfirmed ? (
              <div className="flex flex-col items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-10 w-10" />
                <span className="font-display text-lg font-bold">{t('saleSuccess')} ✅</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-400">
                <Coffee className="h-9 w-9 text-slate-300" />
                <span className="text-sm font-medium">
                  {t('noProduct')}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div
                key={item.product._id}
                className="flex items-center justify-between gap-2 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-bold text-slate-900">
                    {item.product.name}
                  </div>
                  <div className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                    {currency(item.product.price * item.quantity)}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onDecrement(item)}
                    aria-label={`نقصّ ${item.product.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 active:scale-[0.96]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center font-mono text-base font-bold text-slate-900 tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onIncrement(item.product)}
                    aria-label={`زيد ${item.product.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 active:scale-[0.96]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveLine(item)}
                    aria-label={`حيّد ${item.product.name}`}
                    className="flex h-11 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Total and payment button */}
      <div className="sticky bottom-0 border-t border-slate-200 bg-slate-50 p-4 shrink-0">
        {saleConfirmed && items.length > 0 && (
          <div className="mb-2 text-center text-sm font-bold text-emerald-700">
            {t('saleSuccess')} ✅
          </div>
        )}

        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-sm font-semibold text-slate-600">{t('total')}</span>
          <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {currency(totalAmount)}
          </span>
        </div>

        <button
          type="button"
          onClick={onCheckout}
          disabled={items.length === 0 || submitting}
          className="flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-lg font-bold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] disabled:bg-slate-200 disabled:text-slate-500"
        >
          {submitting ? t('loading') : t('checkout')}
        </button>
      </div>
    </div>
  );
};
