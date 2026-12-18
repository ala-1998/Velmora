import mongoose from 'mongoose';
import dns from 'node:dns';

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;

export async function connectDB(): Promise<typeof mongoose> {
  const configuredUri = process.env.MONGODB_URI?.trim();
  const isProduction = process.env.NODE_ENV === 'production';
  if (!configuredUri && isProduction) {
    throw new Error(
      'MONGODB_URI est obligatoire en production. Configurez une URI MongoDB Atlas.'
    );
  }
  if (
    isProduction &&
    (
      !configuredUri ||
      !/^mongodb(\+srv)?:\/\//.test(configuredUri) ||
      configuredUri.includes('<') ||
      configuredUri.includes('>')
    )
  ) {
    throw new Error(
      'MONGODB_URI est invalide en production. Utilisez une URI mongodb:// ou mongodb+srv:// valide.'
    );
  }
  const isPlaceholder =
    !configuredUri ||
    (!isProduction && /cluster0\.mongodb\.net/i.test(configuredUri)) ||
    configuredUri.includes('<') ||
    configuredUri.includes('>');
  const uri = isPlaceholder
    ? 'mongodb://127.0.0.1:27017/velmora_caisse'
    : configuredUri;

  if (uri.startsWith('mongodb+srv://')) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  mongoose.set('strictQuery', true);

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });
      console.log(`MongoDB connecté (${conn.connection.host})`);
      return conn;
    } catch (error) {
      lastError = error;
      console.error(`Échec connexion MongoDB (tentative ${attempt}/${MAX_RETRIES}):`, error);
      if (attempt < MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Impossible de se connecter à MongoDB Atlas après plusieurs tentatives.');
}
