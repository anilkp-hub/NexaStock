import { tx, now } from './db.js';

const categories = [
  ['Electronics', 'Devices, peripherals and accessories'],
  ['Office Supplies', 'Stationery and everyday desk essentials'],
  ['Furniture', 'Desks, chairs and storage'],
  ['Packaging', 'Boxes, tapes and shipping materials'],
  ['Cleaning & Safety', 'Janitorial products and protective equipment'],
];

// name, company, contact, email, phone, address
const suppliers = [
  ['BrightTech', 'BrightTech Distribution Pvt Ltd', 'Ananya Sharma', 'ananya@brighttech.example', '+91 98100 11001', '14 Nehru Place, New Delhi'],
  ['Peripheral Hub', 'Peripheral Hub LLP', 'Rohan Mehta', 'rohan@peripheralhub.example', '+91 98200 22002', '8 Lamington Road, Mumbai'],
  ['PaperTrail', 'PaperTrail Stationers', 'Priya Nair', 'priya@papertrail.example', '+91 98450 33003', '22 MG Road, Bengaluru'],
  ['InkWell', 'InkWell Trading Co', 'Arjun Das', 'arjun@inkwell.example', '+91 98300 44004', '5 Park Street, Kolkata'],
  ['ErgoWorks', 'ErgoWorks Furnishings', 'Sneha Iyer', 'sneha@ergoworks.example', '+91 98400 55005', '31 Anna Salai, Chennai'],
  ['SteelCraft', 'SteelCraft Industries', 'Vikram Singh', 'vikram@steelcraft.example', '+91 98140 66006', '77 Industrial Area, Ludhiana'],
  ['BoxWorld', 'BoxWorld Packaging', 'Kavya Reddy', 'kavya@boxworld.example', '+91 98480 77007', '9 Jeedimetla, Hyderabad'],
  ['SealRight', 'SealRight Supplies', 'Imran Khan', 'imran@sealright.example', '+91 98250 88008', '12 Narol, Ahmedabad'],
  ['PureShine', 'PureShine Hygiene', 'Meera Joshi', 'meera@pureshine.example', '+91 98220 99009', '40 Hadapsar, Pune'],
  ['SafeGuard', 'SafeGuard Equipment', 'Daniel Fernandes', 'daniel@safeguard.example', '+91 98230 10010', '6 Verna Estate, Goa'],
];

// name, sku, categoryIndex, supplierIndex, cost, price, quantity, min
const products = [
  ['Wireless Mouse', 'ELE-MSE-001', 1, 2, 450, 799, 84, 20],
  ['Mechanical Keyboard', 'ELE-KBD-002', 1, 2, 2200, 3499, 32, 10],
  ['27-inch Monitor', 'ELE-MON-003', 1, 1, 12500, 16999, 14, 5],
  ['USB-C Hub 7-in-1', 'ELE-HUB-004', 1, 1, 1400, 2299, 6, 12],
  ['Barcode Scanner', 'ELE-SCN-005', 1, 1, 2800, 4299, 0, 4],
  ['HD Webcam', 'ELE-CAM-006', 1, 2, 1700, 2699, 23, 8],
  ['A4 Copier Paper (500)', 'OFF-PPR-001', 2, 3, 240, 340, 310, 80],
  ['Gel Pens (Box of 50)', 'OFF-PEN-002', 2, 4, 320, 499, 45, 15],
  ['Hardcover Notebook', 'OFF-NTB-003', 2, 3, 95, 180, 9, 30],
  ['Heavy-Duty Stapler', 'OFF-STP-004', 2, 4, 260, 449, 28, 10],
  ['Whiteboard Markers (12)', 'OFF-MRK-005', 2, 4, 180, 299, 0, 20],
  ['Ergonomic Office Chair', 'FUR-CHR-001', 3, 5, 6200, 9499, 18, 5],
  ['Standing Desk', 'FUR-DSK-002', 3, 5, 14500, 21999, 7, 3],
  ['3-Drawer Filing Cabinet', 'FUR-CAB-003', 3, 6, 4800, 6999, 3, 4],
  ['Steel Storage Rack', 'FUR-RCK-004', 3, 6, 3100, 4599, 22, 6],
  ['Corrugated Box Medium', 'PKG-BOX-001', 4, 7, 22, 38, 1200, 300],
  ['Corrugated Box Large', 'PKG-BOX-002', 4, 7, 36, 60, 180, 200],
  ['Packing Tape (6 rolls)', 'PKG-TAP-003', 4, 8, 210, 330, 96, 40],
  ['Bubble Wrap Roll 50m', 'PKG-BBL-004', 4, 8, 540, 850, 0, 10],
  ['Stretch Film Roll', 'PKG-FLM-005', 4, 8, 380, 590, 41, 15],
  ['Floor Cleaner 5L', 'CLN-FLR-001', 5, 9, 290, 450, 37, 12],
  ['Hand Sanitizer 1L', 'CLN-SAN-002', 5, 9, 160, 275, 8, 25],
  ['Safety Helmet', 'CLN-HLM-003', 5, 10, 240, 420, 54, 15],
  ['Nitrile Gloves (100)', 'CLN-GLV-004', 5, 10, 410, 620, 66, 20],
  ['Fire Extinguisher 2kg', 'CLN-FEX-005', 5, 10, 950, 1450, 12, 6],
];

const DAY = 86400000;

export function seed(db) {
  tx(db, () => {
    db.exec(`DELETE FROM inventory_transactions; DELETE FROM products; DELETE FROM suppliers;
             DELETE FROM categories; DELETE FROM application_settings; DELETE FROM sqlite_sequence;`);
    const end = Date.now() - 3600000;
    const at = (daysAgo) => new Date(end - daysAgo * DAY).toISOString();
    const start = at(30);

    const addCat = db.prepare('INSERT INTO categories (name, description, created_at, updated_at) VALUES (?,?,?,?)');
    categories.forEach(([n, d]) => addCat.run(n, d, start, start));
    const addSup = db.prepare(`INSERT INTO suppliers (name, company_name, contact_person, email, phone, address, notes, created_at, updated_at)
                               VALUES (?,?,?,?,?,?,?,?,?)`);
    suppliers.forEach((s) => addSup.run(...s, 'Payment terms: 30 days', start, start));

    const addProduct = db.prepare(`INSERT INTO products (name, sku, barcode, category_id, supplier_id, description,
      purchase_price_cents, selling_price_cents, quantity, min_stock, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
    const addTx = db.prepare(`INSERT INTO inventory_transactions (product_id, product_name, product_sku, supplier_id, type,
      quantity, previous_stock, new_stock, unit_cost_cents, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);

    const events = [];
    products.forEach(([name, sku, cat, sup, cost, price, qty, min], i) => {
      // Later movements; the opening quantity is derived so history ends at qty.
      const moves = [];
      if (i % 2 === 0) moves.push(['OUT', -(5 + (i % 7)), 20 - (i % 18), 'Customer order']);
      if (i % 3 === 0) moves.push(['IN', 6 + (i % 5), 12 - (i % 11), 'Purchase order received']);
      if (i % 4 === 1) moves.push(['OUT', -(3 + (i % 4)), (i % 6) + 0.5, 'Sales dispatch']);
      if (i % 9 === 4) moves.push(['ADJUSTMENT', -2, 0.25 + i / 100, 'Cycle count correction']);
      moves.sort((a, b) => b[2] - a[2]);
      let opening = qty - moves.reduce((sum, m) => sum + m[1], 0);
      // History must never dip below zero: top up the opening count and ship the surplus later.
      let running = opening, lowest = opening;
      for (const m of moves) lowest = Math.min(lowest, (running += m[1]));
      if (lowest < 0) {
        opening -= lowest;
        moves.push(['OUT', lowest, 0.1 + i / 1000, 'Sales dispatch']);
      }

      const id = Number(addProduct.run(name, sku, `890${String(1000000000 + i * 7919).slice(-10)}`, cat, sup,
        `${name} supplied by ${suppliers[sup - 1][0]}.`, cost * 100, price * 100, qty, min, start, start).lastInsertRowid);

      let stock = 0;
      for (const [type, delta, daysAgo, note] of [['IN', opening, 29 - i / 100, 'Opening stock'], ...moves]) {
        events.push([id, name, sku, sup, type, delta, stock, stock + delta, cost * 100, note, at(daysAgo)]);
        stock += delta;
      }
    });
    events.sort((a, b) => a[10].localeCompare(b[10])).forEach((e) => addTx.run(...e));

    const set = db.prepare('INSERT INTO application_settings (key, value, updated_at) VALUES (?,?,?)');
    Object.entries({
      business_name: 'NexaStock Demo Store', user_name: 'Alex Morgan', user_email: 'alex@nexastock.example',
      currency: 'INR', default_min_stock: '10', seeded: '1',
    }).forEach(([k, v]) => set.run(k, v, now()));
  });
}
export function seedIfEmpty(db) {
  if (!db.prepare("SELECT 1 FROM application_settings WHERE key='seeded'").get()) seed(db);
}
