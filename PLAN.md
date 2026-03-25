# BueroApp — Complete Project Plan

## Indian Public Official Accountability Tracker

A secure, anonymous platform that aggregates publicly available information about Indian bureaucrats, judges, and public officials — mapping their connections, tracking corruption-related news, and visualizing networks of influence.

**All data is public domain. No illegal content. Maximum security by design.**

---

## Table of Contents

1. [Vision & Scope](#1-vision--scope)
2. [Data Sources](#2-data-sources)
3. [Data Model](#3-data-model)
4. [System Architecture](#4-system-architecture)
5. [AI/NLP Pipeline](#5-ainlp-pipeline)
6. [Frontend & Visualization](#6-frontend--visualization)
7. [Security & Anonymity](#7-security--anonymity)
8. [Infrastructure & Deployment](#8-infrastructure--deployment)
9. [Legal Safeguards](#9-legal-safeguards)
10. [Anti-Censorship Strategy](#10-anti-censorship-strategy)
11. [Development Phases](#11-development-phases)
12. [Tech Stack Summary](#12-tech-stack-summary)

---

## 1. Vision & Scope

### What It Is
- A **public information aggregator** — not an investigative journalism platform
- Collects, structures, and visualizes what is **already public**
- Makes it easy to discover patterns that are invisible when data is scattered across thousands of articles

### What It Is NOT
- Not making accusations — only presenting sourced facts
- Not leaking classified information — only public domain data
- Not editorializing — no opinion pieces, no ratings, no "corruption scores"

### Initial Scope (Phase 1)
- **IAS/IPS officers** — start with top bureaucrats (Secretary level and above)
- **High Court & Supreme Court judges** — publicly reported cases
- **One or two states** to start — e.g., UP and Maharashtra (highest volume of news)
- News from **English-language sources** only initially

### Full Scope (Later Phases)
- All states, all cadres (IAS, IPS, IRS, IFS)
- District judges
- State-level politicians with bureaucratic connections
- Hindi and regional language sources
- Company/business connections (MCA21 data)
- Property/asset tracking (election affidavits)

---

## 2. Data Sources

### 2.1 News Sources (Primary)

| Source | Type | Method |
|--------|------|--------|
| The Hindu | Newspaper | RSS + scrape |
| Indian Express | Newspaper | RSS + scrape |
| NDTV | News portal | RSS + API |
| The Wire | Independent media | RSS + scrape |
| The Print | News portal | RSS + scrape |
| LiveLaw | Legal news | RSS + scrape |
| Bar & Bench | Legal news | RSS + scrape |
| Livelaw Supreme Court orders | Court reporting | RSS |
| CBI Press Releases | Government | Scrape (cbi.gov.in) |
| ED Press Releases | Government | Scrape (enforcementdirectorate.gov.in) |
| Lokpal/Lokayukta orders | Government | Scrape where available |
| PTI/UNI wire services | Wire | Via republished articles |

### 2.2 Government/Public Databases

| Source | Data | Method |
|--------|------|--------|
| DoPT (dopt.gov.in) | IAS/IPS postings, transfers | Scrape |
| State government gazettes | Transfer orders, appointments | Scrape/PDF parse |
| Supreme Court of India (sci.gov.in) | Judgments, cause lists | Scrape |
| High Court websites | Judgments, orders | Scrape |
| eCourts (ecourts.gov.in) | Case status, filings | API/scrape |
| MyNeta / ADR | Election affidavits, assets | Scrape |
| MCA21 (mca.gov.in) | Company directorships | Scrape |
| Parliament Q&A | Questions about officials | Scrape |

### 2.3 Social Media (Public Posts Only)

| Source | Data | Method |
|--------|------|--------|
| Twitter/X | Public statements by/about officials | API (if available) or scrape |
| LinkedIn | Career history (public profiles) | Scrape carefully |
| YouTube | Press conferences, speeches | Metadata only |

### 2.4 RTI Responses (Crowd-sourced)
- Allow users to upload RTI responses they've received
- Verify and tag before inclusion
- This becomes a unique differentiator over time

---

## 3. Data Model

### 3.1 Core Entities

```
PERSON
├── id (UUID)
├── name (canonical)
├── aliases[] (alternate spellings, maiden names)
├── date_of_birth
├── gender
├── cadre (IAS, IPS, IRS, Judiciary, etc.)
├── batch_year
├── home_state
├── education[]
├── photo_url
├── status (active, retired, deceased, suspended)
└── created_at, updated_at

POSTING
├── id
├── person_id → PERSON
├── designation (e.g., "Secretary, Ministry of Finance")
├── department
├── organization (e.g., "Ministry of Finance", "Allahabad High Court")
├── location (city, state)
├── start_date
├── end_date
├── posting_type (regular, additional_charge, deputation, OSD)
├── source_url (gazette/order link)
└── created_at

CASE
├── id
├── title
├── case_type (criminal, civil, departmental, vigilance)
├── case_number
├── court_or_authority
├── filing_date
├── status (pending, ongoing, convicted, acquitted, discharged, closed)
├── sections[] (IPC sections, Prevention of Corruption Act, etc.)
├── summary
├── outcome
├── source_urls[]
└── created_at, updated_at

NEWS_ARTICLE
├── id
├── title
├── url (original source — CRITICAL for legal protection)
├── source_name
├── published_date
├── scraped_date
├── full_text
├── summary (AI-generated)
├── language
├── entities_extracted[] → PERSON, ORGANIZATION
├── sentiment_label (neutral, negative, positive)
├── allegation_type (corruption, nepotism, misconduct, asset_disproportionate, etc.)
├── is_verified (boolean — has a human reviewed the extraction?)
└── created_at

ORGANIZATION
├── id
├── name
├── type (ministry, department, court, company, NGO)
├── parent_organization_id → ORGANIZATION
├── location
└── created_at

ASSET_DECLARATION
├── id
├── person_id → PERSON
├── year
├── movable_assets (JSON)
├── immovable_assets (JSON)
├── liabilities (JSON)
├── source_url (affidavit link)
└── created_at

COMPANY_LINK
├── id
├── person_id → PERSON
├── company_name
├── company_cin (Corporate Identity Number)
├── role (director, shareholder, signatory)
├── start_date
├── end_date
├── source_url
└── created_at
```

### 3.2 Relationship Edges (Graph)

```
RELATIONSHIP
├── id
├── person_a_id → PERSON
├── person_b_id → PERSON
├── type:
│   ├── FAMILY (spouse, sibling, parent, child, in-law)
│   ├── POSTED_TOGETHER (same dept/location overlapping dates)
│   ├── TRANSFERRED_BY (A signed transfer order for B)
│   ├── CO_ACCUSED (in same case)
│   ├── BUSINESS_ASSOCIATE (shared company directorship)
│   ├── MENTOR_MENTEE (same batch, known association)
│   ├── APPEARED_BEFORE (lawyer appeared before judge)
│   └── CONNECTED_VIA_CASE (judge presided over case involving person)
├── strength (calculated — number of independent connections)
├── evidence_urls[]
├── start_date
├── end_date
└── created_at
```

### 3.3 Database Choice

#### Option A: Full Stack (Best Performance, Higher Cost — needs 16GB+ RAM)

| Database | Purpose |
|----------|---------|
| **PostgreSQL** | Primary relational store — persons, postings, cases, articles |
| **Neo4j** | Graph database — relationships, network queries, path finding |
| **Meilisearch** | Full-text search — fast article/person search for frontend |
| **Redis** | Caching, job queues, rate limiting |

Data flows: PostgreSQL is source of truth → sync to Neo4j for graph queries → sync to Meilisearch for search.
Best for: high traffic, millions of relationship edges, complex graph traversals.

#### Option B: PostgreSQL-Only (Cheapest, Simpler — works with 4GB RAM) ← RECOMMENDED TO START

| Database | Purpose |
|----------|---------|
| **PostgreSQL** | Everything — relational data, graph queries (recursive CTEs + `relationships` table), full-text search (`tsvector`) |
| **Redis** | Caching, job queues (Celery), rate limiting |

PostgreSQL handles it all at this scale. No sync overhead, one backup target, ~4GB RAM total.

**Upgrade path from Option B → Option A when needed:**
- Graph queries slow? → Add Apache AGE extension (free, runs inside PostgreSQL) → then Neo4j if still slow
- Search not good enough? → Add Meilisearch
- Millions of relationship edges? → Add Neo4j

---

## 4. System Architecture

### 4.1 High-Level Architecture

#### Option A: Full Stack (Neo4j + Meilisearch — needs 16GB+ RAM VPS)

```
                    ┌─────────────────────────────────┐
                    │         PUBLIC INTERNET          │
                    └──────────────┬──────────────────┘
                                   │
                    ┌──────────────▼──────────────────┐
                    │   Cloudflare / Deflect.ca        │
                    │   (DDoS protection, CDN, WAF)    │
                    │   Hides origin server IP          │
                    └──────────────┬──────────────────┘
                                   │
                    ┌──────────────▼──────────────────┐
                    │   Tor Hidden Service (.onion)    │
                    │   (alternate direct access)       │
                    └──────────────┬──────────────────┘
                                   │
            ┌──────────────────────▼──────────────────────┐
            │              VPS (Encrypted Disk)            │
            │                                              │
            │  ┌──────────┐  ┌──────────┐  ┌───────────┐ │
            │  │  Nginx    │  │  Next.js │  │  API      │ │
            │  │  Reverse  │──│  Frontend│  │  (FastAPI)│ │
            │  │  Proxy    │  │  (SSR)   │  │           │ │
            │  └──────────┘  └──────────┘  └─────┬─────┘ │
            │                                     │       │
            │  ┌──────────┐  ┌──────────┐  ┌─────▼─────┐ │
            │  │ Meili-   │  │  Neo4j   │  │ Postgres  │ │
            │  │ search   │  │  (Graph) │  │  (Primary)│ │
            │  └──────────┘  └──────────┘  └───────────┘ │
            │                                              │
            │  ┌──────────┐  ┌──────────────────────────┐ │
            │  │  Redis   │  │  Worker Processes         │ │
            │  │  (Cache) │  │  - News scraper           │ │
            │  │          │  │  - AI entity extractor    │ │
            │  │          │  │  - Graph sync             │ │
            │  └──────────┘  │  - Search index sync      │ │
            │                └──────────────────────────┘ │
            └─────────────────────────────────────────────┘
```

#### Option B: PostgreSQL-Only (Lean — works with 4GB RAM) ← RECOMMENDED TO START

```
                    ┌─────────────────────────────────┐
                    │         PUBLIC INTERNET          │
                    └──────────────┬──────────────────┘
                                   │
                    ┌──────────────▼──────────────────┐
                    │   Cloudflare / Deflect.ca        │
                    │   (DDoS protection, CDN, WAF)    │
                    │   Hides origin server IP          │
                    └──────────────┬──────────────────┘
                                   │
                    ┌──────────────▼──────────────────┐
                    │   Tor Hidden Service (.onion)    │
                    │   (alternate direct access)       │
                    └──────────────┬──────────────────┘
                                   │
            ┌──────────────────────▼──────────────────────┐
            │      Server (4GB RAM or Oracle Free 24GB)    │
            │                                              │
            │  ┌──────────┐  ┌──────────┐  ┌───────────┐ │
            │  │  Nginx    │  │  Next.js │  │  API      │ │
            │  │  Reverse  │──│  Frontend│  │  (FastAPI)│ │
            │  │  Proxy    │  │  (SSR)   │  │           │ │
            │  └──────────┘  └──────────┘  └─────┬─────┘ │
            │                                     │       │
            │  ┌──────────┐               ┌──────▼──────┐ │
            │  │  Redis   │               │  PostgreSQL  │ │
            │  │  (Cache  │               │  (Relational │ │
            │  │  +Queue) │               │  +Graph+FTS) │ │
            │  └──────────┘               └─────────────┘ │
            │                                              │
            │  ┌──────────────────────────────────────┐   │
            │  │  Worker Processes (Celery)             │   │
            │  │  - News scraper                        │   │
            │  │  - AI entity extractor (local models)  │   │
            │  │  - Search index refresh                │   │
            │  └──────────────────────────────────────┘   │
            │                                              │
            │  (Optional: Ollama on server if 24GB RAM)    │
            └─────────────────────────────────────────────┘

    If VPS has limited RAM: AI processing runs on dev machine,
    pushes structured results to server via API/SSH.
    If Oracle Free Tier (24GB): everything runs on the server.
```

### 4.2 Component Breakdown

**Nginx Reverse Proxy**
- Terminates TLS (Let's Encrypt or Cloudflare origin cert)
- Strips server headers, adds security headers
- Rate limiting
- Routes: `/` → Next.js, `/api/` → FastAPI

**Next.js Frontend (SSR)**
- Server-side rendered for SEO (we WANT this indexed by Google)
- Static generation for person profile pages (fast, cacheable)
- Interactive graph visualizations (client-side D3.js)
- Mobile responsive

**FastAPI Backend**
- REST API for all data queries
- GraphQL endpoint for complex relationship queries (optional, phase 2)
- Authentication for admin functions only (no public auth needed)
- Rate limiting per IP

**Worker Processes (Background Jobs)**
- Celery + Redis for job scheduling
- News scraper — runs every 30 minutes
- AI pipeline:
  - Option A (full stack): processes articles on server via Claude API
  - Option B (budget): lightweight classification on server; heavy LLM on dev machine pushed via API
  - Option B + Oracle Free (24GB): Ollama runs on server — full pipeline on one box
- Sync jobs (Option A only): keeps Neo4j + Meilisearch in sync with PostgreSQL
- FTS index refresh (Option B): PostgreSQL tsvector updates automatically via triggers

---

## 5. AI/NLP Pipeline

### 5.1 Pipeline Flow

```
Raw Article (HTML)
    │
    ▼
[1] Text Extraction & Cleaning
    │   - Strip HTML, ads, navigation
    │   - Extract: title, body, date, author, source
    │
    ▼
[2] Language Detection & Translation
    │   - Detect language
    │   - If Hindi/regional → translate to English (for processing)
    │   - Store both original and translated
    │
    ▼
[3] Relevance Classification
    │   - Is this article about bureaucrats/judges/corruption?
    │   - Binary classifier (relevant / not relevant)
    │   - Discard irrelevant articles early (saves processing cost)
    │
    ▼
[4] Entity Extraction (NER)
    │   - People: names, designations, cadre
    │   - Organizations: departments, courts, companies
    │   - Locations: cities, states, districts
    │   - Legal references: case numbers, IPC sections, Act names
    │   - Dates: events, orders, filings
    │
    ▼
[5] Entity Resolution / Linking
    │   - Match extracted "Ashok Kumar, IAS" to existing person in DB
    │   - Handle aliases, name variations, transliterations
    │   - Confidence scoring — auto-link above 0.9, flag for review 0.7-0.9
    │
    ▼
[6] Relationship Extraction
    │   - Who is connected to whom in this article?
    │   - What is the nature of connection?
    │   - Extract: (Person A) --[relationship_type]--> (Person B)
    │
    ▼
[7] Allegation Classification
    │   - Type: corruption, nepotism, misconduct, disproportionate_assets,
    │          sexual_harassment, caste_discrimination, judicial_impropriety
    │   - Status: alleged, under_investigation, charged, convicted, acquitted
    │   - CRITICAL: never upgrade status beyond what the article states
    │
    ▼
[8] Summary Generation
    │   - 2-3 sentence factual summary
    │   - No opinion, no inference beyond what's stated
    │
    ▼
[9] Store & Index
        - Save structured data to PostgreSQL
        - Update graph in Neo4j
        - Index in Meilisearch
```

### 5.2 AI Model Strategy

#### Option A: Paid APIs (Best Quality — ~$25-50/month)

| Task | Model | Why |
|------|-------|-----|
| Relevance classification | Fine-tuned BERT (Indian news) | Fast, cheap, runs locally |
| NER | SpaCy + custom Indian names model | Fast, local, good for Indian entities |
| Entity resolution | Embeddings (sentence-transformers) + fuzzy matching | Handles name variations |
| Relationship extraction | Claude API (Haiku) | Complex reasoning needed, cost-effective |
| Allegation classification | Claude API (Haiku) | Nuance matters — needs strong reasoning |
| Summary generation | Claude API (Haiku) | Good quality, cheap |
| Translation | IndicTrans2 (open-source) or Google Translate API | IndicTrans2 for privacy, Google for quality |

#### Option B: Free/Local Models ($0/month) ← RECOMMENDED TO START

All AI runs **locally on dev machine or server** using free models. Zero API costs.

| Task | Model | Why |
|------|-------|-----|
| Relevance classification | Fine-tuned BERT or Ollama (Llama 3.1 8B) | Free, runs locally |
| NER | SpaCy + custom Indian names model | Free, fast, local |
| Entity resolution | Embeddings (sentence-transformers) + fuzzy matching | Free, local |
| Relationship extraction | Ollama (Llama 3.1 8B) or Gemini free tier (15 RPM) | Free, good enough for extraction |
| Allegation classification | Ollama (Llama 3.1 8B) or Gemini free tier | Free, decent reasoning |
| Summary generation | Ollama (Llama 3.1 8B) or Gemini free tier | Free |
| Translation | IndicTrans2 (open-source) | Free, local, privacy-preserving |

**Where Ollama runs:**
- On dev machine (needs 16GB+ RAM) — process in batches, push results to server
- On Oracle Free Tier server (24GB RAM) — runs directly on server, no manual push needed
- On any VPS with 8GB+ RAM — possible but tight alongside other services

**Upgrade path:** Option B → Option A when article volume exceeds local model capacity or quality needs improvement.

### 5.3 Prompting Strategy for Claude

For extraction tasks, use structured prompts:

```
You are analyzing an Indian news article. Extract the following as JSON:

1. persons: [{name, designation, cadre, department}]
2. relationships: [{person_a, person_b, type, evidence_quote}]
3. allegations: [{person, type, status, evidence_quote}]
4. case_references: [{case_number, court, sections}]

RULES:
- Only extract what is EXPLICITLY stated in the article
- Never infer or assume — if unsure, set confidence to "low"
- For allegation status, use ONLY the language of the article:
  - "alleged" if the article says alleged/accused/suspected
  - "charged" if formally charged/chargesheeted
  - "convicted" if convicted by a court
  - "acquitted" if acquitted/discharged
- Include the exact quote from the article that supports each extraction

Article:
{article_text}
```

### 5.4 Quality Control

- **Confidence thresholds**: auto-accept > 0.9, human review 0.7-0.9, reject < 0.7
- **Sampling audit**: randomly review 5% of auto-accepted extractions weekly
- **User flagging**: let users report incorrect information
- **Source redundancy**: same fact from 2+ independent sources = higher confidence

---

## 6. Frontend & Visualization

### 6.1 Pages

```
/                           → Homepage: trending cases, recent updates, search bar
/search?q=                  → Full-text search results (persons, articles, cases)
/person/:id/:slug           → Person profile page
/person/:id/network         → Interactive network graph for person
/person/:id/timeline        → Career + case timeline
/case/:id/:slug             → Case detail page
/organization/:id/:slug     → Department/ministry page
/explore/network            → Full network explorer
/explore/map                → Geographic map of postings
/explore/statistics         → Aggregate stats and trends
/about                      → About, methodology, legal disclaimer
/submit                     → Submit RTI response / tip (anonymous)
```

### 6.2 Person Profile Page

```
┌────────────────────────────────────────────────────┐
│  ┌──────┐  Ashok Kumar Sharma, IAS                 │
│  │ Photo│  Batch: 2003  |  Cadre: UP               │
│  │      │  Current: Secretary, MoF                  │
│  └──────┘  Status: Active                           │
├────────────────────────────────────────────────────┤
│  [Timeline] [Network] [News] [Cases] [Assets]      │
├────────────────────────────────────────────────────┤
│                                                     │
│  POSTING HISTORY                                    │
│  ├─ 2024-present: Secretary, Ministry of Finance    │
│  ├─ 2021-2024: Additional Secretary, MoF            │
│  ├─ 2018-2021: Commissioner, Lucknow Division       │
│  ├─ 2015-2018: DM, Allahabad                        │
│  └─ ...                                             │
│                                                     │
│  RELATED CASES                                      │
│  ├─ CBI vs State of UP (RC-123/2020) — Alleged      │
│  └─ ...                                             │
│                                                     │
│  RECENT NEWS (23 articles)                          │
│  ├─ "CBI files chargesheet..." — Indian Express     │
│  └─ ...                                             │
│                                                     │
│  CONNECTIONS                                        │
│  ├─ Priya Sharma (Spouse) — Director, XYZ Pvt Ltd   │
│  ├─ Rajesh Gupta, IAS (Posted together 3 times)     │
│  └─ [View full network →]                           │
│                                                     │
│  ASSETS (from election affidavits / MyNeta)         │
│  ├─ 2019: Movable ₹2.3Cr, Immovable ₹5.1Cr        │
│  ├─ 2014: Movable ₹0.8Cr, Immovable ₹1.2Cr        │
│  └─ Growth: 540% in 5 years                         │
│                                                     │
│  ──────────────────────────────────────────────     │
│  All information sourced from public records.       │
│  [View sources]                                     │
└────────────────────────────────────────────────────┘
```

### 6.3 Network Visualization

**Technology: D3.js force-directed graph + WebGL for large graphs**

Features:
- Nodes = persons (sized by number of connections)
- Edges = relationships (colored by type, thickness by strength)
- Click node → expand connections
- Filter by: relationship type, cadre, state, time period
- Highlight shortest path between any two persons
- Cluster detection — automatically identify tightly connected groups
- Time slider — show how network evolved over time

### 6.4 Map View

**Technology: Leaflet.js + India district GeoJSON**

Features:
- Heat map of cases by district/state
- Pin officials to their posting locations
- Show transfer patterns (animated lines between cities)
- Filter by time period, cadre, case type

### 6.5 Design Principles

- **Dark mode default** — feels serious, reduces eye strain for researchers
- **Data-dense** — maximize information per screen, this is a research tool
- **Fast** — static generation where possible, lazy-load graphs
- **Mobile-friendly** — but desktop-first (research tool)
- **Accessible** — proper contrast, screen reader support
- **No tracking** — no Google Analytics, no cookies, no fingerprinting
  - Use self-hosted Plausible or Umami for privacy-respecting analytics
  - Or no analytics at all

---

## 7. Security & Anonymity

### 7.1 Operator Anonymity

| Layer | Implementation |
|-------|---------------|
| **Identity** | Pseudonymous — no real names anywhere in code, config, domains, payments |
| **Communication** | ProtonMail (free, anonymous signup over Tor) for all project comms |
| **Development** | Dedicated anonymous GitHub/GitLab account, only accessed over VPN/Tor |
| **Payments** | Monero (XMR) for hosting, domains. Buy XMR with cash via LocalMonero or ATM |
| **Development machine** | Tails OS on USB stick OR Qubes OS with Whonix gateway |
| **VPN** | Mullvad VPN (pay with Monero/cash, no account email needed) |
| **Code commits** | Fake git name/email in config, no real identity in commit metadata |
| **Collaborators** | Communicate only via Signal (disappearing messages) or encrypted email |

### 7.2 Server Security

```
VPS Configuration:
├── Full disk encryption (LUKS)
│   └── Requires password on boot (via VNC console — not ideal, but necessary)
├── OS: Debian 12 (minimal install)
├── Firewall (nftables):
│   ├── Allow: 80 (HTTP), 443 (HTTPS) from Cloudflare IPs only
│   ├── Allow: SSH on non-standard port from VPN IP only
│   ├── Allow: Tor ORPort
│   └── Deny: everything else
├── SSH:
│   ├── Key-only auth (no passwords)
│   ├── Non-standard port
│   ├── Fail2ban
│   └── Only accessible over VPN/Tor
├── Automatic security updates (unattended-upgrades)
├── No unnecessary services
├── AppArmor profiles for all services
└── Regular security audits (Lynis)
```

### 7.3 Application Security

```
Application Hardening:
├── All services run in Docker containers
│   ├── Non-root users inside containers
│   ├── Read-only file systems where possible
│   ├── No privileged containers
│   └── Resource limits (CPU, memory)
├── Nginx:
│   ├── Security headers (CSP, HSTS, X-Frame-Options, etc.)
│   ├── Hide server version
│   ├── Rate limiting (per IP)
│   └── Request size limits
├── API:
│   ├── Input validation on all endpoints
│   ├── SQL injection prevention (parameterized queries via ORM)
│   ├── No sensitive data in error messages
│   ├── Rate limiting
│   └── CORS locked to own domain
├── Database:
│   ├── Encrypted at rest
│   ├── No external access (unix socket or localhost only)
│   ├── Separate DB users with minimal privileges
│   └── Regular encrypted backups (to separate location)
└── Secrets management:
    ├── Environment variables (not in code)
    ├── Docker secrets for production
    └── No API keys in git (ever)
```

### 7.4 Network Security

```
Network Protection:
├── Cloudflare (or Deflect.ca):
│   ├── Hides origin server IP
│   ├── DDoS mitigation
│   ├── WAF rules
│   ├── Bot management
│   └── SSL termination (Full Strict mode)
├── Tor Hidden Service:
│   ├── .onion address as censorship-resistant fallback
│   ├── v3 onion (56-character address)
│   └── Provides server location anonymity
├── DNS:
│   ├── Domain registered through Njalla (anonymous registrar)
│   ├── Cloudflare DNS (proxied — hides origin)
│   └── DNSSEC enabled
└── Monitoring:
    ├── Uptime monitoring (via anonymous account on UptimeRobot or self-hosted)
    ├── Intrusion detection (OSSEC or Wazuh)
    └── Log rotation (don't keep logs longer than 7 days)
```

### 7.5 Backup Strategy

```
Backups:
├── Automated daily PostgreSQL dumps
│   ├── Encrypted with GPG before transfer
│   ├── Pushed to a SECOND anonymous VPS (different provider, different country)
│   └── Retention: 30 days rolling
├── Neo4j: weekly dump, same encryption + push
├── Uploaded articles/documents: daily rsync to backup VPS
├── Configuration: stored in encrypted git repo
└── Recovery tested monthly
```

### 7.6 Logging Policy (Privacy-First)

- **No access logs stored long-term** — rotate every 24-48 hours
- **No visitor IP addresses stored** — if analytics needed, use aggregate-only
- **No user tracking whatsoever** — no cookies, no fingerprinting
- **Scraper logs**: keep for debugging, but rotate weekly
- **Error logs**: keep for 7 days, no PII in error messages

---

## 8. Infrastructure & Deployment

### 8.1 Hosting Options (All Non-India Servers)

#### Option 1: Oracle Cloud Free Tier — €0/month ← RECOMMENDED TO START

| Provider | Location | Specs | Cost |
|----------|----------|-------|------|
| **Oracle Cloud Free Tier** | Singapore / Tokyo / US / EU (NOT India) | 4 ARM CPU, 24GB RAM, 200GB disk — **forever free** | **€0** |

```
Oracle Cloud Free Tier VM:
├── CPU: 4 ARM (Ampere A1) cores
├── RAM: 24 GB (!!!) — more than enough for everything including Ollama
├── Disk: 200 GB block storage
├── Bandwidth: 10 TB/month outbound
├── Cost: €0/month (forever free)
├── Caveat: Oracle may reclaim idle instances — keep scrapers active
└── Region: ap-singapore-1 or eu-frankfurt-1 (NOT India)
```

**Pros:** Free, massive resources (24GB = run Ollama on server), 200GB storage
**Cons:** Requires real identity for signup, Oracle can reclaim idle VMs
**Anonymity trade-off:** Content is legal, account identity ≠ public attribution. Put Cloudflare in front.

#### Option 2: Hetzner Cloud — €3.79-7.49/month (Good Middle Ground)

| Plan | Specs | Cost |
|------|-------|------|
| CX22 | 2 vCPU, 4GB RAM, 40GB disk | €3.79/mo |
| CX32 | 4 vCPU, 8GB RAM, 80GB disk | €7.49/mo |

```
Hetzner CX22 (budget) or CX32 (comfortable):
├── Location: Finland (Helsinki) or Germany (Falkenstein/Nuremberg)
├── Not India, EU privacy laws (GDPR)
├── Can pay with card — not anonymous but straightforward
├── Good performance, reliable
└── ARM options (CAX) even cheaper: CAX11 = €3.29/mo
```

**Pros:** Cheap, reliable, EU jurisdiction, good support
**Cons:** Not anonymous (requires identity), Germany-based company

#### Option 3: Anonymous VPS — €8-15/month (Maximum Anonymity)

| Provider | Location | Why |
|----------|----------|-----|
| **FlokiNET** | Romania/Iceland/Netherlands | Activist-friendly, anonymous signup, Monero payment |
| **1984.is** | Iceland | Strong privacy laws, free speech focused |
| **BuyVM** | Luxembourg | Cheap, privacy-friendly, DDoS-protected |

```
Anonymous VPS:
├── CPU: 2 vCPU
├── RAM: 4 GB
├── Disk: 80 GB NVMe (encrypted)
├── Bandwidth: 2-5 TB/month
├── Cost: €8-15/month
├── Payment: Monero/Bitcoin — no identity linked
└── Domain: Njalla (anonymous registrar, Nevis) — €15/year
```

**Pros:** Full anonymity, offshore jurisdiction, resistant to takedowns
**Cons:** Costs money, less RAM than Oracle free, Monero payment adds friction

#### Option 4: GCP/AWS Free Tier — €0 (Limited)

| Provider | Free Specs | Limitations |
|----------|-----------|-------------|
| **GCP** | e2-micro (0.25 vCPU, 1GB RAM) | Too small for full app, good for backup only |
| **AWS** | t2.micro (1 vCPU, 1GB RAM) — 12 months | Expires after 1 year, small |

Only useful as backup/secondary server, not primary.

### 8.2 Recommended Strategy (Phased)

```
Phase 1 (NOW):     Oracle Cloud Free Tier (Singapore/Frankfurt)
                    + Cloudflare in front
                    + GCP free tier as backup target
                    Cost: €0/month

Phase 2 (LATER):   Migrate to FlokiNET/1984.is anonymous VPS
                    + Njalla domain + Monero payments
                    + Tor .onion mirror
                    When: site gets public attention
                    Cost: €13-20/month

Phase 3 (SCALE):   Larger VPS (4 vCPU, 16GB)
                    + Neo4j + Meilisearch
                    + Backup VPS on different provider/country
                    When: millions of records, high traffic
                    Cost: €30-50/month
```

### 8.3 Server Specs Per Option

```
Oracle Cloud Free Tier (Option 1 — Phase 1):
├── CPU: 4 ARM cores (Ampere A1)
├── RAM: 24 GB
│   ├── PostgreSQL: ~4 GB
│   ├── Next.js: ~1 GB
│   ├── FastAPI: ~512 MB
│   ├── Redis: ~256 MB
│   ├── Celery workers: ~1 GB
│   ├── Ollama (Llama 3.1 8B): ~8 GB ← AI runs ON the server!
│   └── Headroom: ~9 GB
├── Disk: 200 GB (encrypted with LUKS)
└── Bandwidth: 10 TB/month

Anonymous VPS (Option 3 — Phase 2):
├── CPU: 2 vCPU
├── RAM: 4 GB
│   ├── PostgreSQL: ~2 GB
│   ├── Next.js: ~512 MB
│   ├── FastAPI: ~256 MB
│   ├── Redis: ~128 MB
│   ├── Celery workers: ~512 MB
│   └── Headroom: ~512 MB
├── Disk: 80 GB NVMe (encrypted)
├── AI: runs on dev machine, pushes results via API
└── Bandwidth: 2-5 TB/month

Full Stack VPS (Option 3 scaled — Phase 3):
├── CPU: 4 vCPU
├── RAM: 16 GB
│   ├── PostgreSQL: ~4 GB
│   ├── Neo4j: ~6 GB
│   ├── Meilisearch: ~2 GB
│   ├── Next.js + FastAPI + Redis + Celery: ~3 GB
│   └── Headroom: ~1 GB
├── Disk: 200 GB NVMe (encrypted)
└── Bandwidth: 5 TB/month

Backup (all phases):
├── Encrypted daily PostgreSQL dumps
├── Target: GCP free tier e2-micro / second VPS / Backblaze B2
└── Cost: €0-5/month
```

### 8.4 Docker Compose Setup

#### Budget Compose (PostgreSQL-only — Options 1/2/3)

```yaml
# docker-compose.yml (budget — PostgreSQL handles everything)
services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/ssl/certs:ro
    depends_on:
      - frontend
      - api

  frontend:
    build: ./frontend
    environment:
      - API_URL=http://api:8000

  api:
    build: ./backend
    environment:
      - DATABASE_URL=postgresql://user:pass@postgres:5432/bueroapp
      - REDIS_URL=redis://redis:6379
    depends_on:
      - postgres
      - redis

  worker:
    build: ./backend
    command: celery -A app.worker worker -l info
    depends_on:
      - redis
      - postgres

  scheduler:
    build: ./backend
    command: celery -A app.worker beat -l info
    depends_on:
      - redis

  postgres:
    image: postgres:16-alpine
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      - POSTGRES_DB=bueroapp
      - POSTGRES_USER=bueroapp
      - POSTGRES_PASSWORD=${DB_PASSWORD}

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data

  tor:
    image: tor:latest
    volumes:
      - ./torrc:/etc/tor/torrc:ro
      - tor_data:/var/lib/tor

  # Optional: only if server has 16GB+ RAM (e.g., Oracle Free Tier)
  # ollama:
  #   image: ollama/ollama
  #   volumes:
  #     - ollama_data:/root/.ollama
  #   deploy:
  #     resources:
  #       limits:
  #         memory: 10G

volumes:
  postgres_data:
  redis_data:
  tor_data:
  # ollama_data:
```

#### Full Stack Compose (Neo4j + Meilisearch — Option 4)

```yaml
# docker-compose.full.yml (needs 16GB+ RAM)
services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/ssl/certs:ro
    depends_on:
      - frontend
      - api

  frontend:
    build: ./frontend
    environment:
      - API_URL=http://api:8000

  api:
    build: ./backend
    environment:
      - DATABASE_URL=postgresql://user:pass@postgres:5432/bueroapp
      - NEO4J_URL=bolt://neo4j:7687
      - MEILI_URL=http://meilisearch:7700
      - REDIS_URL=redis://redis:6379
    depends_on:
      - postgres
      - neo4j
      - meilisearch
      - redis

  worker:
    build: ./backend
    command: celery -A app.worker worker -l info
    depends_on:
      - redis
      - postgres
      - neo4j

  scheduler:
    build: ./backend
    command: celery -A app.worker beat -l info
    depends_on:
      - redis

  postgres:
    image: postgres:16-alpine
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      - POSTGRES_DB=bueroapp
      - POSTGRES_USER=bueroapp
      - POSTGRES_PASSWORD=${DB_PASSWORD}

  neo4j:
    image: neo4j:5-community
    volumes:
      - neo4j_data:/data
    environment:
      - NEO4J_AUTH=neo4j/${NEO4J_PASSWORD}

  meilisearch:
    image: getmeili/meilisearch:latest
    volumes:
      - meili_data:/meili_data
    environment:
      - MEILI_MASTER_KEY=${MEILI_KEY}

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data

  tor:
    image: tor:latest
    volumes:
      - ./torrc:/etc/tor/torrc:ro
      - tor_data:/var/lib/tor

volumes:
  postgres_data:
  neo4j_data:
  meili_data:
  redis_data:
  tor_data:
```

### 8.5 Deployment Process

```
Developer Machine (Tails/Qubes)
    │
    ├── Code pushed to anonymous Git repo (over Tor)
    │
    ▼
VPS (accessed only via Mullvad VPN + SSH)
    │
    ├── git pull
    ├── docker compose build
    ├── docker compose up -d
    └── Health check
```

No CI/CD initially — manual deployment over SSH keeps attack surface small.

---

## 9. Legal Safeguards

### 9.1 Content Rules (Enforced in Code)

1. **Every single data point must have a source URL**
   - No source = not displayed
   - Source must be a published article, government document, or court order

2. **Precise language — enforced via AI extraction rules**
   - "Alleged" — not "guilty"
   - "Charged" — not "convicted"
   - Never stronger language than the source uses

3. **No editorial content**
   - No opinion pieces
   - No "corruption index" or scoring
   - No ranking of "most corrupt"
   - Let the data speak for itself

4. **Right to update**
   - If someone is acquitted, that MUST be reflected immediately
   - Case status tracks to final outcome
   - Acquittal/discharge prominently displayed

5. **Factual corrections**
   - Provide a way for subjects to request corrections
   - Anonymous PGP-encrypted email for this purpose
   - Corrections processed within 48 hours

### 9.2 Legal Disclaimer (On Every Page)

```
This platform aggregates publicly available information from news sources,
court records, and government documents. All information is sourced and
attributed. This platform does not make allegations — it presents what
has been publicly reported. For corrections, contact [encrypted email].
```

### 9.3 Jurisdiction Shield

- **Server in Romania/Iceland** — not subject to Indian IT Act orders
- **Domain via Njalla** — anonymous, based in Nevis (Caribbean)
- **No legal entity in India** — no registered company to serve notices to
- **Operator anonymous** — cannot be personally sued if identity unknown
- **Cloudflare won't reveal origin IP** without valid US court order

---

## 10. Anti-Censorship Strategy

### 10.1 If the Domain Gets Blocked in India (Section 69A)

| Fallback | Method |
|----------|--------|
| **Tor .onion** | Always works, can't be blocked |
| **Mirror domains** | Register 3-5 domains across different TLDs (.org, .net, .info, .is) |
| **IPFS mirror** | Static snapshot of the site on IPFS — can't be taken down |
| **Telegram channel** | Automated bot posts updates — hard to block |
| **Email newsletter** | Automated weekly digest via anonymous email service |
| **VPN/Tor instructions** | Distribute access guides if blocked |

### 10.2 If the Hosting Provider Gets Pressured

- Automated daily backups to separate provider in different jurisdiction
- **Infrastructure as code** — can redeploy entire stack in under 1 hour
- Docker images can be moved to any VPS
- Data is portable — PostgreSQL dump + Neo4j dump

### 10.3 If You Get DDoS'd

- Cloudflare or Deflect.ca absorbs the attack
- If Cloudflare drops you, Deflect.ca is specifically for journalists/activists (free)
- Static fallback site on IPFS doesn't need a server at all

### 10.4 Nuclear Option: Full Decentralization

If all else fails:
- Export entire database as structured JSON/CSV
- Publish as a torrent
- Host static site on IPFS
- Anyone can run their own mirror
- Data becomes unstoppable

---

## 11. Development Phases

### Phase 1: Foundation (Weeks 1-4)
```
├── Set up anonymous infrastructure
│   ├── Anonymous accounts (email, Git, hosting)
│   ├── Provision VPS
│   ├── Configure server security
│   └── Set up Docker environment
├── Build data model
│   ├── PostgreSQL schema
│   ├── Neo4j graph schema
│   └── Seed with manual test data (10-20 known officials)
├── Build basic API
│   ├── CRUD for persons, postings, cases, articles
│   ├── Search endpoint
│   └── Graph query endpoint
├── Build basic frontend
│   ├── Homepage
│   ├── Person profile page
│   ├── Search results page
│   └── Basic network visualization (D3.js)
└── Build first scraper
    └── 2-3 news sources (Indian Express, LiveLaw, CBI press releases)
```

### Phase 2: AI Pipeline (Weeks 5-8)
```
├── Build NLP pipeline
│   ├── Article text extraction & cleaning
│   ├── Relevance classifier
│   ├── Entity extraction (NER)
│   ├── Entity resolution / linking
│   └── Allegation classification
├── Integrate Claude API
│   ├── Relationship extraction
│   ├── Summary generation
│   └── Quality scoring
├── Build worker system
│   ├── Celery job scheduler
│   ├── Scraper scheduler (every 30 min)
│   └── AI processing pipeline
└── Expand news sources
    └── Add 5-10 more sources
```

### Phase 3: Data Enrichment (Weeks 9-12)
```
├── Government data scrapers
│   ├── DoPT postings/transfers
│   ├── eCourts case data
│   ├── MyNeta asset declarations
│   └── State gazette notifications
├── Enhanced visualizations
│   ├── Interactive network explorer
│   ├── Timeline view
│   ├── Geographic map
│   └── Asset growth charts
├── Search improvements
│   ├── Meilisearch integration
│   ├── Filters (state, cadre, year, case type)
│   └── Auto-suggestions
└── Quality & review system
    ├── Confidence scoring UI
    ├── Admin review queue
    └── User flagging mechanism
```

### Phase 4: Scale & Harden (Weeks 13-16)
```
├── Scale to all states
├── Add Hindi language support
├── Tor hidden service setup
├── IPFS static mirror
├── Backup infrastructure
├── Security audit
│   ├── Penetration testing
│   ├── Code audit
│   └── OpSec review
├── Performance optimization
│   ├── Caching strategy
│   ├── Static page generation
│   └── CDN optimization
└── Documentation
    ├── Methodology page
    ├── Data sources page
    └── API documentation (if opening to researchers)
```

### Phase 5: Community & Growth (Ongoing)
```
├── RTI response upload system
├── Anonymous tip submission (SecureDrop-style)
├── API access for researchers
├── Telegram bot for updates
├── Email digest
├── Regional language support (Hindi, Tamil, etc.)
├── Company/business network integration (MCA21)
└── Open-source the platform (optional — let others run mirrors)
```

---

## 12. Tech Stack Summary

### Core Stack (Same for All Options)

| Component | Technology | Cost | Why |
|-----------|------------|------|-----|
| **Frontend** | Next.js 14+ (React) | Free | SSR for SEO, static generation for speed |
| **UI Components** | Tailwind CSS + shadcn/ui | Free | Fast development, clean look |
| **Graphs** | D3.js + @react-force-graph | Free | Interactive network visualization |
| **Maps** | Leaflet.js | Free | Open-source, no API keys needed |
| **Charts** | Recharts | Free | Simple, React-native charts |
| **Backend API** | Python + FastAPI | Free | Fast, async, great ecosystem for NLP |
| **Task Queue** | Celery + Redis | Free | Reliable background job processing |
| **NLP** | SpaCy + custom models | Free | Fast local entity extraction |
| **Scraping** | Scrapy + Playwright | Free | Scrapy for simple sites, Playwright for JS-rendered |
| **Containerization** | Docker + Docker Compose | Free | Portable, reproducible |
| **Reverse Proxy** | Nginx | Free | Battle-tested, fast |
| **DDoS Protection** | Cloudflare / Deflect.ca | Free | Hide origin, absorb attacks |
| **Monitoring** | Uptime Kuma (self-hosted) | Free | No external dependencies |
| **OS** | Debian 12 (server), Tails/Qubes (dev) | Free | Secure, stable |

### Budget Option (PostgreSQL-Only + Free AI) ← RECOMMENDED TO START

| Component | Technology | Cost | Why |
|-----------|------------|------|-----|
| **Database** | PostgreSQL 16 (relational + graph via CTEs + FTS via tsvector) | Free | Does everything — no Neo4j or Meilisearch needed |
| **Cache** | Redis | Free | Fast, versatile |
| **AI** | Ollama (Llama 3.1 8B) + Gemini free tier | Free | Runs on server (if 24GB) or dev machine |
| **Hosting** | Oracle Cloud Free Tier (non-India region) | Free | 4 ARM CPU, 24GB RAM, 200GB disk |

### Full Option (Dedicated Databases + Paid AI)

| Component | Technology | Cost | Why |
|-----------|------------|------|-----|
| **Database** | PostgreSQL 16 | Free | Primary relational store |
| **Graph DB** | Neo4j Community | Free | Best graph query language (Cypher), dedicated graph engine |
| **Search** | Meilisearch | Free | Fast, typo-tolerant, better UX than PostgreSQL FTS |
| **Cache** | Redis | Free | Fast, versatile |
| **AI** | Claude API (Haiku) | ~$25-50/mo | Best quality extraction and reasoning |
| **Hosting** | FlokiNET / 1984.is anonymous VPS | €8-50/mo | Full anonymity, offshore jurisdiction |

---

## File Structure

```
bueroapp/
├── PLAN.md                          ← This file
├── docker-compose.yml
├── docker-compose.prod.yml
├── .env.example
├── .gitignore
│
├── backend/
│   ├── Dockerfile
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py                  # FastAPI app
│   │   ├── config.py                # Settings
│   │   ├── database.py              # DB connection
│   │   ├── models/                  # SQLAlchemy models
│   │   │   ├── person.py
│   │   │   ├── posting.py
│   │   │   ├── case.py
│   │   │   ├── article.py
│   │   │   ├── organization.py
│   │   │   ├── relationship.py
│   │   │   ├── asset.py
│   │   │   └── company_link.py
│   │   ├── api/                     # API routes
│   │   │   ├── persons.py
│   │   │   ├── cases.py
│   │   │   ├── articles.py
│   │   │   ├── graph.py
│   │   │   ├── search.py
│   │   │   └── admin.py
│   │   ├── services/                # Business logic
│   │   │   ├── graph_service.py
│   │   │   ├── search_service.py
│   │   │   └── sync_service.py
│   │   ├── scrapers/                # News scrapers
│   │   │   ├── base.py
│   │   │   ├── indian_express.py
│   │   │   ├── the_hindu.py
│   │   │   ├── livelaw.py
│   │   │   ├── cbi_press.py
│   │   │   └── dopt_transfers.py
│   │   ├── ai/                      # NLP pipeline
│   │   │   ├── pipeline.py
│   │   │   ├── entity_extractor.py
│   │   │   ├── entity_resolver.py
│   │   │   ├── relationship_extractor.py
│   │   │   ├── classifier.py
│   │   │   └── summarizer.py
│   │   └── worker/                  # Celery tasks
│   │       ├── celery_app.py
│   │       ├── scrape_tasks.py
│   │       ├── ai_tasks.py
│   │       └── sync_tasks.py
│   └── tests/
│
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── next.config.js
│   ├── tailwind.config.js
│   ├── src/
│   │   ├── app/                     # Next.js app router
│   │   │   ├── page.tsx             # Homepage
│   │   │   ├── search/page.tsx
│   │   │   ├── person/[id]/page.tsx
│   │   │   ├── person/[id]/network/page.tsx
│   │   │   ├── case/[id]/page.tsx
│   │   │   ├── explore/network/page.tsx
│   │   │   ├── explore/map/page.tsx
│   │   │   └── about/page.tsx
│   │   ├── components/
│   │   │   ├── NetworkGraph.tsx
│   │   │   ├── Timeline.tsx
│   │   │   ├── IndiaMap.tsx
│   │   │   ├── PersonCard.tsx
│   │   │   ├── CaseCard.tsx
│   │   │   ├── ArticleCard.tsx
│   │   │   ├── SearchBar.tsx
│   │   │   └── SourceAttribution.tsx
│   │   ├── lib/
│   │   │   ├── api.ts               # API client
│   │   │   └── types.ts             # TypeScript types
│   │   └── styles/
│   │       └── globals.css
│   └── public/
│       └── india-districts.geojson
│
├── infrastructure/
│   ├── nginx/
│   │   └── nginx.conf
│   ├── tor/
│   │   └── torrc
│   ├── backup/
│   │   └── backup.sh
│   └── security/
│       ├── firewall.sh
│       └── hardening.sh
│
└── scripts/
    ├── seed_data.py                 # Seed DB with initial data
    ├── deploy.sh                    # Deployment script
    └── restore.sh                   # Restore from backup
```

---

## Quick Start Commands (When We Build)

```bash
# Clone (over Tor/VPN)
git clone <anonymous-repo-url> bueroapp
cd bueroapp

# Copy environment file
cp .env.example .env
# Edit .env with your secrets

# Start everything
docker compose up -d

# Run database migrations
docker compose exec api alembic upgrade head

# Seed initial data
docker compose exec api python scripts/seed_data.py

# Start scraping
docker compose exec worker celery -A app.worker call scrape_tasks.scrape_all

# Check health
curl http://localhost/api/health
```

---

## Cost Estimate (Monthly) — All Options

### Option 1: Zero-Cost Build (Oracle Cloud Free Tier) ← RECOMMENDED TO START

| Item | Cost |
|------|------|
| Server (Oracle Cloud Free — 4 ARM, 24GB, 200GB, non-India region) | **€0** |
| Backup (GCP free tier e2-micro or second Oracle account) | **€0** |
| Domain (skip initially, or Cloudflare Tunnel) | **€0** |
| Cloudflare | Free |
| AI/LLM (Ollama on server — 24GB RAM is enough) | **€0** |
| VPN (Tor for admin access) | **€0** |
| ProtonMail | Free |
| **Total** | **€0/month** |

Add a domain later: Njalla = €15/year (~€1.25/mo). **Total with domain: ~€1.25/month ≈ ₹105/month.**

### Option 2: Budget VPS Build (Hetzner)

| Item | Cost |
|------|------|
| Server (Hetzner CX22 — 2 vCPU, 4GB, Finland) | €3.79 |
| Backup (GCP free tier) | €0 |
| Domain (Njalla) | €1.25/mo |
| Cloudflare | Free |
| AI/LLM (Ollama on dev machine + Gemini free tier) | €0 |
| VPN (Tor) | €0 |
| **Total** | **~€5/month ≈ ₹420/month** |

### Option 3: Anonymous VPS Build (Maximum Privacy)

| Item | Cost |
|------|------|
| Primary VPS (2 vCPU, 4GB — FlokiNET/1984.is) | €8-15 |
| Backup VPS (BuyVM slab) | €3.50 |
| Domain (Njalla, anonymous) | €1.25/mo |
| Cloudflare + Tor .onion | Free |
| AI (Ollama on dev machine) | €0 |
| Mullvad VPN (Monero payment) | €5 |
| ProtonMail | Free |
| **Total** | **~€18-25/month ≈ ₹1,500-2,100/month** |

### Option 4: Full Stack Build (Maximum Performance + Anonymity)

| Item | Cost |
|------|------|
| Primary VPS (4 vCPU, 16GB — FlokiNET) | €30-50 |
| Backup VPS (BuyVM) | €3.50 |
| Domain (Njalla) | €1.25/mo |
| Cloudflare + Tor .onion | Free |
| Claude API (Haiku — ~50k articles/month) | ~$25-50 |
| Mullvad VPN | €5 |
| Neo4j + Meilisearch (included on VPS) | €0 (needs the RAM) |
| **Total** | **~€65-110/month ≈ ₹5,500-9,200/month** |

### Comparison Table

| | Option 1 | Option 2 | Option 3 | Option 4 |
|---|----------|----------|----------|----------|
| **Cost** | €0/mo | ~€5/mo | ~€20/mo | ~€85/mo |
| **Anonymity** | Low (Oracle knows you) | Low (Hetzner knows you) | High (Monero, Tor) | High |
| **Performance** | Excellent (24GB!) | Good (4GB) | Good (4GB) | Best (16GB) |
| **AI on server** | Yes (Ollama fits) | No (too little RAM) | No | Yes (Claude API) |
| **Graph DB** | PostgreSQL CTEs | PostgreSQL CTEs | PostgreSQL CTEs | Neo4j |
| **Search** | PostgreSQL FTS | PostgreSQL FTS | PostgreSQL FTS | Meilisearch |
| **Censorship resistance** | Medium | Medium | High (offshore) | High (offshore) |
| **Takedown risk** | Medium (Oracle TOS) | Medium (Hetzner DMCA) | Low | Low |
| **Best for** | Starting out | Cheap + reliable | When site gets attention | High traffic + scale |

### Recommended Path

```
START HERE → Option 1 (€0)
    │
    │  Site gets traction / want anonymity
    ▼
Option 3 (€20/mo) — migrate to anonymous VPS
    │
    │  Millions of records / high traffic
    ▼
Option 4 (€85/mo) — add Neo4j, Meilisearch, Claude API
```

### Optional Add-ons (Any Option)

| Add-on | When | Cost |
|--------|------|------|
| Mullvad VPN | Better OpSec than Tor alone | +€5/mo |
| Claude API (Haiku) | Article volume exceeds local model capacity | +$25-50/mo |
| Njalla domain | Want a proper .org/.net domain | +€1.25/mo |
| Meilisearch | PostgreSQL FTS isn't good enough | Needs 8GB+ RAM VPS |
| Neo4j / Apache AGE | Graph queries on millions of edges are slow | Needs 16GB+ RAM VPS |
| Backblaze B2 backup | More reliable than free-tier backup | +$1-2/mo |

---

## Next: When You're Ready to Build

Say the word and we'll start with Phase 1. Suggested order:

1. Set up the project structure and Docker environment (PostgreSQL + Redis + Nginx only)
2. Build the PostgreSQL schema (relational + relationships table + FTS indexes)
3. Build the FastAPI backend with basic CRUD + graph query endpoints
4. Build the first scraper (Indian Express or LiveLaw)
5. Set up Ollama locally for AI entity extraction
6. Build the Next.js frontend with person profiles
7. Add the D3.js network visualization
8. Deploy to VPS

Ready when you are.
