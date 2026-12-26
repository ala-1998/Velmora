import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { Shift } from '../models/Shift';
import { User } from '../models/User';
import { signToken } from '../utils/jwt';

const router = Router();

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { pinCode, password, shiftType } = req.body as {
      pinCode?: unknown;
      password?: unknown;
      shiftType?: unknown;
    };

    const isPinLogin = typeof pinCode === 'string' && pinCode.trim().length > 0;
    const isPasswordLogin = typeof password === 'string' && password.trim().length > 0;

    if (!isPinLogin && !isPasswordLogin) {
      res.status(400).json({
        success: false,
        error: 'Veuillez fournir un code PIN ou un mot de passe.',
      });
      return;
    }

    if (
      isPinLogin &&
      shiftType !== undefined &&
      shiftType !== 'DAY' &&
      shiftType !== 'NIGHT'
    ) {
      res.status(400).json({ success: false, error: 'Type de shift invalide.' });
      return;
    }

    const secretInput = isPinLogin ? (pinCode as string).trim() : (password as string).trim();
    const targetRole = isPinLogin ? 'CASHIER' : 'ADMIN';

    const userFilter: { role: typeof targetRole; isActive: true; shiftType?: 'DAY' | 'NIGHT' } = {
      role: targetRole,
      isActive: true,
    };
    if (isPinLogin && (shiftType === 'DAY' || shiftType === 'NIGHT')) {
      userFilter.shiftType = shiftType;
    }
    const candidates = await User.find(userFilter);
    let matchedUser = null;

    for (const candidate of candidates) {
      const isValid = await bcrypt.compare(secretInput, candidate.pinCode);
      if (isValid) {
        matchedUser = candidate;
        break;
      }
    }

    if (!matchedUser) {
      res.status(401).json({
        success: false,
        error: isPinLogin ? 'Code PIN incorrect.' : 'Mot de passe incorrect.',
      });
      return;
    }

    const token = signToken({
      userId: String(matchedUser._id),
      name: matchedUser.name,
      role: matchedUser.role,
      shiftType: matchedUser.shiftType,
    });

    let activeShift = null;
    if (matchedUser.role === 'CASHIER') {
      const openShift = await Shift.findOne({ status: 'OPEN' })
        .populate('cashierId', 'name role')
        .select('_id cashierId shiftType openedAt status openingCash coffeePacksOpened')
        .lean();
      if (openShift) {
        const owner = openShift.cashierId as unknown as { _id?: unknown; name?: string; role?: 'ADMIN' | 'CASHIER' } | null;
        if (owner?.role === 'ADMIN') {
          await Shift.updateOne(
            { _id: openShift._id, status: 'OPEN' },
            { $set: { status: 'CLOSED', closedAt: new Date() } }
          );
        } else if (owner?.role === 'CASHIER') {
          const ownerId = owner._id ? String(owner._id) : String(openShift.cashierId);
          if (ownerId !== String(matchedUser._id)) {
            res.status(409).json({
              success: false,
              error: `Le shift est ouvert par ${owner.name || 'un autre comptoiriste'} — clôturez-le avant de continuer.`,
            });
            return;
          }
          activeShift = openShift;
        }
      }
    }

    res.json({
      success: true,
      data: {
        token,
        user: {
          _id: String(matchedUser._id),
          name: matchedUser.name,
          role: matchedUser.role,
          shiftType: matchedUser.shiftType,
        },
        activeShift,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur de connexion.',
    });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const openShift =
      req.user!.role === 'ADMIN'
        ? null
        : await Shift.findOne({ status: 'OPEN', cashierId: req.user!._id })
            .select('_id cashierId shiftType openedAt status openingCash coffeePacksOpened')
            .lean();

    res.json({
      success: true,
      data: {
        user: req.user,
        activeShift: openShift || null,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la récupération du profil.',
    });
  }
});

export default router;
