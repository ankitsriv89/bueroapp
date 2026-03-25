# BueroApp — Architecture

## System Overview

```mermaid
graph TB
    subgraph "Clients"
        V[Visitor Browser]
        A[Admin Browser]
    end

    subgraph "Frontend — Next.js 14"
        FE[Next.js App<br/>React 18 + TypeScript + Tailwind]
        D3[D3.js Network Graph]
        FE --> D3
    end

    subgraph "Backend — FastAPI"
        API[FastAPI Server<br/>async, Python 3.11+]

        subgraph "Public Endpoints"
            PE1[GET /persons — search & list]
            PE2[GET /articles — search & list]
            PE3[GET /graph — network data]
            PE4[POST /research — AI by name]
            PE5[POST /research/urls — AI by URLs]
        end

        subgraph "Admin Endpoints"
            AE1[CRUD /sources — manage feeds]
            AE2[POST /sources/scrape — trigger scrape]
            AE3[GET /reports — list pending]
            AE4[POST /reports/approve — write to DB]
            AE5[POST /reports/reject — discard]
            AE6[POST /ingest — manual article]
        end

        subgraph "Services Layer"
            RES[Researcher<br/>orchestrates pipeline]
            EXT[Extractor<br/>AI entity extraction]
            WS[Web Search<br/>Serper.dev API]
            SS[Source Scraper<br/>RSS / Sitemap / Web]
            ING[Ingest<br/>article processing]
        end
    end

    subgraph "AI Providers (configurable)"
        OAI[OpenAI<br/>gpt-4o-mini]
        AZ[Azure OpenAI]
        GEM[Google Gemini]
        OLL[Ollama<br/>local inference]
    end

    subgraph "Data Layer"
        PG[(PostgreSQL 16<br/>Full-text search<br/>JSONB)]
        RD[(Redis 7<br/>Cache / Queue)]
        YML[sources.yaml<br/>Feed config]
    end

    subgraph "External"
        SERP[Serper.dev<br/>Web search API]
        NEWS[News Sources<br/>RSS / Sitemaps / HTML]
    end

    V -->|browse, search, research| FE
    A -->|manage sources, review reports| FE
    FE -->|REST API calls| API
    API --> PE1 & PE2 & PE3 & PE4 & PE5
    API --> AE1 & AE2 & AE3 & AE4 & AE5 & AE6
    PE1 & PE2 & PE3 --> PG
    PE4 & PE5 --> RES
    AE1 --> YML
    AE2 --> SS
    AE3 & AE4 & AE5 --> PG
    AE6 --> ING
    RES --> WS
    RES --> EXT
    WS --> SERP
    SS --> NEWS
    SS --> RES
    EXT --> OAI & AZ & GEM & OLL
    ING --> EXT
    ING --> PG
    RES -->|ephemeral| FE
    AE4 -->|approved data| PG
    RD -.->|future: task queue| API
```

## Data Flow Diagrams

### Visitor: AI Research by Name

```mermaid
sequenceDiagram
    participant V as Visitor
    participant FE as Frontend
    participant API as FastAPI
    participant WS as Web Search
    participant SERP as Serper.dev
    participant RES as Researcher
    participant EXT as Extractor
    participant AI as AI Provider

    V->>FE: Enter person name
    FE->>API: POST /research {name}
    API->>WS: search_web(name)
    WS->>SERP: Google search query
    SERP-->>WS: Top article URLs
    WS-->>API: Article URLs
    API->>RES: scrape URLs
    RES->>RES: httpx fetch + BeautifulSoup parse
    RES->>EXT: extract entities from articles
    EXT->>AI: Structured extraction prompt
    AI-->>EXT: Persons, relationships, allegations
    EXT-->>RES: Extracted data
    RES->>AI: Synthesize profile prompt
    AI-->>RES: Unified profile
    RES-->>API: Ephemeral report
    API-->>FE: Report JSON (not stored)
    FE-->>V: Display research panel
```

### Visitor: AI Research by URLs

```mermaid
sequenceDiagram
    participant V as Visitor
    participant FE as Frontend
    participant API as FastAPI
    participant RES as Researcher
    participant EXT as Extractor
    participant AI as AI Provider

    V->>FE: Paste article URLs
    FE->>API: POST /research/urls {urls}
    API->>RES: scrape provided URLs
    RES->>RES: httpx fetch + parse
    RES->>EXT: extract entities
    EXT->>AI: Extraction prompt
    AI-->>EXT: Structured entities
    EXT-->>RES: Extracted data
    RES->>AI: Synthesize profile
    AI-->>RES: Unified profile
    RES-->>API: Ephemeral report
    API-->>FE: Report JSON (not stored)
    FE-->>V: Display research panel
```

### Admin: Source Scrape → Approve → DB Write

```mermaid
sequenceDiagram
    participant AD as Admin
    participant FE as Frontend
    participant API as FastAPI
    participant SS as Source Scraper
    participant NEWS as News RSS/Web
    participant RES as Researcher
    participant EXT as Extractor
    participant AI as AI Provider
    participant DB as PostgreSQL

    AD->>FE: Click "Scrape" on source
    FE->>API: POST /sources/{name}/scrape
    API->>SS: discover_articles(source)
    SS->>NEWS: Fetch RSS/sitemap/HTML
    NEWS-->>SS: Article URLs + metadata
    SS->>SS: scrape_discovered_articles()
    SS-->>API: Scraped articles
    API->>RES: research_by_source(articles)
    RES->>EXT: extract entities per article
    EXT->>AI: Extraction prompts
    AI-->>EXT: Structured entities
    EXT-->>RES: Extracted data
    RES->>AI: Synthesize profile
    AI-->>RES: Report data
    RES-->>API: Report dict
    API->>DB: INSERT report (status=pending)
    API-->>FE: {report_id, status: pending}

    Note over AD,DB: Later — Admin reviews report

    AD->>FE: View pending report → Approve
    FE->>API: POST /reports/{id}/approve
    API->>DB: Create persons, relationships,<br/>allegations, postings
    API->>DB: UPDATE report status=approved
    API-->>FE: {status: approved, person_id}
    FE-->>AD: Success — data now in database
```

## Component Architecture

```mermaid
graph LR
    subgraph "Frontend Components"
        Page[page.tsx<br/>Main Dashboard]
        Admin[admin/page.tsx<br/>Admin Panel]
        Person[person/id/page.tsx<br/>Person Detail]
        NG[NetworkGraph.tsx<br/>D3 Force Graph]
        RP[ResearchPanel.tsx<br/>AI Research UI]
        PC[PersonCard.tsx]
        SB[SearchBar.tsx]
        SC[StatsCard.tsx]

        Page --> NG & RP & PC & SB & SC
        Person --> NG
    end

    subgraph "API Layer"
        api_ts[lib/api.ts<br/>Typed fetch client]
    end

    Page & Admin & Person --> api_ts
```

```mermaid
graph LR
    subgraph "Backend Modules"
        main[main.py<br/>FastAPI app]

        subgraph "Routers"
            r_persons[persons.py]
            r_articles[articles.py]
            r_graph[graph.py]
            r_research[research.py]
            r_sources[sources.py]
            r_reports[reports.py]
            r_ingest[ingest.py]
        end

        subgraph "Services"
            s_researcher[researcher.py]
            s_extractor[extractor.py]
            s_websearch[web_search.py]
            s_scraper[source_scraper.py]
            s_ingest[ingest.py]
        end

        subgraph "Models"
            m_person[Person]
            m_article[Article]
            m_relationship[Relationship]
            m_allegation[Allegation]
            m_posting[Posting]
            m_report[Report]
        end

        main --> r_persons & r_articles & r_graph & r_research & r_sources & r_reports & r_ingest
        r_research --> s_researcher
        r_sources --> s_scraper & s_researcher
        r_reports --> s_researcher
        r_ingest --> s_ingest
        s_researcher --> s_extractor & s_websearch
        s_ingest --> s_extractor
    end

    subgraph "Data"
        db[(PostgreSQL)]
        yaml[sources.yaml]
    end

    m_person & m_article & m_relationship & m_allegation & m_posting & m_report --> db
    s_scraper --> yaml
```

## Database Schema

```mermaid
erDiagram
    persons ||--o{ relationships : "person_a or person_b"
    persons ||--o{ allegations : "has"
    persons ||--o{ postings : "has"
    articles ||--o{ relationships : "source_article"
    articles ||--o{ allegations : "source_article"

    persons {
        uuid id PK
        varchar name
        text[] name_variants
        varchar cadre
        varchar service
        int batch_year
        varchar current_designation
        varchar current_department
        varchar state
        text bio
        tsvector search_vector
    }

    articles {
        uuid id PK
        text url UK
        text title
        text body
        text summary
        varchar source
        timestamp published_at
        jsonb extracted_entities
        boolean is_processed
        tsvector search_vector
    }

    relationships {
        uuid id PK
        uuid person_a_id FK
        uuid person_b_id FK
        varchar rel_type
        text description
        text evidence_quote
        uuid source_article_id FK
        int strength
    }

    allegations {
        uuid id PK
        uuid person_id FK
        varchar status
        varchar allegation_type
        text description
        varchar case_number
        varchar court
        uuid source_article_id FK
    }

    postings {
        uuid id PK
        uuid person_id FK
        varchar designation
        varchar department
        varchar location
        varchar state
        timestamp start_date
        timestamp end_date
    }

    reports {
        uuid id PK
        varchar origin
        varchar status
        varchar query
        jsonb report_data
        jsonb source_urls
        text admin_notes
        uuid person_id
    }
```

## Deployment Architecture (Cloud-Agnostic)

```mermaid
graph TB
    subgraph "Any Cloud / Self-Hosted"
        subgraph "Container Runtime"
            FE_C[Frontend Container<br/>Next.js :3000]
            API_C[API Container<br/>FastAPI :8000]
        end

        subgraph "Managed Services or Self-Hosted"
            PG_C[(PostgreSQL 16+)]
            RD_C[(Redis 7+)]
        end

        subgraph "Optional"
            LB[Load Balancer / Reverse Proxy]
            CDN[CDN for static assets]
            OBJ[Object Storage<br/>article archives, photos]
            MON[Monitoring<br/>logs, metrics, alerts]
        end
    end

    subgraph "External Services"
        AI_P[AI Provider<br/>OpenAI / Azure / Gemini / Ollama]
        SERP_P[Serper.dev<br/>Web search]
        NEWS_P[News Sources<br/>RSS / Web]
    end

    Internet -->|HTTPS| LB
    LB --> FE_C
    LB --> API_C
    FE_C --> CDN
    API_C --> PG_C
    API_C --> RD_C
    API_C --> AI_P
    API_C --> SERP_P
    API_C --> NEWS_P
```

### Cloud Provider Mapping

| Component | AWS | Azure | GCP | Self-Hosted |
|---|---|---|---|---|
| Frontend | ECS / App Runner | Container Apps | Cloud Run | Docker |
| Backend | ECS / App Runner | Container Apps | Cloud Run | Docker |
| Database | RDS PostgreSQL | Azure DB for PostgreSQL | Cloud SQL | PostgreSQL container |
| Cache | ElastiCache | Azure Cache for Redis | Memorystore | Redis container |
| Load Balancer | ALB | Application Gateway | Cloud Load Balancer | Nginx / Caddy |
| CDN | CloudFront | Azure CDN | Cloud CDN | Cloudflare |
| Object Storage | S3 | Blob Storage | Cloud Storage | MinIO |
| Monitoring | CloudWatch | Azure Monitor | Cloud Monitoring | Prometheus + Grafana |
| Container Orchestration | ECS / EKS | ACA / AKS | Cloud Run / GKE | Docker Compose / K3s |
