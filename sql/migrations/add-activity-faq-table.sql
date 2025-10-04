-- Migration: add-activity-faq-table.sql
-- Crea la tabla activity_faq con capacidades vectoriales para FAQ semánticas por actividad
-- Evita consultas repetitivas a proveedores almacenando respuestas previas

-- Habilitar la extensión pgvector si no está habilitada
CREATE EXTENSION IF NOT EXISTS vector;

-- Crear la tabla activity_faq con búsqueda semántica
CREATE TABLE public.activity_faq (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    activity_id text NOT NULL,
    question text NOT NULL,
    answer text NOT NULL,
    question_embedding vector(1536), -- OpenAI embeddings son de 1536 dimensiones
    source text DEFAULT 'provider_response'::text NOT NULL,
    confidence_score real DEFAULT 1.0,
    usage_count integer DEFAULT 0,
    last_used_at timestamp with time zone,
    expires_at timestamp with time zone, -- Para manejar caducidad de respuestas
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    
    -- Constraints
    CONSTRAINT activity_faq_confidence_check CHECK (confidence_score >= 0 AND confidence_score <= 1),
    CONSTRAINT activity_faq_usage_count_check CHECK (usage_count >= 0)
);

-- Índices para búsquedas rápidas
CREATE INDEX idx_activity_faq_activity_id ON public.activity_faq(activity_id);
CREATE INDEX idx_activity_faq_source ON public.activity_faq(source);
CREATE INDEX idx_activity_faq_expires_at ON public.activity_faq(expires_at) WHERE expires_at IS NOT NULL;

-- Índice vectorial para búsquedas de similitud semántica
-- HNSW es más eficiente para consultas de similaridad que IVFFlat
CREATE INDEX idx_activity_faq_embedding ON public.activity_faq 
USING hnsw (question_embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Función para buscar FAQs similares por actividad
CREATE OR REPLACE FUNCTION search_similar_faqs(
    p_activity_id text,
    p_question_embedding vector(1536),
    p_similarity_threshold real DEFAULT 0.8,
    p_limit integer DEFAULT 5
)
RETURNS TABLE (
    id uuid,
    question text,
    answer text,
    similarity real,
    usage_count integer,
    last_used_at timestamp with time zone
)
LANGUAGE sql
STABLE
AS $$
    SELECT 
        faq.id,
        faq.question,
        faq.answer,
        (1 - (faq.question_embedding <=> p_question_embedding)) as similarity,
        faq.usage_count,
        faq.last_used_at
    FROM public.activity_faq faq
    WHERE faq.activity_id = p_activity_id
        AND (faq.expires_at IS NULL OR faq.expires_at > now())
        AND (1 - (faq.question_embedding <=> p_question_embedding)) >= p_similarity_threshold
    ORDER BY faq.question_embedding <=> p_question_embedding ASC
    LIMIT p_limit;
$$;

-- Función para actualizar el contador de uso cuando se utiliza una FAQ
CREATE OR REPLACE FUNCTION increment_faq_usage(p_faq_id uuid)
RETURNS void
LANGUAGE sql
AS $$
    UPDATE public.activity_faq 
    SET 
        usage_count = usage_count + 1,
        last_used_at = now(),
        updated_at = now()
    WHERE id = p_faq_id;
$$;

-- Trigger para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_activity_faq_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER activity_faq_updated_at_trigger
    BEFORE UPDATE ON public.activity_faq
    FOR EACH ROW
    EXECUTE FUNCTION update_activity_faq_updated_at();

-- Comentarios para documentación
COMMENT ON TABLE public.activity_faq IS 'Almacena preguntas y respuestas frecuentes por actividad con búsqueda semántica. Evita consultas repetitivas a proveedores y mejora la eficiencia del chatbot.';

COMMENT ON COLUMN public.activity_faq.question_embedding IS 'Vector embedding de la pregunta generado con OpenAI text-embedding-ada-002 (1536 dimensiones)';

COMMENT ON COLUMN public.activity_faq.confidence_score IS 'Puntuación de confianza en la respuesta (0-1), permite filtrar respuestas poco fiables';

COMMENT ON COLUMN public.activity_faq.expires_at IS 'Fecha de caducidad de la respuesta, útil para información que puede cambiar (precios, disponibilidad)';

COMMENT ON FUNCTION search_similar_faqs IS 'Busca FAQs semánticamente similares a una pregunta dada usando búsqueda vectorial';

-- Índice adicional para búsquedas por texto (fallback si no hay embedding)
CREATE INDEX idx_activity_faq_question_text ON public.activity_faq USING gin(to_tsvector('spanish', question));

-- Vista para estadísticas de FAQs
CREATE VIEW activity_faq_stats AS
SELECT 
    activity_id,
    COUNT(*) as total_faqs,
    COUNT(*) FILTER (WHERE expires_at IS NULL OR expires_at > now()) as active_faqs,
    COUNT(*) FILTER (WHERE expires_at IS NOT NULL AND expires_at <= now()) as expired_faqs,
    AVG(usage_count) as avg_usage,
    MAX(last_used_at) as last_activity
FROM public.activity_faq
GROUP BY activity_id;
