import { Router, type Request, type Response } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { Settings } from '../models/Settings';

const router = Router();

router.use(requireAuth, requireAdmin);

// GET /api/settings (ADMIN only)
router.get('/', async (_req: Request, res: Response) => {
  try {
    const settings = (await Settings.findOne()) || (await Settings.create({}));
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors du chargement des paramètres.',
    });
  }
});

// PUT /api/settings (ADMIN only)
router.put('/', async (req: Request, res: Response) => {
  try {
    const { coffeeYieldPerKg, alertThresholdPercent, cashAlertThresholdPercent } =
      req.body as Record<string, unknown>;

    const settings = (await Settings.findOne()) || (await Settings.create({}));

    if (coffeeYieldPerKg !== undefined) {
      const val = Number(coffeeYieldPerKg);
      if (!Number.isFinite(val) || val < 1) {
        res.status(400).json({ success: false, error: 'Rendement café/kg invalide.' });
        return;
      }
      settings.coffeeYieldPerKg = val;
    }

    if (alertThresholdPercent !== undefined) {
      const val = Number(alertThresholdPercent);
      if (!Number.isFinite(val) || val < 0) {
        res.status(400).json({ success: false, error: 'Seuil d’alerte ingrédient invalide.' });
        return;
      }
      settings.alertThresholdPercent = val;
    }

    if (cashAlertThresholdPercent !== undefined) {
      const val = Number(cashAlertThresholdPercent);
      if (!Number.isFinite(val) || val < 0) {
        res.status(400).json({ success: false, error: 'Seuil d’alerte caisse invalide.' });
        return;
      }
      settings.cashAlertThresholdPercent = val;
    }

    await settings.save();
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde des paramètres.',
    });
  }
});

export default router;
