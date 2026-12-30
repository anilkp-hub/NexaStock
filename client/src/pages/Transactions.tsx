import { useState } from 'react';
import { Download } from 'lucide-react';
import { useApi } from '../api';
import type { Transaction } from '../types';
import TransactionTable from '../TransactionTable';
import { Card, Loading, PageHeader, SearchInput, type SortState } from '../ui';

const EMPTY = { q: '', type: '', from: '', to: '' };

export default function Transactions() {
  const [filters, setFilters] = useState(EMPTY);
  const [sort, setSort] = useState<SortState>({ sort: 'created_at', dir: 'desc' });
  const set = (k: keyof typeof EMPTY, v: string) => setFilters((f) => ({ ...f, [k]: v }));
  const query = new URLSearchParams(Object.entries({ ...filters, ...sort }).filter(([, v]) => v)).toString();
  const { data, error, reload } = useApi<Transaction[]>(`/transactions?${query}`);
  return (
    <>
      <PageHeader title="Transactions" sub="Permanent history of every stock change">
        <a className="btn-secondary" href={`/api/export/transactions?${query}`} download><Download size={15} />Export CSV</a>
      </PageHeader>
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <SearchInput value={filters.q} onChange={(v) => set('q', v)} placeholder="Search product, SKU, notes or ID" />
          <select className="input sm:!w-44" aria-label="Filter by type" value={filters.type} onChange={(e) => set('type', e.target.value)}>
            <option value="">All types</option><option value="IN">Stock in</option><option value="OUT">Stock out</option><option value="ADJUSTMENT">Adjustment</option>
          </select>
          <label className="muted flex items-center gap-2 text-xs">From<input type="date" className="input !w-40" value={filters.from} onChange={(e) => set('from', e.target.value)} /></label>
          <label className="muted flex items-center gap-2 text-xs">To<input type="date" className="input !w-40" value={filters.to} onChange={(e) => set('to', e.target.value)} /></label>
          {Object.values(filters).some(Boolean) && <button className="btn-secondary" onClick={() => setFilters(EMPTY)}>Reset</button>}
        </div>
        {!data ? <Loading error={error} retry={reload} /> : <><TransactionTable rows={data} sort={sort} onSort={setSort} /><p className="muted mt-3 text-xs">{data.length} transaction(s)</p></>}
      </Card>
    </>
  );
}
