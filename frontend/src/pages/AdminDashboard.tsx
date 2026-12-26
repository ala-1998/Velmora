import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AxiosError } from 'axios';
import { BarChart3, Calendar, Loader2, LogOut, Package, ReceiptText, RefreshCw, ShieldCheck, Sun, Moon, Wallet, ShoppingBag, Plus, Pencil, Trash2, X, Clock3 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { ApiResponse, AuditLog, Product } from '../types';
import { LanguageSwitcher, useLanguage } from '../context/LanguageContext';
import { AdminStats } from './AdminStats';

type Tab = 'sales' | 'orders' | 'products' | 'audit' | 'stats';
interface SaleRow { name: string; quantity: number; total: number }
interface AdminOrder {
  _id: string;
  createdAt: string;
  totalAmount: number;
  cashierName: string;
  shiftType: 'DAY' | 'NIGHT';
  items: { name: string; quantity: number; unitPrice: number }[];
}
interface DashboardData {
  date: string;
  salesByProduct?: { DAY?: SaleRow[]; NIGHT?: SaleRow[] };
  shiftTotals?: {
    DAY?: { revenue?: number; ticketCount?: number; totalRevenue?: number; orderCount?: number };
    NIGHT?: { revenue?: number; ticketCount?: number; totalRevenue?: number; orderCount?: number };
  };
  grandTotal?: number;
  shifts?: unknown[];
  auditLogs?: AuditLog[];
}

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export const AdminDashboard: React.FC = () => {
  const { logout } = useAuth();
  const { t, category: translateCategory, currency, lang } = useLanguage();
  const [selectedDate, setSelectedDate] = useState(today);
  const [activeTab, setActiveTab] = useState<Tab>('sales');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [productModal, setProductModal] = useState<Product | 'new' | null>(null);
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productCategory, setProductCategory] = useState('Hot coffee');
  const [productAvailable, setProductAvailable] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersCount, setOrdersCount] = useState(0);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [shiftFilter, setShiftFilter] = useState<'ALL' | 'DAY' | 'NIGHT'>('ALL');
  const [newOrderIds, setNewOrderIds] = useState<Set<string>>(new Set());

  const fetchAll = useCallback(async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const [dashboardRes, productsRes] = await Promise.all([
        api.get<ApiResponse<DashboardData>>(`/admin/dashboard?date=${encodeURIComponent(selectedDate)}`),
        api.get<ApiResponse<Product[]>>('/products?all=true'),
      ]);
      setDashboard(dashboardRes.data.success ? dashboardRes.data.data ?? null : null);
      setProducts(productsRes.data.success ? productsRes.data.data ?? [] : []);
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || (err instanceof Error ? err.message : 'الكونكسيون طاحت'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate]);

  useEffect(() => { void fetchAll(); }, [fetchAll]);

  const fetchOrders = useCallback(async (silent = false) => {
    silent ? setOrdersLoading(false) : setOrdersLoading(true);
    setOrdersError(null);
    try {
      const params = new URLSearchParams({ date: selectedDate });
      if (shiftFilter !== 'ALL') params.set('shiftType', shiftFilter);
      const res = await api.get<ApiResponse<{ orders: AdminOrder[]; ordersCount: number }>>(
        `/admin/orders?${params.toString()}`
      );
      const nextOrders = res.data.success ? res.data.data?.orders ?? [] : [];
      setOrders((previous) => {
        const previousIds = new Set(previous.map((order) => order._id));
        const arrived = new Set(nextOrders.filter((order) => !previousIds.has(order._id)).map((order) => order._id));
        if (arrived.size > 0) {
          setNewOrderIds(arrived);
          window.setTimeout(() => setNewOrderIds(new Set()), 5000);
        }
        return nextOrders;
      });
      setOrdersCount(res.data.data?.ordersCount ?? nextOrders.length);
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setOrdersError(axiosErr.response?.data?.error || t('connectionError'));
    } finally {
      setOrdersLoading(false);
    }
  }, [selectedDate, shiftFilter, t]);

  useEffect(() => {
    if (activeTab !== 'orders') return;
    void fetchOrders();
  }, [activeTab, fetchOrders]);

  useEffect(() => {
    if (activeTab !== 'orders') return;
    const interval = window.setInterval(() => void fetchOrders(true), 10000);
    return () => window.clearInterval(interval);
  }, [activeTab, fetchOrders]);

  const day = dashboard?.shiftTotals?.DAY ?? {};
  const night = dashboard?.shiftTotals?.NIGHT ?? {};
  const dayRevenue = day.revenue ?? day.totalRevenue ?? 0;
  const nightRevenue = night.revenue ?? night.totalRevenue ?? 0;
  const dayOrders = day.ticketCount ?? day.orderCount ?? 0;
  const nightOrders = night.ticketCount ?? night.orderCount ?? 0;
  const totalOrders = dayOrders + nightOrders;
  const grandTotal = dashboard?.grandTotal ?? dayRevenue + nightRevenue;
  const daySales = dashboard?.salesByProduct?.DAY ?? [];
  const nightSales = dashboard?.salesByProduct?.NIGHT ?? [];
  const auditLogs = dashboard?.auditLogs ?? [];

  const groupedProducts = useMemo(() => {
    const groups = new Map<string, Product[]>();
    for (const product of products) {
      const category = product.category || 'منتجات';
      groups.set(category, [...(groups.get(category) ?? []), product]);
    }
    return Array.from(groups.entries());
  }, [products]);

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'sales', label: t('tabsSales'), icon: <ReceiptText className="h-5 w-5" /> },
    { key: 'orders', label: t('tabsOrders'), icon: <ShoppingBag className="h-5 w-5" /> },
    { key: 'products', label: t('tabsProducts'), icon: <Package className="h-5 w-5" /> },
    { key: 'audit', label: t('tabsAudit'), icon: <ShieldCheck className="h-5 w-5" /> },
    { key: 'stats', label: 'Statistiques', icon: <BarChart3 className="h-5 w-5" /> },
  ];

  const openProductModal = (product?: Product) => {
    setProductModal(product ?? 'new');
    setProductName(product?.name ?? '');
    setProductPrice(product ? String(product.price) : '');
    setProductCategory(product?.category ?? 'Hot coffee');
    setProductAvailable(product?.isAvailable ?? true);
  };

  const saveProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    const price = Number(productPrice);
    if (!productName.trim() || !Number.isFinite(price) || price < 0) {
      setError('اسم المنتج والسعر لازمين');
      return;
    }
    setSavingProduct(true);
    setError(null);
    try {
      const payload = {
        name: productName.trim(),
        price,
        category: productCategory,
        isAvailable: productAvailable,
        coffeeDoses: 0,
        trackStock: false,
        ingredients: [],
      };
      if (productModal === 'new') {
        await api.post('/products', payload);
      } else if (productModal) {
        await api.put(`/products/${productModal._id}`, payload);
      }
      setProductModal(null);
      await fetchAll(true);
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || 'ما نجحش حفظ المنتج');
    } finally {
      setSavingProduct(false);
    }
  };

  const deleteProduct = async (product: Product) => {
    if (!window.confirm(`${t('deleteProduct')} ${product.name} ?`)) return;
    try {
      await api.delete(`/products/${product._id}`);
      await fetchAll(true);
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      setError(axiosErr.response?.data?.error || 'ما نجحش الحذف');
    }
  };

  const SalesCard = ({ title, icon, sales, revenue, orders, tone }: {
    title: string; icon: React.ReactNode; sales: SaleRow[]; revenue: number; orders: number; tone: 'amber' | 'teal';
  }) => (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className={`flex items-center justify-between px-5 py-4 ${tone === 'amber' ? 'bg-amber-50' : 'bg-teal-50'}`}>
        <div className="flex items-center gap-3">
          <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${tone === 'amber' ? 'bg-amber-500 text-white' : 'bg-teal-700 text-white'}`}>{icon}</div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">{title}</h2>
        </div>
        <div className="text-left">
          <div className="text-xs font-bold text-slate-500">{t('total')}</div>
          <div className="font-mono text-xl font-extrabold tabular-nums text-slate-900">{currency(revenue)}</div>
        </div>
      </div>
      <div className="p-5">
        <div className="mb-4 flex gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{orders} {lang === 'ar' ? 'طلبية' : 'tickets'}</span>
        </div>
        {sales.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center text-sm font-bold text-slate-500">
            {t('emptySales')}
          </div>
        ) : (
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            {sales.map((sale) => (
              <div key={sale.name} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50 px-3 py-3 sm:px-4">
                <div className="min-w-0 break-words font-bold text-slate-900">{sale.name}</div>
                <div className="min-w-0 break-words font-mono text-sm font-extrabold tabular-nums text-teal-800">{sale.quantity} × ({currency(sale.total)})</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-col gap-3 px-3 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/logo-velmora.png" alt="Velmora" className="h-11 w-11 shrink-0 rounded-full object-cover" />
            <h1 className="min-w-0 break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">{t('adminTitle')}</h1>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label className="sr-only">{t('date')}</label>
            <div className="relative min-w-0 flex-1 sm:flex-none">
              <Calendar className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-sm font-bold text-slate-800 sm:w-auto" />
            </div>
            <button type="button" onClick={() => void fetchAll(true)} disabled={refreshing} className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700">
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> <span className="hidden sm:inline">{t('refresh')}</span>
            </button>
            <LanguageSwitcher className="[&_button]:!h-10" />
            <button type="button" onClick={logout} className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 text-sm font-bold text-white"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">{t('logout')}</span></button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 overflow-x-hidden px-3 py-4 sm:space-y-6 sm:px-5 sm:py-5 lg:px-8">
        {loading && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> {t('loading')}
          </div>
        )}
        {error && (
          <div role="alert" className="mb-4 flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
            <span>{error}</span>
            <button type="button" onClick={() => void fetchAll()} className="rounded-xl bg-white px-4 py-2 text-xs">عاود جرّب</button>
          </div>
        )}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { title: t('dayRevenue'), value: currency(dayRevenue), icon: <Sun className="h-6 w-6" />, style: 'bg-amber-500 text-white' },
            { title: t('nightRevenue'), value: currency(nightRevenue), icon: <Moon className="h-6 w-6" />, style: 'bg-slate-800 text-white' },
            { title: t('grandTotal'), value: currency(grandTotal), icon: <Wallet className="h-6 w-6" />, style: 'bg-teal-700 text-white' },
            { title: t('ticketCount'), value: String(totalOrders), icon: <ShoppingBag className="h-6 w-6" />, style: 'bg-white text-slate-900 border border-slate-200' },
          ].map((card) => (
            <div key={card.title} className={`min-w-0 rounded-3xl p-4 shadow-sm sm:p-5 ${card.style}`}>
              <div className="flex min-w-0 items-center justify-between gap-2"><span className="min-w-0 break-words text-sm font-bold opacity-80">{card.title}</span>{card.icon}</div>
              <div className="mt-4 break-words font-mono text-xl font-extrabold tabular-nums sm:text-2xl">{card.value}</div>
            </div>
          ))}
        </section>

        <nav aria-label={lang === 'ar' ? 'أقسام لوحة الإدارة' : 'Sections administrateur'} className="flex min-w-0 gap-2 overflow-x-auto rounded-3xl border border-slate-200 bg-white p-2 shadow-sm">
          {tabs.map((tab) => (
            <button key={tab.key} type="button" onClick={() => setActiveTab(tab.key)} aria-current={activeTab === tab.key ? 'page' : undefined} className={`flex min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-3 text-sm font-extrabold sm:px-4 ${activeTab === tab.key ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}>
              {tab.icon}{tab.label}
            </button>
          ))}
        </nav>

        {activeTab === 'sales' && (
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <SalesCard title={t('dayShift')} icon={<Sun className="h-5 w-5" />} sales={daySales} revenue={dayRevenue} orders={dayOrders} tone="amber" />
            <SalesCard title={t('nightShift')} icon={<Moon className="h-5 w-5" />} sales={nightSales} revenue={nightRevenue} orders={nightOrders} tone="teal" />
          </div>
        )}

        {activeTab === 'orders' && (
          <section className="space-y-4">
            <div className="flex min-w-0 flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {([
                  ['ALL', t('orderFilterAll')],
                  ['DAY', t('orderFilterDay')],
                  ['NIGHT', t('orderFilterNight')],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setShiftFilter(value)}
                    className={`h-11 rounded-xl px-4 text-sm font-bold ${shiftFilter === value ? 'bg-teal-700 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex min-h-10 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  {t('live')} · {ordersCount}
                </span>
                <button type="button" onClick={() => void fetchOrders()} disabled={ordersLoading} className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700">
                  <RefreshCw className={`h-4 w-4 ${ordersLoading ? 'animate-spin' : ''}`} />
                  {t('refresh')}
                </button>
              </div>
            </div>

            {ordersError && (
              <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                {ordersError}
              </div>
            )}

            {ordersLoading && orders.length === 0 ? (
              <div className="h-32 animate-pulse rounded-3xl bg-slate-200" />
            ) : orders.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm font-bold text-slate-500">
                {t('noOrders')}
              </div>
            ) : (
              <div className="grid gap-3">
                {orders.map((order) => {
                  const time = new Date(order.createdAt).toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-TN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const isNew = newOrderIds.has(order._id);
                  return (
                    <article
                      key={order._id}
                      className={`rounded-3xl border bg-white p-5 shadow-sm transition-all ${isNew ? 'border-emerald-400 ring-2 ring-emerald-100' : 'border-slate-200'}`}
                    >
                      <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:justify-between">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-sm font-bold text-white">
                            <Clock3 className="h-4 w-4" /> {time}
                          </span>
                          <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${order.shiftType === 'DAY' ? 'bg-amber-100 text-amber-800' : 'bg-slate-800 text-white'}`}>
                            {order.shiftType === 'DAY' ? t('orderFilterDay') : t('orderFilterNight')}
                          </span>
                          {isNew && (
                            <span className="animate-pulse rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white">
                              {t('newOrder')}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 max-w-full text-start sm:text-end">
                          <div className="break-words text-xs font-bold text-slate-500">{order.cashierName}</div>
                          <div className="mt-1 break-words font-mono text-xl font-extrabold tabular-nums text-teal-800">{currency(order.totalAmount)}</div>
                        </div>
                      </div>
                      <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                        {order.items.map((item, index) => (
                          <div key={`${order._id}-${index}`} className="flex flex-wrap items-center justify-between gap-2 py-3">
                            <span className="min-w-0 flex-1 break-words font-bold text-slate-800">{item.quantity}x {item.name}</span>
                            <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-slate-700">
                              {currency(item.unitPrice * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 flex justify-between border-t border-slate-200 pt-3">
                        <span className="text-sm font-bold text-slate-600">{t('total')}</span>
                        <span className="font-mono text-lg font-extrabold tabular-nums text-slate-900">{currency(order.totalAmount)}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'products' && (
          <section className="space-y-5">
            <div className="flex justify-stretch sm:justify-end">
              <button type="button" onClick={() => openProductModal()} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 text-sm font-extrabold text-white shadow-sm sm:w-auto">
                <Plus className="h-5 w-5" /> {t('addProduct')}
              </button>
            </div>
            {groupedProducts.map(([category, items]) => (
              <div key={category}>
                <h2 className="mb-3 font-display text-lg font-extrabold text-slate-900">{translateCategory(category)}</h2>
                <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((product) => (
                    <article key={product._id} className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="break-words font-extrabold text-slate-900">{product.name}</div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xl font-extrabold tabular-nums text-teal-800">{currency(product.price)}</span>
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${product.isAvailable ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{product.isAvailable ? t('available') : t('unavailable')}</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => openProductModal(product)} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700"><Pencil className="h-4 w-4" /> {t('editProduct')}</button>
                        <button type="button" onClick={() => void deleteProduct(product)} aria-label={`${t('deleteProduct')} ${product.name}`} className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 text-red-600"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {activeTab === 'audit' && (
          <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">{t('tabsAudit')}</h2>
            <div className="mt-4 space-y-3">
              {auditLogs.map((log) => {
                const cashier = typeof log.cashierId === 'object' ? log.cashierId.name : 'الكاشير';
                return (
                  <div key={log._id} className="flex min-w-0 flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:gap-3">
                    <div className="mt-1 h-3 w-3 shrink-0 rounded-full bg-teal-600" />
                    <div className="min-w-0 break-words">
                      <div className="break-words text-xs font-bold text-slate-500">{new Date(log.createdAt).toLocaleString('ar-TN')} — {cashier}</div>
                      <div className="mt-1 break-words text-sm font-bold text-slate-800">{log.details}</div>
                    </div>
                  </div>
                );
              })}
              {auditLogs.length === 0 && <div className="rounded-2xl bg-slate-50 py-10 text-center text-sm font-bold text-slate-500">{t('auditEmpty')}</div>}
            </div>
          </section>
        )}

        {activeTab === 'stats' && <AdminStats products={products} />}
      </main>
      {productModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-2 sm:p-4">
          <form onSubmit={saveProduct} className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="min-w-0 break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">{productModal === 'new' ? t('addProduct') : t('editProduct')}</h2>
              <button type="button" onClick={() => setProductModal(null)} aria-label={lang === 'ar' ? 'سكر' : 'Fermer'} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="min-w-0 break-words text-sm font-bold text-slate-700">{lang === 'ar' ? 'اسم المنتج' : 'Nom du produit'}
                <input required value={productName} onChange={(e) => setProductName(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-slate-300 px-3" />
              </label>
              <label className="min-w-0 break-words text-sm font-bold text-slate-700">{lang === 'ar' ? 'السعر' : 'Prix'} ({lang === 'ar' ? 'د.ت' : 'DT'})
                <input required type="number" min="0" step="0.001" value={productPrice} onChange={(e) => setProductPrice(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-slate-300 px-3" />
              </label>
              <label className="min-w-0 break-words text-sm font-bold text-slate-700 sm:col-span-2">{lang === 'ar' ? 'القسم' : 'Catégorie'}
                <select value={productCategory} onChange={(e) => setProductCategory(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-slate-300 px-3">
                  {['Hot coffee','Thé','Boissons','Jus','Mojito','Ice coffee','Ice Drink','Petit Gâteau','Mini petit déjeuner'].map((category) => <option key={category}>{translateCategory(category)}</option>)}
                </select>
              </label>
              <label className="flex min-h-10 items-center gap-2 break-words text-sm font-bold text-slate-700 sm:col-span-2">
                <input type="checkbox" checked={productAvailable} onChange={(e) => setProductAvailable(e.target.checked)} /> {t('available')}
              </label>
            </div>
            <button type="submit" disabled={savingProduct} className="mt-5 flex h-12 w-full items-center justify-center rounded-2xl bg-teal-700 text-sm font-extrabold text-white">
              {savingProduct ? t('loading') : (lang === 'ar' ? 'احفظ' : 'Enregistrer')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
