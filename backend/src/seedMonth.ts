import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { AuditLog } from './models/AuditLog';
import { Ingredient } from './models/Ingredient';
import { Order } from './models/Order';
import { Product } from './models/Product';
import { Shift } from './models/Shift';
import { ShiftStockSnapshot } from './models/ShiftStockSnapshot';
import { User } from './models/User';

const TIME_ZONE = 'Africa/Tunis';
const DAY_MS = 24 * 60 * 60 * 1000;

function assertLocalDatabaseUri(): string {
  const uri = process.env.MONGODB_URI?.trim() || '';
  if (!/^mongodb:\/\/(?:[^@/]+@)?(?:127\.0\.0\.1|localhost)(?::27017)?\/velmora_caisse(?:\?.*)?$/i.test(uri)) {
    throw new Error(
      'seed:month refusé : MONGODB_URI doit cibler mongodb://127.0.0.1:27017/velmora_caisse ou localhost.'
    );
  }
  return uri;
}

function tunisDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day') };
}

function tunisDateKey(date: Date): string {
  const { year, month, day } = tunisDateParts(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function tunisTimestamp(dateKey: string, hour: number, minute: number): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour - 1, minute));
}

function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

function orderMinute(shiftType: 'DAY' | 'NIGHT', random: () => number): number {
  const windows = shiftType === 'DAY'
    ? [
        { start: 0, end: 60, weight: 12 },
        { start: 60, end: 180, weight: 28 },
        { start: 180, end: 300, weight: 15 },
        { start: 300, end: 390, weight: 20 },
        { start: 390, end: 480, weight: 14 },
      ]
    : [
        { start: 0, end: 60, weight: 10 },
        { start: 60, end: 180, weight: 27 },
        { start: 180, end: 300, weight: 17 },
        { start: 300, end: 420, weight: 25 },
        { start: 420, end: 480, weight: 21 },
      ];
  const totalWeight = windows.reduce((sum, window) => sum + window.weight, 0);
  let ticket = random() * totalWeight;
  for (const window of windows) {
    ticket -= window.weight;
    if (ticket <= 0) {
      return window.start + Math.floor(random() * (window.end - window.start));
    }
  }
  return 0;
}

async function runSeedMonth(): Promise<void> {
  assertLocalDatabaseUri();
  await connectDB();

  const [dayCashier, nightCashier, products, coffee] = await Promise.all([
    User.findOne({ role: 'CASHIER', shiftType: 'DAY', isActive: true }),
    User.findOne({ role: 'CASHIER', shiftType: 'NIGHT', isActive: true }),
    Product.find({ isAvailable: true }).lean(),
    Ingredient.findOne({ name: /^café$/i }).lean(),
  ]);
  if (!dayCashier || !nightCashier || products.length === 0 || !coffee) {
    throw new Error('Exécutez npm run seed avant seed:month (comptoirs, produits et ingrédient Café requis).');
  }

  await Promise.all([
    Order.deleteMany({}),
    Shift.deleteMany({}),
    ShiftStockSnapshot.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  const today = tunisDateParts(new Date());
  const todayStart = new Date(Date.UTC(today.year, today.month - 1, today.day));
  const seed = Number(`${today.year}${String(today.month).padStart(2, '0')}${String(today.day).padStart(2, '0')}`);
  const random = makeRandom(seed);
  const shifts: mongoose.Types.ObjectId[] = [];
  const shiftDocuments: Record<string, unknown>[] = [];
  const orderDocuments: Record<string, unknown>[] = [];
  const auditDocuments: Record<string, unknown>[] = [];
  const snapshotDocuments: Record<string, unknown>[] = [];
  let totalRevenue = 0;

  for (let dayOffset = 29; dayOffset >= 0; dayOffset -= 1) {
    const dateKey = tunisDateKey(new Date(todayStart.getTime() - dayOffset * DAY_MS));
    const weekday = new Date(`${dateKey}T12:00:00.000Z`).getUTCDay();
    const isBusyDay = weekday === 5 || weekday === 6 || weekday === 0;
    const dailyExtras = 1 + Math.floor(random() * 5);

    for (const shiftType of ['DAY', 'NIGHT'] as const) {
      const cashier = shiftType === 'DAY' ? dayCashier : nightCashier;
      const shiftId = new mongoose.Types.ObjectId();
      shifts.push(shiftId);
      const openedAt = tunisTimestamp(dateKey, shiftType === 'DAY' ? 7 : 15, 0);
      const closedAt = tunisTimestamp(dateKey, shiftType === 'DAY' ? 15 : 23, 0);
      const orderCount = (isBusyDay ? 34 : 25) + Math.floor(random() * 10);
      const shiftOrders: Record<string, unknown>[] = [];
      let coffeeDosesSold = 0;

      for (let orderIndex = 0; orderIndex < orderCount; orderIndex += 1) {
        const itemCount = 1 + Math.floor(random() * 4);
        const items: Record<string, unknown>[] = [];
        let totalAmount = 0;
        for (let itemIndex = 0; itemIndex < itemCount; itemIndex += 1) {
          const product = pick(products, random);
          const quantity = random() < 0.16 ? 2 : 1;
          items.push({
            productId: product._id,
            name: product.name,
            quantity,
            unitPrice: product.price,
            coffeeDoses: product.coffeeDoses,
            ingredientsConsumed: [],
          });
          totalAmount += product.price * quantity;
          coffeeDosesSold += product.coffeeDoses * quantity;
        }
        const minute = orderMinute(shiftType, random);
        const createdAt = tunisTimestamp(
          dateKey,
          (shiftType === 'DAY' ? 7 : 15) + Math.floor(minute / 60),
          minute % 60
        );
        shiftOrders.push({
          _id: new mongoose.Types.ObjectId(),
          shiftId,
          cashierId: cashier._id,
          items,
          totalAmount: Number(totalAmount.toFixed(3)),
          createdAt,
        });
        totalAmount = Number(totalAmount.toFixed(3));
        totalRevenue += totalAmount;
      }

      const shiftRevenue = shiftOrders.reduce((sum, order) => sum + Number(order.totalAmount), 0);
      const openingCash = 50;
      const expectedCash = Number((openingCash + shiftRevenue).toFixed(3));
      const cashDifference = random() < 0.88
        ? 0
        : Number(((random() < 0.5 ? -1 : 1) * (0.5 + random() * 2.5)).toFixed(3));
      const declaredCash = Math.max(0, Number((expectedCash + cashDifference).toFixed(3)));
      const coffeePacksOpened = Math.max(1, Math.ceil(coffeeDosesSold / 115 + random() * 0.4));
      const coffeeUsedKg = coffeeDosesSold / 115;

      shiftDocuments.push({
        _id: shiftId,
        cashierId: cashier._id,
        shiftType,
        openedAt,
        closedAt,
        status: 'CLOSED',
        openingCash,
        expectedCash,
        declaredCash,
        cashDifference: Number((declaredCash - expectedCash).toFixed(3)),
        coffeePacksOpened,
        coffeeAlert: false,
        ingredientAlerts: [],
        createdAt: openedAt,
        updatedAt: closedAt,
      });
      orderDocuments.push(...shiftOrders);
      auditDocuments.push(
        {
          shiftId,
          cashierId: cashier._id,
          action: 'SHIFT_OPENED',
          details: `Ouverture shift ${shiftType} · Caisse ${openingCash.toFixed(3)} DT`,
          amountImpact: 0,
          createdAt: openedAt,
        },
        {
          shiftId,
          cashierId: cashier._id,
          action: 'SHIFT_CLOSED',
          details: `Clôture shift ${shiftType} · Caisse déclarée: ${declaredCash.toFixed(3)} DT`,
          amountImpact: cashDifference,
          createdAt: closedAt,
        }
      );
      snapshotDocuments.push({
        shiftId,
        ingredientId: coffee._id,
        openingCount: 10,
        expectedClosing: Number((10 - coffeeUsedKg).toFixed(3)),
        declaredClosing: Number((10 - coffeeUsedKg + (random() - 0.5) * 0.03).toFixed(3)),
        createdAt: closedAt,
        updatedAt: closedAt,
      });

      if (dailyExtras > 0) {
        const eventCount = shiftType === 'DAY' ? Math.ceil(dailyExtras / 2) : Math.floor(dailyExtras / 2);
        for (let eventIndex = 0; eventIndex < eventCount; eventIndex += 1) {
          const removed = random() < 0.7;
          auditDocuments.push({
            shiftId,
            cashierId: cashier._id,
            action: removed ? 'ITEM_REMOVED_FROM_CART' : 'CART_CLEARED',
            details: removed ? 'Article retiré du panier avant validation' : 'Panier vidé avant validation',
            amountImpact: removed ? Number((1 + random() * 5).toFixed(3)) : 0,
            createdAt: tunisTimestamp(
              dateKey,
              (shiftType === 'DAY' ? 7 : 15) + Math.floor(random() * 7),
              Math.floor(random() * 60)
            ),
          });
        }
      }
    }

    if (random() < 0.35) {
      const shiftType = random() < 0.5 ? 'DAY' : 'NIGHT';
      const cashier = shiftType === 'DAY' ? dayCashier : nightCashier;
      const relatedShift = shiftDocuments[shiftDocuments.length - (shiftType === 'NIGHT' ? 1 : 2)];
      auditDocuments.push({
        shiftId: relatedShift._id,
        cashierId: cashier._id,
        action: 'ORDER_VOID_ATTEMPT',
        details: 'Tentative d’annulation bloquée · ticket verrouillé',
        amountImpact: Number((2 + random() * 8).toFixed(3)),
        createdAt: tunisTimestamp(dateKey, shiftType === 'DAY' ? 14 : 21, Math.floor(random() * 60)),
      });
    }
  }

  await Shift.insertMany(shiftDocuments, { ordered: true });
  await Order.insertMany(orderDocuments, { ordered: true });
  await AuditLog.insertMany(auditDocuments, { ordered: true });
  await ShiftStockSnapshot.insertMany(snapshotDocuments, { ordered: true });

  const startKey = tunisDateKey(new Date(todayStart.getTime() - 29 * DAY_MS));
  const openCount = await Shift.countDocuments({ status: 'OPEN' });
  console.log(
    `Démo créée (${startKey} → ${tunisDateKey(new Date())}) : ${shifts.length} shifts fermés, ` +
    `${orderDocuments.length} commandes, ${totalRevenue.toFixed(3)} DT, ${openCount} shift ouvert.`
  );
  console.log(
    `Identifiants configurés dans .env — Admin: ${process.env.SEED_ADMIN_PASSWORD?.trim() || process.env.SEED_ADMIN_PIN?.trim() || '(non défini)'}, ` +
    `Comptoir Nhar: ${process.env.SEED_DAY_PIN?.trim() || '1111'}, Comptoir Lil: ${process.env.SEED_NIGHT_PIN?.trim() || '2222'}`
  );
}

if (require.main === module) {
  void runSeedMonth()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Erreur lors du seed mensuel:', err);
      await mongoose.disconnect().catch(() => undefined);
      process.exit(1);
    });
}
