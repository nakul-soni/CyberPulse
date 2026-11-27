'use client';

import { useEffect, useRef } from 'react';
import { Search } from 'lucide-react';

export function HeaderSearch() {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((event.key === '/' && !typing) || (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <form action="/" method="get" role="search" className="relative hidden md:block">
      <label htmlFor="header-search" className="sr-only">Search stories, companies or CVEs</label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
      <input
        ref={ref}
        id="header-search"
        name="q"
        type="search"
        placeholder="Search stories, vendors, CVEs…"
        className="h-9 w-52 rounded-full border border-line bg-surface pl-9 pr-10 text-sm text-fg placeholder:text-subtle transition-[width,border-color] focus:w-72 focus:border-accent focus:outline-none xl:w-64"
        maxLength={200}
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-line px-1.5 font-mono text-[10px] text-subtle">/</kbd>
    </form>
  );
}
