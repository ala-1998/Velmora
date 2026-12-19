import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { type AuthenticatedRequest, requireAuth, requireAdmin } from '../middleware/auth';
import { AuditLog } from '../models/AuditLog';
import { Ingredient } from '../models/Ingredient';
import { Order } from '../models/Order';
import { Settings } from '../models/Settings';
import { Shift } from '../models/Shift';
import { ShiftStockSnapshot } from '../models/ShiftStockSnapshot';

const router = Router();

router.use(requireAuth);

async function findOpenCashierShift() {
  const openShifts = await Shift.find({ status: 'OPEN' }).populate('cashierId', 'name role');

  for (const shift of openShifts) {
    const owner = shift.cashierId as unknown as { role?: 'ADMIN' | 'CASHIER' } | null;
    if (owner?.role === 'ADMIN') {
      await Shift.updateOne(
        { _id: shift._id, status: 'OPEN' },
        { $set: { status: 'CLOSED', closedAt: new Date() } }
      );
      continue;
    }
    if (owner?.role === 'CASHIER') {
      return shift;
    }
  }

  return null;
}

function shiftOwnerId(shift: { cashierId: unknown }): string {
  const owner = shift.cashierId as unknown as { _id?: unknown } | null;
  return owner && typeof owner === 'object' && owner._id
    ? String(owner._id)
    : String(shift.cashierId);
}

// POST /api/shifts/force-close-open
router.post('/force-close-open', requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const openShifts = await Shift.find({ status: 'OPEN' }).populate('cashierId', 'name role');
    const cashierIds = new Set<string>();

    for (const shift of openShifts) {
      const owner = shift.cashierId as unknown as { role?: 'ADMIN' | 'CASHIER' } | null;
      if (owner?.role === 'CASHIER') {
        cashierIds.add(String(shift._id));
      }
    }

    const now = new Date();
    const result = await Shift.updateMany(
      { status: 'OPEN' },
      { $set: { status: 'CLOSED', closedAt: now } }
    );

    res.json({
      success: true,
      data: {
        closedCount: result.modifiedCount,
        closedCashierShiftCount: cashierIds.size,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la clôture forcée.',
    });
  }
});

// POST /api/shifts/open
router.post('/open', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user!.role === 'ADMIN') {
      res.status(403).json({
        success: false,
        error: 'Les administrateurs ne peuvent pas ouvrir de shift.',
      });
      return;
    }

    const existingOpen = await Shift.findOne({ status: 'OPEN' })
      .populate('cashierId', 'name role')
      .lean();
    if (existingOpen) {
      const owner = existingOpen.cashierId as unknown as {
        _id?: unknown;
        name?: string;
        role?: 'ADMIN' | 'CASHIER';
      } | null;

      if (owner?.role === 'ADMIN') {
        await Shift.updateOne(
          { _id: existingOpen._id, status: 'OPEN' },
          { $set: { status: 'CLOSED', closedAt: new Date() } }
        );
      } else if (owner?.role === 'CASHIER') {
        const ownerId = owner._id ? String(owner._id) : String(existingOpen.cashierId);
        if (ownerId === req.user!._id) {
          res.status(200).json({
            success: true,
            data: {
              shift: {
                _id: existingOpen._id,
                cashierId: existingOpen.cashierId,
                shiftType: existingOpen.shiftType,
                openedAt: existingOpen.openedAt,
                status: existingOpen.status,
                openingCash: existingOpen.openingCash,
                coffeePacksOpened: existingOpen.coffeePacksOpened,
              },
              snapshots: [],
            },
          });
          return;
        }
        res.status(409).json({
          success: false,
          error: `Le shift est ouvert par ${owner?.name || 'un autre comptoiriste'} — clôturez-le avant de continuer.`,
        });
        return;
      }
    }

    const { openingCash, shiftType } = req.body as {
      openingCash?: unknown;
      shiftType?: unknown;
    };

    const cash = Number(openingCash);
    if (!Number.isFinite(cash) || cash < 0) {
      res.status(400).json({ success: false, error: 'Fond de caisse invalide.' });
      return;
    }

    const resolvedShiftType =
      shiftType === 'DAY' || shiftType === 'NIGHT'
        ? shiftType
        : req.user!.shiftType || (new Date().getHours() < 15 ? 'DAY' : 'NIGHT');

    const shift = await Shift.create({
      cashierId: req.user!._id,
      shiftType: resolvedShiftType,
      openedAt: new Date(),
      status: 'OPEN',
      openingCash: cash,
      expectedCash: cash,
      coffeePacksOpened: 0,
    });

    await AuditLog.create({
      shiftId: shift._id,
      cashierId: req.user!._id,
      action: 'SHIFT_OPENED',
      details: `Ouverture shift ${resolvedShiftType} · Caisse ${cash.toFixed(3)} DT`,
      amountImpact: 0,
    });

    res.status(201).json({
      success: true,
      data: {
        shift: {
          _id: shift._id,
          cashierId: shift.cashierId,
          shiftType: shift.shiftType,
          openedAt: shift.openedAt,
          status: shift.status,
          openingCash: shift.openingCash,
          coffeePacksOpened: shift.coffeePacksOpened,
        },
        snapshots: [],
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de l’ouverture du shift.',
    });
  }
});

// POST /api/shifts/close
router.post('/close', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const active = await findOpenCashierShift();
    if (!active) {
      res.status(404).json({ success: false, error: 'Aucun shift ouvert à clôturer.' });
      return;
    }

    if (req.user!.role !== 'ADMIN' && shiftOwnerId(active) !== req.user!._id) {
      res.status(403).json({
        success: false,
        error: 'Seul le titulaire du shift ou l’administrateur peut clôturer ce shift.',
      });
      return;
    }

    const { declaredCash } = req.body as {
      declaredCash?: unknown;
    };

    const cashVal = Number(declaredCash);
    if (!Number.isFinite(cashVal) || cashVal < 0) {
      res.status(400).json({ success: false, error: 'Montant déclaré invalide.' });
      return;
    }
    const orders = await Order.find({ shiftId: active._id });
    const ordersTotal = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const expectedCash = active.openingCash + ordersTotal;
    const cashDifference = cashVal - expectedCash;

    active.expectedCash = expectedCash;
    active.declaredCash = cashVal;
    active.cashDifference = cashDifference;
    active.status = 'CLOSED';
    active.closedAt = new Date();
    await active.save();

    await AuditLog.create({
      shiftId: active._id,
      cashierId: req.user!._id,
      action: 'SHIFT_CLOSED',
      details: `Clôture shift ${active.shiftType} · Caisse déclarée: ${cashVal.toFixed(3)} DT`,
      amountImpact: cashDifference,
    });

    res.json({
      success: true,
      data: {
        shift: active,
        report: { openingCash: active.openingCash, expectedCash, declaredCash: cashVal, cashDifference },
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la clôture du shift.',
    });
  }
});

// POST /api/shifts/coffee-pack
router.post('/coffee-pack', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const active = await findOpenCashierShift();
    if (!active) {
      res.status(404).json({ success: false, error: 'Aucun shift ouvert.' });
      return;
    }

    if (req.user!.role !== 'ADMIN' && shiftOwnerId(active) !== req.user!._id) {
      res.status(403).json({ success: false, error: 'Ce shift appartient à un autre comptoiriste.' });
      return;
    }

    const rawCount = Number(req.body?.count ?? 1);
    const count = Number.isInteger(rawCount) && rawCount >= 1 && rawCount <= 20 ? rawCount : 1;

    active.coffeePacksOpened += count;
    await active.save();

    const coffeeIng = await Ingredient.findOne({ name: /café/i, unit: 'KG', isActive: true });
    let snapshot = null;

    if (coffeeIng) {
      coffeeIng.currentStock += count;
      await coffeeIng.save();

      snapshot = await ShiftStockSnapshot.findOneAndUpdate(
        { shiftId: active._id, ingredientId: coffeeIng._id },
        { $inc: { openingCount: count, expectedClosing: count } },
        { new: true, upsert: true }
      );
    }

    await AuditLog.create({
      shiftId: active._id,
      cashierId: req.user!._id,
      action: 'COFFEE_PACK_OPENED',
      details: `Bakou café ouvert (+${count} kg) · Total shift: ${active.coffeePacksOpened}`,
      amountImpact: coffeeIng ? coffeeIng.pricePerUnit * count : 0,
    });

    res.json({
      success: true,
      data: {
        coffeePacksOpened: active.coffeePacksOpened,
        snapshot,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de l’ouverture du bakou café.',
    });
  }
});

// POST /api/shifts/restock
router.post('/restock', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const active = await findOpenCashierShift();
    if (!active) {
      res.status(404).json({ success: false, error: 'Aucun shift ouvert.' });
      return;
    }

    if (req.user!.role !== 'ADMIN' && shiftOwnerId(active) !== req.user!._id) {
      res.status(403).json({ success: false, error: 'Ce shift appartient à un autre comptoiriste.' });
      return;
    }

    const { ingredientId, quantity } = req.body as { ingredientId?: unknown; quantity?: unknown };
    const qty = Number(quantity);

    if (
      typeof ingredientId !== 'string' ||
      !mongoose.isValidObjectId(ingredientId) ||
      !Number.isFinite(qty) ||
      qty <= 0
    ) {
      res.status(400).json({ success: false, error: 'Ingrédient ou quantité invalide.' });
      return;
    }

    const ingredient = await Ingredient.findById(ingredientId);
    if (!ingredient) {
      res.status(404).json({ success: false, error: 'Ingrédient introuvable.' });
      return;
    }

    ingredient.currentStock += qty;
    await ingredient.save();

    const snapshot = await ShiftStockSnapshot.findOneAndUpdate(
      { shiftId: active._id, ingredientId: ingredient._id },
      { $inc: { openingCount: qty, expectedClosing: qty } },
      { new: true, upsert: true }
    );

    await AuditLog.create({
      shiftId: active._id,
      cashierId: req.user!._id,
      action: 'INGREDIENT_RESTOCK',
      details: `Réapprovisionnement ${ingredient.name}: +${qty} ${ingredient.unit}`,
      amountImpact: qty * ingredient.pricePerUnit,
    });

    res.json({
      success: true,
      data: {
        ingredient,
        snapshot,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors du réapprovisionnement.',
    });
  }
});

// GET /api/shifts/active
router.get('/active', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user!.role === 'ADMIN') {
      res.json({ success: true, data: { shift: null } });
      return;
    }

    const filter: Record<string, unknown> = {
      status: 'OPEN',
      cashierId: req.user!._id,
    };

    const active = await Shift.findOne(filter)
      .populate('cashierId', 'name role shiftType')
      .lean();

    if (!active) {
      res.json({ success: true, data: null });
      return;
    }

    const snapshots = await ShiftStockSnapshot.find({ shiftId: active._id })
      .populate('ingredientId', 'name unit')
      .lean();

    res.json({
      success: true,
      data: {
        shift: {
          _id: active._id,
          cashierId: active.cashierId,
          shiftType: active.shiftType,
          openedAt: active.openedAt,
          status: active.status,
          openingCash: active.openingCash,
          coffeePacksOpened: active.coffeePacksOpened,
        },
        snapshots: snapshots.map((s) => ({
          _id: s._id,
          ingredientId: s.ingredientId,
          openingCount: s.openingCount,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la récupération du shift actif.',
    });
  }
});

// GET /api/shifts/last-counts
router.get('/last-counts', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const lastClosed = await Shift.findOne({ status: 'CLOSED' })
      .sort({ closedAt: -1, openedAt: -1 })
      .lean();

    if (!lastClosed) {
      res.json({
        success: true,
        data: {
          openingCash: 0,
          counts: [],
          lastClosedAt: null,
        },
      });
      return;
    }

    const snapshots = await ShiftStockSnapshot.find({ shiftId: lastClosed._id }).lean();

    res.json({
      success: true,
      data: {
        openingCash: lastClosed.declaredCash ?? lastClosed.openingCash ?? 0,
        counts: snapshots.map((s) => ({
          ingredientId: String(s.ingredientId),
          quantity: s.declaredClosing ?? s.expectedClosing ?? 0,
        })),
        lastClosedAt: lastClosed.closedAt || lastClosed.openedAt,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error:
        err instanceof Error
          ? err.message
          : 'Erreur lors de la récupération du dernier comptage.',
    });
  }
});

export default router;
