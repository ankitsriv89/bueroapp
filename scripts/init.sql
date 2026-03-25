-- BueroApp Database Initialization
-- This runs automatically when the PostgreSQL container starts for the first time.

-- Enable full-text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Create tables
CREATE TABLE IF NOT EXISTS persons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(500) NOT NULL,
    name_variants TEXT[],
    cadre VARCHAR(50),
    service VARCHAR(100),
    batch_year INTEGER,
    current_designation VARCHAR(500),
    current_department VARCHAR(300),
    state VARCHAR(100),
    photo_url TEXT,
    bio TEXT,
    search_vector TSVECTOR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    url TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    summary TEXT,
    source VARCHAR(200) NOT NULL,
    author VARCHAR(300),
    published_at TIMESTAMP,
    language VARCHAR(10) DEFAULT 'en',
    is_relevant BOOLEAN,
    extracted_entities JSONB,
    extraction_model VARCHAR(100),
    tags TEXT[],
    search_vector TSVECTOR,
    is_processed BOOLEAN DEFAULT FALSE,
    processed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    person_a_id UUID NOT NULL REFERENCES persons(id),
    person_b_id UUID NOT NULL REFERENCES persons(id),
    rel_type VARCHAR(100) NOT NULL,
    description TEXT,
    evidence_quote TEXT,
    source_article_id UUID REFERENCES articles(id),
    strength INTEGER DEFAULT 1,
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS allegations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    person_id UUID NOT NULL REFERENCES persons(id),
    status VARCHAR(50) NOT NULL DEFAULT 'alleged',
    allegation_type VARCHAR(100) NOT NULL,
    description TEXT,
    evidence_quote TEXT,
    case_number VARCHAR(200),
    court VARCHAR(200),
    sections TEXT,
    source_article_id UUID REFERENCES articles(id),
    reported_date TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS postings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    person_id UUID NOT NULL REFERENCES persons(id),
    designation VARCHAR(500) NOT NULL,
    department VARCHAR(300),
    location VARCHAR(200),
    state VARCHAR(100),
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    source_url TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    origin VARCHAR(50) NOT NULL,  -- name_search | url_submit | source_scrape
    status VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
    query VARCHAR(500) NOT NULL,  -- person name or source name
    report_data JSONB NOT NULL,  -- AI-generated profile data
    source_urls JSONB,  -- source article URLs
    admin_notes TEXT,
    person_id UUID,  -- set when approved (FK to persons)
    created_at TIMESTAMP DEFAULT NOW(),
    reviewed_at TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS ix_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS ix_reports_origin ON reports(origin);
CREATE INDEX IF NOT EXISTS ix_reports_created ON reports(created_at);

CREATE INDEX IF NOT EXISTS ix_persons_search ON persons USING gin(search_vector);
CREATE INDEX IF NOT EXISTS ix_persons_name ON persons(name);
CREATE INDEX IF NOT EXISTS ix_persons_cadre ON persons(cadre);
CREATE INDEX IF NOT EXISTS ix_persons_state ON persons(state);

CREATE INDEX IF NOT EXISTS ix_articles_search ON articles USING gin(search_vector);
CREATE INDEX IF NOT EXISTS ix_articles_source ON articles(source);
CREATE INDEX IF NOT EXISTS ix_articles_published ON articles(published_at);
CREATE INDEX IF NOT EXISTS ix_articles_processed ON articles(is_processed);

CREATE INDEX IF NOT EXISTS ix_rel_person_a ON relationships(person_a_id);
CREATE INDEX IF NOT EXISTS ix_rel_person_b ON relationships(person_b_id);
CREATE INDEX IF NOT EXISTS ix_rel_type ON relationships(rel_type);

CREATE INDEX IF NOT EXISTS ix_alleg_person ON allegations(person_id);
CREATE INDEX IF NOT EXISTS ix_alleg_type ON allegations(allegation_type);
CREATE INDEX IF NOT EXISTS ix_alleg_status ON allegations(status);

CREATE INDEX IF NOT EXISTS ix_posting_person ON postings(person_id);
CREATE INDEX IF NOT EXISTS ix_posting_location ON postings(location);

-- Auto-update search vectors via triggers
CREATE OR REPLACE FUNCTION update_person_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('english', COALESCE(NEW.name, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.current_designation, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(NEW.current_department, '')), 'C') ||
        setweight(to_tsvector('english', COALESCE(NEW.state, '')), 'D');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_article_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.summary, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(NEW.body, '')), 'C');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_person_search ON persons;
CREATE TRIGGER trg_person_search
    BEFORE INSERT OR UPDATE ON persons
    FOR EACH ROW EXECUTE FUNCTION update_person_search_vector();

DROP TRIGGER IF EXISTS trg_article_search ON articles;
CREATE TRIGGER trg_article_search
    BEFORE INSERT OR UPDATE ON articles
    FOR EACH ROW EXECUTE FUNCTION update_article_search_vector();

-- Updated_at trigger for persons
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_persons_updated ON persons;
CREATE TRIGGER trg_persons_updated
    BEFORE UPDATE ON persons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
