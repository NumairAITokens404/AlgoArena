import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
export const config = {
  port: Number(process.env.PORT || 8080),
  host: process.env.HOST || '127.0.0.1',
  mongoUri: process.env.MONGODB_URI,
  dataPath: process.env.MONGODB_DATA_PATH || fileURLToPath(new URL('../data/mongodb', import.meta.url)),
  mongoCachePath: process.env.MONGOMS_DOWNLOAD_DIR || fileURLToPath(new URL('../.cache/mongodb', import.meta.url)),
  onlineCompilerKey: process.env.ONLINE_COMPILER_API_KEY?.trim() || '',
  geminiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  localExecution: process.env.ENABLE_LOCAL_EXECUTION === 'true' || (process.env.NODE_ENV !== 'production' && process.env.ENABLE_LOCAL_EXECUTION !== 'false'),
  production: process.env.NODE_ENV === 'production',
};
