import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { AuditLog } from '../models/AuditLog';
import { Ingredient } from '../models/Ingredient';
import { Order, type IOrderItem } from '../models/Order';
import { Product } from '../models/Product';
import { Shift } from '../models/Shift';
import { ShiftStockSnapshot } from '../models/ShiftStockSnapshot';

const router = Router();

router.use(requireAuth);

// POST /api/orders
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user!.role === 'ADMIN') {
      res.status(403).json({
        success: false,
        error: 'Les administrateurs ne peuvent pas enregistrer une commande de caisse.',
      });
      return;
    }

    const active = await Shift.findOne({
      status: 'OPEN',
      cashierId: req.user!._id,
    });
    if (!active) {
      res.status(400).json({
        success: false,
        error: 'Aucun shift ouvert. Ouvrez un shift avant d’enregistrer une commande.',
      });
      return;
    }

    const { items } = req.body as {
      items?: { productId?: unknown; quantity?: unknown }[];
    };

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, error: 'Le panier est vide.' });
      return;
    }

    const orderItems: IOrderItem[] = [];
    let totalAmount = 0;

    for (const rawItem of items) {
      if (
        !rawItem ||
        typeof rawItem.productId !== 'string' ||
        !mongoose.isValidObjectId(rawItem.productId)
      ) {
        res.status(400).json({ success: false, error: 'Identifiant produit invalide.' });
        return;
      }
      const qty = Number(rawItem.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
        res.status(400).json({ success: false, error: 'Quantité produit invalide.' });
        return;
      }

      const product = await Product.findById(rawItem.productId);
      if (!product || !product.isAvailable) {
        res.status(404).json({ success: false, error: 'Produit introuvable ou indisponible.' });
        return;
      }

      const ingredientsConsumed = product.trackStock
        ? product.ingredients.map((ing) => ({
            ingredientId: ing.ingredientId,
            quantity: ing.quantity * qty,
          }))
        : [];

      orderItems.push({
        productId: product._id as mongoose.Types.ObjectId,
        name: product.name,
        quantity: qty,
        unitPrice: product.price,
        coffeeDoses: product.coffeeDoses,
        ingredientsConsumed,
      });

      totalAmount += product.price * qty;
    }

    const order = await Order.create({
      shiftId: active._id,
      cashierId: req.user!._id,
      items: orderItems,
      totalAmount,
      createdAt: new Date(),
    });

    active.expectedCash += totalAmount;
    await active.save();

    for (const item of orderItems) {
      for (const consumed of item.ingredientsConsumed) {
        await ShiftStockSnapshot.findOneAndUpdate(
          { shiftId: active._id, ingredientId: consumed.ingredientId },
          { $inc: { expectedClosing: -consumed.quantity } }
        );
        await Ingredient.findByIdAndUpdate(consumed.ingredientId, {
          $inc: { currentStock: -consumed.quantity },
        });
      }
    }

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la création de la commande.',
    });
  }
});

// GET /api/orders/:shiftId
router.get('/:shiftId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { shiftId } = req.params;
    if (!mongoose.isValidObjectId(shiftId)) {
      res.status(400).json({ success: false, error: 'Identifiant shift invalide.' });
      return;
    }

    const shift = await Shift.findById(shiftId).lean();
    if (!shift) {
      res.status(404).json({ success: false, error: 'Shift introuvable.' });
      return;
    }

    if (req.user!.role !== 'ADMIN' && String(shift.cashierId) !== req.user!._id) {
      res.status(403).json({ success: false, error: 'Accès non autorisé aux tickets de ce shift.' });
      return;
    }

    const orders = await Order.find({ shiftId }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la récupération des commandes.',
    });
  }
});

// DELETE /api/orders/:id (2-minute anti-theft lock)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, error: 'Identifiant commande invalide.' });
      return;
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ success: false, error: 'Commande introuvable.' });
      return;
    }

    const elapsedMs = Date.now() - order.createdAt.getTime();
    if (req.user!.role !== 'ADMIN' || elapsedMs > 120_000) {
      await AuditLog.create({
        shiftId: order.shiftId,
        cashierId: req.user!._id,
        action: 'ORDER_VOID_ATTEMPT',
        details: `Tentative d'annulation bloquée (${Math.round(elapsedMs / 1000)}s)`,
        amountImpact: order.totalAmount,
      });

      res.status(403).json({
        success: false,
        error: 'Délai de 2 minutes dépassé : commande verrouillée.',
      });
      return;
    }

    const shift = await Shift.findById(order.shiftId);
    if (shift && shift.status === 'OPEN') {
      shift.expectedCash = Math.max(0, shift.expectedCash - order.totalAmount);
      await shift.save();

      for (const item of order.items) {
        for (const consumed of item.ingredientsConsumed) {
          await ShiftStockSnapshot.findOneAndUpdate(
            { shiftId: shift._id, ingredientId: consumed.ingredientId },
            { $inc: { expectedClosing: consumed.quantity } }
          );
          await Ingredient.findByIdAndUpdate(consumed.ingredientId, {
            $inc: { currentStock: consumed.quantity },
          });
        }
      }
    }

    await Order.findByIdAndDelete(order._id);
    await AuditLog.create({
      shiftId: order.shiftId,
      cashierId: req.user!._id,
      action: 'ORDER_VOID_ATTEMPT',
      details: `Ticket annulé par administrateur dans les 2 min (-${order.totalAmount.toFixed(3)} DT)`,
      amountImpact: -order.totalAmount,
    });

    res.json({ success: true, data: { deletedId: req.params.id } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la tentative d’annulation.',
    });
  }
});

export default router;
