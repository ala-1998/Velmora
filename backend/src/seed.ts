import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { Ingredient } from './models/Ingredient';
import { Product } from './models/Product';
import { Settings } from './models/Settings';
import { User } from './models/User';

export async function runSeed(): Promise<{ users: number; products: number }> {
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD?.trim() ||
    process.env.SEED_ADMIN_PIN?.trim() ||
    (process.env.NODE_ENV !== 'production' ? '1234' : '');
  const dayPin = process.env.SEED_DAY_PIN?.trim() || '1111';
  const nightPin = process.env.SEED_NIGHT_PIN?.trim() || '2222';

  if (!adminPassword) {
    throw new Error('SEED_ADMIN_PASSWORD est obligatoire en production.');
  }

  // 1. Settings par défaut
  const existingSettings = await Settings.findOne();
  if (!existingSettings) {
    await Settings.create({
      coffeeYieldPerKg: 115,
      alertThresholdPercent: 10,
      cashAlertThresholdPercent: 2,
    });
  }

  // 2. 3 Utilisateurs (Admin / Comptoir Nhar / Comptoir Lil)
  const usersSeed = [
    { name: 'Admin', role: 'ADMIN' as const, pin: adminPassword },
    { name: 'Comptoir Nhar', role: 'CASHIER' as const, shiftType: 'DAY' as const, pin: dayPin },
    { name: 'Comptoir Lil', role: 'CASHIER' as const, shiftType: 'NIGHT' as const, pin: nightPin },
  ];

  const seededUserIds: mongoose.Types.ObjectId[] = [];
  for (const u of usersSeed) {
    const hashedPin = await bcrypt.hash(u.pin, 10);
    const filter = u.role === 'ADMIN'
      ? { role: u.role, name: u.name }
      : { role: u.role, shiftType: u.shiftType };
    const user = await User.findOneAndUpdate(
      filter,
      {
        $set: {
          name: u.name,
          role: u.role,
          shiftType: u.shiftType,
          pinCode: hashedPin,
          isActive: true,
        },
        ...(u.role === 'ADMIN' ? { $unset: { shiftType: 1 } } : {}),
      },
      { upsert: true, new: true }
    );
    seededUserIds.push(user._id as mongoose.Types.ObjectId);
  }
  await User.deleteMany({ _id: { $nin: seededUserIds } });

  // 3. 4 Ingrédients (café, lait, sucre, gobelet)
  const ingredientsSeed = [
    {
      name: 'Café',
      unit: 'KG' as const,
      currentStock: 10,
      alertThresholdPercent: 10,
      pricePerUnit: 38.0,
      isActive: true,
    },
    {
      name: 'Lait',
      unit: 'L' as const,
      currentStock: 20,
      alertThresholdPercent: 10,
      pricePerUnit: 1.45,
      isActive: true,
    },
    {
      name: 'Sucre',
      unit: 'PIECE' as const,
      currentStock: 500,
      alertThresholdPercent: 10,
      pricePerUnit: 0.025,
      isActive: true,
    },
    {
      name: 'Gobelet',
      unit: 'PIECE' as const,
      currentStock: 400,
      alertThresholdPercent: 10,
      pricePerUnit: 0.08,
      isActive: true,
    },
  ];

  const ingredientDocs = new Map<string, mongoose.Types.ObjectId>();
  for (const ing of ingredientsSeed) {
    const doc = await Ingredient.findOneAndUpdate(
      { name: ing.name },
      { $setOnInsert: ing },
      { upsert: true, new: true }
    );
    ingredientDocs.set(ing.name, doc._id as mongoose.Types.ObjectId);
  }

  // 4. Menu Velmora complet
  const productsSeed = [
    { name: 'Express', price: 2, category: 'Hot coffee', coffeeDoses: 1, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Double Expresso', price: 4, category: 'Hot coffee', coffeeDoses: 2, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Americano', price: 2.3, category: 'Hot coffee', coffeeDoses: 1, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Direct', price: 2.5, category: 'Hot coffee', coffeeDoses: 1, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Capucin', price: 2.3, category: 'Hot coffee', coffeeDoses: 1, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Chocolate chaud', price: 3, category: 'Hot coffee', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Chocolat au lait', price: 2, category: 'Hot coffee', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Thé', price: 1.5, category: 'Thé', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Thé à la menthe', price: 1.8, category: 'Thé', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Thé aux amandes', price: 3, category: 'Thé', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Thé pignon', price: 5, category: 'Thé', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Eau 1L', price: 1.5, category: 'Boissons', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Eau 1/2L', price: 1, category: 'Boissons', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Soda', price: 2, category: 'Boissons', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Citronnade', price: 2.5, category: 'Jus', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Jus d\'orange', price: 2.5, category: 'Jus', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Jus de fraise', price: 3, category: 'Jus', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Cocktail de fruits', price: 5, category: 'Jus', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Lait de poule', price: 4, category: 'Jus', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'La Mora', price: 7, category: 'Jus', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Mojito Virgin', price: 4, category: 'Mojito', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Mojito Red', price: 4, category: 'Mojito', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Mojito Blue', price: 4, category: 'Mojito', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Mojito Menthe', price: 4, category: 'Mojito', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Caramel', price: 3.5, category: 'Ice coffee', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Vanille', price: 3.5, category: 'Ice coffee', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Noisette', price: 3.5, category: 'Ice coffee', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Oreo', price: 6, category: 'Ice Drink', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Strawberry', price: 6, category: 'Ice Drink', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Nutella', price: 6.5, category: 'Ice Drink', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Cake', price: 2, category: 'Petit Gâteau', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Croissant', price: 2, category: 'Petit Gâteau', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Tarte', price: 2, category: 'Petit Gâteau', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
    { name: 'Mini petit déjeuner', price: 5, category: 'Mini petit déjeuner', coffeeDoses: 0, trackStock: false, isAvailable: true, ingredients: [] },
  ];

  const allowedNames = productsSeed.map((product) => product.name);
  await Product.deleteMany({ name: { $nin: allowedNames } });
  await Product.deleteMany({ name: { $in: allowedNames } });
  await Product.insertMany(productsSeed);

  console.log(`Seed exécuté avec succès : 3 users, 4 ingrédients, ${productsSeed.length} produits, Settings.`);
  return { users: usersSeed.length, products: productsSeed.length };
}

if (require.main === module) {
  connectDB()
    .then(() => runSeed())
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Erreur lors du seed:', err);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
