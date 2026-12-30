import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const root = fileURLToPath(new URL('..', import.meta.url));
try { process.loadEnvFile(resolve(root, '.env')); } catch { /* .env is optional */ }
export const API_PORT = Number(process.env.API_PORT) || 4000;
export const WEB_PORT = Number(process.env.WEB_PORT) || 5173;
export const DB_PATH = resolve(root, process.env.DB_PATH || 'data/nexastock.db');
