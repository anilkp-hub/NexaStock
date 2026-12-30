# NexaStock

Inventory management for small businesses: products, categories, suppliers, stock movements, alerts and reports.
React + TypeScript + Vite + Tailwind + Recharts, with an Express REST API and SQLite.

## Requirements
- **Node.js 22.13 or newer** (24 LTS recommended), from https://nodejs.org
- Internet access for the first `npm ci` only. No paid or online services are used.

## Start
Unzip the archive first (do not run from inside the ZIP).

| System | How |
|---|---|
| Windows | Double-click `START.bat` |
| macOS / Linux | In a terminal, in the project folder: `sh start.sh` |

Or manually:
```bash
npm ci
npm run dev
```
Then open **http://localhost:5173**. The API runs on **http://127.0.0.1:4000**; Vite forwards `/api` to it.
`ExperimentalWarning: SQLite` in the terminal is expected on some Node versions.

## Configuration
Copy `.env.example` to `.env` (the start scripts do this).

| Variable | Default | Meaning |
|---|---|---|
| `API_PORT` | 4000 | Backend port; the frontend proxy follows it |
| `WEB_PORT` | 5173 | Frontend port |
| `DB_PATH` | data/nexastock.db | SQLite file |

## Commands
| Command | Purpose |
|---|---|
| `npm run dev` | Run API and web app |
| `npm test` | API and database tests (uses a temporary database) |
| `npm run build` | Type-check and build the frontend into `dist/` |
| `npm run seed` | **Erases all data** and restores the demo data |

## Data
The database is created and seeded on first start with 5 categories, 10 suppliers, 25 products and their transaction history.
To back up, stop the app and copy the `data/` folder. To start fresh with demo data, use Settings → Reset demo data.

## How it behaves
- Stock changes only through one function, inside a database transaction. Negative stock is rejected by both the API and a database constraint.
- Editing a product's quantity records an adjustment, so history stays complete.
- Deleting a product keeps its transactions, marked "(deleted)".
- A category with products can only be deleted after choosing where to move them.
- A supplier referenced by products or history cannot be deleted.
- Valuation is quantity × current purchase price (no FIFO or average costing). The 30-day chart applies today's prices to past quantities.
- The currency setting changes the symbol and number format; it does not convert amounts.

## Limits
**There is no login, user roles or multi-tenancy.** "Authorized" stock corrections mean a required reason and a confirmation step.
This is a single-user app for one computer: the API listens on localhost only. Before hosting it for other people, add authentication,
HTTPS, backups and a production server setup. `npm run dev` is a development server.

## Layout
```
client/    React frontend (src/pages has one file per module)
server/    Express API, SQLite schema (db.js), stock logic (inventory.js), seed data
tests/     API tests
scripts/   Startup check
```

## API
`/api/products`, `/api/categories`, `/api/suppliers` (GET, POST, PUT, DELETE) · `POST /api/inventory/{in|out|adjust}` ·
`/api/transactions` · `/api/dashboard` · `/api/reports` · `/api/search` · `/api/settings` ·
`/api/export/{products|low-stock|valuation|categories|transactions}`
