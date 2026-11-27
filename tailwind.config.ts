import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: ['./src/app/**/*.{ts,tsx}', './src/components/**/*.{ts,tsx}', './src/lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        surface: token('surface'),
        'surface-2': token('surface-2'),
        line: token('border'),
        'line-strong': token('border-strong'),
        fg: token('fg'),
        muted: token('fg-muted'),
        subtle: token('fg-subtle'),
        accent: token('accent'),
        'accent-fg': token('accent-fg'),
        'accent-soft': token('accent-soft'),
        sev: {
          critical: token('sev-critical'),
          high: token('sev-high'),
          medium: token('sev-medium'),
          low: token('sev-low'),
          unrated: token('sev-unrated'),
        },
        chart: {
          serious: token('chart-serious'),
          other: token('chart-other'),
          grid: token('chart-grid'),
          axis: token('chart-axis'),
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      maxWidth: {
        page: '84rem',
      },
      keyframes: {
        'rise-in': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'bar-grow': {
          from: { transform: 'scaleY(0)' },
          to: { transform: 'scaleY(1)' },
        },
        'draw-line': {
          from: { strokeDashoffset: 'var(--dash, 400)' },
          to: { strokeDashoffset: '0' },
        },
        ping: {
          '75%, 100%': { transform: 'scale(2.4)', opacity: '0' },
        },
      },
      animation: {
        'rise-in': 'rise-in 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) both',
        'bar-grow': 'bar-grow 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) both',
        'draw-line': 'draw-line 1.6s ease-out both',
        'live-ping': 'ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite',
      },
    },
  },
  plugins: [],
};

export default config;
