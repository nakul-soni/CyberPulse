# CyberPulse

A personal cyber security learning tool built on real, daily news.

- **Every story summarized, without AI.** Fixed rules pick the article's own most important sentences and find key facts (exploitation, people affected, money involved, data exposed, fixes). Each fact keeps the exact sentence it came from, so nothing is invented.
- **Every story is a lesson.** Stories link to glossary concepts and to a hand-written explainer for their attack type: an analogy, how the attack works and how it's stopped. A Beginner / Practitioner switch adjusts the depth, and Practitioner mode decodes CVSS vectors, CWEs and MITRE ATT&CK techniques.
- **Severity is evidence-based.** It comes from NVD CVSS scores (or the vendor's score in the official CVE.org record until NVD catches up), CISA's KEV catalog and SSVC assessments, FIRST EPSS and facts stated in the article. Every rating shows why; stories without evidence stay *Unrated*.
- **Official trackers alongside the news.** Data-breach stories show Have I Been Pwned's verified breach record (accounts, data types). Ransomware stories show leak-site claims from ransomware.live, labelled as the criminals' own claims. The same event from several outlets is grouped into one story that lists every source.
- **Private learning log.** Mark stories read, bookmark them and keep notes (owner sign-in).

## Architecture

```
RSS feeds (26) ─► Ingestion ─► Deduplication ─► Postgres (Prisma)
                                                    │
        ┌───────────────────────────────────────────┤  pipeline (worker / GitHub Actions)
        ▼                                           ▼
Article extraction (full text,          Vulnerability intel (CVE regex →
robots.txt-aware, polite per host)      NVD · CVE.org + CISA SSVC · KEV · EPSS)
        │                                           │
        ▼                                           ▼
Story analysis (rules, no AI) ─► Concept tagger ─► Risk severity (strongest verified signal)
                                                    │
                     Breach intel (HIBP) · Leak sites (ransomware.live) · Story grouping
                                                    │
                     Next.js 14 (RSC): briefing · story + lesson · glossary · my reading · health
```

Knowledge lives in `src/knowledge/`: glossary terms, attack-type explainers, threat actors, CVSS and CWE decoders.

| Path | Purpose |
| --- | --- |
| `src/agents/` | One agent per pipeline stage |
| `src/knowledge/` | Glossary, attack explainers, threat actors, CVSS/CWE decoders |
| `src/lib/pipeline.ts` | Orchestrates the stages, with a Postgres advisory lock so runs never overlap |
| `src/lib/db.ts` | Prisma client and read queries for the web app |
| `prisma/schema.prisma` | Data model; migrations in `prisma/migrations/` |
| `scripts/` | `run-pipeline.ts` (one run), `worker.ts` (cron), `reanalyze.ts` |
| `tests/` | Unit tests for summarizing, scoring, learning and intel matching |

## Data sources and licences

| Source | Used for | Terms |
| --- | --- | --- |
| 26 RSS feeds | The news itself; full text only where robots.txt allows | Each publisher's own |
| NVD, CVE.org (cveawg API) | CVSS scores, CWEs, CISA SSVC assessments | Public US-government / CVE Program data |
| CISA KEV, FIRST EPSS | Confirmed exploitation, exploit probability | Public |
| Have I Been Pwned breach list | Verified breach facts | CC BY 4.0, attribution shown on every page that uses it |
| ransomware.live open dataset | Leak-site claims | Free for personal use, credited; downloaded at most every 6 hours |

## Run everything with Docker

```bash
cp .env.example .env    # set POSTGRES_PASSWORD, CRON_SECRET, OWNER_PASSWORD, SESSION_SECRET
docker compose up -d --build
```

| Service | What it does |
| --- | --- |
| `db` | Postgres 16 with a persistent volume |
| `migrate` | Runs `prisma migrate deploy` once, then exits |
| `web` | Next.js app on http://localhost:3000 (`/api/health` for checks) |
| `worker` | Runs the full pipeline on `PIPELINE_CRON_SCHEDULE` (and at startup) |

Logs: `docker compose logs -f worker`

## Local development

```bash
npm install                 # also runs prisma generate
docker compose up -d db     # or use any Postgres
npm run db:migrate
npm run pipeline            # ingest → full text → CVEs → NVD/CVE.org/KEV/EPSS → summaries & concepts → score → HIBP & leak sites → grouping
npm run dev
```

Other scripts: `npm test`, `npm run typecheck`, `npm run pipeline -- --steps=ingest,score`, `npm run reanalyze -- <incident-id>`, `-- --days=3` or `-- --all`, `npm run db:studio`.

Schema changes: edit `prisma/schema.prisma`, then `npm run db:migrate:dev -- --name <change>`.

## Free production setup

- **Database:** any Postgres (Neon, Supabase, Railway). Run `npm run db:migrate` once against it. The first migration is idempotent and upgrades a pre-v2 CyberPulse database in place.
- **Pipeline:** `.github/workflows/pipeline.yml` runs every 3 hours. Add the repository secrets `DATABASE_URL` and optionally `NVD_API_KEY`. The Railway worker (`npm start`) is an alternative.
- **Web:** Vercel with `DATABASE_URL`, `CRON_SECRET`, `OWNER_PASSWORD` and `SESSION_SECRET`.

`/api/ingest` and `/api/reanalyze/:id` require `Authorization: Bearer $CRON_SECRET`. They refuse every request if the secret is unset or shorter than 16 characters.
