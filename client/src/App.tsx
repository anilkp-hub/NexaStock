import { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useApi } from './api';
import { AppContext } from './context';
import type { Settings as SettingsType } from './types';
import { Empty, Loading } from './ui';
import Layout from './Layout';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Categories from './pages/Categories';
import Suppliers, { SupplierDetail } from './pages/Suppliers';
import Inventory from './pages/Inventory';
import Transactions from './pages/Transactions';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

export default function App() {
  const settings = useApi<SettingsType>('/settings');
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [toasts, setToasts] = useState<{ id: number; message: string; kind: string }[]>([]);
  const toast = useCallback((message: string, kind = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); }, [dark]);
  const toggleTheme = () => {
    try { localStorage.setItem('theme', dark ? 'light' : 'dark'); } catch { /* storage unavailable */ }
    setDark(!dark);
  };

  if (!settings.data) return <div className="p-10"><Loading error={settings.error} retry={settings.reload} /></div>;

  return (
    <AppContext.Provider value={{ settings: settings.data, reloadSettings: settings.reload, toast, dark, toggleTheme }}>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/suppliers/:id" element={<SupplierDetail />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Empty text="Page not found" />} />
        </Routes>
      </Layout>
      <div aria-live="polite" className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="card flex animate-rise items-center gap-2 px-4 py-3 text-sm">
            {t.kind === 'error' ? <XCircle size={16} className="text-red-500" /> : <CheckCircle2 size={16} className="text-emerald-500" />}
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}
