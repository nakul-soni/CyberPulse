'use client';

import { useMemo, useState } from 'react';
import type { PulseDay } from '@/lib/briefing';

const W = 560;
const H = 220;
const PAD = { top: 16, right: 8, bottom: 28, left: 30 };
const GAP = 2;
const RADIUS = 4;

function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = value <= 20 ? 5 : value <= 60 ? 10 : value <= 150 ? 25 : 50;
  return Math.ceil(value / step) * step;
}

function topRoundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function PulseChart({ days }: { days: PulseDay[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = useMemo(() => niceMax(Math.max(1, ...days.map((d) => d.serious + d.other))), [days]);
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / Math.max(1, days.length);
  const barW = Math.max(6, slot * 0.62);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, max / 2, max];
  const hovered = active !== null ? days[active] : null;

  return (
    <figure className="relative">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-serious" /> Critical &amp; high
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-other" /> Medium, low &amp; unrated
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`Stories per day for the last ${days.length} days, split into critical and high versus everything else. Table view below.`}
        onMouseLeave={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-chart-axis' : 'stroke-chart-grid'} strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-subtle font-mono text-[10px] tabular">
              {t}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const x = PAD.left + i * slot + (slot - barW) / 2;
          const seriousTop = y(d.serious);
          const total = d.serious + d.other;
          const totalTop = y(total);
          const otherH = Math.max(0, seriousTop - totalTop - (d.serious > 0 ? GAP : 0));
          const dim = active !== null && active !== i;
          return (
            <g
              key={d.date}
              className="origin-bottom animate-bar-grow transition-opacity [transform-box:fill-box]"
              style={{ animationDelay: `${i * 35}ms`, opacity: dim ? 0.45 : 1 }}
            >
              {d.serious > 0 && (
                <path
                  d={d.other > 0 ? `M${x},${y(0)}V${seriousTop}H${x + barW}V${y(0)}Z` : topRoundedRect(x, seriousTop, barW, y(0) - seriousTop, RADIUS)}
                  className="fill-chart-serious"
                />
              )}
              {d.other > 0 && otherH > 0 && <path d={topRoundedRect(x, totalTop, barW, otherH, RADIUS)} className="fill-chart-other" />}
              {total === 0 && <rect x={x} y={y(0) - 1} width={barW} height={1} className="fill-chart-axis" />}
            </g>
          );
        })}
        {days.map((d, i) => (
          <rect
            key={`hit-${d.date}`}
            x={PAD.left + i * slot}
            y={PAD.top}
            width={slot}
            height={innerH}
            fill="transparent"
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            tabIndex={0}
            aria-label={`${dayLabel(d.date)}: ${d.serious} critical or high, ${d.other} other`}
          />
        ))}
        {days.map((d, i) =>
          i === 0 || i === days.length - 1 || i === Math.floor(days.length / 2) ? (
            <text
              key={`x-${d.date}`}
              x={PAD.left + i * slot + slot / 2}
              y={H - 8}
              textAnchor="middle"
              className="fill-subtle font-mono text-[10px]"
            >
              {i === days.length - 1 ? 'Today' : dayLabel(d.date)}
            </text>
          ) : null
        )}
      </svg>
      {hovered && active !== null && (
        <div
          className="pointer-events-none absolute top-6 z-10 w-44 -translate-x-1/2 rounded-xl border border-line bg-surface p-3 text-xs shadow-lg"
          style={{ left: `${((PAD.left + active * slot + slot / 2) / W) * 100}%` }}
          role="status"
        >
          <p className="mb-1.5 font-semibold text-fg">{dayLabel(hovered.date)}</p>
          <p className="flex items-center justify-between gap-2 text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-chart-serious" />Critical &amp; high</span>
            <span className="tabular font-mono text-fg">{hovered.serious}</span>
          </p>
          <p className="flex items-center justify-between gap-2 text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-chart-other" />Other</span>
            <span className="tabular font-mono text-fg">{hovered.other}</span>
          </p>
          <p className="mt-1.5 flex justify-between border-t border-line pt-1.5 text-muted">
            Total <span className="tabular font-mono text-fg">{hovered.serious + hovered.other}</span>
          </p>
        </div>
      )}
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-subtle hover:text-fg">Show as table</summary>
        <table className="mt-2 w-full text-left tabular">
          <thead className="text-subtle">
            <tr>
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 font-medium">Critical &amp; high</th>
              <th className="py-1 font-medium">Other</th>
            </tr>
          </thead>
          <tbody className="font-mono text-muted">
            {days.map((d) => (
              <tr key={d.date} className="border-t border-line">
                <td className="py-1">{dayLabel(d.date)}</td>
                <td className="py-1">{d.serious}</td>
                <td className="py-1">{d.other}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
