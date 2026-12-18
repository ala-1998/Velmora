import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AxiosError } from 'axios';
import { CartPanel, type CartItem } from '../components/CartPanel';
import { ProductGrid } from '../components/ProductGrid';
import { StatusBar } from '../components/StatusBar';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { ApiResponse, Product } from '../types';
import { enqueueTask } from '../utils/offlineQueue';
import { useLanguage } from '../context/LanguageContext';

const CACHED_PRODUCTS_KEY = 'qahwapos_menu_cache_v1';

export const PosScreen: React.FC = () => {
  const { user, activeShift, logout } = useAuth();
  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [saleConfirmed, setSaleConfirmed] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get<ApiResponse<Product[]>>('/products');
        if (!cancelled && res.data.success) {
          const data = res.data.data || [];
          setProducts(data);
          localStorage.setItem(CACHED_PRODUCTS_KEY, JSON.stringify(data));
        }
      } catch {
        if (!cancelled) {
          try {
            setProducts(JSON.parse(localStorage.getItem(CACHED_PRODUCTS_KEY) || '[]') as Product[]);
          } catch {
            setProducts([]);
          }
        }
      } finally {
        if (!cancelled) setLoadingMenu(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    cart.forEach((item) => { map[item.product._id] = item.quantity; });
    return map;
  }, [cart]);
  const totalAmount = useMemo(() => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0), [cart]);

  const sendSilentAudit = useCallback((action: 'ITEM_REMOVED_FROM_CART' | 'CART_CLEARED', details: string, amountImpact: number) => {
    const payload = { action, details, amountImpact };
    void api.post('/audit', payload).catch(() => enqueueTask({ type: 'AUDIT', payload }));
  }, []);

  const handleAddProduct = useCallback((product: Product) => {
    setSaleConfirmed(false);
    setCart((prev) => {
      const existing = prev.find((item) => item.product._id === product._id);
      return existing
        ? prev.map((item) => item.product._id === product._id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...prev, { product, quantity: 1 }];
    });
  }, []);

  const handleDecrement = useCallback((item: CartItem) => {
    sendSilentAudit('ITEM_REMOVED_FROM_CART', `Retrait de 1 × ${item.product.name}`, item.product.price);
    setCart((prev) => item.quantity <= 1
      ? prev.filter((line) => line.product._id !== item.product._id)
      : prev.map((line) => line.product._id === item.product._id ? { ...line, quantity: line.quantity - 1 } : line));
  }, [sendSilentAudit]);

  const handleRemoveLine = useCallback((item: CartItem) => {
    const total = item.product.price * item.quantity;
    sendSilentAudit('ITEM_REMOVED_FROM_CART', `Suppression de ${item.quantity} × ${item.product.name}`, total);
    setCart((prev) => prev.filter((line) => line.product._id !== item.product._id));
  }, [sendSilentAudit]);

  const handleClearCart = useCallback(() => {
    if (!cart.length) return;
    sendSilentAudit('CART_CLEARED', `Panier vidé (${cart.length} articles)`, totalAmount);
    setCart([]);
  }, [cart, totalAmount, sendSilentAudit]);

  const handleCheckout = async () => {
    if (!cart.length || submittingOrder) return;
    setSubmittingOrder(true);
    const payload = { items: cart.map((item) => ({ productId: item.product._id, quantity: item.quantity })) };
    try {
      if (navigator.onLine) await api.post('/orders', payload);
      else enqueueTask({ type: 'ORDER', payload });
      setCart([]);
      setSaleConfirmed(true);
      window.setTimeout(() => setSaleConfirmed(false), 1500);
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      if (!axiosErr.response) {
        enqueueTask({ type: 'ORDER', payload });
        setCart([]);
        setSaleConfirmed(true);
      } else {
        setFeedbackMsg(axiosErr.response.data?.error || t('connectionError'));
        window.setTimeout(() => setFeedbackMsg(null), 2000);
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleCloseShift = () => {
    setCart([]);
    window.location.assign('/close-shift');
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100">
      <StatusBar
        cashierName={user?.name || 'الكاشير'}
        shiftType={activeShift?.shiftType || user?.shiftType || 'DAY'}
        onCloseShift={handleCloseShift}
        onLogout={logout}
      />
      <div className="flex flex-1 flex-col overflow-hidden md:flex-row">
        <section className="flex-1 overflow-hidden md:w-[65%] md:flex-none">
          <ProductGrid products={products} loading={loadingMenu} cartQuantities={cartQuantities} onAddProduct={handleAddProduct} />
        </section>
        <aside className="h-[44vh] w-full shrink-0 border-t border-slate-200 md:h-auto md:w-[35%] md:border-l md:border-t-0">
          <CartPanel items={cart} totalAmount={totalAmount} submitting={submittingOrder} saleConfirmed={saleConfirmed} onIncrement={handleAddProduct} onDecrement={handleDecrement} onRemoveLine={handleRemoveLine} onClearCart={handleClearCart} onCheckout={handleCheckout} />
        </aside>
      </div>
      {feedbackMsg && <div className="fixed bottom-5 left-5 z-50 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white">{feedbackMsg}</div>}
    </div>
  );
};
