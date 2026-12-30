import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, CheckCircle2, Inbox, Loader2, Search, X, XCircle } from 'lucide-react';
import type { Status } from './types';
import { ApiError } from './api';

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{sub && <p className="muted mt-1 text-sm">{sub}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card min-w-0 p-5 ${className}`}>
      {title && <div className="mb-4 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, icon }: { label: string; value: string; hint?: string; icon: ReactNode }) {
  return (
    <div className="card min-w-0 p-5 transition hover:-translate-y-0.5">
      <div className="muted flex items-center justify-between text-sm">{label}<span className="text-blue-600 dark:text-blue-400">{icon}</span></div>
      <div className="mt-2 truncate text-2xl font-semibold tracking-tight" title={value}>{value}</div>
      {hint && <div className="muted mt-1 text-xs">{hint}</div>}
    </div>
  );
}

const STATUS = {
  ok: { label: 'In stock', icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400' },
  low: { label: 'Low stock', icon: AlertTriangle, cls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400' },
  out: { label: 'Out of stock', icon: XCircle, cls: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400' },
};
export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS[status];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}><s.icon size={12} />{s.label}</span>;
}

export function Loading({ error, retry }: { error?: string; retry?: () => void }) {
  if (error) return <div className="card p-8 text-center"><p className="text-sm text-red-600 dark:text-red-400">{error}</p>{retry && <button className="btn-secondary mt-3" onClick={retry}>Try again</button>}</div>;
  return <div className="muted flex justify-center p-12"><Loader2 className="animate-spin" aria-label="Loading" /></div>;
}

export function Empty({ text }: { text: string }) {
  return <div className="muted flex flex-col items-center gap-2 py-10 text-sm"><Inbox size={28} strokeWidth={1.5} />{text}</div>;
}

export interface Column<T> { key: string; label: string; render: (row: T) => ReactNode; sort?: boolean; right?: boolean }
export interface SortState { sort: string; dir: 'asc' | 'desc' }

export function Table<T extends { id: number }>({ columns, rows, sort, onSort, empty = 'No records found' }:
  { columns: Column<T>[]; rows: T[]; sort?: SortState; onSort?: (s: SortState) => void; empty?: string }) {
  if (!rows.length) return <Empty text={empty} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 dark:border-navy-700">
            {columns.map((c) => {
              const active = sort?.sort === c.key;
              const Icon = !active ? ArrowUpDown : sort!.dir === 'asc' ? ArrowUp : ArrowDown;
              return (
                <th key={c.key} aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={`muted whitespace-nowrap px-3 py-2.5 text-xs font-medium ${c.right ? 'text-right' : 'text-left'}`}>
                  {c.sort && onSort ? (
                    <button className="inline-flex items-center gap-1 hover:text-blue-600" onClick={() => onSort({ sort: c.key, dir: active && sort!.dir === 'asc' ? 'desc' : 'asc' })}>
                      {c.label}<Icon size={12} />
                    </button>
                  ) : c.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-slate-100 transition last:border-0 hover:bg-slate-50 dark:border-navy-700/60 dark:hover:bg-navy-700/30">
              {columns.map((c) => <td key={c.key} className={`px-3 py-2.5 ${c.right ? 'text-right tabular-nums' : ''}`}>{c.render(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-[200px] flex-1">
      <Search size={15} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
      <input className="input pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      className={`card w-[calc(100%-2rem)] p-0 text-inherit backdrop:bg-navy-950/60 open:animate-rise ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-navy-700">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export function Confirm({ title, message, confirmLabel = 'Delete', onConfirm, onClose, children, disabled }:
  { title: string; message: string; confirmLabel?: string; onConfirm: () => Promise<void>; onClose: () => void; children?: ReactNode; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async () => {
    setBusy(true); setError('');
    try { await onConfirm(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted text-sm">{message}</p>
      {children}
      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-danger" onClick={run} disabled={busy || disabled}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function Field({ label, error, children, className = '' }: { label: string; error?: string; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium">{label}</label>
      {children(id)}
      {error && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

/** Shared submit handling: client errors first, then server field errors. */
export function useForm<T extends Record<string, unknown>>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof T, v: unknown) => { setValues((s) => ({ ...s, [key]: v })); setErrors((e) => ({ ...e, [key]: '' })); };
  const submit = (validate: (v: T) => Record<string, string>, action: (v: T) => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try { await action(values); } catch (err) {
      setFormError((err as Error).message);
      if (err instanceof ApiError) setErrors(err.fields);
    }
    setBusy(false);
  };
  return { values, set, errors, formError, busy, submit };
}

export function required(values: Record<string, unknown>, keys: Record<string, string>) {
  const out: Record<string, string> = {};
  for (const [k, label] of Object.entries(keys)) if (!String(values[k] ?? '').trim()) out[k] = `${label} is required`;
  return out;
}

export function FormFooter({ error, busy, onCancel, label }: { error: string; busy: boolean; onCancel?: () => void; label: string }) {
  return (
    <div className="sm:col-span-2">
      {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>}
        <button className="btn-primary" disabled={busy}>{label}</button>
      </div>
    </div>
  );
}
