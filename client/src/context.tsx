import { createContext, useContext } from 'react';
import type { Settings } from './types';

export interface AppState {
  settings: Settings;
  reloadSettings: () => void;
  toast: (message: string, kind?: 'success' | 'error') => void;
  dark: boolean;
  toggleTheme: () => void;
}
export const AppContext = createContext<AppState>(null!);
export const useAppState = () => useContext(AppContext);

export function useFormat() {
  const { currency } = useAppState().settings;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return {
    money: (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n),
    compact: (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(n),
    num: (n: number) => new Intl.NumberFormat(locale).format(n),
  };
}
export const dateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const shortDay = (day: string) => new Date(day + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export const txId = (id: number) => `TXN-${String(id).padStart(6, '0')}`;
