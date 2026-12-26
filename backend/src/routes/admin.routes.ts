import { Router, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { AuditLog } from '../models/AuditLog';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Shift } from '../models/Shift';
import { Settings } from '../models/Settings';

const router = Router();
router.use(requireAuth, requireAdmin);

type ProductSale = { name: string; quantity: number; total: number };
const TUNIS_TIME_ZONE = 'Africa/Tunis';
const DAY_MS = 24 * 60 * 60 * 1000;

function dateKeyInTunis(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TUNIS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) => parts.find((value) => value.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function validDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function shiftDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function tunisOffsetMinutes(date: Date): number {
  const zone = new Intl.DateTimeFormat('en-US', {
    timeZone: TUNIS_TIME_ZONE,
    timeZoneName: 'shortOffset',
  }).formatToParts(date).find((part) => part.type === 'timeZoneName')?.value || 'GMT';
  const match = /^GMT([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(zone);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] || 0);
  return match[1] === '-' ? -minutes : minutes;
}

function tunisDayStart(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  const utcGuess = Date.UTC(year, month - 1, day);
  return new Date(utcGuess - tunisOffsetMinutes(new Date(utcGuess)) * 60_000);
}

function tunisHour(date: Date): number {
  return Number(new Intl.DateTimeFormat('en-US', {
    timeZone: TUNIS_TIME_ZONE,
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date).find((part) => part.type === 'hour')?.value || 0);
}

// GET /api/admin/orders?date=YYYY-MM-DD&shiftType=DAY|NIGHT
router.get('/orders', async (req: Request, res: Response) => {
  try {
    const rawDate = typeof req.query.date === 'string' ? req.query.date : '';
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : new Date().toISOString().slice(0, 10);
    const rawShiftType = typeof req.query.shiftType === 'string'
      ? req.query.shiftType.toUpperCase()
      : '';
    const shiftType = rawShiftType === 'DAY' || rawShiftType === 'NIGHT'
      ? rawShiftType
      : null;

    const start = new Date(`${dateStr}T00:00:00.000Z`);
    const end = new Date(`${dateStr}T23:59:59.999Z`);
    const shiftFilter: Record<string, unknown> = {
      openedAt: { $gte: start, $lte: end },
    };
    if (shiftType) shiftFilter.shiftType = shiftType;

    const shifts = await Shift.find(shiftFilter)
      .populate('cashierId', 'name role shiftType')
      .lean();
    const shiftMap = new Map(
      shifts.map((shift) => [String(shift._id), shift])
    );

    const orders = await Order.find({
      createdAt: { $gte: start, $lte: end },
      shiftId: { $in: Array.from(shiftMap.keys()) },
    })
      .populate('cashierId', 'name role shiftType')
      .sort({ createdAt: -1 })
      .lean();

    const data = orders.map((order) => {
      const shift = shiftMap.get(String(order.shiftId));
      const populatedCashier = order.cashierId as unknown as {
        _id?: unknown;
        name?: string;
      } | null;
      const shiftCashier = shift?.cashierId as unknown as { name?: string } | null;

      return {
        _id: String(order._id),
        createdAt: order.createdAt,
        totalAmount: order.totalAmount,
        cashierName: populatedCashier?.name || shiftCashier?.name || 'Comptoiriste',
        shiftType: shift?.shiftType || 'DAY',
        items: order.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
      };
    });

    res.json({
      success: true,
      data: {
        orders: data,
        ordersCount: data.length,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors du chargement des commandes.',
    });
  }
});

// GET /api/admin/dashboard?date=YYYY-MM-DD
router.get('/dashboard', async (req: Request, res: Response) => {
  try {
    const rawDate = typeof req.query.date === 'string' ? req.query.date : '';
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : new Date().toISOString().slice(0, 10);
    const start = new Date(`${dateStr}T00:00:00.000Z`);
    const end = new Date(`${dateStr}T23:59:59.999Z`);

    const [shifts, orders, auditLogs] = await Promise.all([
      Shift.find({ openedAt: { $gte: start, $lte: end } })
        .populate('cashierId', 'name role shiftType')
        .sort({ openedAt: 1 })
        .lean(),
      Order.find({ createdAt: { $gte: start, $lte: end } }).sort({ createdAt: 1 }).lean(),
      AuditLog.find({ createdAt: { $gte: start, $lte: end } })
        .populate('cashierId', 'name role')
        .sort({ createdAt: 1 })
        .lean(),
    ]);

    const salesByProduct: { DAY: ProductSale[]; NIGHT: ProductSale[] } = {
      DAY: [],
      NIGHT: [],
    };
    const shiftTotals: {
      DAY: { revenue: number; ticketCount: number; totalRevenue: number; orderCount: number };
      NIGHT: { revenue: number; ticketCount: number; totalRevenue: number; orderCount: number };
    } = {
      DAY: { revenue: 0, ticketCount: 0, totalRevenue: 0, orderCount: 0 },
      NIGHT: { revenue: 0, ticketCount: 0, totalRevenue: 0, orderCount: 0 },
    };

    const shiftIdsByType: { DAY: Set<string>; NIGHT: Set<string> } = {
      DAY: new Set(),
      NIGHT: new Set(),
    };
    for (const shift of shifts) {
      shiftIdsByType[shift.shiftType].add(String(shift._id));
    }

    for (const shiftType of ['DAY', 'NIGHT'] as const) {
      const ids = shiftIdsByType[shiftType];
      const shiftOrders = orders.filter((order) => ids.has(String(order.shiftId)));
      const productMap = new Map<string, { quantity: number; total: number }>();

      for (const order of shiftOrders) {
        for (const item of order.items) {
          const current = productMap.get(item.name) || { quantity: 0, total: 0 };
          current.quantity += item.quantity;
          current.total += item.unitPrice * item.quantity;
          productMap.set(item.name, current);
        }
      }

      salesByProduct[shiftType] = Array.from(productMap.entries())
        .map(([name, sale]) => ({ name, quantity: sale.quantity, total: sale.total }))
        .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
      shiftTotals[shiftType] = {
        revenue: shiftOrders.reduce((sum, order) => sum + order.totalAmount, 0),
        ticketCount: shiftOrders.length,
        totalRevenue: shiftOrders.reduce((sum, order) => sum + order.totalAmount, 0),
        orderCount: shiftOrders.length,
      };
    }

    res.json({
      success: true,
      data: {
        date: dateStr,
        salesByProduct,
        shiftTotals,
        grandTotal: shiftTotals.DAY.revenue + shiftTotals.NIGHT.revenue,
        shifts,
        auditLogs,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors du chargement du tableau de bord.',
    });
  }
});

// GET /api/admin/stats?range=today|7d|30d or from=YYYY-MM-DD&to=YYYY-MM-DD
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const rawShiftType = typeof req.query.shiftType === 'string'
      ? req.query.shiftType.toUpperCase()
      : '';
    if (rawShiftType && rawShiftType !== 'DAY' && rawShiftType !== 'NIGHT') {
      res.status(400).json({ success: false, error: 'Type de shift invalide.' });
      return;
    }

    const customRange = req.query.from !== undefined || req.query.to !== undefined;
    const range = typeof req.query.range === 'string' ? req.query.range : 'today';
    const todayKey = dateKeyInTunis(new Date());
    let fromKey: string;
    let toKey: string;
    if (customRange) {
      if (!validDateKey(req.query.from) || !validDateKey(req.query.to) || req.query.from > req.query.to) {
        res.status(400).json({ success: false, error: 'Période personnalisée invalide.' });
        return;
      }
      fromKey = req.query.from;
      toKey = req.query.to;
    } else {
      if (range !== 'today' && range !== '7d' && range !== '30d') {
        res.status(400).json({ success: false, error: 'Période invalide.' });
        return;
      }
      fromKey = shiftDateKey(todayKey, range === 'today' ? 0 : range === '7d' ? -6 : -29);
      toKey = todayKey;
    }
    const dayCount = Math.round(
      (Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / DAY_MS
    ) + 1;
    if (dayCount > 366) {
      res.status(400).json({ success: false, error: 'La période ne peut pas dépasser 366 jours.' });
      return;
    }

    const productId = typeof req.query.productId === 'string' ? req.query.productId : '';
    if (productId && !mongoose.isValidObjectId(productId)) {
      res.status(400).json({ success: false, error: 'Identifiant produit invalide.' });
      return;
    }

    const start = tunisDayStart(fromKey);
    const end = new Date(tunisDayStart(shiftDateKey(toKey, 1)).getTime() - 1);
    const shiftQuery: Record<string, unknown> = { openedAt: { $gte: start, $lte: end } };
    if (rawShiftType) shiftQuery.shiftType = rawShiftType;
    const shifts = await Shift.find(shiftQuery).lean();
    const shiftIds = shifts.map((shift) => shift._id);
    const allOrders = shiftIds.length === 0
      ? []
      : await Order.find({
          shiftId: { $in: shiftIds },
          createdAt: { $gte: start, $lte: end },
        }).lean();
    const productObjectId = productId ? new mongoose.Types.ObjectId(productId) : null;
    const selectedOrders = productObjectId
      ? allOrders.filter((order) => order.items.some((item) => String(item.productId) === productId))
      : allOrders;
    const shiftById = new Map(shifts.map((shift) => [String(shift._id), shift]));
    const productIds = Array.from(new Set(
      selectedOrders.flatMap((order) =>
        order.items
          .filter((item) => !productObjectId || String(item.productId) === productId)
          .map((item) => String(item.productId))
      )
    ));
    const products = productIds.length > 0
      ? await Product.find({ _id: { $in: productIds } }).select('_id category').lean()
      : [];
    const categoryByProduct = new Map(products.map((product) => [String(product._id), product.category]));
    const selectedItems = (order: typeof selectedOrders[number]) =>
      order.items.filter((item) => !productObjectId || String(item.productId) === productId);
    const orderRevenue = (order: typeof selectedOrders[number]) =>
      productObjectId
        ? selectedItems(order).reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
        : order.totalAmount;
    const orderQuantity = (order: typeof selectedOrders[number]) =>
      selectedItems(order).reduce((sum, item) => sum + item.quantity, 0);

    const dailyMap = new Map<string, { date: string; orders: number; revenue: number; totalItemsSold: number }>();
    const weekdayLabels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const weekDayTotals = weekdayLabels.map((day) => ({ day, orders: 0, revenue: 0 }));
    for (let offset = 0; offset < dayCount; offset += 1) {
      const date = shiftDateKey(fromKey, offset);
      dailyMap.set(date, { date, orders: 0, revenue: 0, totalItemsSold: 0 });
    }

    const hourly = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      orders: 0,
      revenue: 0,
      totalItemsSold: 0,
    }));
    const byShift = {
      DAY: { orders: 0, revenue: 0, totalItemsSold: 0, avgTicket: 0 },
      NIGHT: { orders: 0, revenue: 0, totalItemsSold: 0, avgTicket: 0 },
    };
    const topProductMap = new Map<string, { productId: string; name: string; category: string; quantity: number; revenue: number }>();
    const categoryMap = new Map<string, { category: string; quantity: number; revenue: number }>();
    let totalRevenue = 0;
    let totalItemsSold = 0;
    const timelineHourly = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      quantity: 0,
      revenue: 0,
    }));

    for (const order of selectedOrders) {
      const dateKey = dateKeyInTunis(order.createdAt);
      const hour = tunisHour(order.createdAt);
      const revenue = orderRevenue(order);
      const quantity = orderQuantity(order);
      const daily = dailyMap.get(dateKey);
      if (!daily) continue;
      daily.orders += 1;
      daily.revenue += revenue;
      daily.totalItemsSold += quantity;
      hourly[hour].orders += 1;
      hourly[hour].revenue += revenue;
      hourly[hour].totalItemsSold += quantity;
      timelineHourly[hour].quantity += quantity;
      timelineHourly[hour].revenue += revenue;
      totalRevenue += revenue;
      totalItemsSold += quantity;

      const weekday = (new Date(`${dateKey}T12:00:00.000Z`).getUTCDay() + 6) % 7;
      weekDayTotals[weekday].orders += 1;
      weekDayTotals[weekday].revenue += revenue;
      const shiftType = shiftById.get(String(order.shiftId))?.shiftType;
      if (shiftType === 'DAY' || shiftType === 'NIGHT') {
        byShift[shiftType].orders += 1;
        byShift[shiftType].revenue += revenue;
        byShift[shiftType].totalItemsSold += quantity;
      }

      for (const item of selectedItems(order)) {
        const key = String(item.productId);
        const itemRevenue = item.unitPrice * item.quantity;
        const product = topProductMap.get(key) || {
          productId: key,
          name: item.name,
          category: categoryByProduct.get(key) || 'Autre',
          quantity: 0,
          revenue: 0,
        };
        product.quantity += item.quantity;
        product.revenue += itemRevenue;
        topProductMap.set(key, product);
        const category = product.category;
        const categorySale = categoryMap.get(category) || { category, quantity: 0, revenue: 0 };
        categorySale.quantity += item.quantity;
        categorySale.revenue += itemRevenue;
        categoryMap.set(category, categorySale);
      }
    }
    for (const shiftType of ['DAY', 'NIGHT'] as const) {
      byShift[shiftType].avgTicket = byShift[shiftType].orders
        ? byShift[shiftType].revenue / byShift[shiftType].orders
        : 0;
    }

    const daily = Array.from(dailyMap.values());
    const peakHour = hourly.reduce((best, item) => item.orders > best.orders ? item : best, hourly[0]);
    const peakDay = daily.reduce((best, item) => item.revenue > best.revenue ? item : best, daily[0]);
    const productTimeline = productObjectId
      ? {
          hourly: timelineHourly,
          daily: daily.map(({ date, totalItemsSold, revenue }) => ({ date, quantity: totalItemsSold, revenue })),
          byShift: {
            DAY: { quantity: byShift.DAY.totalItemsSold, revenue: byShift.DAY.revenue },
            NIGHT: { quantity: byShift.NIGHT.totalItemsSold, revenue: byShift.NIGHT.revenue },
          },
        }
      : null;

    const auditLogs = shiftIds.length === 0
      ? []
      : await AuditLog.find({ shiftId: { $in: shiftIds }, createdAt: { $gte: start, $lte: end } }).lean();
    const cartRemovalsByHour = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
    const cartRemovalsByShift = { DAY: 0, NIGHT: 0 };
    let voidCount = 0;
    let voidAmount = 0;
    for (const log of auditLogs) {
      if (log.action === 'ITEM_REMOVED_FROM_CART' || log.action === 'CART_CLEARED') {
        cartRemovalsByHour[tunisHour(log.createdAt)].count += 1;
        const shiftType = shiftById.get(String(log.shiftId))?.shiftType;
        if (shiftType === 'DAY' || shiftType === 'NIGHT') cartRemovalsByShift[shiftType] += 1;
      }
      if (log.action === 'ORDER_VOID_ATTEMPT') {
        voidCount += 1;
        voidAmount += Math.abs(log.amountImpact);
      }
    }

    const cashDifferenceByDay = new Map<string, number>();
    const coffeeGapByDay = new Map<string, { date: string; soldDoses: number; theoreticalDoses: number }>();
    const coffeeYield = (await Settings.findOne().select('coffeeYieldPerKg').lean())?.coffeeYieldPerKg || 115;
    for (const shift of shifts) {
      const dateKey = dateKeyInTunis(shift.openedAt);
      cashDifferenceByDay.set(
        dateKey,
        (cashDifferenceByDay.get(dateKey) || 0) + (shift.cashDifference || 0)
      );
      const current = coffeeGapByDay.get(dateKey) || { date: dateKey, soldDoses: 0, theoreticalDoses: 0 };
      current.theoreticalDoses += shift.coffeePacksOpened * coffeeYield;
      coffeeGapByDay.set(dateKey, current);
    }
    for (const order of allOrders) {
      const dateKey = dateKeyInTunis(order.createdAt);
      const current = coffeeGapByDay.get(dateKey);
      if (current) {
        current.soldDoses += order.items.reduce((sum, item) => sum + item.quantity * item.coffeeDoses, 0);
      }
    }
    const cashDifferences = shifts.reduce((sum, shift) => sum + (shift.cashDifference || 0), 0);

    res.json({
      success: true,
      data: {
        range: { from: fromKey, to: toKey, shiftType: rawShiftType || 'ALL', productId: productId || null },
        kpis: {
          totalOrders: selectedOrders.length,
          totalRevenue,
          totalItemsSold,
          avgTicket: selectedOrders.length ? totalRevenue / selectedOrders.length : 0,
          peakHour: peakHour.orders ? { hour: peakHour.hour, orders: peakHour.orders, revenue: peakHour.revenue } : null,
          peakDay: peakDay.orders ? { date: peakDay.date, orders: peakDay.orders, revenue: peakDay.revenue } : null,
        },
        hourly,
        daily,
        weekDayTotals,
        topProducts: Array.from(topProductMap.values())
          .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
          .slice(0, 15),
        byCategory: Array.from(categoryMap.values()).sort((a, b) => b.revenue - a.revenue),
        byShift,
        productTimeline,
        antiTheft: {
          cartRemovalsByHour,
          cartRemovalsByShift,
          voidAttempts: { count: voidCount, totalAmount: voidAmount },
          cashDifferenceTotal: cashDifferences,
          cashDifferenceByDay: Array.from(cashDifferenceByDay, ([date, difference]) => ({ date, difference })),
          coffeeGapByDay: Array.from(coffeeGapByDay.values()).map((day) => ({
            ...day,
            gap: day.soldDoses - day.theoreticalDoses,
          })),
        },
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors du chargement des statistiques.',
    });
  }
});

export default router;
