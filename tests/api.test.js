import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { seed, seedIfEmpty } from '../server/seed.js';
import { createApp } from '../server/app.js';

let db, server, base, dir;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'nexa-'));
  db = openDb(join(dir, 'test.db'));
  seedIfEmpty(db);
  server = createApp(db).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });

async function call(method, path, body) {
  const res = await fetch(base + path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, body: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
}
const count = (table) => db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n;
const product = (over = {}) => ({ name: 'Test Item', sku: 'TST-1', category_id: 1, supplier_id: 1, purchase_price: 10.5, selling_price: 20, quantity: 5, min_stock: 2, ...over });
const supplier = { name: 'Acme', company_name: 'Acme Ltd', contact_person: 'Jo', email: 'jo@acme.example', phone: '+91 90000 00000' };

test('database initialises with the demo data set', () => {
  assert.equal(count('categories'), 5);
  assert.equal(count('suppliers'), 10);
  assert.equal(count('products'), 25);
  assert.ok(count('inventory_transactions') >= 15);
});

test('seeded ledger is consistent with stock', () => {
  for (const p of db.prepare('SELECT * FROM products').all()) {
    const rows = db.prepare('SELECT * FROM inventory_transactions WHERE product_id=? ORDER BY created_at, id').all(p.id);
    let stock = 0;
    for (const t of rows) {
      assert.equal(t.previous_stock, stock);
      assert.equal(t.new_stock, stock + t.quantity);
      stock = t.new_stock;
    }
    assert.equal(stock, p.quantity, p.sku);
  }
});

test('product create, read, update, delete', async () => {
  const c = await call('POST', '/products', product());
  assert.equal(c.status, 201);
  assert.equal(c.body.purchase_price, 10.5);
  assert.equal((await call('GET', `/products/${c.body.id}`)).body.transactions.length, 1);
  const u = await call('PUT', `/products/${c.body.id}`, product({ name: 'Renamed', quantity: 9, expected_quantity: 5 }));
  assert.equal(u.body.name, 'Renamed');
  assert.equal(u.body.quantity, 9);
  assert.equal((await call('PUT', `/products/${c.body.id}`, product({ expected_quantity: 5 }))).status, 409);
  assert.equal((await call('DELETE', `/products/${c.body.id}`)).status, 204);
  assert.equal((await call('GET', `/products/${c.body.id}`)).status, 404);
  const kept = db.prepare("SELECT * FROM inventory_transactions WHERE product_sku='TST-1'").all();
  assert.equal(kept.length, 2);
  assert.ok(kept.every((t) => t.product_id === null));
});

test('product validation and duplicate SKU', async () => {
  const bad = await call('POST', '/products', {});
  assert.equal(bad.status, 400);
  assert.ok(bad.body.fields.name && bad.body.fields.sku && bad.body.fields.category_id);
  assert.equal((await call('POST', '/products', product({ sku: 'ele-mse-001' }))).status, 409);
  assert.equal((await call('POST', '/products', product({ sku: 'NEG', quantity: -1 }))).status, 400);
});

test('category CRUD and reassignment', async () => {
  const a = await call('POST', '/categories', { name: 'Temp' });
  assert.equal(a.status, 201);
  assert.equal((await call('POST', '/categories', { name: 'temp' })).status, 409);
  assert.equal((await call('PUT', `/categories/${a.body.id}`, { name: 'Temp 2' })).body.name, 'Temp 2');
  assert.ok((await call('GET', '/categories')).body.some((c) => c.name === 'Temp 2'));
  const p = await call('POST', '/products', product({ sku: 'CAT-1', category_id: a.body.id }));
  assert.equal((await call('DELETE', `/categories/${a.body.id}`)).status, 409);
  assert.equal((await call('DELETE', `/categories/${a.body.id}?reassignTo=2`)).status, 204);
  assert.equal((await call('GET', `/products/${p.body.id}`)).body.category_id, 2);
});

test('supplier CRUD, search and protected delete', async () => {
  const s = await call('POST', '/suppliers', supplier);
  assert.equal(s.status, 201);
  assert.equal((await call('POST', '/suppliers', { ...supplier, email: 'nope' })).status, 400);
  assert.equal((await call('PUT', `/suppliers/${s.body.id}`, { ...supplier, name: 'Acme 2' })).body.name, 'Acme 2');
  assert.equal((await call('GET', '/suppliers?q=acme')).body.length, 1);
  assert.equal((await call('GET', `/suppliers/${s.body.id}`)).status, 200);
  assert.equal((await call('DELETE', `/suppliers/${s.body.id}`)).status, 204);
  assert.equal((await call('DELETE', '/suppliers/1')).status, 409);
});

test('stock in, out, adjustment and no negative stock', async () => {
  const p = (await call('POST', '/products', product({ sku: 'STK-1', quantity: 10, min_stock: 4 }))).body;
  const inn = await call('POST', '/inventory/in', { product_id: p.id, quantity: 5, unit_cost: 12, update_cost: true });
  assert.deepEqual([inn.body.previous_stock, inn.body.new_stock], [10, 15]);
  assert.equal((await call('GET', `/products/${p.id}`)).body.purchase_price, 12);
  assert.equal((await call('POST', '/inventory/out', { product_id: p.id, quantity: 12, notes: 'Sale' })).body.new_stock, 3);
  assert.equal((await call('GET', `/products/${p.id}`)).body.status, 'low');
  const before = count('inventory_transactions');
  assert.equal((await call('POST', '/inventory/out', { product_id: p.id, quantity: 4, notes: 'Too many' })).status, 409);
  assert.equal(count('inventory_transactions'), before);
  assert.equal((await call('POST', '/inventory/out', { product_id: p.id, quantity: 1 })).status, 400);
  assert.equal((await call('POST', '/inventory/adjust', { product_id: p.id, quantity: 0, notes: 'Damaged' })).body.quantity, -3);
  assert.equal((await call('GET', `/products/${p.id}`)).body.status, 'out');
  assert.ok((await call('GET', '/dashboard')).body.attention.some((x) => x.id === p.id));
});

test('a failed ledger insert rolls back the stock change', async () => {
  db.exec("CREATE TRIGGER boom BEFORE INSERT ON inventory_transactions BEGIN SELECT RAISE(ABORT,'boom'); END");
  const q = () => db.prepare('SELECT quantity FROM products WHERE id=1').get().quantity;
  const before = q();
  const log = console.error;
  console.error = () => {};
  const res = await call('POST', '/inventory/in', { product_id: 1, quantity: 3 });
  console.error = log;
  db.exec('DROP TRIGGER boom');
  assert.equal(res.status, 500);
  assert.equal(q(), before);
});

test('search, filter and sort', async () => {
  assert.equal((await call('GET', '/products?q=keyboard')).body.length, 1);
  assert.ok((await call('GET', '/products?category=1')).body.every((p) => p.category_id === 1));
  assert.ok((await call('GET', '/products?status=out')).body.every((p) => p.quantity === 0));
  const q = (await call('GET', '/products?sort=quantity&dir=desc')).body.map((p) => p.quantity);
  assert.deepEqual(q, [...q].sort((a, b) => b - a));
  assert.ok((await call('GET', '/transactions?type=OUT')).body.every((t) => t.type === 'OUT'));
  assert.equal((await call('GET', '/transactions?q=TXN-000001')).body.length, 1);
  assert.ok((await call('GET', '/search?q=mouse')).body.length >= 1);
});

test('dashboard and report figures match the database', async () => {
  const rows = db.prepare('SELECT * FROM products').all();
  const d = (await call('GET', '/dashboard')).body;
  assert.equal(d.summary.total_products, rows.length);
  assert.equal(d.summary.total_quantity, rows.reduce((s, p) => s + p.quantity, 0));
  assert.equal(d.summary.total_value, rows.reduce((s, p) => s + p.quantity * p.purchase_price_cents, 0) / 100);
  assert.equal(d.summary.out_of_stock, rows.filter((p) => p.quantity === 0).length);
  assert.equal(d.summary.low_stock, rows.filter((p) => p.quantity > 0 && p.quantity <= p.min_stock).length);
  assert.equal(d.summary.total_suppliers, count('suppliers'));
  assert.equal(d.valuation.at(-1).value, d.summary.total_value);
  assert.equal((await call('GET', '/reports?days=7')).body.movement.daily.length, 7);
});

test('CSV exports, including formula-injection escaping', async () => {
  await call('POST', '/products', product({ sku: 'CSV-1', name: '=HYPERLINK("x")' }));
  for (const r of ['products', 'low-stock', 'valuation', 'categories', 'transactions']) {
    const res = await call('GET', `/export/${r}`);
    assert.equal(res.status, 200, r);
    assert.ok(res.body.split('\r\n').length > 2, r);
  }
  assert.ok((await call('GET', '/export/products?q=CSV-1')).body.includes(`"'=HYPERLINK(""x"")"`));
});

test('settings persist and demo reset restores seed data', async () => {
  const s = { business_name: 'Shop', user_name: 'Sam', user_email: 'sam@x.example', currency: 'USD', default_min_stock: 5 };
  assert.equal((await call('PUT', '/settings', s)).body.currency, 'USD');
  assert.equal((await call('GET', '/settings')).body.business_name, 'Shop');
  assert.equal((await call('POST', '/settings/reset-demo', {})).status, 400);
  assert.equal((await call('POST', '/settings/reset-demo', { confirm: 'RESET' })).status, 200);
  assert.equal(count('products'), 25);
  seed(db);
  assert.equal(count('products'), 25);
});
