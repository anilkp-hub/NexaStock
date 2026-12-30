import { Link } from 'react-router-dom';
import { dateTime, txId } from './context';
import type { Transaction } from './types';
import { Table, type Column, type SortState } from './ui';

const TYPE = {
  IN: ['Stock in', 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300'],
  OUT: ['Stock out', 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300'],
  ADJUSTMENT: ['Adjustment', 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300'],
};

export default function TransactionTable({ rows, sort, onSort }: { rows: Transaction[]; sort?: SortState; onSort?: (s: SortState) => void }) {
  const columns: Column<Transaction>[] = [
    { key: 'id', label: 'Transaction ID', sort: true, render: (t) => <span className="whitespace-nowrap font-mono text-xs">{txId(t.id)}</span> },
    { key: 'product', label: 'Product', sort: true, render: (t) => (
      <div className="min-w-[150px]">{t.product_id ? <Link className="link" to={`/products/${t.product_id}`}>{t.product_name}</Link> : <span>{t.product_name} <span className="muted text-xs">(deleted)</span></span>}<div className="muted text-xs">{t.product_sku}</div></div>
    ) },
    { key: 'type', label: 'Type', sort: true, render: (t) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TYPE[t.type][1]}`}>{TYPE[t.type][0]}</span> },
    { key: 'quantity', label: 'Quantity', sort: true, right: true, render: (t) => (t.quantity > 0 ? `+${t.quantity}` : t.quantity) },
    { key: 'previous_stock', label: 'Previous', sort: true, right: true, render: (t) => t.previous_stock },
    { key: 'new_stock', label: 'Updated', sort: true, right: true, render: (t) => <b>{t.new_stock}</b> },
    { key: 'created_at', label: 'Date', sort: true, render: (t) => <span className="whitespace-nowrap">{dateTime(t.created_at)}</span> },
    { key: 'notes', label: 'Notes', render: (t) => <span className="muted block min-w-[140px] max-w-xs break-words">{t.notes || '—'}</span> },
  ];
  return <Table columns={columns} rows={rows} sort={sort} onSort={onSort} empty="No transactions found" />;
}
