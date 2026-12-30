import type { ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi } from './api';
import { useAppState } from './context';
import type { Category, Product, Supplier } from './types';
import { Field, FormFooter, Loading, Modal, required, useForm } from './ui';

/** Downscale in the browser so stored images stay small. */
function resize(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 480 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file is not a readable image')); };
    img.src = url;
  });
}

export default function ProductForm({ product, onClose, onSaved }: { product?: Product; onClose: () => void; onSaved: () => void }) {
  const categories = useApi<Category[]>('/categories');
  const suppliers = useApi<Supplier[]>('/suppliers');
  const { toast, settings } = useAppState();
  const p = product;
  const f = useForm({
    name: p?.name ?? '', sku: p?.sku ?? '', barcode: p?.barcode ?? '', category_id: String(p?.category_id ?? ''), supplier_id: String(p?.supplier_id ?? ''),
    description: p?.description ?? '', purchase_price: String(p?.purchase_price ?? ''), selling_price: String(p?.selling_price ?? ''),
    quantity: String(p?.quantity ?? 0), min_stock: String(p?.min_stock ?? settings.default_min_stock), image: p?.image ?? '',
  });

  const validate = (v: typeof f.values) => {
    const e = required(v, { name: 'Product name', sku: 'SKU', category_id: 'Category', supplier_id: 'Supplier', purchase_price: 'Purchase price', selling_price: 'Selling price', quantity: 'Available quantity', min_stock: 'Minimum stock' });
    for (const k of ['purchase_price', 'selling_price'] as const) if (!e[k] && !(Number(v[k]) >= 0)) e[k] = 'Enter 0 or more';
    for (const k of ['quantity', 'min_stock'] as const) if (!e[k] && !(Number.isInteger(Number(v[k])) && Number(v[k]) >= 0)) e[k] = 'Enter a whole number, 0 or more';
    return e;
  };
  const save = async (v: typeof f.values) => {
    await api(p ? `/products/${p.id}` : '/products', p ? 'PUT' : 'POST', { ...v, expected_quantity: p?.quantity });
    toast(p ? 'Product updated' : 'Product added');
    onSaved();
    onClose();
  };
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try { f.set('image', await resize(file)); } catch (err) { toast((err as Error).message, 'error'); }
  };

  const input = (key: keyof typeof f.values, label: string, extra: object = {}) => (
    <Field label={label} error={f.errors[key]}>
      {(id) => <input id={id} className="input" value={f.values[key]} onChange={(e) => f.set(key, e.target.value)} {...extra} />}
    </Field>
  );
  const select = (key: 'category_id' | 'supplier_id', label: string, options: { id: number; name: string }[]) => (
    <Field label={label} error={f.errors[key]}>
      {(id) => (
        <select id={id} className="input" value={f.values[key]} onChange={(e) => f.set(key, e.target.value)}>
          <option value="">Select…</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}
    </Field>
  );

  return (
    <Modal title={p ? 'Edit product' : 'Add product'} onClose={onClose} wide>
      {!categories.data || !suppliers.data ? <Loading error={categories.error || suppliers.error} /> : (
        <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={f.submit(validate, save)}>
          {(!categories.data.length || !suppliers.data.length) && (
            <p className="text-sm text-amber-600 sm:col-span-2">Add a <Link className="underline" to="/categories">category</Link> and a <Link className="underline" to="/suppliers">supplier</Link> first.</p>
          )}
          {input('name', 'Product name *', { autoFocus: true })}
          {input('sku', 'SKU *')}
          {select('category_id', 'Category *', categories.data)}
          {select('supplier_id', 'Supplier *', suppliers.data)}
          {input('purchase_price', 'Purchase price *', { type: 'number', min: 0, step: '0.01' })}
          {input('selling_price', 'Selling price *', { type: 'number', min: 0, step: '0.01' })}
          {input('quantity', p ? 'Available quantity * (changes are logged)' : 'Available quantity *', { type: 'number', min: 0, step: 1 })}
          {input('min_stock', 'Minimum stock threshold *', { type: 'number', min: 0, step: 1 })}
          {input('barcode', 'Barcode')}
          <Field label="Product image" error={f.errors.image}>
            {(id) => (
              <div className="flex items-center gap-3">
                {f.values.image && <img src={f.values.image} alt="Preview" className="h-10 w-10 rounded-lg object-cover" />}
                <input id={id} type="file" accept="image/png,image/jpeg,image/webp" className="min-w-0 text-xs" onChange={pick} />
                {f.values.image && <button type="button" className="text-xs text-red-600" onClick={() => f.set('image', '')}>Remove</button>}
              </div>
            )}
          </Field>
          <Field label="Description" error={f.errors.description} className="sm:col-span-2">
            {(id) => <textarea id={id} className="input" rows={3} value={f.values.description} onChange={(e) => f.set('description', e.target.value)} />}
          </Field>
          <FormFooter error={f.formError} busy={f.busy} onCancel={onClose} label={p ? 'Save changes' : 'Add product'} />
        </form>
      )}
    </Modal>
  );
}
