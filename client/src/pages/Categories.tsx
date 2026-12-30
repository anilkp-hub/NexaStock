import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api, useApi } from '../api';
import { useAppState, useFormat } from '../context';
import type { Category } from '../types';
import { Confirm, Empty, Field, FormFooter, Loading, Modal, PageHeader, required, useForm } from '../ui';

function CategoryForm({ category, onClose, onSaved }: { category?: Category; onClose: () => void; onSaved: () => void }) {
  const f = useForm({ name: category?.name ?? '', description: category?.description ?? '' });
  const { toast } = useAppState();
  return (
    <Modal title={category ? 'Edit category' : 'Add category'} onClose={onClose}>
      <form noValidate className="grid gap-4" onSubmit={f.submit((v) => required(v, { name: 'Category name' }), async (v) => {
        await api(category ? `/categories/${category.id}` : '/categories', category ? 'PUT' : 'POST', v);
        toast(category ? 'Category updated' : 'Category added'); onSaved(); onClose();
      })}>
        <Field label="Name *" error={f.errors.name}>{(id) => <input id={id} autoFocus maxLength={80} className="input" value={f.values.name} onChange={(e) => f.set('name', e.target.value)} />}</Field>
        <Field label="Description" error={f.errors.description}>{(id) => <textarea id={id} rows={3} maxLength={500} className="input" value={f.values.description} onChange={(e) => f.set('description', e.target.value)} />}</Field>
        <FormFooter error={f.formError} busy={f.busy} onCancel={onClose} label="Save category" />
      </form>
    </Modal>
  );
}

function DeleteCategory({ category, others, onClose, onDone }: { category: Category; others: Category[]; onClose: () => void; onDone: () => void }) {
  const [target, setTarget] = useState('');
  const { toast } = useAppState();
  const n = category.product_count;
  return (
    <Confirm title="Delete category" onClose={onClose} disabled={n > 0 && !target}
      message={n ? `"${category.name}" contains ${n} product(s). Move them to another category to delete it.` : `Delete "${category.name}"?`}
      onConfirm={async () => { await api(`/categories/${category.id}${target ? `?reassignTo=${target}` : ''}`, 'DELETE'); toast('Category deleted'); onDone(); onClose(); }}>
      {n > 0 && (
        <select className="input mt-3" aria-label="Move products to" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Move products to…</option>
          {others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
    </Confirm>
  );
}

export default function Categories() {
  const { data, error, reload } = useApi<Category[]>('/categories');
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const f = useFormat();
  return (
    <>
      <PageHeader title="Categories" sub="Group products for filtering and reporting"><button className="btn-primary" onClick={() => setEditing('new')}><Plus size={15} />Add category</button></PageHeader>
      {!data ? <Loading error={error} retry={reload} /> : !data.length ? <Empty text="No categories yet" /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((c) => (
            <div key={c.id} className="card flex flex-col p-5 transition hover:-translate-y-0.5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="break-words font-semibold">{c.name}</h2>
                <div className="flex">
                  <button className="icon-btn" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil size={15} /></button>
                  <button className="icon-btn" onClick={() => setDeleting(c)} aria-label={`Delete ${c.name}`}><Trash2 size={15} /></button>
                </div>
              </div>
              <p className="muted mt-1 flex-1 text-sm">{c.description || 'No description'}</p>
              <div className="mt-4 flex items-center justify-between text-sm">
                <Link className="font-medium text-blue-600 dark:text-blue-400" to={`/products?category=${c.id}`}>{c.product_count} product(s)</Link>
                <span className="muted">{f.money(c.value)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <CategoryForm category={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {deleting && <DeleteCategory category={deleting} others={data!.filter((c) => c.id !== deleting.id)} onClose={() => setDeleting(null)} onDone={reload} />}
    </>
  );
}
