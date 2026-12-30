export default {
  content: ['./client/index.html', './client/src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'] },
      colors: { navy: { 700: '#1e2b4a', 800: '#111b30', 900: '#0b1324', 950: '#070d1a' } },
      boxShadow: { card: '0 1px 2px rgba(15,23,42,.05), 0 4px 16px -8px rgba(15,23,42,.08)' },
      keyframes: { rise: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } } },
      animation: { rise: 'rise .25s ease-out' },
    },
  },
};
