import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { api } from '../api';
import { useAppState } from '../context';
import { Card, Confirm, Field, FormFooter, PageHeader, required, useForm } from '../ui';

export default function Settings() {
  const { settings, reloadSettings, toast, dark, toggleTheme } = useAppState();
  const f = useForm({ ...settings });
  const [resetting, setResetting] = useState(false);
  const [phrase, setPhrase] = useState('');
  const validate = (v: typeof f.values) => {
    const e = required(v, { business_name: 'Business name', user_name: 'Your name', user_email: 'Email', default_min_stock: 'Default minimum stock' });
    if (!e.user_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v.user_email).trim())) e.user_email = 'Enter a valid email address';
    return e;
  };
  const input = (k: 'business_name' | 'user_name' | 'user_email' | 'default_min_stock', label: string, type = 'text') => (
    <Field label={label} error={f.errors[k]}>{(id) => <input id={id} type={type} min={0} className="input" value={f.values[k]} onChange={(e) => f.set(k, e.target.value)} />}</Field>
  );
  return (
    <>
      <PageHeader title="Settings" sub="Profile, business preferences and data" />
      <div className="grid max-w-3xl gap-4">
        <Card title="Profile and business">
          <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={f.submit(validate, async (v) => { await api('/settings', 'PUT', v); reloadSettings(); toast('Settings saved'); })}>
            {input('business_name', 'Business name *')}
            {input('user_name', 'Your name *')}
            {input('user_email', 'Email *', 'email')}
            <Field label="Currency (display only)" error={f.errors.currency}>
              {(id) => <select id={id} className="input" value={f.values.currency} onChange={(e) => f.set('currency', e.target.value)}>{['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) => <option key={c}>{c}</option>)}</select>}
            </Field>
            {input('default_min_stock', 'Default minimum stock for new products', 'number')}
            <FormFooter error={f.formError} busy={f.busy} label="Save settings" />
          </form>
        </Card>
        <Card title="Appearance"><button className="btn-secondary" onClick={toggleTheme}>{dark ? <Sun size={15} /> : <Moon size={15} />}Switch to {dark ? 'light' : 'dark'} mode</button></Card>
        <Card title="Demonstration data">
          <p className="muted mb-3 text-sm">Erase everything, including your own records, and restore the sample data.</p>
          <button className="btn-danger" onClick={() => { setPhrase(''); setResetting(true); }}>Reset demo data</button>
        </Card>
      </div>
      {resetting && (
        <Confirm title="Reset all data" confirmLabel="Erase and reset" disabled={phrase !== 'RESET'} onClose={() => setResetting(false)}
          message="All products, categories, suppliers, transactions and settings will be permanently replaced. Type RESET to confirm."
          onConfirm={async () => { await api('/settings/reset-demo', 'POST', { confirm: phrase }); window.location.assign('/'); }}>
          <input className="input mt-3" aria-label="Type RESET to confirm" value={phrase} onChange={(e) => setPhrase(e.target.value)} />
        </Confirm>
      )}
    </>
  );
}
