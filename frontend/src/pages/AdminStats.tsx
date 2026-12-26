import React, { useEffect, useState } from 'react';
import { AlertTriangle, BarChart3, Clock3, Coffee, Loader2, TrendingUp } from 'lucide-react';
import type { ApiResponse, Product } from '../types';
import { api } from '../lib/api';

type Range = 'today' | '7d' | '30d' | 'custom';
type ShiftFilter = 'ALL' | 'DAY' | 'NIGHT';
interface HourPoint { hour: number; orders?: number; quantity?: number; revenue: number; totalItemsSold?: number; count?: number }
interface DayPoint { date: string; orders?: number; quantity?: number; revenue?: number; totalItemsSold?: number; difference?: number; soldDoses?: number; theoreticalDoses?: number; gap?: number }
interface ShiftSummary { orders: number; revenue: number; totalItemsSold: number; avgTicket: number }
interface AdminStatsData {
  kpis: {
    totalOrders: number;
    totalRevenue: number;
    totalItemsSold: number;
    avgTicket: number;
    peakHour: { hour: number; orders: number; revenue: number } | null;
    peakDay: { date: string; orders: number; revenue: number } | null;
  };
  hourly: HourPoint[];
  daily: DayPoint[];
  weekDayTotals: { day: string; orders: number; revenue: number }[];
  topProducts: { productId: string; name: string; category: string; quantity: number; revenue: number }[];
  byCategory: { category: string; quantity: number; revenue: number }[];
  byShift: { DAY: ShiftSummary; NIGHT: ShiftSummary };
  productTimeline: {
    hourly: HourPoint[];
    daily: DayPoint[];
    byShift: { DAY: { quantity: number; revenue: number }; NIGHT: { quantity: number; revenue: number } };
  } | null;
  antiTheft: {
    cartRemovalsByHour: { hour: number; count: number }[];
    cartRemovalsByShift: { DAY: number; NIGHT: number };
    voidAttempts: { count: number; totalAmount: number };
    cashDifferenceTotal: number;
    cashDifferenceByDay: DayPoint[];
    coffeeGapByDay: DayPoint[];
  };
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function money(value: number): string {
  return `${value.toFixed(3)} DT`;
}

function BarChart({ points, valueFor, labelFor, tone = 'green' }: {
  points: { label: string; value: number; caption: string }[];
  valueFor?: (value: number) => string;
  labelFor?: string;
  tone?: 'green' | 'teal' | 'amber';
}) {
  const max = Math.max(...points.map((point) => point.value), 1);
  const color = tone === 'amber'
    ? 'from-amber-300 to-amber-600'
    : tone === 'teal'
      ? 'from-teal-300 to-teal-700'
      : 'from-emerald-300 to-green-700';
  return (
    <div>
      {labelFor && <div className="mb-3 text-xs font-semibold text-slate-500">{labelFor}</div>}
      <div className="w-full min-w-0 overflow-x-auto">
        <div className={`flex h-40 items-end gap-1 border-b border-slate-200 px-1 pb-1 sm:gap-2 ${points.length > 12 ? 'min-w-[560px]' : 'min-w-0'}`}>
          {points.map((point) => (
            <div key={point.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${point.label}: ${point.caption}`}>
              <span className="whitespace-nowrap text-[9px] font-bold text-slate-500 sm:text-[10px]">{point.value ? (valueFor ? valueFor(point.value) : point.value) : ''}</span>
              <div
                className={`w-full rounded-t-md bg-gradient-to-t ${color}`}
                style={{ height: `${point.value ? Math.max(5, (point.value / max) * 100) : 2}%` }}
              />
              <span className="whitespace-nowrap text-[9px] font-bold text-slate-600 sm:text-[10px]">{point.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon }: { title: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex min-w-0 items-center justify-between gap-2 text-xs font-bold text-slate-500">
        {title}<span className="text-teal-700">{icon}</span>
      </div>
      <div className="mt-3 break-words font-mono text-xl font-extrabold tabular-nums text-slate-900 sm:text-2xl">{value}</div>
    </div>
  );
}

export const AdminStats: React.FC<{ products: Product[] }> = ({ products }) => {
  const [range, setRange] = useState<Range>('30d');
  const [shiftType, setShiftType] = useState<ShiftFilter>('ALL');
  const [productId, setProductId] = useState('');
  const [from, setFrom] = useState(() => localDateKey(new Date()));
  const [to, setTo] = useState(() => localDateKey(new Date()));
  const [stats, setStats] = useState<AdminStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (range === 'custom' && (!from || !to || from > to)) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (range === 'custom') {
      params.set('from', from);
      params.set('to', to);
    } else {
      params.set('range', range);
    }
    if (shiftType !== 'ALL') params.set('shiftType', shiftType);
    if (productId) params.set('productId', productId);
    setLoading(true);
    setError(null);
    api.get<ApiResponse<AdminStatsData>>(`/admin/stats?${params.toString()}`)
      .then((response) => {
        if (!cancelled) {
          if (!response.data.success || !response.data.data) throw new Error(response.data.error || 'Impossible de charger les statistiques.');
          setStats(response.data.data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Erreur lors du chargement des statistiques.';
          setError(message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [range, shiftType, productId, from, to]);

  const kpis = stats?.kpis;
  const shiftNames = { DAY: 'Nhar', NIGHT: 'Lil' } as const;
  return (
    <section className="min-w-0 space-y-4 overflow-x-hidden">
      <div className="grid min-w-0 grid-cols-1 gap-3 rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2 sm:p-4 lg:grid-cols-4">
        <label className="text-xs font-bold text-slate-500">
          Période
          <select value={range} onChange={(event) => setRange(event.target.value as Range)} className="mt-2 h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 sm:w-auto">
            <option value="today">Aujourd'hui</option>
            <option value="7d">7 jours</option>
            <option value="30d">30 jours</option>
            <option value="custom">Personnalisée</option>
          </select>
        </label>
        <label className="text-xs font-bold text-slate-500">
          Comptoir
          <select value={shiftType} onChange={(event) => setShiftType(event.target.value as ShiftFilter)} className="mt-2 h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 sm:w-auto">
            <option value="ALL">Tous</option>
            <option value="DAY">Nhar</option>
            <option value="NIGHT">Lil</option>
          </select>
        </label>
        <label className="min-w-0 break-words text-xs font-bold text-slate-500 lg:col-span-2">
          Produit
          <select value={productId} onChange={(event) => setProductId(event.target.value)} className="mt-2 h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 sm:w-auto">
            <option value="">Tous les produits</option>
            {products.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}
          </select>
        </label>
        {range === 'custom' && (
          <>
            <label className="min-w-0 text-xs font-bold text-slate-500">Du
              <input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} className="mt-2 h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 sm:w-auto" />
            </label>
            <label className="min-w-0 text-xs font-bold text-slate-500">Au
              <input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} className="mt-2 h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 sm:w-auto" />
            </label>
          </>
        )}
      </div>

      {error && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</div>}
      {loading && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Chargement des statistiques…
        </div>
      )}
      {stats && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Chiffre d'affaires" value={money(kpis?.totalRevenue || 0)} icon={<TrendingUp className="h-4 w-4" />} />
            <StatCard title="Commandes" value={String(kpis?.totalOrders || 0)} icon={<BarChart3 className="h-4 w-4" />} />
            <StatCard title="Articles vendus" value={String(kpis?.totalItemsSold || 0)} icon={<Coffee className="h-4 w-4" />} />
            <StatCard title="Ticket moyen" value={money(kpis?.avgTicket || 0)} icon={<Clock3 className="h-4 w-4" />} />
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-4 break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">Ventes par jour · Lun–Dim</h2>
              <BarChart
                points={(stats.weekDayTotals || []).map((item) => ({
                  label: item.day,
                  value: item.revenue,
                  caption: `${money(item.revenue)} · ${item.orders} commandes`,
                }))}
                valueFor={(value) => value.toFixed(0)}
              />
              <p className="mt-3 text-xs font-semibold text-slate-500">
                Jour de pointe : {kpis?.peakDay ? `${kpis.peakDay.date} · ${money(kpis.peakDay.revenue)}` : '—'}
              </p>
            </section>
            <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-4 break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">Activité sur 24 heures</h2>
              <BarChart
                points={(stats.hourly || []).map((item) => ({
                  label: `${String(item.hour).padStart(2, '0')}h`,
                  value: item.orders || 0,
                  caption: `${item.orders || 0} commandes · ${money(item.revenue)}`,
                }))}
                tone="teal"
              />
              <p className="mt-3 text-xs font-semibold text-slate-500">
                Heure de pointe : {kpis?.peakHour ? `${String(kpis.peakHour.hour).padStart(2, '0')}:00 · ${kpis.peakHour.orders} commandes` : '—'}
              </p>
            </section>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-3 break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">Meilleurs produits</h2>
              <div className="space-y-2">
                {stats.topProducts.slice(0, 15).map((product, index) => (
                  <div key={product.productId} className="flex min-w-0 flex-col gap-1 rounded-xl bg-slate-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <div className="min-w-0 break-words"><span className="me-2 text-xs font-bold text-teal-700">{index + 1}.</span><span className="break-words font-bold text-slate-800">{product.name}</span><div className="break-words text-xs text-slate-500">{product.category} · {product.quantity} vendus</div></div>
                    <span className="break-words font-mono text-sm font-extrabold text-slate-900">{money(product.revenue)}</span>
                  </div>
                ))}
                {stats.topProducts.length === 0 && <p className="py-8 text-center text-sm font-semibold text-slate-500">Aucune vente sur cette période.</p>}
              </div>
            </section>
            <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-3 break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">Comparaison des comptoirs</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {(['DAY', 'NIGHT'] as const).map((type) => {
                  const shift = stats.byShift[type];
                  return (
                    <article key={type} className={`min-w-0 rounded-2xl p-4 ${type === 'DAY' ? 'bg-amber-50' : 'bg-slate-100'}`}>
                      <h3 className="break-words font-extrabold text-slate-900">Comptoir {shiftNames[type]}</h3>
                      <p className="mt-3 break-words font-mono text-xl font-extrabold text-teal-800">{money(shift.revenue)}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-600">{shift.orders} commandes · {shift.totalItemsSold} articles</p>
                      <p className="mt-1 text-xs font-semibold text-slate-600">Ticket moyen : {money(shift.avgTicket)}</p>
                    </article>
                  );
                })}
              </div>
              <h3 className="mb-2 mt-5 text-sm font-extrabold text-slate-800">Répartition par catégorie</h3>
              <div className="space-y-2">
                {stats.byCategory.slice(0, 6).map((category) => (
                  <div key={category.category} className="flex min-w-0 flex-wrap justify-between gap-2 text-sm"><span className="min-w-0 break-words font-semibold text-slate-700">{category.category} · {category.quantity}</span><span className="shrink-0 font-mono font-bold text-slate-800">{money(category.revenue)}</span></div>
                ))}
              </div>
            </section>
          </div>

          {stats.productTimeline && (
            <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-4 break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">Évolution du produit sélectionné</h2>
              <BarChart points={stats.productTimeline.hourly.map((point) => ({
                label: `${String(point.hour).padStart(2, '0')}h`,
                value: point.quantity || 0,
                caption: `${point.quantity || 0} vendus · ${money(point.revenue)}`,
              }))} tone="amber" />
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {(['DAY', 'NIGHT'] as const).map((type) => (
                  <div key={type} className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
                    Comptoir {shiftNames[type]} : {stats.productTimeline?.byShift[type].quantity || 0} vendus · {money(stats.productTimeline?.byShift[type].revenue || 0)}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="min-w-0 rounded-3xl border border-amber-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h2 className="break-words font-display text-lg font-extrabold text-slate-900 sm:text-xl lg:text-2xl">Indicateurs anti-vol</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="min-w-0 rounded-2xl bg-amber-50 p-4"><div className="break-words text-xs font-bold text-slate-500">Écarts de caisse cumulés</div><div className="mt-2 break-words font-mono text-lg font-extrabold text-slate-900">{money(stats.antiTheft.cashDifferenceTotal)}</div></div>
              <div className="min-w-0 rounded-2xl bg-amber-50 p-4"><div className="break-words text-xs font-bold text-slate-500">Tentatives d'annulation</div><div className="mt-2 break-words font-mono text-lg font-extrabold text-slate-900">{stats.antiTheft.voidAttempts.count}</div><div className="break-words text-xs text-slate-600">{money(stats.antiTheft.voidAttempts.totalAmount)} concernés</div></div>
              <div className="min-w-0 rounded-2xl bg-amber-50 p-4"><div className="break-words text-xs font-bold text-slate-500">Retraits panier · Nhar</div><div className="mt-2 break-words font-mono text-lg font-extrabold text-slate-900">{stats.antiTheft.cartRemovalsByShift.DAY}</div></div>
              <div className="min-w-0 rounded-2xl bg-amber-50 p-4"><div className="break-words text-xs font-bold text-slate-500">Retraits panier · Lil</div><div className="mt-2 break-words font-mono text-lg font-extrabold text-slate-900">{stats.antiTheft.cartRemovalsByShift.NIGHT}</div></div>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div>
                <h3 className="mb-3 text-sm font-extrabold text-slate-800">Retraits / paniers vidés par heure</h3>
                <BarChart points={stats.antiTheft.cartRemovalsByHour.map((point) => ({
                  label: `${String(point.hour).padStart(2, '0')}h`,
                  value: point.count,
                  caption: `${point.count} événements`,
                }))} tone="amber" />
              </div>
              <div>
                <h3 className="mb-3 text-sm font-extrabold text-slate-800">Écart café par jour</h3>
                <div className="max-h-44 space-y-2 overflow-y-auto">
                  {stats.antiTheft.coffeeGapByDay.slice(-14).map((day) => (
                    <div key={day.date} className="flex flex-col justify-between gap-1 border-b border-slate-100 pb-2 text-xs sm:flex-row sm:gap-3">
                      <span className="font-semibold text-slate-600">{day.date}</span>
                      <span className="break-words font-mono font-bold text-slate-800">{day.soldDoses} doses vendues / {day.theoreticalDoses} théoriques · écart {(day.gap || 0).toFixed(1)}</span>
                    </div>
                  ))}
                  {stats.antiTheft.coffeeGapByDay.length === 0 && <p className="text-sm text-slate-500">Aucune donnée café.</p>}
                </div>
              </div>
            </div>
            <h3 className="mb-2 mt-4 text-sm font-extrabold text-slate-800">Écart de caisse par jour</h3>
            <div className="flex min-w-0 gap-2 overflow-x-auto pb-2">
              {stats.antiTheft.cashDifferenceByDay.slice(-14).map((day) => (
                <div key={day.date} className="min-w-24 rounded-xl bg-slate-50 p-3 text-center">
                  <div className="text-[10px] font-semibold text-slate-500">{day.date.slice(5)}</div>
                  <div className={`mt-1 font-mono text-xs font-extrabold ${(day.difference || 0) < 0 ? 'text-red-700' : 'text-slate-800'}`}>{money(day.difference || 0)}</div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </section>
  );
};
