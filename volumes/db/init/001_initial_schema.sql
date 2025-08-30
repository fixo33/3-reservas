-- Initial database schema for Reservas WhatsApp system

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create custom types and enums
DO $$ BEGIN
    CREATE TYPE reservation_status AS ENUM (
        'pending', 
        'awaiting_payment', 
        'payment_submitted', 
        'payment_verifying', 
        'confirmed', 
        'cancelled', 
        'expired'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE message_role AS ENUM ('user', 'assistant', 'system', 'provider');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE message_direction AS ENUM ('inbound', 'outbound');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create customers table
CREATE TABLE IF NOT EXISTS customers (
    id text PRIMARY KEY,
    phone_e164 text NOT NULL,
    phone_hash_sha256 text NOT NULL UNIQUE,
    name text,
    email text,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id text PRIMARY KEY,
    customer_id text REFERENCES customers(id) ON DELETE CASCADE,
    reservation_id text, -- FK will be added later when reservations table exists
    provider_id text,    -- FK will be added later when providers table exists
    last_message_at timestamptz,
    open boolean DEFAULT true,
    context jsonb DEFAULT '{}',
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create webhook_events table for idempotency
CREATE TABLE IF NOT EXISTS webhook_events (
    id bigserial PRIMARY KEY,
    external_event_id text NOT NULL UNIQUE,
    source text NOT NULL DEFAULT 'whatsapp',
    payload jsonb NOT NULL,
    processed boolean DEFAULT false,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
    id text PRIMARY KEY,
    conversation_id text REFERENCES conversations(id) ON DELETE CASCADE,
    role message_role NOT NULL,
    direction message_direction NOT NULL,
    content text NOT NULL,
    raw_payload jsonb,
    whatsapp_message_id text,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- Create activities table (for future use)
CREATE TABLE IF NOT EXISTS activities (
    id text PRIMARY KEY,
    name text NOT NULL,
    description text,
    base_price decimal(10,2),
    duration_hours integer,
    max_participants integer,
    active boolean DEFAULT true,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create reservations table (basic structure for future)
CREATE TABLE IF NOT EXISTS reservations (
    id text PRIMARY KEY,
    customer_id text REFERENCES customers(id) ON DELETE CASCADE,
    activity_id text REFERENCES activities(id),
    status reservation_status DEFAULT 'pending',
    start_date date,
    party_size integer,
    total_amount decimal(10,2),
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Add foreign key constraints for conversations
ALTER TABLE conversations 
    ADD CONSTRAINT IF NOT EXISTS fk_conversations_reservation 
    FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE SET NULL;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_customers_phone_hash ON customers(phone_hash_sha256);
CREATE INDEX IF NOT EXISTS idx_customers_phone_e164 ON customers(phone_e164);
CREATE INDEX IF NOT EXISTS idx_conversations_customer ON conversations(customer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_reservation ON conversations(reservation_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_messages_whatsapp_id ON messages(whatsapp_message_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_external_id ON webhook_events(external_event_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_source ON webhook_events(source);
CREATE INDEX IF NOT EXISTS idx_reservations_customer ON reservations(customer_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_start_date ON reservations(start_date);

-- Create updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers to tables with updated_at columns
DROP TRIGGER IF EXISTS update_customers_updated_at ON customers;
CREATE TRIGGER update_customers_updated_at 
    BEFORE UPDATE ON customers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_conversations_updated_at ON conversations;
CREATE TRIGGER update_conversations_updated_at 
    BEFORE UPDATE ON conversations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_activities_updated_at ON activities;
CREATE TRIGGER update_activities_updated_at 
    BEFORE UPDATE ON activities
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_reservations_updated_at ON reservations;
CREATE TRIGGER update_reservations_updated_at 
    BEFORE UPDATE ON reservations
    FOR EACH ROW EXECUTE FUNCTION update_reservations_updated_at_column();

-- Create separate database for n8n
CREATE DATABASE n8n;

-- Create n8n user
CREATE USER n8n_user WITH PASSWORD 'your-n8n-db-password';
GRANT ALL PRIVILEGES ON DATABASE n8n TO n8n_user;

-- Insert sample data for testing
INSERT INTO activities (id, name, description, base_price, duration_hours, max_participants) VALUES
    ('act_kayak_basic', 'Kayak Básico', 'Paseo en kayak por el río para principiantes', 25.00, 2, 8),
    ('act_rafting_adventure', 'Rafting Aventura', 'Descenso en rafting con rápidos nivel II-III', 45.00, 3, 12),
    ('act_senderismo_montana', 'Senderismo Montaña', 'Ruta guiada por senderos de montaña', 15.00, 4, 15)
ON CONFLICT (id) DO NOTHING;

-- Grant permissions for API access
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticator;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticator, anon, authenticated, service_role;
