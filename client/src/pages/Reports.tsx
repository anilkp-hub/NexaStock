import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useApi } from '../api';
import { useFormat } from '../context';
import { MovementChart, RankChart } from '../charts';
import type { Category, Product, Summary } from '../types';
import { Card, Loading, PageHeader, Stat, StatusBadge, Table } from '../ui';

interface Data {
  summary: Summary; categories: Category[]; attention: Product[]; top: Product[];
  movement: { daily: { day: string; in: number; out: number }[]; totals: { type: string; count: number; units: number }[] };
}
const Csv = ({ report, label }: { report: string; label: string }) => (
  <a className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400" href={`/api/export/${report}`} download><Download size={13} />{label}</a>
);

export default function Reports() {
  const [days, setDays] = useState(30);
  const { data, error, reload } = useApi<Data>(`/reports?days=${days}`);
  const f = useFormat();
  if (!data) return <Loading error={error} retry={reload} />;
  const s = data.summary;
  const names = { IN: 'Received', OUT: 'Issued', ADJUSTMENT: 'Adjusted (net)' } as Record<string, string>;
  return (
    <>
      <PageHeader title="Reports" sub="Valuation, distribution and movement">
        <select className="input !w-40" aria-label="Movement period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
        </select>
        <a className="btn-secondary" href="/api/export/valuation" download><Download size={15} />Valuation CSV</a>
        <a className="btn-secondary" href="/api/export/transactions" download><Download size={15} />Movements CSV</a>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Valuation at cost" value={f.money(s.total_value)} icon={null} />
        <Stat label="Retail value" value={f.money(s.retail_value)} icon={null} />
        <Stat label="Potential gross margin" value={f.money(s.retail_value - s.total_value)} icon={null} />
      </div>
      <Card title="Inventory movement" className="mt-4">
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          {data.movement.totals.map((t) => (
            <div key={t.type} className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900"><div className="muted text-xs">{names[t.type]}</div>
              <div className="text-lg font-semibold">{f.num(t.type === 'ADJUSTMENT' ? t.units : Math.abs(t.units))} units</div><div className="muted text-xs">{t.count} transaction(s)</div></div>
          ))}
        </div>
        <MovementChart data={data.movement.daily} />
      </Card>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card title="Products per category" action={<Csv report="categories" label="CSV" />}><RankChart label="Products" data={data.categories.map((c) => ({ name: c.name, value: c.product_count }))} /></Card>
        <Card title="Value at cost by category"><RankChart money label="Value" data={data.categories.map((c) => ({ name: c.name, value: c.value }))} /></Card>
      </div>
      <Card title="Top 10 products by stock value" className="mt-4"><RankChart money label="Stock value" data={data.top.map((p) => ({ name: p.name, value: p.stock_value }))} /></Card>
      <Card title={`Low-stock summary (${s.low_stock} low, ${s.out_of_stock} out)`} className="mt-4" action={<Csv report="low-stock" label="CSV" />}>
        <Table rows={data.attention} empty="Nothing needs restocking" columns={[
          { key: 'name', label: 'Product', render: (p) => <Link className="link" to={`/products/${p.id}`}>{p.name}</Link> },
          { key: 'supplier', label: 'Supplier', render: (p) => p.supplier_name },
          { key: 'qty', label: 'In stock', right: true, render: (p) => p.quantity },
          { key: 'min', label: 'Minimum', right: true, render: (p) => p.min_stock },
          { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
        ]} />
      </Card>
    </>
  );
}
