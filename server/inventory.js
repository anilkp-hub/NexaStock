import { now } from './db.js';
import { HttpError } from './validate.js';

/**
 * The only place stock quantities change. Must be called inside tx().
 * delta is signed; the result can never be negative.
 */
export function applyStockChange(db, productId, type, delta, notes, unitCostCents = null) {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(productId);
  if (!p) throw new HttpError(404, 'Product not found');
  const next = p.quantity + delta;
  if (next < 0) throw new HttpError(409, `Insufficient stock: only ${p.quantity} available`, { quantity: `Only ${p.quantity} available` });
  if (next > 1_000_000_000) throw new HttpError(400, 'Resulting stock is too large', { quantity: 'Resulting stock is too large' });
  const at = now();
  db.prepare('UPDATE products SET quantity=?, updated_at=? WHERE id=?').run(next, at, p.id);
  const r = db.prepare(`INSERT INTO inventory_transactions (product_id, product_name, product_sku, supplier_id, type,
    quantity, previous_stock, new_stock, unit_cost_cents, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(p.id, p.name, p.sku, p.supplier_id, type, delta, p.quantity, next, unitCostCents ?? p.purchase_price_cents, notes, at);
  return db.prepare('SELECT * FROM inventory_transactions WHERE id=?').get(r.lastInsertRowid);
}
