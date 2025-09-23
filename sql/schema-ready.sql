-- SCHEMA LISTO PARA APLICAR EN SUPABASE
-- Reemplazar PASSWORDS antes de ejecutar

BEGIN;

-- Crear extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==================================================
-- SCHEMA APLICACIÓN RESERVAS
-- ==================================================

-- Función para ULID generation (usar en lugar de UUID para mejor performance)
CREATE OR REPLACE FUNCTION generate_ulid() RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
    timestamp_part text;
    randomness_part text;
    alphabet text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    time_value bigint;
    i integer;
BEGIN
    -- Timestamp part (10 characters)
    time_value := extract(epoch from now()) * 1000;
    timestamp_part := '';
    
    FOR i IN 0..9 LOOP
        timestamp_part := substring(alphabet, (time_value % 32) + 1, 1) || timestamp_part;
        time_value := time_value / 32;
    END LOOP;
    
    -- Randomness part (16 characters)
    randomness_part := '';
    FOR i IN 0..15 LOOP
        randomness_part := randomness_part || substring(alphabet, floor(random() * 32) + 1, 1);
    END LOOP;
    
    RETURN timestamp_part || randomness_part;
END;
$$;

-- Core tables para el sistema de reservas
-- customers table
CREATE TABLE IF NOT EXISTS customers (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    phone_e164 text NOT NULL,
    phone_hash_sha256 text NOT NULL UNIQUE,
    name text,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- providers table (actividades/alojamientos)
CREATE TABLE IF NOT EXISTS providers (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    name text NOT NULL,
    type text NOT NULL CHECK (type IN ('accommodation', 'activity')),
    contact_info jsonb,
    pricing_rules jsonb,
    availability_calendar jsonb,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- reservations table
CREATE TABLE IF NOT EXISTS reservations (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    customer_id text REFERENCES customers(id) ON DELETE CASCADE,
    provider_id text REFERENCES providers(id) ON DELETE RESTRICT,
    status text NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment', 'pending', 'confirmed', 'paid', 'cancelled', 'expired')),
    start_date date NOT NULL,
    end_date date NOT NULL,
    guest_count integer NOT NULL DEFAULT 1,
    total_amount_eur decimal(10,2),
    pricing_breakdown jsonb,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- conversations table  
CREATE TABLE IF NOT EXISTS conversations (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    customer_id text REFERENCES customers(id) ON DELETE CASCADE,
    reservation_id text REFERENCES reservations(id) ON DELETE SET NULL,
    provider_id text REFERENCES providers(id) ON DELETE SET NULL,
    last_message_at timestamptz,
    status text DEFAULT 'open' CHECK (status IN ('open', 'closed', 'archived')),
    created_at timestamptz DEFAULT now() NOT NULL
);

-- webhook_events table (para idempotencia)
CREATE TABLE IF NOT EXISTS webhook_events (
    id bigserial PRIMARY KEY,
    external_event_id text NOT NULL UNIQUE,
    source text NOT NULL,
    payload jsonb NOT NULL,
    processed boolean DEFAULT false,
    processed_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- messages table
CREATE TABLE IF NOT EXISTS messages (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    conversation_id text REFERENCES conversations(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user','assistant','system','provider')),
    direction text NOT NULL CHECK (direction IN ('inbound','outbound')),
    content text NOT NULL,
    raw_payload jsonb,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- payment_proofs table
CREATE TABLE IF NOT EXISTS payment_proofs (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    reservation_id text REFERENCES reservations(id) ON DELETE CASCADE,
    customer_id text REFERENCES customers(id) ON DELETE CASCADE,
    file_path text,
    ocr_text text,
    verification_status text DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'manual_review')),
    amount_detected decimal(10,2),
    verification_notes text,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE payment_proofs
  ADD COLUMN IF NOT EXISTS storage_object_id text,
  ADD COLUMN IF NOT EXISTS file_public_url text,
  ADD COLUMN IF NOT EXISTS file_signed_url text,
  ADD COLUMN IF NOT EXISTS original_url text;
CREATE INDEX IF NOT EXISTS idx_payment_proofs_storage_object_id ON payment_proofs(storage_object_id);

-- ==================================================
-- ÍNDICES PARA PERFORMANCE
-- ==================================================

-- Customers
CREATE INDEX IF NOT EXISTS idx_customers_phone_hash ON customers(phone_hash_sha256);

-- Reservations
CREATE INDEX IF NOT EXISTS idx_reservations_customer ON reservations(customer_id);
CREATE INDEX IF NOT EXISTS idx_reservations_provider ON reservations(provider_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_dates ON reservations(start_date, end_date);
CREATE UNIQUE INDEX IF NOT EXISTS uq_reservations_customer_awaiting_payment
ON reservations (customer_id)
WHERE status = 'awaiting_payment';

-- Conversations
CREATE INDEX IF NOT EXISTS idx_conversations_customer ON conversations(customer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_reservation ON conversations(reservation_id);
CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status);

-- Messages
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

-- Webhook Events
CREATE INDEX IF NOT EXISTS idx_webhook_events_external_id ON webhook_events(external_event_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_processed ON webhook_events(processed);

-- Payment Proofs
CREATE INDEX IF NOT EXISTS idx_payment_proofs_reservation ON payment_proofs(reservation_id);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_verification_status ON payment_proofs(verification_status);

-- ==================================================
-- TRIGGERS PARA UPDATED_AT
-- ==================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Aplicar trigger a tablas con updated_at
DROP TRIGGER IF EXISTS update_customers_updated_at ON customers;
CREATE TRIGGER update_customers_updated_at 
    BEFORE UPDATE ON customers
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_providers_updated_at ON providers;
CREATE TRIGGER update_providers_updated_at 
    BEFORE UPDATE ON providers
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_reservations_updated_at ON reservations;
CREATE TRIGGER update_reservations_updated_at 
    BEFORE UPDATE ON reservations
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_payment_proofs_updated_at ON payment_proofs;
CREATE TRIGGER update_payment_proofs_updated_at 
    BEFORE UPDATE ON payment_proofs
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- ==================================================
-- DATOS SEMILLA BÁSICOS
-- ==================================================

-- Insertar provider de ejemplo
INSERT INTO providers (id, name, type, contact_info, pricing_rules) 
VALUES 
    ('01PROVIDER001', 'Casa Rural El Roble', 'accommodation', 
     '{"phone": "+34600000001", "email": "roble@example.com"}',
     '{"base_price_eur": 80, "weekend_multiplier": 1.2, "peak_season_multiplier": 1.5}'),
    ('01PROVIDER002', 'Ruta Senderismo Montaña', 'activity',
     '{"phone": "+34600000002", "email": "montana@example.com"}', 
     '{"base_price_eur": 25, "group_discount": 0.1}')
ON CONFLICT (id) DO NOTHING;

SELECT 'Schema aplicado correctamente - Proyecto Reservas ready!' as status;

COMMIT;

-- ==================================================

-- SCHEMA PARA GESTIÓN DE TOKENS DE ACCIÓN (CONFIRMAR/RECHAZAR)
-- Tabla action_tokens para gestionar tokens de acción para confirmar/rechazar pruebas de pago

CREATE TABLE IF NOT EXISTS action_tokens (
  token text PRIMARY KEY,
  payment_proof_id text REFERENCES payment_proofs(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('confirm','reject')),
  admin_id text, -- opcional
  expires_at timestamptz NOT NULL,
  used boolean DEFAULT false,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_action_tokens_payment_proof ON action_tokens(payment_proof_id);