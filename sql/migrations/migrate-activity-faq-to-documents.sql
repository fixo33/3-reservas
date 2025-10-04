-- Migration: Migrate data from activity_faq to documents table
-- Purpose: Transfer existing FAQ data to n8n Vector Store compatible format
-- Date: 2025-10-04

-- Step 1: Migrate existing FAQs to documents table
INSERT INTO documents (
  content,
  question, 
  answer,
  activity_id,
  source,
  confidence_score,
  expires_at,
  is_active,
  metadata,
  embedding,
  created_at,
  updated_at
)
SELECT 
  -- Combine question and answer for full-text search
  CONCAT(af.question, ' ', af.answer) as content,
  af.question,
  af.answer,
  af.activity_id,
  af.source,
  af.confidence_score,
  af.expires_at,
  af.is_active,
  
  -- Create metadata JSON with useful search filters
  jsonb_build_object(
    'original_faq_id', af.id,
    'category', CASE 
      WHEN af.question ILIKE '%precio%' OR af.question ILIKE '%cost%' OR af.question ILIKE '%tarifa%' THEN 'pricing'
      WHEN af.question ILIKE '%disponib%' OR af.question ILIKE '%fecha%' THEN 'availability'  
      WHEN af.question ILIKE '%actividad%' OR af.question ILIKE '%servicio%' THEN 'activities'
      WHEN af.question ILIKE '%incluye%' OR af.question ILIKE '%paquete%' THEN 'package_info'
      WHEN af.question ILIKE '%cómo%' OR af.question ILIKE '%dónde%' THEN 'instructions'
      ELSE 'general'
    END,
    'source_table', 'activity_faq',
    'migrated_at', now()
  ) as metadata,
  
  -- Keep existing embeddings if they exist
  af.question_embedding as embedding,
  
  af.created_at,
  af.updated_at

FROM activity_faq af
WHERE af.is_active = true
  AND af.question IS NOT NULL 
  AND af.answer IS NOT NULL
  AND LENGTH(trim(af.question)) > 0
  AND LENGTH(trim(af.answer)) > 0;

-- Step 2: Update statistics
ANALYZE documents;

-- Step 3: Verification queries
-- Show migration summary
SELECT 
  'Migration Summary' as info,
  COUNT(*) as total_migrated_faqs,
  COUNT(*) FILTER (WHERE embedding IS NOT NULL) as faqs_with_embeddings,
  COUNT(*) FILTER (WHERE embedding IS NULL) as faqs_without_embeddings,
  COUNT(DISTINCT activity_id) as activities_covered,
  COUNT(DISTINCT metadata->>'category') as categories_detected
FROM documents 
WHERE metadata->>'source_table' = 'activity_faq';

-- Show category distribution
SELECT 
  metadata->>'category' as faq_category,
  COUNT(*) as count,
  ROUND(AVG(confidence_score), 2) as avg_confidence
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
JOIN activities a ON a.id = d.activity_id  
WHERE d.metadata->>'source_table' = 'activity_faq'
GROUP BY a.id, a.title
ORDER BY faq_count DESC;

-- Step 4: Create sample data if no existing FAQs
-- Insert sample FAQs for testing if the migration resulted in no data
INSERT INTO documents (content, question, answer, activity_id, source, confidence_score, metadata)
SELECT 
  '¿Cuáles son los precios del camping? Los precios del camping varían según temporada: temporada baja 15€/noche, temporada alta 25€/noche por persona.',
  '¿Cuáles son los precios del camping?',
  'Los precios del camping varían según temporada: temporada baja 15€/noche, temporada alta 25€/noche por persona.',
  a.id,
  'manual_seed',
  1.0,
  '{"category": "pricing", "type": "camping", "seeded": true}'::jsonb
FROM activities a 
WHERE NOT EXISTS (SELECT 1 FROM documents WHERE metadata->>'source_table' = 'activity_faq')
LIMIT 1;

INSERT INTO documents (content, question, answer, activity_id, source, confidence_score, metadata)
SELECT 
  '¿Qué actividades incluye el paquete completo? El paquete completo incluye alojamiento, senderismo guiado, comida casera y actividades de naturaleza.',
  '¿Qué actividades incluye el paquete completo?',
  'El paquete completo incluye alojamiento, senderismo guiado, comida casera y actividades de naturaleza.',
  a.id,
  'manual_seed',
  1.0,
  '{"category": "activities", "type": "package", "seeded": true}'::jsonb
FROM activities a
WHERE NOT EXISTS (SELECT 1 FROM documents WHERE metadata->>'source_table' = 'activity_faq')
LIMIT 1;

INSERT INTO documents (content, question, answer, activity_id, source, confidence_score, metadata)
SELECT 
  '¿Cómo puedo hacer la reserva? Puedes hacer la reserva contactándonos por WhatsApp o rellenando el formulario web. Te pediremos confirmación y pago.',
  '¿Cómo puedo hacer la reserva?',
  'Puedes hacer la reserva contactándonos por WhatsApp o rellenando el formulario web. Te pediremos confirmación y pago.',
  a.id,
  'manual_seed',
  1.0,
  '{"category": "instructions", "type": "booking", "seeded": true}'::jsonb
FROM activities a
WHERE NOT EXISTS (SELECT 1 FROM documents WHERE metadata->>'source_table' = 'activity_faq')
LIMIT 1;

-- Final verification
SELECT 
  CASE 
    WHEN COUNT(*) > 0 THEN 'SUCCESS: Documents table populated with ' || COUNT(*) || ' FAQs'
    ELSE 'WARNING: No documents were migrated or seeded'
  END as migration_status
FROM documents;

-- Show what needs embeddings (for n8n to process)
SELECT 
  'Documents without embeddings (need processing):' as info,
  COUNT(*) as count
FROM documents 
WHERE embedding IS NULL;

COMMENT ON TABLE documents IS 'Updated: Migrated FAQ data from activity_faq, ready for n8n Supabase Vector Store';