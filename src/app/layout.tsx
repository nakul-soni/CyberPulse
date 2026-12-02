import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import Link from 'next/link';
import { RSS_SOURCES, type SourceKind } from '@/agents/news-ingestion-agent';
import { HeaderSearch } from '@/components/HeaderSearch';
import { LevelSwitch } from '@/components/LevelSwitch';
import { isOwner, readingLevel } from '@/lib/owner';
import { LogoMark } from '@/components/Logo';
import { THEME_INIT_SCRIPT, ThemeToggle } from '@/components/ThemeToggle';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const sans = Instrument_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'CyberPulse — Cyber threats, verified and explained',
  description:
    'Learn cyber security from the daily news: every story summarized from its own sentences, explained with lessons and analogies, and rated from official data.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f6f3' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0c' },
  ],
};

const SOURCE_KIND_LABEL: Record<SourceKind, string> = { news: 'News', research: 'Research', advisory: 'Official' };

const NAV = [
  { href: '/#briefing', label: 'Briefing' },
  { href: '/#feed', label: 'Latest' },
  { href: '/topics', label: 'Topics' },
  { href: '/glossary', label: 'Glossary' },
  { href: '/learn', label: 'Learn' },
  { href: '/recap', label: 'Recap' },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const owner = isOwner();
  const nav = NAV;
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">
          Skip to content
        </a>
        <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/70">
          <div className="mx-auto flex h-16 max-w-page items-center gap-6 px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5" aria-label="CyberPulse home">
              <LogoMark />
              <span className="font-display text-lg font-bold tracking-tight">CyberPulse</span>
            </Link>
            <nav className="hidden items-center gap-1 xl:flex" aria-label="Main">
              {nav.map((item) => (
                <Link key={item.href} href={item.href} className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-fg">
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <HeaderSearch />
              <div className="hidden md:block">
                <LevelSwitch level={readingLevel()} />
              </div>
              <ThemeToggle />
              {!owner && (
                <Link href="/login" className="hidden whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-muted hover:bg-surface-2 hover:text-fg lg:inline-flex">
                  Sign in
                </Link>
              )}
            </div>
          </div>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto border-t border-line px-3 py-1.5 xl:hidden" aria-label="Main (mobile)">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="shrink-0 rounded-full px-3 py-1 text-sm text-muted hover:bg-surface-2 hover:text-fg">
                {item.label}
              </Link>
            ))}
          </nav>
        </header>

        <div id="main">{children}</div>

        <footer className="mt-24 border-t border-line">
          <div className="mx-auto grid max-w-page gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <LogoMark className="h-7 w-7" />
                <span className="font-display font-bold">CyberPulse</span>
              </div>
              <p className="max-w-sm text-sm text-muted">
                A personal cyber security learning tool. Real news, summarized from its own sentences and explained with lessons — no AI, no guessing.
              </p>
            </div>
            <div className="space-y-3 text-sm">
              <p className="eyebrow">Data sources</p>
              <ul className="space-y-1.5 text-muted">
                <li><a className="link-underline" href="https://nvd.nist.gov/" target="_blank" rel="noopener noreferrer">NVD (CVSS scores)</a></li>
                <li><a className="link-underline" href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noopener noreferrer">CISA KEV catalog</a></li>
                <li><a className="link-underline" href="https://www.first.org/epss/" target="_blank" rel="noopener noreferrer">FIRST EPSS</a></li>
                <li><a className="link-underline" href="https://www.cve.org/" target="_blank" rel="noopener noreferrer">CVE.org records &amp; CISA SSVC</a></li>
                <li><a className="link-underline" href="https://haveibeenpwned.com/" target="_blank" rel="noopener noreferrer">Have I Been Pwned</a> <span className="text-subtle">(CC BY 4.0)</span></li>
                <li><a className="link-underline" href="https://www.ransomware.live/" target="_blank" rel="noopener noreferrer">ransomware.live</a> <span className="text-subtle">(leak-site claims)</span></li>
                {(['news', 'research', 'advisory'] as SourceKind[]).map((kind) => (
                  <li key={kind} className="pt-1 text-xs leading-relaxed text-subtle">
                    <span className="font-semibold text-muted">{SOURCE_KIND_LABEL[kind]}: </span>
                    {RSS_SOURCES.filter((s) => s.enabled && s.kind === kind).map((s) => s.name).join(' · ')}
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-3 text-sm">
              <p className="eyebrow">About</p>
              <ul className="space-y-1.5 text-muted">
                <li><Link className="link-underline" href="/methodology">How it works</Link></li>
                <li><Link className="link-underline" href="/glossary">Glossary</Link></li>
                <li><Link className="link-underline" href="/topics">Topics</Link></li>
                <li><Link className="link-underline" href="/status">Pipeline health</Link></li>
                <li><a className="link-underline" href="https://github.com/nakul-soni/CyberPulse" target="_blank" rel="noopener noreferrer">Source code</a></li>
              </ul>
              <p className="pt-2 text-xs text-subtle">Not a substitute for vendor advisories. Always confirm in the original source.</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
