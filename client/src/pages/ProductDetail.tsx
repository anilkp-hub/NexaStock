import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight, Pencil, Trash2 } from 'lucide-react';
import { api, useApi } from '../api';
import { dateTime, useAppState, useFormat } from '../context';
import type { Product, Transaction } from '../types';
import ProductForm from '../ProductForm';
import TransactionTable from '../TransactionTable';
import { Card, Confirm, Loading, PageHeader, StatusBadge } from '../ui';

export default function ProductDetail() {
  const { id } = useParams();
  const { data: p, error, reload } = useApi<Product & { transactions: Transaction[] }>(`/products/${id}`);
  const [mode, setMode] = useState<'edit' | 'delete' | null>(null);
  const navigate = useNavigate();
  const { toast } = useAppState();
  const f = useFormat();
  if (!p) return <Loading error={error} />;
  const facts: [string, React.ReactNode][] = [
    ['Product ID', p.id], ['SKU', p.sku], ['Barcode', p.barcode || '—'], ['Category', p.category_name],
    ['Supplier', <Link className="link" to={`/suppliers/${p.supplier_id}`}>{p.supplier_name}</Link>],
    ['Available quantity', f.num(p.quantity)], ['Minimum stock', f.num(p.min_stock)], ['Purchase price', f.money(p.purchase_price)],
    ['Selling price', f.money(p.selling_price)], ['Stock value', f.money(p.stock_value)], ['Created', dateTime(p.created_at)], ['Updated', dateTime(p.updated_at)],
  ];
  return (
    <>
      <Link to="/products" className="muted mb-3 inline-flex items-center gap-1 text-sm hover:text-blue-600"><ArrowLeft size={14} />Products</Link>
      <PageHeader title={p.name} sub={p.sku}>
        <Link className="btn-primary" to={`/inventory?product=${p.id}`}><ArrowLeftRight size={15} />Move stock</Link>
        <button className="btn-secondary" onClick={() => setMode('edit')}><Pencil size={15} />Edit</button>
        <button className="btn-secondary" onClick={() => setMode('delete')}><Trash2 size={15} />Delete</button>
      </PageHeader>
      <Card>
        <div className="flex flex-col gap-6 md:flex-row">
          {p.image && <img src={p.image} alt={p.name} className="h-44 w-44 rounded-xl object-cover" />}
          <div className="flex-1">
            <StatusBadge status={p.status} />
            <p className="muted my-3 text-sm">{p.description || 'No description'}</p>
            <dl className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-4">
              {facts.map(([k, v]) => <div key={k}><dt className="muted text-xs">{k}</dt><dd className="mt-0.5 break-words font-medium">{v}</dd></div>)}
            </dl>
          </div>
        </div>
      </Card>
      <Card title="Transaction history" className="mt-4"><TransactionTable rows={p.transactions} /></Card>
      {mode === 'edit' && <ProductForm product={p} onClose={() => setMode(null)} onSaved={reload} />}
      {mode === 'delete' && (
        <Confirm title="Delete product" message={`Delete "${p.name}"? Its transaction history is kept.`} onClose={() => setMode(null)}
          onConfirm={async () => { await api(`/products/${p.id}`, 'DELETE'); toast('Product deleted'); navigate('/products'); }} />
      )}
    </>
  );
}
