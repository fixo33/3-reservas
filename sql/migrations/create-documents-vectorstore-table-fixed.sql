-- Migration: Create documents table COMPATIBLE with n8n Supabase Vector Store
-- Purpose: Standard LangChain schema + additional fields in metadata JSON
-- Date: 2025-10-04
-- Story: FAQ Semantic Search with n8n Vector Store - FIXED SCHEMA

-- Enable pgvector extension if not already enabled
CREATE EXTENSION IF NOT EXISTS vector;

-- Create documents table EXACTLY as expected by n8n Supabase Vector Store
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- STANDARD LANGCHAIN/N8N FIELDS - DO NOT MODIFY THESE
  content TEXT,                             -- Document.pageContent (NO NOT NULL!)
  metadata JSONB,                           -- Document.metadata (NO DEFAULT!)
  embedding VECTOR(1536)                    -- OpenAI embeddings (text-embedding-3-small)
);

-- Create indexes for performance (safe to add)
CREATE INDEX IF NOT EXISTS idx_documents_embedding 
ON documents USING hnsw (embedding vector_cosine_ops);

-- Metadata-based indexes (safe to add) - Fixed for proper JSON indexing
CREATE INDEX IF NOT EXISTS idx_documents_activity_id 
ON documents USING btree ((metadata->>'activity_id'));

CREATE INDEX IF NOT EXISTS idx_documents_source 
ON documents USING btree ((metadata->>'source'));

CREATE INDEX IF NOT EXISTS idx_documents_expires_at 
ON documents USING btree ((metadata->>'expires_at')) 
WHERE metadata->>'expires_at' IS NOT NULL;

-- GIN index for general JSONB operations (contains, etc.)
CREATE INDEX IF NOT EXISTS idx_documents_metadata_gin 
ON documents USING gin (metadata);

-- Additional useful indexes for FAQ filtering
CREATE INDEX IF NOT EXISTS idx_documents_faq_type 
ON documents USING btree ((metadata->>'faq_type'));

CREATE INDEX IF NOT EXISTS idx_documents_is_active 
ON documents USING btree ((metadata->>'is_active'));

CREATE INDEX IF NOT EXISTS idx_documents_category 
ON documents USING btree ((metadata->>'category'));

-- Create the standard LangChain function for similarity search
CREATE OR REPLACE FUNCTION match_documents (
  query_embedding VECTOR(1536),
  filter JSONB DEFAULT '{}'
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  SELECT
    documents.id,
    documents.content,
    documents.metadata,
    (1 - (documents.embedding <=> query_embedding))::FLOAT AS similarity
  FROM documents
  WHERE metadata @> filter
  ORDER BY documents.embedding <=> query_embedding;
END;
$$;

-- Helper function to insert FAQ with proper metadata structure
CREATE OR REPLACE FUNCTION insert_faq_document(
  p_question TEXT,
  p_answer TEXT,
  p_activity_id UUID,
  p_source TEXT DEFAULT 'ai_agent',
  p_confidence_score DECIMAL DEFAULT 1.0,
  p_expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
  new_id UUID;
  faq_content TEXT;
  faq_metadata JSONB;
BEGIN
  -- Combine question and answer for content field
  faq_content := p_question || ' ' || p_answer;
  
  -- Structure metadata as expected by n8n
  faq_metadata := jsonb_build_object(
    'activity_id', p_activity_id::TEXT,
    'question', p_question,
    'answer', p_answer,
    'source', p_source,
    'confidence_score', p_confidence_score,
    'expires_at', CASE 
      WHEN p_expires_at IS NOT NULL THEN p_expires_at::TEXT 
      ELSE NULL 
    END,
    'is_active', true,
    'created_at', now()::TEXT,
    'faq_type', 'structured'  -- Tag for FAQ vs other documents
  );
  
  INSERT INTO documents (content, metadata)
  VALUES (faq_content, faq_metadata)
  RETURNING id INTO new_id;
  
  RETURN new_id;
END;
$$;

-- Helper function for semantic FAQ search with metadata filtering
CREATE OR REPLACE FUNCTION search_faq_documents(
  query_embedding VECTOR(1536),
  p_activity_id UUID DEFAULT NULL,
  similarity_threshold FLOAT DEFAULT 0.8,
  max_results INT DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  question TEXT,
  answer TEXT,
  similarity FLOAT,
  metadata JSONB,
  activity_id UUID,
  confidence_score DECIMAL
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    d.id,
    d.content,
    (d.metadata->>'question')::TEXT AS question,
    (d.metadata->>'answer')::TEXT AS answer,
    (1 - (d.embedding <=> query_embedding))::FLOAT AS similarity,
    d.metadata,
    (d.metadata->>'activity_id')::UUID AS activity_id,
    (d.metadata->>'confidence_score')::DECIMAL AS confidence_score
  FROM documents d
  WHERE 
    (d.metadata->>'is_active')::BOOLEAN = true
    AND (d.metadata->>'faq_type') = 'structured'
    AND (
      d.metadata->>'expires_at' IS NULL 
      OR (d.metadata->>'expires_at')::TIMESTAMP WITH TIME ZONE > now()
    )
    AND (
      p_activity_id IS NULL 
      OR (d.metadata->>'activity_id')::UUID = p_activity_id
    )
    AND (1 - (d.embedding <=> query_embedding)) >= similarity_threshold
  ORDER BY d.embedding <=> query_embedding
  LIMIT max_results;
END;
$$;

-- Add helpful comments
COMMENT ON TABLE documents IS 'LangChain/n8n compatible documents table with FAQ data in metadata';
COMMENT ON COLUMN documents.content IS 'Full text content (question + answer for FAQs)';
COMMENT ON COLUMN documents.metadata IS 'Structured FAQ data: activity_id, question, answer, source, etc.';
COMMENT ON COLUMN documents.embedding IS 'Vector embedding for semantic similarity search';

-- Sample data insertion examples
/*
-- Insert FAQ using helper function
SELECT insert_faq_document(
  '¿Cuáles son los precios del camping?',
  'Los precios del camping son 15€ por noche en temporada baja y 25€ en temporada alta.',
  (SELECT id FROM activities LIMIT 1),
  'manual',
  1.0,
  NULL
);

-- Direct insert (less recommended)
INSERT INTO documents (content, metadata) VALUES (
  '¿Qué incluye el paquete completo? El paquete incluye alojamiento, comidas y actividades guiadas.',
  '{
    "activity_id": "uuid-here",
    "question": "¿Qué incluye el paquete completo?",
    "answer": "El paquete incluye alojamiento, comidas y actividades guiadas.",
    "source": "manual",
    "confidence_score": 1.0,
    "is_active": true,
    "faq_type": "structured",
    "created_at": "2025-10-04T10:00:00Z"
  }'::jsonb
);
*/