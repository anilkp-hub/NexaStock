import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Eye, ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, useApi } from '../api';
import { useAppState, useFormat } from '../context';
import type { Category, Product } from '../types';
import ProductForm from '../ProductForm';
import { Card, Confirm, Loading, PageHeader, SearchInput, StatusBadge, Table, type Column, type SortState } from '../ui';

export default function Products() {
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  const sort: SortState = { sort: get('sort') || 'name', dir: get('dir') === 'desc' ? 'desc' : 'asc' };
  const query = params.toString();
  const products = useApi<Product[]>(`/products?${query}`);
  const categories = useApi<Category[]>('/categories');
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const { toast } = useAppState();
  const f = useFormat();

  const columns: Column<Product>[] = [
    { key: 'name', label: 'Product', sort: true, render: (p) => (
      <div className="flex min-w-[190px] items-center gap-3">
        {p.image ? <img src={p.image} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <span className="muted flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-navy-700"><ImageIcon size={15} /></span>}
        <Link className="link" to={`/products/${p.id}`}>{p.name}</Link>
      </div>
    ) },
    { key: 'sku', label: 'SKU', sort: true, render: (p) => <span className="whitespace-nowrap font-mono text-xs">{p.sku}</span> },
    { key: 'category', label: 'Category', sort: true, render: (p) => p.category_name },
    { key: 'quantity', label: 'Qty', sort: true, right: true, render: (p) => f.num(p.quantity) },
    { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    { key: 'purchase_price', label: 'Cost', sort: true, right: true, render: (p) => f.money(p.purchase_price) },
    { key: 'selling_price', label: 'Price', sort: true, right: true, render: (p) => f.money(p.selling_price) },
    { key: 'actions', label: 'Actions', right: true, render: (p) => (
      <div className="flex justify-end">
        <Link className="icon-btn" to={`/products/${p.id}`} aria-label={`View ${p.name}`}><Eye size={15} /></Link>
        <button className="icon-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil size={15} /></button>
        <button className="icon-btn" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`}><Trash2 size={15} /></button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Products" sub="Manage your catalogue and stock levels">
        <a className="btn-secondary" href={`/api/export/products?${query}`} download><Download size={15} />Export CSV</a>
        <button className="btn-primary" onClick={() => setEditing('new')}><Plus size={15} />Add product</button>
      </PageHeader>
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <SearchInput value={get('q')} onChange={(q) => update({ q })} placeholder="Search name, SKU or barcode" />
          <select className="input sm:!w-48" aria-label="Filter by category" value={get('category')} onChange={(e) => update({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="input sm:!w-48" aria-label="Filter by stock status" value={get('status')} onChange={(e) => update({ status: e.target.value })}>
            <option value="">All stock levels</option><option value="ok">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option><option value="attention">Low or out</option>
          </select>
          {query && <button className="btn-secondary" onClick={() => setParams({}, { replace: true })}>Reset</button>}
        </div>
        {!products.data ? <Loading error={products.error} retry={products.reload} /> : (
          <>
            <Table columns={columns} rows={products.data} sort={sort} onSort={(s) => update({ sort: s.sort, dir: s.dir })} empty="No products match" />
            <p className="muted mt-3 text-xs">{products.data.length} product(s)</p>
          </>
        )}
      </Card>
      {editing && <ProductForm product={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={products.reload} />}
      {deleting && (
        <Confirm title="Delete product" message={`Delete "${deleting.name}"? This cannot be undone. Its transaction history is kept and marked as deleted.`}
          onClose={() => setDeleting(null)}
          onConfirm={async () => { await api(`/products/${deleting.id}`, 'DELETE'); toast('Product deleted'); setDeleting(null); products.reload(); }} />
      )}
    </>
  );
}
