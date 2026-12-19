import { Router, type Response } from 'express';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { AuditLog, type AuditAction } from '../models/AuditLog';
import { Shift } from '../models/Shift';

const router = Router();

const ALLOWED_ACTIONS: Set<AuditAction> = new Set([
  'SHIFT_OPENED',
  'SHIFT_CLOSED',
  'ITEM_REMOVED_FROM_CART',
  'CART_CLEARED',
  'COFFEE_PACK_OPENED',
  'INGREDIENT_RESTOCK',
  'ORDER_VOID_ATTEMPT',
]);

router.use(requireAuth);

// POST /api/audit (appelé silencieusement par le front)
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { action, details, amountImpact } = req.body as {
      action?: unknown;
      details?: unknown;
      amountImpact?: unknown;
    };

    if (typeof action !== 'string' || !ALLOWED_ACTIONS.has(action as AuditAction)) {
      res.status(400).json({ success: false, error: 'Action d’audit invalide.' });
      return;
    }

    const activeShift =
      req.user!.role === 'ADMIN'
        ? null
        : await Shift.findOne({ status: 'OPEN', cashierId: req.user!._id }).select('_id').lean();
    const impact = Number(amountImpact);

    const log = await AuditLog.create({
      shiftId: activeShift ? activeShift._id : undefined,
      cashierId: req.user!._id,
      action: action as AuditAction,
      details: typeof details === 'string' && details.trim() ? details.trim().slice(0, 500) : action,
      amountImpact: Number.isFinite(impact) ? impact : 0,
      createdAt: new Date(),
    });

    res.status(201).json({ success: true, data: log });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement audit.',
    });
  }
});

export default router;
