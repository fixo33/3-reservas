-- Migration: 001_initial_schema.sql
-- Description: Create initial database schema for reservas system
-- Version: 1.0.0
-- Date: 2025-09-01

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Function to generate ULID-like IDs using UUID
CREATE OR REPLACE FUNCTION generate_ulid() RETURNS text AS $$
BEGIN
    RETURN replace(uuid_generate_v4()::text, '-', '');
END;
$$ LANGUAGE plpgsql;

-- Customers table
CREATE TABLE IF NOT EXISTS customers (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    phone_e164 text NOT NULL,
    phone_hash_sha256 text NOT NULL UNIQUE,
    name text,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Providers table  
CREATE TABLE IF NOT EXISTS providers (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    name text NOT NULL,
    description text,
    contact_info jsonb,
    active boolean DEFAULT true,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Reservations table
CREATE TABLE IF NOT EXISTS reservations (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    customer_id text REFERENCES customers(id) ON DELETE CASCADE,
    provider_id text REFERENCES providers(id) ON DELETE SET NULL,
    activity_name text NOT NULL,
    preferred_date date,
    num_people integer,
    total_amount decimal(10,2),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending_payment','confirmed','cancelled','completed')),
    notes text,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    customer_id text REFERENCES customers(id) ON DELETE CASCADE,
    reservation_id text REFERENCES reservations(id) ON DELETE SET NULL,
    provider_id text REFERENCES providers(id) ON DELETE SET NULL,
    last_message_at timestamptz,
    open boolean DEFAULT true,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- Webhook events table
CREATE TABLE IF NOT EXISTS webhook_events (
    id bigserial PRIMARY KEY,
    external_event_id text NOT NULL UNIQUE,
    source text NOT NULL,
    payload jsonb NOT NULL,
    processed boolean DEFAULT false,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    conversation_id text REFERENCES conversations(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user','assistant','system','provider')),
    direction text NOT NULL CHECK (direction IN ('inbound','outbound')),
    content text NOT NULL,
    raw_payload jsonb,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- Payment proofs table
CREATE TABLE IF NOT EXISTS payment_proofs (
    id text PRIMARY KEY DEFAULT generate_ulid(),
    reservation_id text REFERENCES reservations(id) ON DELETE CASCADE,
    image_url text NOT NULL,
    amount_detected decimal(10,2),
    verification_status text DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected')),
    verification_notes text,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_customers_phone_hash ON customers(phone_hash_sha256);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone_e164);
CREATE INDEX IF NOT EXISTS idx_reservations_customer ON reservations(customer_id);
CREATE INDEX IF NOT EXISTS idx_reservations_provider ON reservations(provider_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_conversations_customer ON conversations(customer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_reservation ON conversations(reservation_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_webhook_events_external_id ON webhook_events(external_event_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_source ON webhook_events(source);
CREATE INDEX IF NOT EXISTS idx_webhook_events_processed ON webhook_events(processed);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_reservation ON payment_proofs(reservation_id);

-- Updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers to tables with updated_at
CREATE TRIGGER update_customers_updated_at 
    BEFORE UPDATE ON customers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_providers_updated_at 
    BEFORE UPDATE ON providers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reservations_updated_at 
    BEFORE UPDATE ON reservations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payment_proofs_updated_at 
    BEFORE UPDATE ON payment_proofs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Verification script inline
DO $$
BEGIN
    -- Check all tables exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'customers') THEN
        RAISE EXCEPTION 'customers table not created';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'providers') THEN
        RAISE EXCEPTION 'providers table not created';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'reservations') THEN
        RAISE EXCEPTION 'reservations table not created';
    END IF;
    
    -- Check constraints exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.check_constraints WHERE constraint_name LIKE '%reservations_status_check%') THEN
        RAISE EXCEPTION 'reservations status constraint missing';
    END IF;
    
    RAISE NOTICE 'Schema validation passed successfully';
END $$;
