-- Schema específico para el Sistema de Reservas WhatsApp
-- Este script crea las tablas necesarias basadas en entities-mvp.md

-- Crear schema específico para reservas
CREATE SCHEMA IF NOT EXISTS reservas;

-- Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector"; -- Para RAG/embeddings en memoria conversacional

-- Tipos ENUM específicos del proyecto
CREATE TYPE reservation_status AS ENUM (
    'pending', 
    'awaiting_payment', 
    'payment_received', 
    'confirmed', 
    'cancelled', 
    'failed'
);

CREATE TYPE payment_status AS ENUM (
    'pending', 
    'validated', 
    'rejected'
);

CREATE TYPE payment_method AS ENUM (
    'bank_transfer', 
    'bizum', 
    'stripe_link'
);

CREATE TYPE contact_method AS ENUM (
    'whatsapp', 
    'email', 
    'phone'
);

-- Tabla: provider (Proveedores)
CREATE TABLE provider (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    contact_name VARCHAR(255) NOT NULL,
    whatsapp_number VARCHAR(20) UNIQUE NOT NULL, -- E.164 format
    email VARCHAR(255),
    phone VARCHAR(20),
    preferred_contact_method contact_method DEFAULT 'whatsapp',
    auto_confirmable BOOLEAN DEFAULT false,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: activity (Actividades)
CREATE TABLE activity (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider_id UUID NOT NULL REFERENCES provider(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL, -- SKU o identificador corto
    title VARCHAR(255) NOT NULL,
    description TEXT,
    location VARCHAR(255),
    duration_minutes INTEGER,
    price_cents INTEGER NOT NULL,
    currency VARCHAR(3) DEFAULT 'EUR',
    capacity INTEGER,
    cancellable BOOLEAN DEFAULT true,
    external_reference VARCHAR(255),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(provider_id, code)
);

-- Tabla: customer (Clientes)
CREATE TABLE customer (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    phone_number VARCHAR(20) UNIQUE NOT NULL, -- E.164 format
    email VARCHAR(255),
    language VARCHAR(5) DEFAULT 'es', -- es, en
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: reservation (Reservas) - Entidad central
CREATE TABLE reservation (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    activity_id UUID NOT NULL REFERENCES activity(id) ON DELETE RESTRICT,
    provider_id UUID NOT NULL REFERENCES provider(id) ON DELETE RESTRICT,
    customer_id UUID NOT NULL REFERENCES customer(id) ON DELETE RESTRICT,
    status reservation_status DEFAULT 'pending',
    requested_at TIMESTAMPTZ DEFAULT NOW(),
    scheduled_date TIMESTAMPTZ NOT NULL,
    seats INTEGER DEFAULT 1,
    total_amount_cents INTEGER NOT NULL,
    currency VARCHAR(3) DEFAULT 'EUR',
    notes TEXT,
    n8n_flow_context JSONB DEFAULT '{}', -- Estado para n8n workflows
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: payment (Pagos)
CREATE TABLE payment (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reservation_id UUID NOT NULL REFERENCES reservation(id) ON DELETE CASCADE,
    amount_cents INTEGER NOT NULL,
    currency VARCHAR(3) DEFAULT 'EUR',
    method payment_method NOT NULL,
    status payment_status DEFAULT 'pending',
    validated_at TIMESTAMPTZ,
    validation_metadata JSONB DEFAULT '{}', -- OCR/ML results
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: payment_proof (Comprobantes de pago)
CREATE TABLE payment_proof (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payment_id UUID NOT NULL REFERENCES payment(id) ON DELETE CASCADE,
    file_url VARCHAR(500) NOT NULL, -- URL en Supabase Storage
    file_name VARCHAR(255) NOT NULL,
    file_size_bytes INTEGER,
    mime_type VARCHAR(100),
    ocr_text TEXT,
    ocr_confidence DECIMAL(3,2),
    processed_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ, -- Para política de retención
    file_hash VARCHAR(64), -- SHA256 para deduplicación
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: conversation (Conversaciones WhatsApp)
CREATE TABLE conversation (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customer(id) ON DELETE CASCADE,
    whatsapp_thread_id VARCHAR(255) UNIQUE NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    context JSONB DEFAULT '{}', -- Contexto de la conversación
    intent VARCHAR(100), -- Intención detectada
    last_activity_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: message (Mensajes de conversación)
CREATE TABLE message (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversation(id) ON DELETE CASCADE,
    whatsapp_message_id VARCHAR(255) UNIQUE,
    direction VARCHAR(20) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    content TEXT NOT NULL,
    message_type VARCHAR(50) DEFAULT 'text', -- text, image, document, etc.
    metadata JSONB DEFAULT '{}',
    processed_by_ai BOOLEAN DEFAULT false,
    ai_response_generated BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: conversation_memory (Memoria conversacional con RAG)
CREATE TABLE conversation_memory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversation(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    content_type VARCHAR(50) DEFAULT 'summary', -- summary, intent, context
    embedding vector(1536), -- OpenAI embeddings
    relevance_score DECIMAL(3,2),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: audit_log (Auditoria del sistema)
CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL,
    user_id UUID,
    changes JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla: webhook_event (Eventos de webhooks)
CREATE TABLE webhook_event (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source VARCHAR(50) NOT NULL, -- whatsapp, stripe, etc.
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    processed BOOLEAN DEFAULT false,
    processed_at TIMESTAMPTZ,
    retry_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para optimización
CREATE INDEX idx_activity_provider_id ON activity(provider_id);
CREATE INDEX idx_activity_code ON activity(code);
CREATE INDEX idx_reservation_status ON reservation(status);
CREATE INDEX idx_reservation_customer_id ON reservation(customer_id);
CREATE INDEX idx_reservation_activity_id ON reservation(activity_id);
CREATE INDEX idx_reservation_scheduled_date ON reservation(scheduled_date);
CREATE INDEX idx_payment_reservation_id ON payment(reservation_id);
CREATE INDEX idx_payment_status ON payment(status);
CREATE INDEX idx_conversation_customer_id ON conversation(customer_id);
CREATE INDEX idx_conversation_whatsapp_thread_id ON conversation(whatsapp_thread_id);
CREATE INDEX idx_message_conversation_id ON message(conversation_id);
CREATE INDEX idx_message_created_at ON message(created_at);
CREATE INDEX idx_conversation_memory_conversation_id ON conversation_memory(conversation_id);

-- Índice vector para RAG
CREATE INDEX idx_conversation_memory_embedding ON conversation_memory 
USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Función para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers para updated_at
CREATE TRIGGER update_provider_updated_at BEFORE UPDATE ON provider 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_activity_updated_at BEFORE UPDATE ON activity 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_customer_updated_at BEFORE UPDATE ON customer 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reservation_updated_at BEFORE UPDATE ON reservation 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conversation_updated_at BEFORE UPDATE ON conversation 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Función para limpiar comprobantes expirados
CREATE OR REPLACE FUNCTION cleanup_expired_payment_proofs()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM payment_proof 
    WHERE expires_at IS NOT NULL AND expires_at < NOW();
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Política RLS básica (Row Level Security)
ALTER TABLE provider ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservation ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_proof ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation ENABLE ROW LEVEL SECURITY;
ALTER TABLE message ENABLE ROW LEVEL SECURITY;

-- Política para el rol de servicio (backend API)
CREATE POLICY "Service role full access" ON provider FOR ALL TO service_role USING (true);
CREATE POLICY "Service role full access" ON activity FOR ALL TO service_role USING (true);
CREATE POLICY "Service role full access" ON customer FOR ALL TO service_role USING (true);
CREATE POLICY "Service role full access" ON reservation FOR ALL TO service_role USING (true);
CREATE POLICY "Service role full access" ON payment FOR ALL TO service_role USING (true);
CREATE POLICY "Service role full access" ON payment_proof FOR ALL TO service_role USING (true);
CREATE POLICY "Service role full access" ON conversation FOR ALL TO service_role USING (true);
CREATE POLICY "Service role full access" ON message FOR ALL TO service_role USING (true);

-- Datos de ejemplo para testing (opcional)
INSERT INTO provider (name, contact_name, whatsapp_number, email) VALUES 
('Aventuras Rurales', 'Juan Pérez', '+34600123456', 'juan@aventurasrurales.com'),
('Natura Extrema', 'María García', '+34600789012', 'maria@naturaextrema.com');

INSERT INTO activity (provider_id, code, title, description, price_cents, capacity) VALUES 
((SELECT id FROM provider WHERE name = 'Aventuras Rurales'), 'SENDERISMO_01', 'Senderismo Guiado', 'Ruta de senderismo por la sierra', 2500, 12),
((SELECT id FROM provider WHERE name = 'Natura Extrema'), 'KAYAK_RIO', 'Kayak en el Río', 'Descenso en kayak por el río', 4500, 8);

COMMENT ON SCHEMA public IS 'Schema principal de Supabase';
COMMENT ON TABLE provider IS 'Proveedores de actividades turísticas';
COMMENT ON TABLE activity IS 'Actividades ofrecidas por los proveedores';
COMMENT ON TABLE customer IS 'Clientes que realizan reservas via WhatsApp';
COMMENT ON TABLE reservation IS 'Reservas realizadas - entidad central del negocio';
COMMENT ON TABLE payment IS 'Pagos asociados a reservas';
COMMENT ON TABLE payment_proof IS 'Comprobantes de pago subidos por clientes';
COMMENT ON TABLE conversation IS 'Conversaciones de WhatsApp con clientes';
COMMENT ON TABLE message IS 'Mensajes individuales dentro de conversaciones';
COMMENT ON TABLE conversation_memory IS 'Memoria conversacional con embeddings para RAG';
COMMENT ON TABLE audit_log IS 'Log de auditoria del sistema';
COMMENT ON TABLE webhook_event IS 'Eventos recibidos via webhooks';
