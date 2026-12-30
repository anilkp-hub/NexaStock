import express from 'express';
import { now, tx } from './db.js';
import { HttpError, validator } from './validate.js';
import { applyStockChange } from './inventory.js';
import { PRODUCT_SELECT, listProducts, listTransactions, categoryStats, summary, valuationTrend, movement } from './queries.js';
import { sendCsv } from './csv.js';
import { seed } from './seed.js';

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  // Local-only guard: rejects DNS-rebinding and cross-site form posts.
  app.use((req, res, next) => {
    if (!['localhost', '127.0.0.1'].includes(req.hostname)) return res.status(403).json({ error: 'Forbidden host' });
    if (['POST', 'PUT', 'DELETE'].includes(req.method) && !req.is('application/json') && req.headers['content-length'] > 0) {
      return res.status(415).json({ error: 'Content-Type must be application/json' });
    }
    if (['POST', 'PUT', 'DELETE'].includes(req.method) && req.headers['sec-fetch-site'] === 'cross-site') {
      return res.status(403).json({ error: 'Cross-site request blocked' });
    }
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  const id = (req) => {
    const n = Number(req.params.id);
    if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Not found');
    return n;
  };
  const find = (table, rowId, label) => {
    const row = db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(rowId);
    if (!row) throw new HttpError(404, `${label} not found`);
    return row;
  };
  const getProduct = (rowId) => {
    const row = db.prepare(`${PRODUCT_SELECT} WHERE p.id=?`).get(rowId);
    if (!row) throw new HttpError(404, 'Product not found');
    return row;
  };

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  // ---------- Products ----------
  function productInput(body, currentId) {
    const v = validator(body);
    const p = {
      name: v.text('name', 'Product name', { required: true }),
      sku: v.text('sku', 'SKU', { required: true, max: 60 }),
      barcode: v.text('barcode', 'Barcode', { max: 60 }),
      category_id: v.int('category_id', 'Category', { min: 1 }),
      supplier_id: v.int('supplier_id', 'Supplier', { min: 1 }),
      description: v.text('description', 'Description', { max: 2000 }),
      purchase: v.money('purchase_price', 'Purchase price'),
      selling: v.money('selling_price', 'Selling price'),
      quantity: v.int('quantity', 'Available quantity'),
      min_stock: v.int('min_stock', 'Minimum stock'),
      image: body?.image || null,
    };
    if (p.image && (typeof p.image !== 'string' || p.image.length > 700_000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.image))) {
      v.fail('image', 'Image must be a PNG, JPEG or WebP under 500 KB');
    }
    if (!db.prepare('SELECT 1 FROM categories WHERE id=?').get(p.category_id || 0)) v.fail('category_id', 'Select a category');
    if (!db.prepare('SELECT 1 FROM suppliers WHERE id=?').get(p.supplier_id || 0)) v.fail('supplier_id', 'Select a supplier');
    v.done();
    if (db.prepare('SELECT 1 FROM products WHERE sku=? AND id<>?').get(p.sku, currentId ?? 0)) {
      throw new HttpError(409, `SKU "${p.sku}" is already in use`, { sku: 'This SKU is already in use' });
    }
    return p;
  }

  app.get('/api/products', (req, res) => res.json(listProducts(db, req.query)));
  app.get('/api/products/:id', (req, res) => {
    const pid = id(req);
    res.json({ ...getProduct(pid), transactions: listTransactions(db, { product: pid }) });
  });
  app.post('/api/products', (req, res) => {
    const created = tx(db, () => {
      const p = productInput(req.body);
      const at = now();
      const r = db.prepare(`INSERT INTO products (name, sku, barcode, category_id, supplier_id, description,
        purchase_price_cents, selling_price_cents, quantity, min_stock, image, created_at, updated_at)
        VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?)`)
        .run(p.name, p.sku, p.barcode, p.category_id, p.supplier_id, p.description, p.purchase, p.selling, p.min_stock, p.image, at, at);
      const pid = Number(r.lastInsertRowid);
      if (p.quantity > 0) applyStockChange(db, pid, 'IN', p.quantity, 'Opening stock');
      return pid;
    });
    res.status(201).json(getProduct(created));
  });
  app.put('/api/products/:id', (req, res) => {
    const pid = id(req);
    tx(db, () => {
      const current = find('products', pid, 'Product');
      const p = productInput(req.body, pid);
      const delta = p.quantity - current.quantity;
      // A form opened before another stock movement must not silently overwrite it.
      if (req.body.expected_quantity !== undefined && Number(req.body.expected_quantity) !== current.quantity) {
        throw new HttpError(409, `Stock changed to ${current.quantity} while you were editing. Reopen the form and try again.`);
      }
      db.prepare(`UPDATE products SET name=?, sku=?, barcode=?, category_id=?, supplier_id=?, description=?,
        purchase_price_cents=?, selling_price_cents=?, min_stock=?, image=?, updated_at=? WHERE id=?`)
        .run(p.name, p.sku, p.barcode, p.category_id, p.supplier_id, p.description, p.purchase, p.selling, p.min_stock, p.image, now(), pid);
      if (delta !== 0) applyStockChange(db, pid, 'ADJUSTMENT', delta, 'Quantity edited in product form');
    });
    res.json(getProduct(pid));
  });
  app.delete('/api/products/:id', (req, res) => {
    const pid = id(req);
    tx(db, () => {
      find('products', pid, 'Product');
      // History survives: rows keep the name/SKU snapshot and product_id becomes NULL.
      db.prepare('DELETE FROM products WHERE id=?').run(pid);
    });
    res.status(204).end();
  });

  // ---------- Categories ----------
  function categoryInput(body, currentId) {
    const v = validator(body);
    const c = { name: v.text('name', 'Category name', { required: true, max: 80 }), description: v.text('description', 'Description', { max: 500 }) };
    v.done();
    if (db.prepare('SELECT 1 FROM categories WHERE name=? AND id<>?').get(c.name, currentId ?? 0)) {
      throw new HttpError(409, 'A category with this name already exists', { name: 'This name is already in use' });
    }
    return c;
  }
  app.get('/api/categories', (req, res) => res.json(categoryStats(db)));
  app.post('/api/categories', (req, res) => {
    const c = categoryInput(req.body);
    const r = db.prepare('INSERT INTO categories (name, description, created_at, updated_at) VALUES (?,?,?,?)').run(c.name, c.description, now(), now());
    res.status(201).json(find('categories', r.lastInsertRowid, 'Category'));
  });
  app.put('/api/categories/:id', (req, res) => {
    const cid = id(req);
    find('categories', cid, 'Category');
    const c = categoryInput(req.body, cid);
    db.prepare('UPDATE categories SET name=?, description=?, updated_at=? WHERE id=?').run(c.name, c.description, now(), cid);
    res.json(find('categories', cid, 'Category'));
  });
  app.delete('/api/categories/:id', (req, res) => {
    const cid = id(req);
    const target = Number(req.query.reassignTo) || 0;
    tx(db, () => {
      find('categories', cid, 'Category');
      const { n } = db.prepare('SELECT COUNT(*) AS n FROM products WHERE category_id=?').get(cid);
      if (n > 0) {
        if (!target || target === cid) throw new HttpError(409, `Category has ${n} product(s). Choose another category to move them to.`);
        find('categories', target, 'Target category');
        db.prepare('UPDATE products SET category_id=?, updated_at=? WHERE category_id=?').run(target, now(), cid);
      }
      db.prepare('DELETE FROM categories WHERE id=?').run(cid);
    });
    res.status(204).end();
  });

  // ---------- Suppliers ----------
  const SUPPLIER_SELECT = `SELECT s.*,
    (SELECT COUNT(*) FROM products p WHERE p.supplier_id = s.id) AS product_count,
    (SELECT COUNT(*) FROM inventory_transactions t WHERE t.supplier_id = s.id) AS transaction_count
    FROM suppliers s`;
  const getSupplier = (sid) => {
    const row = db.prepare(`${SUPPLIER_SELECT} WHERE s.id=?`).get(sid);
    if (!row) throw new HttpError(404, 'Supplier not found');
    return row;
  };
  function supplierInput(body) {
    const v = validator(body);
    const s = {
      name: v.text('name', 'Supplier name', { required: true, max: 100 }),
      company_name: v.text('company_name', 'Company name', { required: true, max: 150 }),
      contact_person: v.text('contact_person', 'Contact person', { required: true, max: 100 }),
      email: v.text('email', 'Email', { required: true, max: 150 }),
      phone: v.text('phone', 'Phone', { required: true, max: 30 }),
      address: v.text('address', 'Address', { max: 300 }),
      notes: v.text('notes', 'Notes', { max: 2000 }),
    };
    if (s.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) v.fail('email', 'Enter a valid email address');
    if (s.phone && !/^\+?[\d\s().-]{6,}$/.test(s.phone)) v.fail('phone', 'Enter a valid phone number');
    v.done();
    return s;
  }
  app.get('/api/suppliers', (req, res) => {
    const q = String(req.query.q ?? '').toLowerCase();
    const rows = db.prepare(`${SUPPLIER_SELECT} ORDER BY s.name COLLATE NOCASE`).all();
    res.json(rows.filter((s) => !q || [s.name, s.company_name, s.contact_person, s.email, s.phone].some((f) => f.toLowerCase().includes(q))));
  });
  app.get('/api/suppliers/:id', (req, res) => {
    const sid = id(req);
    res.json({ ...getSupplier(sid), products: listProducts(db, { supplier: sid }), transactions: listTransactions(db, { supplier: sid, limit: 50 }) });
  });
  app.post('/api/suppliers', (req, res) => {
    const s = supplierInput(req.body);
    const r = db.prepare(`INSERT INTO suppliers (name, company_name, contact_person, email, phone, address, notes, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(...Object.values(s), now(), now());
    res.status(201).json(getSupplier(r.lastInsertRowid));
  });
  app.put('/api/suppliers/:id', (req, res) => {
    const sid = id(req);
    getSupplier(sid);
    const s = supplierInput(req.body);
    db.prepare('UPDATE suppliers SET name=?, company_name=?, contact_person=?, email=?, phone=?, address=?, notes=?, updated_at=? WHERE id=?')
      .run(...Object.values(s), now(), sid);
    res.json(getSupplier(sid));
  });
  app.delete('/api/suppliers/:id', (req, res) => {
    const sid = id(req);
    tx(db, () => {
      const s = getSupplier(sid);
      if (s.product_count || s.transaction_count) {
        throw new HttpError(409, `Cannot delete: ${s.product_count} product(s) and ${s.transaction_count} inventory record(s) refer to this supplier.`);
      }
      db.prepare('DELETE FROM suppliers WHERE id=?').run(sid);
    });
    res.status(204).end();
  });

  // ---------- Inventory ----------
  app.post('/api/inventory/:op', (req, res) => {
    const op = req.params.op;
    if (!['in', 'out', 'adjust'].includes(op)) throw new HttpError(404, 'Unknown operation');
    const result = tx(db, () => {
      const v = validator(req.body);
      const productId = v.int('product_id', 'Product', { min: 1 });
      const notes = v.text('notes', op === 'out' || op === 'adjust' ? 'Reason' : 'Notes', { required: op !== 'in', max: 500 });
      const quantity = v.int('quantity', op === 'adjust' ? 'Counted quantity' : 'Quantity', { min: op === 'adjust' ? 0 : 1 });
      const hasCost = op === 'in' && req.body?.unit_cost !== undefined && req.body.unit_cost !== '';
      const cost = hasCost ? v.money('unit_cost', 'Purchase cost') : null;
      v.done();
      const p = find('products', productId, 'Product');
      const delta = op === 'in' ? quantity : op === 'out' ? -quantity : quantity - p.quantity;
      if (delta === 0) throw new HttpError(400, 'Counted quantity matches current stock', { quantity: 'No change from current stock' });
      if (hasCost && req.body.update_cost) db.prepare('UPDATE products SET purchase_price_cents=? WHERE id=?').run(cost, p.id);
      return applyStockChange(db, productId, { in: 'IN', out: 'OUT', adjust: 'ADJUSTMENT' }[op], delta, notes, cost);
    });
    res.status(201).json(result);
  });
  app.get('/api/transactions', (req, res) => res.json(listTransactions(db, req.query)));

  // ---------- Dashboard, reports, search ----------
  app.get('/api/dashboard', (req, res) => res.json({
    summary: summary(db),
    categories: categoryStats(db),
    valuation: valuationTrend(db),
    recent: listTransactions(db, { limit: 8 }),
    attention: listProducts(db, { status: 'attention', sort: 'quantity' }),
    activity: db.prepare(`
      SELECT 'stock' AS kind, type || ' ' || CASE WHEN quantity > 0 THEN '+' ELSE '' END || quantity || ' · ' || product_name AS text, created_at AS at FROM inventory_transactions
      UNION ALL SELECT 'product', 'Product ' || CASE WHEN updated_at = created_at THEN 'added: ' ELSE 'updated: ' END || name, updated_at FROM products
      UNION ALL SELECT 'category', 'Category ' || CASE WHEN updated_at = created_at THEN 'added: ' ELSE 'updated: ' END || name, updated_at FROM categories
      UNION ALL SELECT 'supplier', 'Supplier ' || CASE WHEN updated_at = created_at THEN 'added: ' ELSE 'updated: ' END || name, updated_at FROM suppliers
      ORDER BY at DESC LIMIT 10`).all(),
  }));
  app.get('/api/reports', (req, res) => {
    const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    res.json({
      summary: summary(db),
      categories: categoryStats(db),
      movement: movement(db, days),
      attention: listProducts(db, { status: 'attention', sort: 'quantity' }),
      top: listProducts(db, { sort: 'stock_value', dir: 'desc' }).slice(0, 10),
    });
  });
  app.get('/api/search', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    if (!q) return res.json([]);
    const hit = (...fields) => fields.some((f) => f.toLowerCase().includes(q));
    res.json([
      ...listProducts(db, { q }).slice(0, 5).map((p) => ({ type: 'Product', label: p.name, detail: p.sku, to: `/products/${p.id}` })),
      ...db.prepare('SELECT * FROM suppliers').all().filter((s) => hit(s.name, s.company_name)).slice(0, 4)
        .map((s) => ({ type: 'Supplier', label: s.name, detail: s.company_name, to: `/suppliers/${s.id}` })),
      ...db.prepare('SELECT * FROM categories').all().filter((c) => hit(c.name)).slice(0, 3)
        .map((c) => ({ type: 'Category', label: c.name, detail: 'View products', to: `/products?category=${c.id}` })),
    ]);
  });

  // ---------- CSV exports ----------
  const day = () => new Date().toISOString().slice(0, 10);
  const productColumns = [['ID', 'id'], ['Name', 'name'], ['SKU', 'sku'], ['Barcode', 'barcode'], ['Category', 'category_name'],
    ['Supplier', 'supplier_name'], ['Quantity', 'quantity'], ['Minimum stock', 'min_stock'], ['Status', 'status'],
    ['Purchase price', 'purchase_price'], ['Selling price', 'selling_price'], ['Stock value', 'stock_value']];
  app.get('/api/export/:report', (req, res) => {
    const name = req.params.report;
    const file = `nexastock-${name}-${day()}.csv`;
    if (name === 'products') return sendCsv(res, file, productColumns, listProducts(db, req.query));
    if (name === 'low-stock') return sendCsv(res, file, productColumns, listProducts(db, { status: 'attention', sort: 'quantity' }));
    if (name === 'valuation') return sendCsv(res, file, productColumns, listProducts(db, { sort: 'stock_value', dir: 'desc' }));
    if (name === 'categories') return sendCsv(res, file, [['Category', 'name'], ['Products', 'product_count'], ['Units', 'quantity'], ['Value at cost', 'value']], categoryStats(db));
    if (name === 'transactions') {
      return sendCsv(res, file, [['Transaction ID', (t) => `TXN-${String(t.id).padStart(6, '0')}`], ['Product', 'product_name'], ['SKU', 'product_sku'],
        ['Type', 'type'], ['Quantity', 'quantity'], ['Previous stock', 'previous_stock'], ['Updated stock', 'new_stock'],
        ['Unit cost', 'unit_cost'], ['Date (UTC)', 'created_at'], ['Notes', 'notes']], listTransactions(db, req.query));
    }
    throw new HttpError(404, 'Unknown report');
  });

  // ---------- Settings ----------
  const settings = () => Object.fromEntries(db.prepare("SELECT key, value FROM application_settings WHERE key <> 'seeded'").all().map((r) => [r.key, r.value]));
  app.get('/api/settings', (req, res) => res.json(settings()));
  app.put('/api/settings', (req, res) => {
    const v = validator(req.body);
    const s = {
      business_name: v.text('business_name', 'Business name', { required: true, max: 100 }),
      user_name: v.text('user_name', 'Your name', { required: true, max: 80 }),
      user_email: v.text('user_email', 'Email', { required: true, max: 150 }),
      currency: v.text('currency', 'Currency', { required: true, max: 3 }),
      default_min_stock: String(v.int('default_min_stock', 'Default minimum stock')),
    };
    if (s.user_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.user_email)) v.fail('user_email', 'Enter a valid email address');
    if (!['INR', 'USD', 'EUR', 'GBP', 'AED'].includes(s.currency)) v.fail('currency', 'Unsupported currency');
    v.done();
    const put = db.prepare('INSERT INTO application_settings (key,value,updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at');
    tx(db, () => Object.entries(s).forEach(([k, val]) => put.run(k, val, now())));
    res.json(settings());
  });
  app.post('/api/settings/reset-demo', (req, res) => {
    if (req.body?.confirm !== 'RESET') throw new HttpError(400, 'Type RESET to confirm');
    seed(db);
    res.json({ ok: true });
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, fields: err.fields });
    if (err.status && err.status < 500) return res.status(err.status).json({ error: err.type === 'entity.too.large' ? 'Upload is too large' : 'Invalid request' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  });
  return app;
}
