CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS incidents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    content TEXT,
    url TEXT UNIQUE NOT NULL,
    source TEXT NOT NULL,
    published_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ingested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    status VARCHAR(20) DEFAULT 'pending',
    severity VARCHAR(10),
    attack_type VARCHAR(200),
    risk_score INTEGER,
    analysis JSONB,
    region VARCHAR(100),
    tags TEXT[],
    content_hash VARCHAR(64) UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE incidents ALTER COLUMN attack_type TYPE VARCHAR(200);
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS last_viewed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS full_text TEXT;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS text_status VARCHAR(20) NOT NULL DEFAULT 'pending';
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS text_fetched_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS analysis_version INTEGER;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS analysis_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS analysis_error TEXT;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS analyzed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS severity_factors JSONB;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS scored_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS cves_scanned_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS summary TEXT;

UPDATE incidents SET summary = COALESCE(analysis->>'summary', analysis->>'why_it_matters')
WHERE summary IS NULL AND analysis IS NOT NULL AND jsonb_typeof(analysis) = 'object';

ALTER TABLE incidents DROP CONSTRAINT IF EXISTS incidents_status_check;
ALTER TABLE incidents ADD CONSTRAINT incidents_status_check
    CHECK (status IN ('pending', 'analyzing', 'analyzed', 'failed'));
ALTER TABLE incidents DROP CONSTRAINT IF EXISTS incidents_severity_check;
ALTER TABLE incidents ADD CONSTRAINT incidents_severity_check
    CHECK (severity IN ('Low', 'Medium', 'High', 'Critical'));
ALTER TABLE incidents DROP CONSTRAINT IF EXISTS incidents_risk_score_check;
ALTER TABLE incidents ADD CONSTRAINT incidents_risk_score_check
    CHECK (risk_score >= 0 AND risk_score <= 100);
ALTER TABLE incidents DROP CONSTRAINT IF EXISTS incidents_text_status_check;
ALTER TABLE incidents ADD CONSTRAINT incidents_text_status_check
    CHECK (text_status IN ('pending', 'full', 'excerpt'));

UPDATE incidents SET text_status = 'excerpt'
WHERE text_status = 'pending' AND published_at < NOW() - INTERVAL '14 days';

CREATE INDEX IF NOT EXISTS idx_incidents_published_at ON incidents(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_severity ON incidents(severity);
CREATE INDEX IF NOT EXISTS idx_incidents_attack_type ON incidents(attack_type);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_text_status ON incidents(text_status);
CREATE INDEX IF NOT EXISTS idx_incidents_analysis_version ON incidents(analysis_version);
DROP INDEX IF EXISTS idx_incidents_title_search;
DROP INDEX IF EXISTS idx_incidents_description_search;
DROP INDEX IF EXISTS idx_incidents_analysis_gin;
DROP INDEX IF EXISTS idx_incidents_url;
DROP INDEX IF EXISTS idx_incidents_content_hash;
DROP INDEX IF EXISTS idx_incidents_last_viewed_at;

CREATE TABLE IF NOT EXISTS vulnerabilities (
    cve_id TEXT PRIMARY KEY,
    description TEXT,
    cvss_score DOUBLE PRECISION,
    cvss_severity TEXT,
    cvss_vector TEXT,
    cvss_version TEXT,
    cvss_source TEXT,
    cwe_ids TEXT[],
    nvd_status TEXT,
    nvd_published_at TIMESTAMP WITH TIME ZONE,
    nvd_fetched_at TIMESTAMP WITH TIME ZONE,
    kev BOOLEAN NOT NULL DEFAULT FALSE,
    kev_date_added DATE,
    kev_due_date DATE,
    kev_ransomware_use TEXT,
    kev_vendor TEXT,
    kev_product TEXT,
    kev_name TEXT,
    kev_required_action TEXT,
    kev_checked_at TIMESTAMP WITH TIME ZONE,
    epss DOUBLE PRECISION,
    epss_percentile DOUBLE PRECISION,
    epss_fetched_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incident_vulnerabilities (
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE ON UPDATE CASCADE,
    cve_id TEXT NOT NULL REFERENCES vulnerabilities(cve_id) ON DELETE CASCADE ON UPDATE CASCADE,
    PRIMARY KEY (incident_id, cve_id)
);

CREATE INDEX IF NOT EXISTS idx_incident_vulnerabilities_cve ON incident_vulnerabilities(cve_id);

CREATE TABLE IF NOT EXISTS ingestion_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    source_name TEXT,
    items_fetched INTEGER DEFAULT 0,
    items_new INTEGER DEFAULT 0,
    items_duplicate INTEGER DEFAULT 0,
    items_failed INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
    error_message TEXT
);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_incidents_updated_at ON incidents;
CREATE TRIGGER update_incidents_updated_at BEFORE UPDATE ON incidents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
