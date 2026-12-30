const STATUS = `CASE WHEN p.quantity = 0 THEN 'out' WHEN p.quantity <= p.min_stock THEN 'low' ELSE 'ok' END`;

export const PRODUCT_SELECT = `
  SELECT p.id, p.name, p.sku, p.barcode, p.category_id, p.supplier_id, p.description, p.quantity, p.min_stock,
    p.image, p.created_at, p.updated_at,
    p.purchase_price_cents / 100.0 AS purchase_price, p.selling_price_cents / 100.0 AS selling_price,
    p.quantity * p.purchase_price_cents / 100.0 AS stock_value,
    c.name AS category_name, s.name AS supplier_name, ${STATUS} AS status
  FROM products p JOIN categories c ON c.id = p.category_id JOIN suppliers s ON s.id = p.supplier_id`;

const like = (q) => `%${String(q).replace(/[\\%_]/g, '\\$&')}%`;
const PRODUCT_SORT = {
  name: 'p.name COLLATE NOCASE', sku: 'p.sku', category: 'c.name', supplier: 's.name', quantity: 'p.quantity',
  purchase_price: 'p.purchase_price_cents', selling_price: 'p.selling_price_cents', stock_value: 'stock_value', updated_at: 'p.updated_at',
};
const TX_SORT = {
  id: 't.id', product: 't.product_name COLLATE NOCASE', type: 't.type', quantity: 't.quantity',
  previous_stock: 't.previous_stock', new_stock: 't.new_stock', created_at: 't.created_at',
};
const dir = (d) => (d === 'desc' ? 'DESC' : 'ASC');

export function listProducts(db, query = {}) {
  const where = [], args = [];
  if (query.q) {
    where.push(`(p.name LIKE ? ESCAPE '\\' OR p.sku LIKE ? ESCAPE '\\' OR p.barcode LIKE ? ESCAPE '\\')`);
    args.push(like(query.q), like(query.q), like(query.q));
  }
  if (query.category) { where.push('p.category_id = ?'); args.push(Number(query.category)); }
  if (query.supplier) { where.push('p.supplier_id = ?'); args.push(Number(query.supplier)); }
  if (query.status === 'attention') where.push('p.quantity <= p.min_stock');
  else if (['ok', 'low', 'out'].includes(query.status)) { where.push(`${STATUS} = ?`); args.push(query.status); }
  const sort = PRODUCT_SORT[query.sort] ?? PRODUCT_SORT.name;
  return db.prepare(`${PRODUCT_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${sort} ${dir(query.dir)}, p.id`).all(...args);
}

export function listTransactions(db, query = {}) {
  const where = [], args = [];
  if (query.q) {
    where.push(`(t.product_name LIKE ? ESCAPE '\\' OR t.product_sku LIKE ? ESCAPE '\\' OR t.notes LIKE ? ESCAPE '\\' OR printf('TXN-%06d', t.id) LIKE ? ESCAPE '\\')`);
    args.push(like(query.q), like(query.q), like(query.q), like(query.q));
  }
  if (query.type) { where.push('t.type = ?'); args.push(String(query.type)); }
  if (query.product) { where.push('t.product_id = ?'); args.push(Number(query.product)); }
  if (query.supplier) { where.push('t.supplier_id = ?'); args.push(Number(query.supplier)); }
  if (query.from) { where.push("date(t.created_at,'localtime') >= ?"); args.push(String(query.from)); }
  if (query.to) { where.push("date(t.created_at,'localtime') <= ?"); args.push(String(query.to)); }
  const sort = TX_SORT[query.sort] ?? 't.created_at';
  const d = dir(query.dir ?? 'desc');
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || -1, -1), 1000);
  return db.prepare(`SELECT t.*, t.unit_cost_cents / 100.0 AS unit_cost FROM inventory_transactions t
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${sort} ${d}, t.id ${d} LIMIT ${limit}`).all(...args);
}

const localDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const lastDays = (n) => Array.from({ length: n }, (_, i) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - (n - 1 - i));
  return localDay(d);
});

export function categoryStats(db) {
  return db.prepare(`SELECT c.id, c.name, c.description, c.created_at, COUNT(p.id) AS product_count,
    COALESCE(SUM(p.quantity),0) AS quantity, COALESCE(SUM(p.quantity * p.purchase_price_cents),0) / 100.0 AS value
    FROM categories c LEFT JOIN products p ON p.category_id = c.id GROUP BY c.id ORDER BY c.name`).all();
}

export function summary(db) {
  return db.prepare(`SELECT COUNT(*) AS total_products, COALESCE(SUM(quantity),0) AS total_quantity,
    COALESCE(SUM(quantity * purchase_price_cents),0) / 100.0 AS total_value,
    COALESCE(SUM(quantity * selling_price_cents),0) / 100.0 AS retail_value,
    COALESCE(SUM(quantity > 0 AND quantity <= min_stock),0) AS low_stock,
    COALESCE(SUM(quantity = 0),0) AS out_of_stock,
    (SELECT COUNT(*) FROM suppliers) AS total_suppliers
    FROM products`).get();
}

/** End-of-day value of current products, rebuilt from the ledger at today's cost prices. */
export function valuationTrend(db, days = 30) {
  const { total_value } = summary(db);
  const deltas = db.prepare(`SELECT date(t.created_at,'localtime') AS day, SUM(t.quantity * p.purchase_price_cents) / 100.0 AS delta
    FROM inventory_transactions t JOIN products p ON p.id = t.product_id GROUP BY day`).all();
  return lastDays(days).map((day) => ({
    day,
    value: Math.round((total_value - deltas.filter((d) => d.day > day).reduce((s, d) => s + d.delta, 0)) * 100) / 100,
  }));
}

export function movement(db, days = 30) {
  const rows = db.prepare(`SELECT date(created_at,'localtime') AS day, type, SUM(quantity) AS qty, COUNT(*) AS n
    FROM inventory_transactions GROUP BY day, type`).all();
  const range = lastDays(days);
  const inRange = rows.filter((r) => r.day >= range[0]);
  const total = (type) => inRange.filter((r) => r.type === type);
  return {
    daily: range.map((day) => {
      const get = (type) => Math.abs(inRange.find((r) => r.day === day && r.type === type)?.qty ?? 0);
      return { day, in: get('IN'), out: get('OUT') };
    }),
    totals: ['IN', 'OUT', 'ADJUSTMENT'].map((type) => ({
      type, count: total(type).reduce((s, r) => s + r.n, 0), units: total(type).reduce((s, r) => s + r.qty, 0),
    })),
  };
}
