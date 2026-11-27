'use client';

import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

type Mode = 'light' | 'dark' | 'system';

const ORDER: Mode[] = ['system', 'light', 'dark'];
const LABEL: Record<Mode, string> = { system: 'System theme', light: 'Light theme', dark: 'Dark theme' };

function apply(mode: Mode): void {
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>('system');

  useEffect(() => {
    let stored: Mode = 'system';
    try {
      const value = localStorage.getItem('theme');
      if (value === 'light' || value === 'dark') stored = value;
    } catch {
      stored = 'system';
    }
    setMode(stored);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      let current: string | null = null;
      try {
        current = localStorage.getItem('theme');
      } catch {
        current = null;
      }
      if (!current) apply('system');
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const cycle = () => {
    const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    setMode(next);
    try {
      if (next === 'system') localStorage.removeItem('theme');
      else localStorage.setItem('theme', next);
    } catch {
      return apply(next);
    }
    apply(next);
  };

  const Icon = mode === 'dark' ? Moon : mode === 'light' ? Sun : Monitor;

  return (
    <button
      type="button"
      onClick={cycle}
      className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm text-muted transition-colors hover:border-line-strong hover:text-fg"
      aria-label={`${LABEL[mode]} (click to change)`}
      title={LABEL[mode]}
    >
      <Icon className="h-4 w-4" />
      <span className="hidden capitalize lg:inline">{mode}</span>
    </button>
  );
}

export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;
