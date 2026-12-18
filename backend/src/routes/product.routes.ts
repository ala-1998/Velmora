import { Router, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { Product } from '../models/Product';

const router = Router();

function parseIngredientsInput(raw: unknown): { ingredientId: string; quantity: number }[] | null {
  if (!Array.isArray(raw)) return null;
  const parsed: { ingredientId: string; quantity: number }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const obj = item as Record<string, unknown>;
    if (typeof obj.ingredientId !== 'string' || !mongoose.isValidObjectId(obj.ingredientId)) {
      return null;
    }
    const qty = Number(obj.quantity);
    if (!Number.isFinite(qty) || qty < 0) {
      return null;
    }
    parsed.push({ ingredientId: obj.ingredientId, quantity: qty });
  }
  return parsed;
}

// GET /api/products (POS & Admin)
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const includeUnavailable = req.query.all === 'true';
    const filter = includeUnavailable ? {} : { isAvailable: true };
    const products = await Product.find(filter)
      .populate('ingredients.ingredientId', 'name unit')
      .sort({ category: 1, name: 1 })
      .lean();

    res.json({ success: true, data: products });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la lecture des produits.',
    });
  }
});

// POST /api/products (ADMIN only)
router.post('/', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { name, price, category, coffeeDoses, trackStock, isAvailable, ingredients } =
      req.body as Record<string, unknown>;

    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ success: false, error: 'Le nom du produit est requis.' });
      return;
    }
    const priceNum = Number(price);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      res.status(400).json({ success: false, error: 'Prix du produit invalide.' });
      return;
    }
    if (typeof category !== 'string' || !category.trim()) {
      res.status(400).json({ success: false, error: 'Catégorie du produit requise.' });
      return;
    }

    let cleanIngredients: { ingredientId: string; quantity: number }[] = [];
    if (ingredients !== undefined) {
      const parsed = parseIngredientsInput(ingredients);
      if (!parsed) {
        res.status(400).json({ success: false, error: 'Liste d’ingrédients invalide.' });
        return;
      }
      cleanIngredients = parsed;
    }

    const dosesNum = coffeeDoses !== undefined ? Number(coffeeDoses) : 0;
    if (!Number.isFinite(dosesNum) || dosesNum < 0) {
      res.status(400).json({ success: false, error: 'Nombre de doses café invalide.' });
      return;
    }

    const created = await Product.create({
      name: name.trim(),
      price: priceNum,
      category: category.trim(),
      coffeeDoses: dosesNum,
      trackStock: typeof trackStock === 'boolean' ? trackStock : true,
      isAvailable: typeof isAvailable === 'boolean' ? isAvailable : true,
      ingredients: cleanIngredients,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la création du produit.',
    });
  }
});

// PUT /api/products/:id (ADMIN only)
router.put('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, error: 'Identifiant produit invalide.' });
      return;
    }

    const { name, price, category, coffeeDoses, trackStock, isAvailable, ingredients } =
      req.body as Record<string, unknown>;
    const patch: Record<string, unknown> = {};

    if (typeof name === 'string' && name.trim()) patch.name = name.trim();
    if (price !== undefined) {
      const priceNum = Number(price);
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        res.status(400).json({ success: false, error: 'Prix invalide.' });
        return;
      }
      patch.price = priceNum;
    }
    if (typeof category === 'string' && category.trim()) patch.category = category.trim();
    if (coffeeDoses !== undefined) {
      const dosesNum = Number(coffeeDoses);
      if (!Number.isFinite(dosesNum) || dosesNum < 0) {
        res.status(400).json({ success: false, error: 'Doses café invalides.' });
        return;
      }
      patch.coffeeDoses = dosesNum;
    }
    if (typeof trackStock === 'boolean') patch.trackStock = trackStock;
    if (typeof isAvailable === 'boolean') patch.isAvailable = isAvailable;
    if (ingredients !== undefined) {
      const parsed = parseIngredientsInput(ingredients);
      if (!parsed) {
        res.status(400).json({ success: false, error: 'Liste d’ingrédients invalide.' });
        return;
      }
      patch.ingredients = parsed;
    }

    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { new: true, runValidators: true }
    );
    if (!updated) {
      res.status(404).json({ success: false, error: 'Produit introuvable.' });
      return;
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la mise à jour du produit.',
    });
  }
});

// DELETE /api/products/:id (ADMIN only)
router.delete('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, error: 'Identifiant produit invalide.' });
      return;
    }
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Produit introuvable.' });
      return;
    }
    res.json({ success: true, data: { deletedId: req.params.id } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la suppression du produit.',
    });
  }
});

export default router;
