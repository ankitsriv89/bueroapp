# BueroApp — Product Requirements Document

## Indian Public Official Accountability Tracker

**Version:** 0.1.0 (MVP)
**Last Updated:** 2026-03-25
**Status:** Prototype / Alpha

---

## 1. Problem Statement

Information about Indian public officials — their career postings, corruption allegations, court cases, and inter-personal connections — is scattered across thousands of news articles, government gazettes, and court records. No single platform aggregates, structures, and visualizes this publicly available data in a way that enables citizens, journalists, and researchers to discover patterns of systemic corruption.

**BueroApp** solves this by automatically collecting public-domain information, using AI to extract structured entities, and presenting it through searchable profiles and relationship graphs.

---

## 2. Product Vision

A **public information aggregator** — not an investigative journalism platform.

- Collects, structures, and visualizes what is **already public**
- Makes it easy to discover patterns invisible when data is scattered
- Only presents sourced facts — no accusations, no opinion, no "corruption scores"
- Maximum security and operator anonymity by design

---

## 3. Users & Access Model

### 3.1 Visitor (No Login)

| Capability | Details |
|---|---|
| Browse database | Search persons by name, cadre, state; view profiles, postings, allegations, relationship graphs |
| AI research by name | Enter a person's name → AI searches the web, scrapes articles, extracts entities → returns ephemeral report (not stored in DB) |
| AI research by URLs | Paste up to 20 article URLs → AI scrapes and extracts → returns ephemeral report |
| View network graphs | Interactive D3 force-directed graphs showing connections between officials |

**Key constraint:** Visitor actions **never write to the database**. All AI-generated reports are ephemeral — displayed in the browser and discarded.

### 3.2 Admin (Token Login)

| Capability | Details |
|---|---|
| Manage curated sources | Add/edit/delete/toggle RSS feeds, sitemaps, and web sources via YAML-backed config |
| Trigger source scraping | Scrape individual sources or all enabled sources → AI extracts entities → creates pending reports |
| Review pending reports | View AI-generated reports, inspect extracted profiles, approve or reject |
| Approve → DB write | Approved reports create persons, relationships, allegations, postings in the database |
| Reject → discard | Rejected reports are marked but data is not written |
| Save visitor research | Admin can save a visitor's ephemeral report as a pending report for later review |
| Ingest articles | Manually submit articles for processing |

**Auth mechanism:** `x-admin-token` header. Token stored in `sessionStorage` on frontend. Configurable via `ADMIN_TOKEN` environment variable.

### 3.3 Future: Paid Journalist Tier

Visitor AI research features could become a paid tier for journalists who need frequent access to web-search-based research. Scoped for a later phase.

---

## 4. Core Features

### 4.1 Person Profiles

- **Fields:** Name, name variants, cadre (IAS/IPS/IRS/Judge/Politician), service, batch year, current designation, department, state, photo URL, bio
- **Full-text search** via PostgreSQL `tsvector` with weighted fields (name=A, designation=B, department=C, state=D)
- **Relationships:** Typed connections to other persons (posted_together, family, business_partner, superior_subordinate, etc.) with strength scores and evidence quotes
- **Postings timeline:** Career history with designation, department, location, state, date range
- **Allegations:** Typed (corruption, disproportionate_assets, abuse_of_power, nepotism, bribery, fraud, misconduct) with status tracking (alleged → FIR filed → chargesheeted → convicted/acquitted)

### 4.2 Article Ingestion

- Articles stored with URL (unique), title, body, summary, source, author, published date, language
- AI-extracted entities stored as JSONB
- Full-text search on title, summary, body
- Processing status tracking

### 4.3 AI Research Pipeline

Three generation paths, all returning structured reports:

| Path | Trigger | Flow |
|---|---|---|
| **By name** | Visitor enters person name | Serper web search → scrape top results → AI extract entities → synthesize profile |
| **By URLs** | Visitor pastes article URLs | Scrape URLs → AI extract entities → synthesize profile |
| **By source** | Admin triggers source scrape | Discover articles from RSS/sitemap/web → scrape → AI extract → create pending report |

**AI providers supported:** OpenAI (gpt-4o-mini), Azure OpenAI, Google Gemini, Ollama (local). Configurable via `AI_PROVIDER` env var.

**Web search:** Serper.dev API (2,500 free searches).

### 4.4 Report Approval Workflow

```
Source scrape / Admin save
        ↓
  Pending Report (stored in DB as JSONB)
        ↓
  Admin reviews profile, postings, connections, allegations
        ↓
   ┌─────────┴─────────┐
   ↓                   ↓
 Approve             Reject
   ↓                   ↓
 Write to DB        Mark rejected
 (persons,          (data discarded)
  relationships,
  allegations,
  postings)
```

### 4.5 Source Management

- YAML-backed configuration (`sources.yaml`)
- Source types: RSS feeds, XML sitemaps, web pages
- Fields: name, URL, type, enabled, category, language, priority (1-3), tags, notes
- Admin CRUD via API + direct file editing
- Individual and bulk scraping triggers

### 4.6 Network Visualization

- D3 force-directed graph showing person connections
- Nodes = persons (colored by cadre), edges = relationships (typed, weighted)
- Interactive: zoom, pan, click to navigate
- Graph overview endpoint returns top-N most connected persons

---

## 5. Data Model

### Tables

| Table | Purpose | Key Fields |
|---|---|---|
| `persons` | Official profiles | UUID PK, name, cadre, designation, department, state, search_vector |
| `articles` | News articles | UUID PK, URL (unique), title, body, source, extracted_entities (JSONB), search_vector |
| `relationships` | Person-to-person connections | person_a_id, person_b_id, rel_type, strength, evidence_quote, source_article_id |
| `allegations` | Corruption/misconduct cases | person_id, status, allegation_type, case_number, court, source_article_id |
| `postings` | Career history | person_id, designation, department, location, state, date range |
| `reports` | Pending AI reports | origin, status, query, report_data (JSONB), source_urls (JSONB), admin_notes |

### Extensions & Triggers

- `pg_trgm` for trigram-based full-text search
- Auto-updating `tsvector` search vectors via triggers on persons and articles
- Auto-updating `updated_at` timestamps

---

## 6. API Endpoints

### Public (No Auth)

| Method | Path | Description |
|---|---|---|
| GET | `/api/persons` | List/search persons (q, cadre, state, page) |
| GET | `/api/persons/{id}` | Full person profile with relations |
| GET | `/api/persons/{id}/network` | Person's relationship network |
| GET | `/api/persons/{id}/allegations` | Person's allegations |
| GET | `/api/articles` | List/search articles (q, source, page) |
| GET | `/api/articles/stats` | Article statistics |
| GET | `/api/graph/overview` | Top connected persons graph data |
| GET | `/api/graph/stats` | Graph statistics |
| POST | `/api/research` | AI research by name (ephemeral) |
| POST | `/api/research/urls` | AI research by URLs (ephemeral) |
| GET | `/api/health` | Health check |

### Admin (x-admin-token)

| Method | Path | Description |
|---|---|---|
| GET | `/api/sources` | List curated sources |
| POST | `/api/sources` | Add source |
| PUT | `/api/sources/{name}` | Update source |
| DELETE | `/api/sources/{name}` | Delete source |
| POST | `/api/sources/{name}/toggle` | Enable/disable source |
| POST | `/api/sources/{name}/scrape` | Scrape single source |
| POST | `/api/sources/scrape-all` | Scrape all enabled sources |
| GET | `/api/reports` | List reports (status, origin, page) |
| GET | `/api/reports/{id}` | Full report detail |
| POST | `/api/reports/{id}/approve` | Approve → write to DB |
| POST | `/api/reports/{id}/reject` | Reject report |
| POST | `/api/reports/save` | Save ephemeral report for review |
| POST | `/api/ingest/article` | Manually ingest article |
| POST | `/api/ingest/bulk` | Bulk ingest articles |

---

## 7. Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| **Frontend** | Next.js 14, React 18, TypeScript, Tailwind CSS | Dark theme, responsive |
| **Visualization** | D3.js, react-force-graph-2d | Network graphs |
| **Backend** | FastAPI (Python 3.11+), async | OpenAPI docs at /docs |
| **Database** | PostgreSQL 16 | Full-text search, JSONB, UUID PKs |
| **Cache** | Redis 7 | Session/task queue (future) |
| **ORM** | SQLAlchemy 2.0 (async) | Alembic for migrations |
| **AI** | OpenAI / Azure OpenAI / Gemini / Ollama | Configurable provider |
| **Web Search** | Serper.dev API | Google search results |
| **Scraping** | httpx, BeautifulSoup4, newspaper3k | Article extraction |
| **NLP** | spaCy, sentence-transformers | Entity extraction |
| **Config** | YAML (sources), .env (secrets) | File-based source management |
| **Container** | Docker Compose | 4-service stack |

---

## 8. Non-Functional Requirements

### Security
- Admin token authentication for all write operations
- No visitor action writes to the database
- CORS restricted to configured origins
- Secrets via environment variables, never in code
- `.env` files in `.gitignore`

### Privacy & Legal
- All data sourced from public domain only
- No editorializing, ratings, or "corruption scores"
- Source attribution for all claims
- Evidence quotes linked to source articles
- Status tracking for allegations (not guilt assumptions)

### Performance
- PostgreSQL GIN indexes for full-text search
- Async I/O throughout (asyncpg, httpx)
- Redis for caching (planned)
- Paginated API responses

### Observability
- Health check endpoint (`/api/health`)
- FastAPI auto-generated OpenAPI docs

---

## 9. Deployment

### Cloud-Agnostic Design
The application is containerized with Docker Compose and designed to run on **any cloud provider or self-hosted infrastructure**:

- **Compute:** Any container orchestrator (Docker Compose, Kubernetes, ECS, Cloud Run, Azure Container Apps)
- **Database:** Any PostgreSQL 16+ instance (managed or self-hosted)
- **Cache:** Any Redis 7+ instance
- **Object Storage:** Not yet required (future: article archives, photos)

### Environment Variables
All configuration is via environment variables — no cloud-specific SDKs or services are used.

### Development
```bash
docker compose up --build
# Frontend: http://localhost:3000
# API: http://localhost:8000
# API docs: http://localhost:8000/docs
```

---

## 10. Curated News Sources (Initial)

16 sources pre-configured in `sources.yaml`:

| Category | Sources |
|---|---|
| **National News** | The Hindu, Indian Express, NDTV, Hindustan Times, Times of India, The Wire, Scroll.in, Deccan Herald, Firstpost, The News Minute |
| **Legal** | LiveLaw, Bar and Bench |
| **Government** | CBI Press Releases, Enforcement Directorate, DoPT Orders |
| **State** | Lokayukta Karnataka (disabled) |

---

## 11. Development Phases

### Phase 1 — MVP (Current)
- [x] Database schema with full-text search
- [x] Person profiles, articles, relationships, allegations, postings
- [x] AI research pipeline (by name, by URLs, by source)
- [x] Report approval workflow
- [x] Admin panel (sources + reports)
- [x] Visitor search and ephemeral research
- [x] Network graph visualization
- [x] Docker Compose development environment
- [x] 16 curated news sources

### Phase 2 — Production Hardening
- [ ] Proper authentication (JWT/OAuth instead of static token)
- [ ] Rate limiting on public research endpoints
- [ ] Background task queue (Celery + Redis)
- [ ] Alembic migrations for schema changes
- [ ] Automated test suite (pytest + frontend tests)
- [ ] CI/CD pipeline
- [ ] Cloud deployment
- [ ] Monitoring and alerting

### Phase 3 — Scale & Features
- [ ] Hindi and regional language support
- [ ] Government gazette parsing (DoPT orders, transfer lists)
- [ ] Court records integration (eCourts, Supreme Court)
- [ ] Asset/property tracking (election affidavits)
- [ ] Company directorship mapping (MCA21)
- [ ] RTI response crowd-sourcing
- [ ] Paid journalist tier
- [ ] Multi-region deployment for censorship resistance

---

## 12. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Legal action from subjects | Only public-domain data; source attribution; no editorializing; hosted outside jurisdiction |
| Censorship/takedown | Cloud-agnostic; can migrate providers; distributed deployment planned |
| AI hallucination | Admin approval required before any DB write; evidence quotes linked to source articles |
| Source RSS changes | YAML-based config allows quick source URL updates; multiple sources per publication |
| API key costs | Free tiers available (Gemini, Serper); Ollama for local inference; configurable provider |
