import { API_PORT, DB_PATH } from './config.js';
import { openDb } from './db.js';
import { seedIfEmpty } from './seed.js';
import { createApp } from './app.js';

const db = openDb(DB_PATH);
seedIfEmpty(db);
createApp(db).listen(API_PORT, '127.0.0.1', (err) => {
  if (err) throw err;
  console.log(`NexaStock API on http://127.0.0.1:${API_PORT}  (database: ${DB_PATH})`);
}).on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${API_PORT} is in use. Change API_PORT in .env.` : err);
  process.exit(1);
});
