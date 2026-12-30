import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { shortDay, useFormat } from './context';
import { Empty } from './ui';

const axis = { stroke: 'var(--axis)', tick: { fill: 'var(--axis)', fontSize: 11 }, tickLine: false, axisLine: false } as const;
const tooltip = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--grid)', borderRadius: 10, fontSize: 12 },
  itemStyle: { color: 'inherit' }, cursor: { fill: 'var(--grid)', opacity: 0.4 },
};

export function TrendChart({ data }: { data: { day: string; value: number }[] }) {
  const f = useFormat();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 4 }}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="day" {...axis} tickFormatter={shortDay} minTickGap={28} />
        <YAxis {...axis} width={62} tickFormatter={f.compact} />
        <Tooltip {...tooltip} labelFormatter={shortDay} formatter={(v: number) => [f.money(v), 'Value at cost']} />
        <Area dataKey="value" type="monotone" stroke="var(--chart-1)" strokeWidth={2} fill="var(--chart-1)" fillOpacity={0.12} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Horizontal single-series bars: one hue, names on the axis. */
export function RankChart({ data, label, money }: { data: { name: string; value: number }[]; label: string; money?: boolean }) {
  const f = useFormat();
  const fmt = money ? f.money : f.num;
  if (!data.some((d) => d.value > 0)) return <Empty text="No stock to chart yet" />;
  return (
    <ResponsiveContainer width="100%" height={Math.max(200, data.length * 36 + 40)}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 16 }}>
        <CartesianGrid stroke="var(--grid)" horizontal={false} />
        <XAxis type="number" {...axis} tickFormatter={money ? f.compact : f.num} />
        <YAxis type="category" dataKey="name" {...axis} width={130} interval={0} tickFormatter={(s: string) => (s.length > 19 ? s.slice(0, 18) + '…' : s)} />
        <Tooltip {...tooltip} formatter={(v: number) => [fmt(v), label]} />
        <Bar dataKey="value" fill="var(--chart-1)" radius={[0, 4, 4, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MovementChart({ data }: { data: { day: string; in: number; out: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} barGap={2}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="day" {...axis} tickFormatter={shortDay} minTickGap={28} />
        <YAxis {...axis} width={46} allowDecimals={false} />
        <Tooltip {...tooltip} labelFormatter={shortDay} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span style={{ color: 'var(--axis)' }}>{v}</span>} />
        <Bar dataKey="in" name="Units in" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="out" name="Units out" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
