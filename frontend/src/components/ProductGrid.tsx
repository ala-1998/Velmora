import React, { useMemo, useState } from 'react';
import type { Product } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface ProductGridProps {
  products: Product[];
  loading: boolean;
  cartQuantities: Record<string, number>;
  onAddProduct: (product: Product) => void;
}

const CATEGORY_STYLES: Record<string, string> = {
  'قهوة ساخنة': 'border-stone-300 bg-stone-50/90 hover:border-stone-400 text-slate-900',
  'شاي': 'border-emerald-200 bg-emerald-50/70 hover:border-emerald-300 text-slate-900',
  'مشروبات': 'border-sky-200 bg-sky-50/70 hover:border-sky-300 text-slate-900',
  'عصائر': 'border-orange-200 bg-orange-50/70 hover:border-orange-300 text-slate-900',
};

function getCategoryStyle(category: string): string {
  return (
    CATEGORY_STYLES[category] ||
    'border-slate-200 bg-white hover:border-slate-300 text-slate-900'
  );
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  loading,
  cartQuantities,
  onAddProduct,
}) => {
  const { t, category: translateCategory, currency } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const categories = useMemo(() => {
    const set = new Set<string>(['ALL']);
    for (const product of products) {
      set.add(product.category);
    }
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'ALL') return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  return (
    <div className="flex h-full flex-col overflow-hidden p-4">
      {/* Category Filter Tabs */}
      <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          className={`min-h-[48px] rounded-xl px-5 text-sm font-bold ${selectedCategory === 'ALL' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
        >{t('all')}</button>
        {categories.map((cat) => {
          if (cat === 'ALL') return null;
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[48px] rounded-xl px-5 text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {translateCategory(cat)}
            </button>
          );
        })}
      </div>

      {/* Product Cards */}
      <div className="flex-1 overflow-y-auto pr-1">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-sm font-medium text-slate-500">
            {t('noProduct')}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const qtyInCart = cartQuantities[product._id] || 0;
              return (
                <button
                  key={product._id}
                  type="button"
                  onClick={() => onAddProduct(product)}
                  className={`flex min-h-24 flex-col justify-between rounded-2xl border-2 p-4 text-left transition-transform active:scale-[0.97] ${
                    qtyInCart > 0
                      ? 'border-teal-700 bg-teal-50/70 text-slate-900'
                      : getCategoryStyle(product.category)
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display text-lg font-bold leading-snug">
                      {product.name}
                    </span>
                    {qtyInCart > 0 && (
                      <span className="font-mono text-sm font-bold text-teal-800 tabular-nums shrink-0">
                        ×{qtyInCart}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-xs font-medium text-slate-500">{translateCategory(product.category)}</span>
                    <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                      {currency(product.price)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
