import 'dotenv/config';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { runSeed } from './seed';
import { User } from './models/User';
import { Shift } from './models/Shift';
import adminRoutes from './routes/admin.routes';
import auditRoutes from './routes/audit.routes';
import authRoutes from './routes/auth.routes';
import ingredientRoutes from './routes/ingredient.routes';
import orderRoutes from './routes/order.routes';
import productRoutes from './routes/product.routes';
import settingsRoutes from './routes/settings.routes';
import shiftRoutes from './routes/shift.routes';

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void
    ) => {
      const isVercel =
        /^https:\/\/.*\.vercel\.app$/.test(origin || '');
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        origin === 'http://127.0.0.1:5173' ||
        origin === 'http://localhost:5173' ||
        isVercel
      ) {
        callback(null, true);
        return;
      }
      callback(new Error('Origine CORS non autorisée'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  const dbState =
    mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    success: dbState === 'connected',
    data: {
      status: dbState === 'connected' ? 'ok' : 'degraded',
      dbState,
      timestamp: new Date().toISOString(),
    },
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/shifts', shiftRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/products', productRoutes);
app.use('/api/ingredients', ingredientRoutes);
app.use('/api/settings', settingsRoutes);

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'Route introuvable.' });
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Erreur serveur:', err.message);
  res.status(500).json({
    success: false,
    error: err.message || 'Erreur interne du serveur.',
  });
});

const PORT = process.env.PORT || 5000;

async function start(): Promise<void> {
  try {
    await connectDB();
    const openShifts = await Shift.find({ status: 'OPEN' }).populate('cashierId', 'role');
    const adminShiftIds = openShifts
      .filter((shift) => {
        const owner = shift.cashierId as unknown as { role?: 'ADMIN' | 'CASHIER' } | null;
        return owner?.role === 'ADMIN';
      })
      .map((shift) => shift._id);
    if (adminShiftIds.length > 0) {
      await Shift.updateMany(
        { _id: { $in: adminShiftIds }, status: 'OPEN' },
        { $set: { status: 'CLOSED', closedAt: new Date() } }
      );
      console.log(`${adminShiftIds.length} shift(s) ouvert(s) appartenant à un admin ont été clôturé(s).`);
    }
    if (process.env.AUTO_SEED !== 'false') {
      const userCount = await User.countDocuments();
      if (userCount === 0) {
        if (process.env.NODE_ENV === 'production' && !process.env.SEED_ADMIN_PASSWORD) {
          console.warn('SEED_ADMIN_PASSWORD manquant en production — seed automatique avec mot de passe temporaire non recommandé.');
        }
        await runSeed();
        console.log('Base de données vide détectée — seed automatique effectué (3 users, 34 produits)');
      }
    }
    app.listen(PORT, () => {
      console.log(`API Velmora démarrée sur le port ${PORT}`);
    });
  } catch (err) {
    console.error('Impossible de démarrer l’API:', err);
    process.exit(1);
  }
}

start();

export default app;
