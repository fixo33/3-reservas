-- Migration: Create documents table for n8n Supabase Vector Store
-- Purpose: Optimized table schema for n8n's Vector Store node
-- Date: 2025-10-04
-- Story: FAQ Semantic Search with n8n Vector Store

-- Enable pgvector extension if not already enabled
CREATE EXTENSION IF NOT EXISTS vector;

-- Create documents table compatible with n8n Supabase Vector Store
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Standard fields for n8n Vector Store
  content TEXT NOT NULL,                    -- The text content to search
  metadata JSONB DEFAULT '{}',              -- Additional structured data
  embedding vector(1536),                   -- OpenAI embeddings (text-embedding-3-small)
  
  -- Custom fields for FAQ context
  activity_id UUID REFERENCES activities(id),
  question TEXT NOT NULL,                   -- Original customer question
  answer TEXT NOT NULL,                     -- Provider/AI answer
  source VARCHAR(50) DEFAULT 'ai_agent',    -- 'ai_agent', 'provider_response', 'manual'
  confidence_score DECIMAL(3,2) DEFAULT 1.0,
  
  -- Expiration and maintenance
  expires_at TIMESTAMP WITH TIME ZONE,     -- When this FAQ expires
  is_active BOOLEAN DEFAULT true,
  
  -- Audit fields
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_documents_embedding 
ON documents USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_documents_activity_active 
ON documents(activity_id) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_documents_expires_at 
ON documents(expires_at) WHERE expires_at IS NOT NULL;

-- Create function for similarity search (compatible with n8n)
CREATE OR REPLACE FUNCTION search_similar_documents(
  query_embedding vector(1536),
  similarity_threshold float DEFAULT 0.8,
  max_results int DEFAULT 5,
  filter_activity_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  content text,
  question text,
  answer text,
  similarity float,
  metadata jsonb,
  activity_id uuid,
  confidence_score decimal
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    d.id,
    d.content,
    d.question,
    d.answer,
    (1 - (d.embedding <=> query_embedding))::float AS similarity,
    d.metadata,
    d.activity_id,
    d.confidence_score
  FROM documents d
  WHERE 
    d.is_active = true
    AND (d.expires_at IS NULL OR d.expires_at > now())
    AND (filter_activity_id IS NULL OR d.activity_id = filter_activity_id)
    AND (1 - (d.embedding <=> query_embedding)) >= similarity_threshold
  ORDER BY d.embedding <=> query_embedding
  LIMIT max_results;
END;
$$;

-- Create function to insert document with embedding (for n8n usage)
CREATE OR REPLACE FUNCTION insert_document_with_metadata(
  p_content text,
  p_question text,
  p_answer text,
  p_activity_id uuid,
  p_source text DEFAULT 'ai_agent',
  p_confidence_score decimal DEFAULT 1.0,
  p_expires_at timestamp with time zone DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  new_id uuid;
BEGIN
  INSERT INTO documents (
    content, question, answer, activity_id, 
    source, confidence_score, expires_at, metadata
  )
  VALUES (
    p_content, p_question, p_answer, p_activity_id,
    p_source, p_confidence_score, p_expires_at, p_metadata
  )
  RETURNING id INTO new_id;
  
  RETURN new_id;
END;
$$;

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_documents_updated_at 
  BEFORE UPDATE ON documents 
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- Add helpful comments
COMMENT ON TABLE documents IS 'FAQ documents optimized for n8n Supabase Vector Store with semantic search';
COMMENT ON COLUMN documents.content IS 'Full text content for n8n Vector Store (combines question + answer)';
COMMENT ON COLUMN documents.metadata IS 'Structured data for filtering and context in n8n';
COMMENT ON COLUMN documents.embedding IS 'Vector embedding for semantic similarity search';
COMMENT ON COLUMN documents.question IS 'Original customer question for reference';
COMMENT ON COLUMN documents.answer IS 'Corresponding answer for the question';