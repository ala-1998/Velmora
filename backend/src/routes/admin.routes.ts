import { Router, type Request, type Response } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { AuditLog } from '../models/AuditLog';
import { Order } from '../models/Order';
import { Shift } from '../models/Shift';

const router = Router();
router.use(requireAuth, requireAdmin);

type ProductSale = { name: string; quantity: number; total: number };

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

export default router;
