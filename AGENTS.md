## Project Summary
CyberPulse is a personal cyber security learning tool. It aggregates incidents from 26 RSS feeds, deduplicates them, summarizes each story from its own sentences with deterministic rules (no AI), links it to hand-written lessons and glossary concepts, and rates severity from official data (NVD, CISA KEV, FIRST EPSS).

## Tech Stack
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS, Framer Motion
- **Database**: PostgreSQL via Prisma ORM 7 (`@prisma/adapter-pg`), schema in `prisma/schema.prisma`
- **AI**: None. All analysis is deterministic and rule-based.
- **Data sources**: RSS feeds, NVD, CVE.org records (CISA SSVC), CISA KEV, FIRST EPSS, Have I Been Pwned breach list, ransomware.live open dataset
- **Automation**: node-cron worker, GitHub Actions, Docker Compose
- **Utilities**: rss-parser, @mozilla/readability, linkedom, tsx, lucide-react

## Architecture
- **Agents** (`src/agents/`):
  - `News Ingestion Agent`: Fetches and parses RSS feeds.
  - `Deduplication Agent`: Normalized URL and content hashing.
  - `Article Extraction Agent`: Fetches full article text, respecting robots.txt.
  - `Vulnerability Intel Agent`: Extracts CVE IDs and enriches them from NVD, CISA KEV and EPSS.
  - `Story Analysis Agent`: Extractive summary + rule-based facts, each with its source sentence.
  - `Concept Tagger Agent`: Links stories to glossary concepts with the sentence that mentions them.
  - `Risk Severity Agent`: Deterministic severity from the strongest verified signal.
  - `Breach Intel Agent`: Syncs the HIBP breach list and links breach-type stories by name or domain in the headline plus the breach dates.
  - `Ransomware Intel Agent`: Syncs leak-site claims from ransomware.live (at most every 6 hours, last 180 days kept).
- **Story grouping** (`src/lib/story-grouping.ts`): groups one event reported by several outlets (headline similarity, dates, CVE IDs; never within one outlet). Lists show one primary story per group.
- **Pipeline**: `src/lib/pipeline.ts`, run by `scripts/run-pipeline.ts` (GitHub Actions) or `scripts/worker.ts` (cron), guarded by a Postgres advisory lock.
- **Knowledge base** (`src/knowledge/`): glossary, attack-type explainers, threat actors, CVSS and CWE decoders. General lessons are labelled as explainers, never as incident facts.
- **Accuracy rule**: never display an incident-specific claim that is not backed by an official source or the article sentence it came from. No AI. Leak-site claims are always labelled as criminals' claims; matches to external records always say how they were made.

## User Preferences
- No comments in code unless explicitly requested.

## Project Guidelines
- **Type Safety**: Use explicit TypeScript types, especially in `catch` blocks (avoid `unknown` errors).
- **Modern Patterns**: Prefer React Server Components (RSC) where possible.
- **Worker Coordination**: The background worker should be triggered via secure API endpoints or internal cron to maintain database reliability.
- **Environment Variables**: Keep secrets (DATABASE_URL, CRON_SECRET, OWNER_PASSWORD, SESSION_SECRET, etc.) in `.env.local` / `.env`, never committed; see `.env.example`.

## Common Patterns
- **API Responses**: Standardized JSON responses for all incident and ingestion endpoints.
- **Error Handling**: Use descriptive console logs with emojis for visibility in deployment logs (e.g., ✅, ❌, ℹ️).
- **Deployment**: Optimized for Railway (worker/database) and Vercel (frontend).
