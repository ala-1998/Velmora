import type { NextFunction, Request, Response } from 'express';
import { User, type IUser } from '../models/User';
import { verifyToken } from '../utils/jwt';

export interface AuthenticatedRequest extends Request {
  user?: {
    _id: string;
    name: string;
    role: 'ADMIN' | 'CASHIER';
    shiftType?: 'DAY' | 'NIGHT';
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Jeton d’authentification manquant.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ success: false, error: 'Jeton d’authentification invalide.' });
    return;
  }

  try {
    const payload = verifyToken(token);
    const dbUser = (await User.findById(payload.userId).select('-pinCode').lean()) as
      | (IUser & { _id: unknown })
      | null;

    if (!dbUser || !dbUser.isActive) {
      res.status(401).json({ success: false, error: 'Utilisateur introuvable ou désactivé.' });
      return;
    }

    req.user = {
      _id: String(dbUser._id),
      name: dbUser.name,
      role: dbUser.role,
      shiftType: dbUser.shiftType,
    };
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Session expirée ou jeton invalide.' });
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user || req.user.role !== 'ADMIN') {
    res.status(403).json({ success: false, error: 'Accès réservé à l’administrateur.' });
    return;
  }
  next();
}
