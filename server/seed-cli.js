import { DB_PATH } from './config.js';
import { openDb } from './db.js';
import { seed } from './seed.js';

seed(openDb(DB_PATH));
console.log(`Demo data restored in ${DB_PATH}`);
