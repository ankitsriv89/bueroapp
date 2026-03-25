# BueroApp — Build Log

## Session 1 — Foundation & Core Scaffolding

**Date:** 2026-03-20

### What was built
- Full project scaffolding: FastAPI backend, Next.js frontend, PostgreSQL, Redis, Docker Compose
- Database schema: `persons`, `articles`, `relationships`, `allegations`, `postings` tables
- Full-text search with PostgreSQL `tsvector` and GIN indexes
- Auto-updating search vector triggers
- SQLAlchemy async models for all tables
- Backend API routers: persons (search/detail), articles (search/list), graph (network visualization), ingest (admin article submission)
- Frontend pages: main dashboard with search, person detail page, network graph
- D3 force-directed network graph component (`NetworkGraph.tsx`)
- Person cards, search bar, stats cards
- API client library (`lib/api.ts`)
- Docker Compose with 4 services (postgres, redis, api, frontend)
- `.env.example` with all configuration options
- Comprehensive `.gitignore`

### AI Research Pipeline (v1)
- `researcher.py` — single `research_person()` function that auto-saved to DB
- `extractor.py` — AI entity extraction from article text
- `web_search.py` — Serper.dev integration for web search + article scraping
- Multi-provider AI support: OpenAI, Azure OpenAI, Gemini, Ollama
- `ResearchPanel.tsx` — loading animation, result display with profile cards

---

## Session 2 — Source Management, Reports & Access Control

**Date:** 2026-03-20

### Architecture Redesign
Separated the system into two access tiers:
- **Visitor** — read-only + ephemeral AI reports (never writes to DB)
- **Admin** — manages sources, reviews reports, approves DB writes

### New: Report Approval Workflow
- `reports` table — stores AI-generated reports as JSONB with status (pending/approved/rejected)
- `report.py` model — SQLAlchemy model for reports
- `reports.py` router — admin endpoints for listing, viewing, approving, rejecting reports
- `approve_report()` in researcher.py — writes approved report data to DB (creates persons, relationships, allegations, postings)

### New: Curated Source Management
- `sources.yaml` — 16 pre-configured Indian news sources (RSS, sitemap, web)
- `source_scraper.py` service — discovers articles from RSS/sitemap/web, scrapes content
- `sources.py` router — admin CRUD for sources, toggle, individual/bulk scraping
- Source types: RSS 2.0, Atom feeds, XML sitemaps, HTML page link extraction

### Refactored: Research Pipeline (v2)
- **Before:** Single `research_person()` that auto-saved everything to DB
- **After:** Three generation paths, all returning ephemeral dicts:
  - `research_by_name()` — web search → scrape → extract → synthesize
  - `research_by_urls()` — user URLs → scrape → extract → synthesize
  - `research_by_source()` — source articles → extract → synthesize
- Shared helpers: `_scrape_urls()`, `_extract_and_synthesize()`
- DB writes only happen via `approve_report()` after admin review

### New: Visitor URL Submission
- `POST /research/urls` — visitors paste up to 20 article URLs
- Frontend: URL paste textarea toggle in search bar
- Returns ephemeral report (not stored)

### New: Admin Panel (`/admin`)
- Token-based login (sessionStorage persistence)
- **Sources tab:** List with badges, toggle, delete, scrape, add new
- **Reports tab:** Filter by status, view full detail, approve/reject with notes
- Report detail: profile preview, postings timeline, connected persons, allegations

### Updated: Frontend
- Research results now ephemeral (removed auto-DB-save)
- "Preview only — not saved" badge on research results
- Admin link in header navigation
- 12 new API functions in `lib/api.ts`

### Database Changes
- Added `reports` table to `init.sql`
- 3 new indexes: `ix_reports_status`, `ix_reports_origin`, `ix_reports_created`

### Files Created
| File | Lines | Purpose |
|---|---|---|
| `backend/sources.yaml` | ~100 | 16 curated news sources |
| `backend/app/models/report.py` | 65 | Report DB model |
| `backend/app/services/source_scraper.py` | 322 | RSS/sitemap/web scraping |
| `backend/app/api/sources.py` | ~220 | Admin source CRUD + scraping |
| `backend/app/api/reports.py` | ~190 | Admin report review |
| `frontend/src/app/admin/page.tsx` | ~490 | Admin panel UI |

### Files Modified
| File | Change |
|---|---|
| `backend/app/services/researcher.py` | Major refactor — 3 generation paths + approval |
| `backend/app/api/research.py` | Rewritten — ephemeral endpoints |
| `backend/app/main.py` | Added sources + reports routers |
| `backend/app/models/__init__.py` | Added Report import |
| `backend/requirements.txt` | Added pyyaml |
| `scripts/init.sql` | Added reports table + indexes |
| `frontend/src/lib/api.ts` | 12 new API functions |
| `frontend/src/app/page.tsx` | URL research, ephemeral results, admin link |
| `frontend/src/components/ResearchPanel.tsx` | "Preview only" badge |

---

## Session 3 — Documentation & Repository Setup

**Date:** 2026-03-25

### Documentation
- `docs/PRD.md` — full product requirements document
- `docs/ARCHITECTURE.md` — Mermaid architecture diagrams (system, data flow, components, ER, deployment)
- `docs/BUILDLOG.md` — this file
- `README.md` — public repository readme

### Repository
- Initialized git repo
- Created public GitHub repository
- Initial commit and push
