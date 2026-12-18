import { Router, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { Ingredient } from '../models/Ingredient';

const router = Router();

// GET /api/ingredients (auth required)
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const includeInactive = req.query.all === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const ingredients = await Ingredient.find(filter).sort({ name: 1 }).lean();
    res.json({ success: true, data: ingredients });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la lecture des ingrédients.',
    });
  }
});

// POST /api/ingredients (ADMIN only)
router.post('/', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { name, unit, currentStock, alertThresholdPercent, pricePerUnit, isActive } =
      req.body as Record<string, unknown>;

    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ success: false, error: 'Le nom de l’ingrédient est requis.' });
      return;
    }
    if (unit !== 'KG' && unit !== 'L' && unit !== 'PIECE') {
      res.status(400).json({ success: false, error: 'Unité invalide (KG, L ou PIECE).' });
      return;
    }

    const stockNum = currentStock !== undefined ? Number(currentStock) : 0;
    const thresholdNum = alertThresholdPercent !== undefined ? Number(alertThresholdPercent) : 10;
    const priceNum = pricePerUnit !== undefined ? Number(pricePerUnit) : 0;

    if (
      !Number.isFinite(stockNum) ||
      stockNum < 0 ||
      !Number.isFinite(thresholdNum) ||
      thresholdNum < 0 ||
      !Number.isFinite(priceNum) ||
      priceNum < 0
    ) {
      res.status(400).json({ success: false, error: 'Valeurs numériques invalides.' });
      return;
    }

    const created = await Ingredient.create({
      name: name.trim(),
      unit,
      currentStock: stockNum,
      alertThresholdPercent: thresholdNum,
      pricePerUnit: priceNum,
      isActive: typeof isActive === 'boolean' ? isActive : true,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la création de l’ingrédient.',
    });
  }
});

// PUT /api/ingredients/:id (ADMIN only)
router.put('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, error: 'Identifiant ingrédient invalide.' });
      return;
    }

    const { name, unit, currentStock, alertThresholdPercent, pricePerUnit, isActive } =
      req.body as Record<string, unknown>;
    const patch: Record<string, unknown> = {};

    if (typeof name === 'string' && name.trim()) patch.name = name.trim();
    if (unit === 'KG' || unit === 'L' || unit === 'PIECE') patch.unit = unit;
    if (currentStock !== undefined) {
      const val = Number(currentStock);
      if (!Number.isFinite(val) || val < 0) {
        res.status(400).json({ success: false, error: 'Stock actuel invalide.' });
        return;
      }
      patch.currentStock = val;
    }
    if (alertThresholdPercent !== undefined) {
      const val = Number(alertThresholdPercent);
      if (!Number.isFinite(val) || val < 0) {
        res.status(400).json({ success: false, error: 'Seuil d’alerte invalide.' });
        return;
      }
      patch.alertThresholdPercent = val;
    }
    if (pricePerUnit !== undefined) {
      const val = Number(pricePerUnit);
      if (!Number.isFinite(val) || val < 0) {
        res.status(400).json({ success: false, error: 'Prix unitaire invalide.' });
        return;
      }
      patch.pricePerUnit = val;
    }
    if (typeof isActive === 'boolean') patch.isActive = isActive;

    const updated = await Ingredient.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { new: true, runValidators: true }
    );
    if (!updated) {
      res.status(404).json({ success: false, error: 'Ingrédient introuvable.' });
      return;
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la mise à jour de l’ingrédient.',
    });
  }
});

// DELETE /api/ingredients/:id (ADMIN only)
router.delete('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, error: 'Identifiant ingrédient invalide.' });
      return;
    }
    const deleted = await Ingredient.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Ingrédient introuvable.' });
      return;
    }
    res.json({ success: true, data: { deletedId: req.params.id } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la suppression de l’ingrédient.',
    });
  }
});

export default router;
