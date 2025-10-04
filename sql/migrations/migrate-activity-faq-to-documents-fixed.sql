-- Migration: Migrate existing FAQ data to n8n-compatible documents table
-- Purpose: Transform activity_faq data to standard LangChain schema with metadata
-- Date: 2025-10-04

-- Step 1: Migrate existing FAQs to standard documents format
INSERT INTO documents (content, metadata)
SELECT 
  -- Content field: combine question and answer for full-text search
  CONCAT(af.question, ' ', af.answer) as content,
  
  -- Metadata field: ALL custom data goes here as JSONB
  jsonb_build_object(
    -- FAQ-specific data
    'activity_id', af.activity_id::TEXT,
    'question', af.question,
    'answer', af.answer,
    'source', af.source,
    'confidence_score', af.confidence_score,
    'expires_at', CASE 
      WHEN af.expires_at IS NOT NULL THEN af.expires_at::TEXT 
      ELSE NULL 
    END,
    'is_active', af.is_active,
    
    -- Categorization for better filtering
    'faq_type', 'structured',
    'category', CASE 
      WHEN af.question ILIKE '%precio%' OR af.question ILIKE '%cost%' OR af.question ILIKE '%tarifa%' THEN 'pricing'
      WHEN af.question ILIKE '%disponib%' OR af.question ILIKE '%fecha%' THEN 'availability'  
      WHEN af.question ILIKE '%actividad%' OR af.question ILIKE '%servicio%' THEN 'activities'
      WHEN af.question ILIKE '%incluye%' OR af.question ILIKE '%paquete%' THEN 'package_info'
      WHEN af.question ILIKE '%cómo%' OR af.question ILIKE '%dónde%' THEN 'instructions'
      ELSE 'general'
    END,
    
    -- Migration metadata
    'original_faq_id', af.id::TEXT,
    'source_table', 'activity_faq',
    'migrated_at', now()::TEXT,
    
    -- Audit data
    'created_at', af.created_at::TEXT,
    'updated_at', af.updated_at::TEXT
  ) as metadata

FROM activity_faq af
WHERE af.is_active = true
  AND af.question IS NOT NULL 
  AND af.answer IS NOT NULL
  AND LENGTH(trim(af.question)) > 0
  AND LENGTH(trim(af.answer)) > 0;

-- Step 2: Copy existing embeddings if they exist
UPDATE documents 
SET embedding = af.question_embedding
FROM activity_faq af
WHERE documents.metadata->>'original_faq_id' = af.id::TEXT
  AND af.question_embedding IS NOT NULL;

-- Step 3: Update statistics
ANALYZE documents;

-- Step 4: Verification queries
-- Show migration summary
SELECT 
  'Migration Summary' as info,
  COUNT(*) as total_migrated_faqs,
  COUNT(*) FILTER (WHERE embedding IS NOT NULL) as faqs_with_embeddings,
  COUNT(*) FILTER (WHERE embedding IS NULL) as faqs_without_embeddings,
  COUNT(DISTINCT metadata->>'activity_id') as activities_covered,
  COUNT(DISTINCT metadata->>'category') as categories_detected
FROM documents 
WHERE metadata->>'source_table' = 'activity_faq';

-- Show category distribution
SELECT 
  metadata->>'category' as faq_category,
  COUNT(*) as count,
  ROUND(AVG((metadata->>'confidence_score')::DECIMAL), 2) as avg_confidence
FROM documents 
WHERE metadata->>'source_table' = 'activity_faq'
GROUP BY metadata->>'category'
ORDER BY count DESC;

-- Show activities with FAQs
SELECT 
  a.title as activity_title,
  COUNT(d.id) as faq_count,
  COUNT(*) FILTER (WHERE d.embedding IS NOT NULL) as with_embeddings
FROM documents d
JOIN activities a ON a.id = (d.metadata->>'activity_id')::UUID
WHERE d.metadata->>'source_table' = 'activity_faq'
GROUP BY a.id, a.title
ORDER BY faq_count DESC;

-- Step 5: Create sample data if no existing FAQs (for testing)
-- Insert sample FAQs for testing if the migration resulted in no data
DO $$
DECLARE
    sample_activity_id UUID;
BEGIN
    -- Get a sample activity ID
    SELECT id INTO sample_activity_id FROM activities LIMIT 1;
    
    IF sample_activity_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM documents WHERE metadata->>'source_table' = 'activity_faq'
    ) THEN
        -- Insert sample data using the helper function
        PERFORM insert_faq_document(
            '¿Cuáles son los precios del camping?',
            'Los precios del camping varían según temporada: temporada baja 15€/noche, temporada alta 25€/noche por persona.',
            sample_activity_id,
            'manual_seed',
            1.0,
            NULL
        );

        PERFORM insert_faq_document(
            '¿Qué actividades incluye el paquete completo?',
            'El paquete completo incluye alojamiento, senderismo guiado, comida casera y actividades de naturaleza.',
            sample_activity_id,
            'manual_seed',
            1.0,
            NULL
        );

        PERFORM insert_faq_document(
            '¿Cómo puedo hacer la reserva?',
            'Puedes hacer la reserva contactándonos por WhatsApp o rellenando el formulario web. Te pediremos confirmación y pago.',
            sample_activity_id,
            'manual_seed',
            1.0,
            NULL
        );

        RAISE NOTICE 'Sample FAQ data inserted successfully';
    END IF;
END
$$;

-- Final verification
SELECT 
  CASE 
    WHEN COUNT(*) > 0 THEN 'SUCCESS: Documents table populated with ' || COUNT(*) || ' FAQs'
    ELSE 'WARNING: No documents were migrated or seeded'
  END as migration_status
FROM documents;

-- Show what needs embeddings (for n8n to process)
SELECT 
  'Documents without embeddings (need n8n processing):' as info,
  COUNT(*) as count,
  STRING_AGG(metadata->>'question', '; ' ORDER BY id LIMIT 5) as sample_questions
FROM documents 
WHERE embedding IS NULL;

-- Test the search function
SELECT 
  'Testing search function:' as info,
  COUNT(*) as searchable_docs
FROM documents 
WHERE metadata->>'faq_type' = 'structured' 
  AND (metadata->>'is_active')::BOOLEAN = true;

COMMENT ON TABLE documents IS 'Updated: Standard LangChain schema with FAQ data migrated to metadata, ready for n8n Supabase Vector Store';