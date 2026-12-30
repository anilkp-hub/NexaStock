import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, useApi } from '../api';
import { dateTime, useAppState, useFormat } from '../context';
import type { Product, Supplier, Transaction } from '../types';
import TransactionTable from '../TransactionTable';
import { Card, Confirm, Field, FormFooter, Loading, Modal, PageHeader, SearchInput, StatusBadge, Table, required, useForm, type Column } from '../ui';

const FIELDS = [
  ['name', 'Supplier name *'], ['company_name', 'Company name *'], ['contact_person', 'Contact person *'],
  ['email', 'Email *'], ['phone', 'Phone *'], ['address', 'Address'],
] as const;

function SupplierForm({ supplier, onClose, onSaved }: { supplier?: Supplier; onClose: () => void; onSaved: () => void }) {
  const f = useForm({
    name: supplier?.name ?? '', company_name: supplier?.company_name ?? '', contact_person: supplier?.contact_person ?? '',
    email: supplier?.email ?? '', phone: supplier?.phone ?? '', address: supplier?.address ?? '', notes: supplier?.notes ?? '',
  });
  const { toast } = useAppState();
  const validate = (v: typeof f.values) => {
    const e = required(v, { name: 'Supplier name', company_name: 'Company name', contact_person: 'Contact person', email: 'Email', phone: 'Phone' });
    if (!e.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Enter a valid email address';
    if (!e.phone && !/^\+?[\d\s().-]{6,}$/.test(v.phone.trim())) e.phone = 'Enter a valid phone number';
    return e;
  };
  return (
    <Modal title={supplier ? 'Edit supplier' : 'Add supplier'} onClose={onClose} wide>
      <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={f.submit(validate, async (v) => {
        await api(supplier ? `/suppliers/${supplier.id}` : '/suppliers', supplier ? 'PUT' : 'POST', v);
        toast(supplier ? 'Supplier updated' : 'Supplier added'); onSaved(); onClose();
      })}>
        {FIELDS.map(([k, label]) => (
          <Field key={k} label={label} error={f.errors[k]}>{(id) => <input id={id} type={k === 'email' ? 'email' : 'text'} className="input" value={f.values[k]} onChange={(e) => f.set(k, e.target.value)} />}</Field>
        ))}
        <Field label="Notes" error={f.errors.notes} className="sm:col-span-2">{(id) => <textarea id={id} rows={3} className="input" value={f.values.notes} onChange={(e) => f.set('notes', e.target.value)} />}</Field>
        <FormFooter error={f.formError} busy={f.busy} onCancel={onClose} label="Save supplier" />
      </form>
    </Modal>
  );
}

function DeleteSupplier({ supplier, onClose, onDone }: { supplier: Supplier; onClose: () => void; onDone: () => void }) {
  const { toast } = useAppState();
  const blocked = supplier.product_count > 0 || supplier.transaction_count > 0;
  return (
    <Confirm title="Delete supplier" onClose={onClose} disabled={blocked}
      message={blocked
        ? `"${supplier.name}" cannot be deleted: ${supplier.product_count} product(s) and ${supplier.transaction_count} inventory record(s) refer to it. Deleting it would break your history.`
        : `Delete "${supplier.name}"? This cannot be undone.`}
      onConfirm={async () => { await api(`/suppliers/${supplier.id}`, 'DELETE'); toast('Supplier deleted'); onDone(); }} />
  );
}

export default function Suppliers() {
  const [q, setQ] = useState('');
  const { data, error, reload } = useApi<Supplier[]>(`/suppliers?q=${encodeURIComponent(q)}`);
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Supplier | null>(null);
  const columns: Column<Supplier>[] = [
    { key: 'name', label: 'Supplier', render: (s) => <div className="min-w-[170px]"><Link className="link" to={`/suppliers/${s.id}`}>{s.name}</Link><div className="muted text-xs">{s.company_name}</div></div> },
    { key: 'contact', label: 'Contact', render: (s) => s.contact_person },
    { key: 'email', label: 'Email', render: (s) => <a className="hover:text-blue-600" href={`mailto:${s.email}`}>{s.email}</a> },
    { key: 'phone', label: 'Phone', render: (s) => <span className="whitespace-nowrap">{s.phone}</span> },
    { key: 'products', label: 'Products', right: true, render: (s) => s.product_count },
    { key: 'actions', label: 'Actions', right: true, render: (s) => (
      <div className="flex justify-end">
        <Link className="icon-btn" to={`/suppliers/${s.id}`} aria-label={`View ${s.name}`}><Eye size={15} /></Link>
        <button className="icon-btn" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}><Pencil size={15} /></button>
        <button className="icon-btn" onClick={() => setDeleting(s)} aria-label={`Delete ${s.name}`}><Trash2 size={15} /></button>
      </div>
    ) },
  ];
  return (
    <>
      <PageHeader title="Suppliers" sub="Your vendors and their contacts"><button className="btn-primary" onClick={() => setEditing('new')}><Plus size={15} />Add supplier</button></PageHeader>
      <Card>
        <div className="mb-4 flex"><SearchInput value={q} onChange={setQ} placeholder="Search suppliers" /></div>
        {!data ? <Loading error={error} retry={reload} /> : <Table columns={columns} rows={data} empty="No suppliers match" />}
      </Card>
      {editing && <SupplierForm supplier={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {deleting && <DeleteSupplier supplier={deleting} onClose={() => setDeleting(null)} onDone={() => { setDeleting(null); reload(); }} />}
    </>
  );
}

export function SupplierDetail() {
  const { id } = useParams();
  const { data: s, error, reload } = useApi<Supplier & { products: Product[]; transactions: Transaction[] }>(`/suppliers/${id}`);
  const [mode, setMode] = useState<'edit' | 'delete' | null>(null);
  const navigate = useNavigate();
  const f = useFormat();
  if (!s) return <Loading error={error} />;
  return (
    <>
      <Link to="/suppliers" className="muted mb-3 inline-flex items-center gap-1 text-sm hover:text-blue-600"><ArrowLeft size={14} />Suppliers</Link>
      <PageHeader title={s.name} sub={s.company_name}>
        <button className="btn-secondary" onClick={() => setMode('edit')}><Pencil size={15} />Edit</button>
        <button className="btn-secondary" onClick={() => setMode('delete')}><Trash2 size={15} />Delete</button>
      </PageHeader>
      <Card>
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {([['Contact person', s.contact_person], ['Email', s.email], ['Phone', s.phone], ['Address', s.address], ['Notes', s.notes], ['Added', dateTime(s.created_at)], ['Updated', dateTime(s.updated_at)]] as const)
            .map(([k, v]) => <div key={k}><dt className="muted text-xs">{k}</dt><dd className="mt-0.5 break-words font-medium">{v || '—'}</dd></div>)}
        </dl>
      </Card>
      <Card title={`Products supplied (${s.products.length})`} className="mt-4">
        <Table rows={s.products} empty="No products yet" columns={[
          { key: 'name', label: 'Product', render: (p) => <Link className="link" to={`/products/${p.id}`}>{p.name}</Link> },
          { key: 'sku', label: 'SKU', render: (p) => p.sku },
          { key: 'qty', label: 'Qty', right: true, render: (p) => p.quantity },
          { key: 'value', label: 'Stock value', right: true, render: (p) => f.money(p.stock_value) },
          { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
        ]} />
      </Card>
      <Card title="Recent inventory records" className="mt-4"><TransactionTable rows={s.transactions} /></Card>
      {mode === 'edit' && <SupplierForm supplier={s} onClose={() => setMode(null)} onSaved={reload} />}
      {mode === 'delete' && <DeleteSupplier supplier={s} onClose={() => setMode(null)} onDone={() => navigate('/suppliers')} />}
    </>
  );
}
