import { Link } from 'react-router-dom';
import { AlertTriangle, Boxes, IndianRupee, Package, Truck, Wallet, XCircle } from 'lucide-react';
import { useApi } from '../api';
import { dateTime, useAppState, useFormat } from '../context';
import { RankChart, TrendChart } from '../charts';
import type { Category, Product, Summary, Transaction } from '../types';
import { Card, Empty, Loading, PageHeader, Stat, StatusBadge } from '../ui';
import TransactionTable from '../TransactionTable';

interface Data {
  summary: Summary; categories: Category[]; valuation: { day: string; value: number }[]; recent: Transaction[];
  attention: Product[]; activity: { kind: string; text: string; at: string }[];
}

export default function Dashboard() {
  const { data, error, reload } = useApi<Data>('/dashboard');
  const f = useFormat();
  const { settings } = useAppState();
  if (!data) return <Loading error={error} retry={reload} />;
  const s = data.summary;
  const out = data.attention.filter((p) => p.status === 'out');
  return (
    <>
      <PageHeader title="Dashboard" sub={`Live overview of ${settings.business_name}`}><Link to="/inventory" className="btn-primary">Record stock movement</Link></PageHeader>
      {out.length > 0 && (
        <div role="alert" className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <XCircle size={16} /><b>{out.length} out of stock:</b><span>{out.map((p) => p.name).join(', ')}</span>
          <Link to="/products?status=out" className="ml-auto font-medium underline">Review</Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Total products" value={f.num(s.total_products)} icon={<Package size={18} />} />
        <Stat label="Total inventory quantity" value={f.num(s.total_quantity)} hint="units on hand" icon={<Boxes size={18} />} />
        <Stat label="Total inventory valuation" value={f.money(s.total_value)} hint={`Retail value ${f.money(s.retail_value)}`} icon={settings.currency === 'INR' ? <IndianRupee size={18} /> : <Wallet size={18} />} />
        <Stat label="Low-stock products" value={f.num(s.low_stock)} hint="at or below minimum, not empty" icon={<AlertTriangle size={18} />} />
        <Stat label="Out-of-stock products" value={f.num(s.out_of_stock)} icon={<XCircle size={18} />} />
        <Stat label="Total suppliers" value={f.num(s.total_suppliers)} icon={<Truck size={18} />} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <Card title="Inventory valuation, last 30 days" className="xl:col-span-3">
          <TrendChart data={data.valuation} />
          <p className="muted mt-2 text-xs">Current products, valued at today's purchase prices.</p>
        </Card>
        <Card title="Stock units by category" className="xl:col-span-2"><RankChart label="Units" data={data.categories.map((c) => ({ name: c.name, value: c.quantity }))} /></Card>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card title="Low-stock alerts" action={<Link to="/products?status=attention" className="text-xs font-medium text-blue-600 dark:text-blue-400">View all</Link>}>
          {!data.attention.length ? <Empty text="All products are above their minimums" /> : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-auto dark:divide-navy-700">
              {data.attention.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0"><Link className="link block truncate" to={`/products/${p.id}`}>{p.name}</Link><span className="muted text-xs">{p.quantity} left · minimum {p.min_stock}</span></div>
                  <StatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Recent activity">
          <ul className="max-h-80 space-y-3 overflow-auto">
            {data.activity.map((a, i) => (
              <li key={i} className="flex gap-3 text-sm"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" /><div><div>{a.text}</div><div className="muted text-xs">{dateTime(a.at)}</div></div></li>
            ))}
          </ul>
        </Card>
      </div>
      <Card title="Recent inventory transactions" className="mt-4" action={<Link to="/transactions" className="text-xs font-medium text-blue-600 dark:text-blue-400">View all</Link>}>
        <TransactionTable rows={data.recent} />
      </Card>
    </>
  );
}
