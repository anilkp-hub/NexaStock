import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, BarChart3, Boxes, ChevronsLeft, ChevronsRight, History, LayoutDashboard, Menu, Moon, Package, Settings, Sun, Tags, Truck, X } from 'lucide-react';
import { api } from './api';
import { useAppState } from './context';
import { SearchInput } from './ui';

const NAV = [
  ['/', 'Dashboard', LayoutDashboard], ['/products', 'Products', Package], ['/categories', 'Categories', Tags], ['/suppliers', 'Suppliers', Truck],
  ['/inventory', 'Inventory', ArrowLeftRight], ['/transactions', 'Transactions', History], ['/reports', 'Reports', BarChart3], ['/settings', 'Settings', Settings],
] as const;

interface Hit { type: string; label: string; detail: string; to: string }

function GlobalSearch() {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const navigate = useNavigate();
  useEffect(() => {
    setHits(null);
    if (!q.trim()) return;
    let live = true;
    const t = setTimeout(() => api<Hit[]>(`/search?q=${encodeURIComponent(q)}`).then((r) => live && setHits(r), () => live && setHits([])), 200);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  const go = (to: string) => { setQ(''); navigate(to); };
  return (
    <form className="relative flex max-w-md flex-1" onSubmit={(e) => { e.preventDefault(); if (hits?.[0]) go(hits[0].to); }}
      onKeyDown={(e) => e.key === 'Escape' && setQ('')}>
      <SearchInput value={q} onChange={setQ} placeholder="Search..." />
      {q.trim() && hits && (
        <div className="card absolute left-0 right-0 top-11 z-40 max-h-80 overflow-auto p-1">
          {hits.length === 0 && <p className="muted p-3 text-sm">No matches</p>}
          {hits.map((h) => (
            <button type="button" key={h.type + h.to} onClick={() => go(h.to)} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-navy-700">
              <span className="truncate">{h.label} <span className="muted text-xs">{h.detail}</span></span><span className="muted text-xs">{h.type}</span>
            </button>
          ))}
        </div>
      )}
    </form>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { settings, dark, toggleTheme } = useAppState();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  const initials = settings.user_name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const label = collapsed ? 'lg:hidden' : '';

  return (
    <div className="min-h-screen">
      {open && <div className="fixed inset-0 z-30 bg-navy-950/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 text-slate-300 transition-all duration-200 dark:border-r dark:border-navy-700 lg:visible lg:translate-x-0 ${collapsed ? 'lg:w-[76px]' : ''} ${open ? '' : 'invisible -translate-x-full'}`}>
        <div className="flex h-16 items-center gap-2.5 px-5">
          <span className="rounded-lg bg-blue-600 p-1.5 text-white"><Boxes size={20} /></span>
          <span className={`text-lg font-semibold text-white ${label}`}>NexaStock</span>
          <button className="ml-auto lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {NAV.map(([to, name, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} title={name} aria-label={name}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-blue-600 text-white' : 'hover:bg-white/10 hover:text-white'}`}>
              <Icon size={18} className="shrink-0" /><span className={label}>{name}</span>
            </NavLink>
          ))}
        </nav>
        <button onClick={() => setCollapsed(!collapsed)} className="mx-3 mb-2 hidden items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-white/10 lg:flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <ChevronsRight size={18} /> : <><ChevronsLeft size={18} />Collapse</>}
        </button>
        <Link to="/settings" title="Profile and settings" className="flex items-center gap-3 border-t border-white/10 p-4 hover:bg-white/5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-xs font-semibold text-blue-300">{initials}</span>
          <span className={`min-w-0 ${label}`}><span className="block truncate text-sm font-medium text-white">{settings.user_name}</span><span className="block truncate text-xs text-slate-400">{settings.business_name}</span></span>
        </Link>
      </aside>
      <div className={`transition-all duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur dark:border-navy-700 dark:bg-navy-900/85 sm:px-6">
          <button className="icon-btn lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <GlobalSearch />
          <button className="icon-btn ml-auto" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </header>
        <main key={pathname} className="mx-auto max-w-7xl animate-rise p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
