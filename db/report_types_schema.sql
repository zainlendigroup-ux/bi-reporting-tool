-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 7. Report Types (Data Models / Semantic Layer)
CREATE TABLE IF NOT EXISTS report_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    datasource_id UUID REFERENCES data_sources(id) ON DELETE CASCADE,
    base_object TEXT NOT NULL,
    -- JSON structure defining the relationship tree
    -- e.g., { "object": "Account", "joins": [{ "path": "Contacts", "object": "Contact" }] }
    config JSONB NOT NULL, 
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add foreign key to reports to link them to a Report Type
ALTER TABLE reports ADD COLUMN IF NOT EXISTS report_type_id UUID REFERENCES report_types(id);

