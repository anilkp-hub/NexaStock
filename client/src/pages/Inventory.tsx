import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownToLine, ArrowUpFromLine, SlidersHorizontal } from 'lucide-react';
import { api, useApi } from '../api';
import { useAppState } from '../context';
import type { Product, Transaction } from '../types';
import TransactionTable from '../TransactionTable';
import { Card, Confirm, Field, FormFooter, Loading, PageHeader, StatusBadge, required, useForm } from '../ui';

const OPS = {
  in: { label: 'Stock in', icon: ArrowDownToLine, qty: 'Quantity received *', notes: 'Notes' },
  out: { label: 'Stock out', icon: ArrowUpFromLine, qty: 'Quantity removed *', notes: 'Reason *' },
  adjust: { label: 'Adjustment', icon: SlidersHorizontal, qty: 'Counted quantity (new total) *', notes: 'Adjustment reason *' },
};
type Op = keyof typeof OPS;

function MovementForm({ op, products, initial, onDone }: { op: Op; products: Product[]; initial: string; onDone: () => void }) {
  const f = useForm({ product_id: initial, quantity: '', unit_cost: '', update_cost: false, notes: '' });
  const [pending, setPending] = useState(false);
  const { toast } = useAppState();
  const p = products.find((x) => String(x.id) === f.values.product_id);
  const qty = Number(f.values.quantity);
  const preview = p && f.values.quantity !== '' && Number.isInteger(qty) ? (op === 'in' ? p.quantity + qty : op === 'out' ? p.quantity - qty : qty) : null;
  const meta = OPS[op];

  const validate = (v: typeof f.values) => {
    const e = required(v, { product_id: 'Product', quantity: 'Quantity', ...(op !== 'in' && { notes: op === 'out' ? 'Reason' : 'Adjustment reason' }) });
    if (!e.quantity && !(Number.isInteger(qty) && qty >= (op === 'adjust' ? 0 : 1))) e.quantity = op === 'adjust' ? 'Enter a whole number, 0 or more' : 'Enter a whole number above 0';
    if (!e.quantity && op === 'out' && p && qty > p.quantity) e.quantity = `Only ${p.quantity} available`;
    if (!e.quantity && op === 'adjust' && p && qty === p.quantity) e.quantity = 'No change from current stock';
    if (v.unit_cost !== '' && !(Number(v.unit_cost) >= 0)) e.unit_cost = 'Enter 0 or more';
    return e;
  };
  const save = async () => {
    const t = await api<Transaction>(`/inventory/${op}`, 'POST', f.values);
    toast(`${meta.label} saved: ${t.product_name} is now ${t.new_stock}`);
    onDone();
  };

  return (
    <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={f.submit(validate, async () => (op === 'adjust' ? setPending(true) : save()))}>
      <Field label="Product *" error={f.errors.product_id} className="sm:col-span-2">
        {(id) => (
          <select id={id} className="input" value={f.values.product_id} onChange={(e) => f.set('product_id', e.target.value)}>
            <option value="">Select a product…</option>
            {products.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.sku}) — {x.quantity} in stock</option>)}
          </select>
        )}
      </Field>
      {p && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-navy-900 sm:col-span-2">
          <StatusBadge status={p.status} /><span>Current stock <b>{p.quantity}</b></span>
          {preview !== null && <span>→ after saving <b className={preview < 0 ? 'text-red-600' : ''}>{preview}</b></span>}
        </div>
      )}
      <Field label={meta.qty} error={f.errors.quantity}>{(id) => <input id={id} type="number" min={0} step={1} className="input" value={f.values.quantity} onChange={(e) => f.set('quantity', e.target.value)} />}</Field>
      {op === 'in' && (
        <Field label="Unit purchase cost (optional)" error={f.errors.unit_cost}>
          {(id) => <input id={id} type="number" min={0} step="0.01" placeholder={p ? String(p.purchase_price) : ''} className="input" value={f.values.unit_cost} onChange={(e) => f.set('unit_cost', e.target.value)} />}
        </Field>
      )}
      {op === 'in' && f.values.unit_cost !== '' && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.values.update_cost} onChange={(e) => f.set('update_cost', e.target.checked)} />Also set this as the product's purchase price</label>
      )}
      <Field label={meta.notes} error={f.errors.notes} className="sm:col-span-2">{(id) => <textarea id={id} rows={3} maxLength={500} className="input" value={f.values.notes} onChange={(e) => f.set('notes', e.target.value)} />}</Field>
      <FormFooter error={f.formError} busy={f.busy} label={`Save ${meta.label.toLowerCase()}`} />
      {pending && p && (
        <Confirm title="Authorize stock correction" confirmLabel="Apply correction" onClose={() => setPending(false)}
          message={`Change ${p.name} from ${p.quantity} to ${qty}? This is logged permanently with your reason.`} onConfirm={save} />
      )}
    </form>
  );
}

export default function Inventory() {
  const [params] = useSearchParams();
  const [op, setOp] = useState<Op>('in');
  const [round, setRound] = useState(0);
  const products = useApi<Product[]>('/products');
  const recent = useApi<Transaction[]>('/transactions?limit=6');
  return (
    <>
      <PageHeader title="Inventory" sub="Receive, issue and correct stock" />
      <Card className="max-w-3xl">
        <div role="tablist" className="mb-5 flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-navy-900">
          {(Object.keys(OPS) as Op[]).map((k) => {
            const Icon = OPS[k].icon;
            return (
              <button key={k} role="tab" aria-selected={op === k} onClick={() => setOp(k)} className={`btn flex-1 !px-2 ${op === k ? 'bg-white text-blue-600 shadow-sm dark:bg-navy-700 dark:text-blue-300' : 'muted'}`}>
                <Icon size={15} />{OPS[k].label}
              </button>
            );
          })}
        </div>
        {!products.data ? <Loading error={products.error} retry={products.reload} /> : (
          <MovementForm key={`${op}-${round}`} op={op} products={products.data} initial={round ? '' : params.get('product') ?? ''}
            onDone={() => { setRound(round + 1); products.reload(); recent.reload(); }} />
        )}
      </Card>
      <Card title="Latest movements" className="mt-4">{recent.data ? <TransactionTable rows={recent.data} /> : <Loading error={recent.error} />}</Card>
    </>
  );
}
