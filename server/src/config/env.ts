import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root .env first, then server/.env as fallback
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const renderExternalUrl = process.env.RENDER_EXTERNAL_URL?.replace(/\/+$/, '');
const serverUrl = renderExternalUrl || process.env.SERVER_URL || 'http://localhost:4000';
const clientUrl = process.env.CLIENT_URL || renderExternalUrl || 'http://localhost:5173';

export const env = {
  PORT: Number(process.env.PORT || 4000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  CLIENT_URL: clientUrl,
  SERVER_URL: serverUrl,
  JWT_SECRET: process.env.JWT_SECRET || 'ycs-auction-drama-dev-secret-2026',
  DATABASE_URL: process.env.DATABASE_URL || 'file:./dev.db',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_CALLBACK_URL:
    process.env.GOOGLE_CALLBACK_URL || `${serverUrl}/api/auth/google/callback`,
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || '',
  ADMIN_EMAILS: (process.env.ADMIN_EMAILS || 'admin@auctiondrama.local')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};

export const isGoogleOAuthConfigured = Boolean(
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
);
