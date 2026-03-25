# BueroApp

**Indian Public Official Accountability Tracker**

A platform that aggregates publicly available information about Indian bureaucrats, judges, and public officials — mapping their connections, tracking corruption-related news, and visualizing networks of influence.

All data is public domain. No illegal content. Source-attributed facts only.

---

## Features

- **Person Profiles** — Structured profiles with cadre, designation, career postings, and relationship networks
- **AI Research** — Search by name or paste article URLs → AI scrapes, extracts entities, and synthesizes reports
- **Network Graphs** — Interactive D3 force-directed graphs showing connections between officials
- **Curated Source Scraping** — 16+ Indian news sources (RSS, sitemaps, web pages) managed via admin panel
- **Report Approval Workflow** — AI-generated reports require admin review before writing to the database
- **Full-Text Search** — PostgreSQL tsvector search across persons and articles

## Architecture

```
┌─────────────┐    ┌──────────────┐    ┌─────────────────┐
│  Next.js 14  │───▶│  FastAPI      │───▶│  PostgreSQL 16   │
│  React + D3  │    │  Python 3.11+ │    │  Full-text search│
└─────────────┘    └──────┬───────┘    └─────────────────┘
                          │
                    ┌─────┴──────┐
                    │  Services  │
                    ├────────────┤
                    │ Researcher │──▶ OpenAI / Azure / Gemini / Ollama
                    │ Extractor  │──▶ AI entity extraction
                    │ Web Search │──▶ Serper.dev API
                    │ Scraper    │──▶ RSS / Sitemap / Web
                    └────────────┘
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full Mermaid diagrams.

## Access Model

| Role | Can Do | Cannot Do |
|---|---|---|
| **Visitor** | Browse DB, search, AI research (ephemeral), paste URLs | Write to database |
| **Admin** | Manage sources, trigger scrapes, approve/reject reports → DB writes | — |

## Quick Start

### Prerequisites

- Docker and Docker Compose
- API keys (optional — app works without them, AI features require at least one):
  - [OpenAI API key](https://platform.openai.com/) or [Gemini API key](https://aistudio.google.com/) (free tier)
  - [Serper.dev API key](https://serper.dev/) (2,500 free searches)

### Run

```bash
# Clone
git clone https://github.com/anthropics/bueroapp.git
cd bueroapp

# Configure (optional — edit API keys)
cp backend/.env.example backend/.env

# Start all services
docker compose up --build

# Frontend:  http://localhost:3000
# API:       http://localhost:8000
# API docs:  http://localhost:8000/docs
```

### Default Admin Token

For development: `dev-token-123` (set via `ADMIN_TOKEN` env var in docker-compose.yml).

Access the admin panel at `http://localhost:3000/admin`.

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `AI_PROVIDER` | No | `openai` | AI provider: `openai`, `azure`, `gemini`, `ollama` |
| `OPENAI_API_KEY` | For OpenAI | — | OpenAI API key |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | OpenAI model |
| `GEMINI_API_KEY` | For Gemini | — | Google Gemini API key (free tier: 15 RPM) |
| `AZURE_OPENAI_ENDPOINT` | For Azure | — | Azure OpenAI endpoint URL |
| `AZURE_OPENAI_KEY` | For Azure | — | Azure OpenAI API key |
| `OLLAMA_URL` | For Ollama | `http://localhost:11434` | Local Ollama server |
| `SERPER_API_KEY` | For web search | — | Serper.dev API key |
| `ADMIN_TOKEN` | Yes | `dev-token-123` | Admin authentication token |
| `CORS_ORIGINS` | No | `["http://localhost:3000"]` | Allowed CORS origins |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS, D3.js |
| Backend | FastAPI, Python 3.11+, SQLAlchemy 2.0 (async) |
| Database | PostgreSQL 16 (full-text search, JSONB) |
| Cache | Redis 7 |
| AI | OpenAI / Azure OpenAI / Google Gemini / Ollama |
| Scraping | httpx, BeautifulSoup4, newspaper3k |
| Container | Docker Compose |

## Project Structure

```
bueroapp/
├── backend/
│   ├── app/
│   │   ├── api/           # FastAPI routers (persons, articles, graph, research, sources, reports, ingest)
│   │   ├── models/        # SQLAlchemy models (person, article, relationship, allegation, posting, report)
│   │   ├── services/      # Business logic (researcher, extractor, web_search, source_scraper, ingest)
│   │   ├── config.py      # Settings from env vars
│   │   ├── database.py    # Async DB setup
│   │   └── main.py        # FastAPI app
│   ├── sources.yaml       # Curated news sources config
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/           # Next.js pages (dashboard, admin, person detail)
│   │   ├── components/    # React components (NetworkGraph, ResearchPanel, PersonCard, etc.)
│   │   └── lib/api.ts     # Typed API client
│   ├── package.json
│   └── Dockerfile
├── scripts/
│   ├── init.sql           # PostgreSQL schema
│   └── seed.py            # Database seeding
├── docs/
│   ├── PRD.md             # Product requirements
│   ├── ARCHITECTURE.md    # Mermaid architecture diagrams
│   └── BUILDLOG.md        # Development history
└── docker-compose.yml
```

## Documentation

- [Product Requirements (PRD)](docs/PRD.md)
- [Architecture Diagrams](docs/ARCHITECTURE.md)
- [Build Log](docs/BUILDLOG.md)
- [Project Plan](PLAN.md)

## Development Status

**Phase 1 — MVP** (current)

- [x] Database schema with full-text search
- [x] Person profiles, articles, relationships, allegations, postings
- [x] AI research pipeline (by name, by URLs, by source)
- [x] Report approval workflow
- [x] Admin panel (sources + reports)
- [x] Network graph visualization
- [x] Docker Compose dev environment
- [x] 16 curated Indian news sources

See the [PRD](docs/PRD.md) for Phase 2 and Phase 3 roadmap.

## License

This project aggregates publicly available information for transparency and accountability purposes.
