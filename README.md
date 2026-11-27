# CyberPulse

A personal cyber security learning tool built on real, daily news.

- **Every story summarized, without AI.** Fixed rules pick the article's own most important sentences and find key facts (exploitation, people affected, money involved, data exposed, fixes). Each fact keeps the exact sentence it came from, so nothing is invented.
- **Every story is a lesson.** Stories link to glossary concepts and to a hand-written explainer for their attack type: an analogy, how the attack works and how it's stopped. A Beginner / Practitioner switch adjusts the depth, and Practitioner mode decodes CVSS vectors, CWEs and MITRE ATT&CK techniques.
- **Severity is evidence-based.** It comes from NVD CVSS scores, the CISA Known Exploited Vulnerabilities catalog, FIRST EPSS and facts stated in the article. Every rating shows why; stories without evidence stay *Unrated*.
- **Private learning log.** Mark stories read, bookmark them and keep notes (owner sign-in).

## Architecture

```
RSS feeds (26) ─► Ingestion ─► Deduplication ─► Postgres (Prisma)
                                                    │
        ┌───────────────────────────────────────────┤  pipeline (worker / GitHub Actions)
        ▼                                           ▼
Article extraction (full text,          Vulnerability intel (CVE regex →
robots.txt-aware, polite per host)      NVD · CISA KEV · FIRST EPSS)
        │                                           │
        ▼                                           ▼
Story analysis (rules, no AI) ─► Concept tagger ─► Risk severity (strongest verified signal)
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
| `tests/` | Unit tests for claim verification and scoring |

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
npm run pipeline            # ingest → full text → CVEs → NVD/KEV/EPSS → summaries & concepts → score
npm run dev
```

Other scripts: `npm test`, `npm run typecheck`, `npm run pipeline -- --steps=ingest,score`, `npm run reanalyze -- <incident-id>`, `-- --days=3` or `-- --all`, `npm run db:studio`.

Schema changes: edit `prisma/schema.prisma`, then `npm run db:migrate:dev -- --name <change>`.

## Free production setup

- **Database:** any Postgres (Neon, Supabase, Railway). Run `npm run db:migrate` once against it. The first migration is idempotent and upgrades a pre-v2 CyberPulse database in place.
- **Pipeline:** `.github/workflows/pipeline.yml` runs every 3 hours. Add the repository secrets `DATABASE_URL` and optionally `NVD_API_KEY`. The Railway worker (`npm start`) is an alternative.
- **Web:** Vercel with `DATABASE_URL`, `CRON_SECRET`, `OWNER_PASSWORD` and `SESSION_SECRET`.

`/api/ingest` and `/api/reanalyze/:id` require `Authorization: Bearer $CRON_SECRET`. They refuse every request if the secret is unset or shorter than 16 characters.
