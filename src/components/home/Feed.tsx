'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Search, ShieldAlert, X } from 'lucide-react';
import { cn } from '@/components/SeverityBadge';
import { SEVERITY_STYLE } from '@/lib/severity';
import type { IncidentListItem, Severity } from '@/lib/types';
import { IncidentRow } from './IncidentRow';

export type FeedRange = '24h' | '7d' | '30d' | 'all';

export interface FeedFilters {
  query: string;
  range: FeedRange;
  severity: Severity | '';
  type: string;
  exploited: boolean;
}

const RANGES: Array<{ value: FeedRange; label: string }> = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'all', label: 'All' },
];

const SEVERITIES: Severity[] = ['Critical', 'High', 'Medium', 'Low'];

const TYPES = ['Vulnerability', 'Ransomware', 'Data Breach', 'Malware', 'Phishing', 'Supply Chain', 'Espionage', 'Fraud', 'DDoS'];

const PAGE_SIZE = 20;

function buildParams(filters: FeedFilters, page: number): URLSearchParams {
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), range: filters.range });
  if (filters.query) params.set('query', filters.query);
  if (filters.severity) params.set('severity', filters.severity);
  if (filters.type) params.set('attack_type', filters.type);
  if (filters.exploited) params.set('exploited', 'true');
  return params;
}

function syncUrl(filters: FeedFilters): void {
  const url = new URL(window.location.href);
  const set = (key: string, value: string | null) => (value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
  set('q', filters.query || null);
  set('range', filters.range === '7d' ? null : filters.range);
  set('severity', filters.severity || null);
  set('type', filters.type || null);
  set('exploited', filters.exploited ? '1' : null);
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash || '#feed'}`);
}

export function Feed({ initial, initialTotal, initialFilters }: { initial: IncidentListItem[]; initialTotal: number; initialFilters: FeedFilters }) {
  const [filters, setFilters] = useState<FeedFilters>(initialFilters);
  const [queryInput, setQueryInput] = useState(initialFilters.query);
  const [items, setItems] = useState(initial);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const firstRender = useRef(true);
  const requestId = useRef(0);

  const load = useCallback(async (next: FeedFilters, nextPage: number) => {
    const id = ++requestId.current;
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`/api/incidents?${buildParams(next, nextPage)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as { data: IncidentListItem[]; pagination: { total: number } };
      if (id !== requestId.current) return;
      setItems((prev) => (nextPage === 1 ? body.data : [...prev, ...body.data]));
      setTotal(body.pagination.total);
      setPage(nextPage);
    } catch {
      if (id === requestId.current) setError(true);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    syncUrl(filters);
    void load(filters, 1);
  }, [filters, load]);

  useEffect(() => {
    if (queryInput === filters.query) return;
    const timer = setTimeout(() => setFilters((f) => ({ ...f, query: queryInput.trim() })), 350);
    return () => clearTimeout(timer);
  }, [queryInput, filters.query]);

  const update = (patch: Partial<FeedFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const hasFilters = Boolean(filters.query || filters.severity || filters.type || filters.exploited || filters.range !== '7d');

  return (
    <section id="feed" className="scroll-mt-20" aria-labelledby="feed-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Newest first</p>
          <h2 id="feed-title" className="mt-1 font-display text-3xl font-bold tracking-tight">Latest stories</h2>
        </div>
        <p className="text-sm text-muted" aria-live="polite">
          {loading ? 'Loading…' : `${total.toLocaleString('en-US')} ${total === 1 ? 'story' : 'stories'}`}
        </p>
      </div>

      <div className="card sticky top-[6.75rem] z-20 space-y-3 p-3 shadow-sm sm:p-4 xl:top-[4.5rem]">
        <div className="relative">
          <label htmlFor="feed-search" className="sr-only">Search stories</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <input
            id="feed-search"
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value.slice(0, 200))}
            placeholder="Search by company, product, CVE or keyword"
            className="h-10 w-full rounded-xl border border-line bg-bg pl-9 pr-9 text-sm text-fg placeholder:text-subtle focus:border-accent focus:outline-none"
          />
          {queryInput && (
            <button type="button" onClick={() => setQueryInput('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-subtle hover:text-fg" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-line bg-bg p-0.5" role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => update({ range: r.value })}
                aria-pressed={filters.range === r.value}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  filters.range === r.value ? 'bg-fg text-bg' : 'text-muted hover:text-fg'
                )}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Severity">
            {SEVERITIES.map((s) => {
              const on = filters.severity === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => update({ severity: on ? '' : s })}
                  aria-pressed={on}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                    on ? cn(SEVERITY_STYLE[s].soft, 'text-fg') : 'border-line text-muted hover:border-line-strong hover:text-fg'
                  )}
                >
                  <span className={cn('h-2 w-2 rounded-full', SEVERITY_STYLE[s].dot)} aria-hidden="true" />
                  {s}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => update({ exploited: !filters.exploited })}
            aria-pressed={filters.exploited}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
              filters.exploited ? 'border-sev-critical/40 bg-sev-critical/10 text-fg' : 'border-line text-muted hover:text-fg'
            )}
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Exploited only
          </button>

          <label className="sr-only" htmlFor="feed-type">Attack type</label>
          <select
            id="feed-type"
            value={filters.type}
            onChange={(e) => update({ type: e.target.value })}
            className="h-7 rounded-full border border-line bg-bg px-2.5 text-xs text-muted focus:border-accent focus:outline-none"
          >
            <option value="">All types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQueryInput('');
                setFilters({ query: '', range: '7d', severity: '', type: '', exploited: false });
              }}
              className="ml-auto text-xs text-subtle underline-offset-4 hover:text-fg hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      <div className={cn('mt-2 divide-y divide-line transition-opacity', loading && page === 1 && 'opacity-50')}>
        {items.map((incident) => (
          <IncidentRow key={incident.id} incident={incident} />
        ))}
      </div>

      {!loading && items.length === 0 && (
        <div className="mt-4 rounded-2xl border border-dashed border-line px-6 py-14 text-center">
          <p className="font-display text-xl font-semibold">No stories match</p>
          <p className="mt-1 text-sm text-muted">Try a longer time range or fewer filters.</p>
        </div>
      )}

      {error && <p className="mt-4 text-sm text-sev-critical">Couldn’t load stories. Check your connection and try again.</p>}

      {items.length < total && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => load(filters, page + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-fg transition-colors hover:border-line-strong disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Load more ({(total - items.length).toLocaleString('en-US')} left)
          </button>
        </div>
      )}
    </section>
  );
}
