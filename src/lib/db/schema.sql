-- ImpactCore Database Schema SQL
-- Target Platform: Supabase PostgreSQL

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Projects Table
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    profile TEXT NOT NULL CHECK (profile IN ('healthcare', 'manufacturing', 'logistics', 'education')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 2. Graphs Table (Stores the active operational graphs and data lineage)
CREATE TABLE IF NOT EXISTS public.graphs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    activities JSONB NOT NULL DEFAULT '{}'::jsonb,
    resources JSONB NOT NULL DEFAULT '{}'::jsonb,
    lineage JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Create index on project_id for graphs
CREATE INDEX IF NOT EXISTS idx_graphs_project_id ON public.graphs(project_id);

-- 3. Propagation Runs (Audits how changes propagate across nodes and constraint failures)
CREATE TABLE IF NOT EXISTS public.propagation_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    operational_change JSONB NOT NULL,
    impact_tree JSONB NOT NULL,
    score JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_propagation_runs_project_id ON public.propagation_runs(project_id);

-- 4. Recovery Recommendations (Deterministic simulation trials and rankings)
CREATE TABLE IF NOT EXISTS public.recovery_recommendations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    propagation_run_id UUID NOT NULL REFERENCES public.propagation_runs(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    applied_change JSONB NOT NULL,
    score JSONB NOT NULL,
    rank INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recovery_recs_run_id ON public.recovery_recommendations(propagation_run_id);

-- 5. Decision Reports (Auditable outputs with LLM explanations and signed human decisions)
CREATE TABLE IF NOT EXISTS public.decision_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    operational_change JSONB NOT NULL,
    impact_summary JSONB NOT NULL,
    affected_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
    triggered_constraints JSONB NOT NULL DEFAULT '[]'::jsonb,
    recovery_options JSONB NOT NULL DEFAULT '[]'::jsonb,
    selected_option_id TEXT,
    trade_offs TEXT,
    confidence NUMERIC NOT NULL DEFAULT 1.0,
    final_decision TEXT NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_decision_reports_project_id ON public.decision_reports(project_id);
