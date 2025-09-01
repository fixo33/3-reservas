-- Seed: 001_basic_data.sql
-- Description: Insert basic test data for development and testing
-- Version: 1.0.0
-- Date: 2025-09-01

-- Insert test providers
INSERT INTO providers (id, name, description, contact_info, active) VALUES
('provider_001', 'Aventura Extrema', 'Actividades de aventura y deportes extremos', 
 '{"phone": "+34600123456", "email": "info@aventuraextrema.com", "website": "https://aventuraextrema.com"}', true),
('provider_002', 'Naturaleza Pura', 'Senderismo y actividades en la naturaleza',
 '{"phone": "+34600789012", "email": "contacto@naturalezapura.com"}', true),
('provider_003', 'Turismo Rural Valle Verde', 'Turismo rural y experiencias gastronómicas',
 '{"phone": "+34600345678", "email": "reservas@valleverde.com", "address": "Camino Rural 123, Valle Verde"}', true);

-- Insert test customers (for development only)
INSERT INTO customers (id, phone_e164, phone_hash_sha256, name) VALUES
('customer_001', '+34612345678', 
 encode(sha256('+34612345678'::bytea), 'hex'), 'Juan Pérez'),
('customer_002', '+34698765432',
 encode(sha256('+34698765432'::bytea), 'hex'), 'María García'),
('customer_003', '+34655443322',
 encode(sha256('+34655443322'::bytea), 'hex'), 'Carlos Ruiz');

-- Insert sample reservations
INSERT INTO reservations (id, customer_id, provider_id, activity_name, preferred_date, num_people, total_amount, status, notes) VALUES
('reservation_001', 'customer_001', 'provider_001', 'Rafting en el río', '2025-09-15', 4, 120.00, 'confirmed', 'Grupo familiar con niños'),
('reservation_002', 'customer_002', 'provider_002', 'Senderismo guiado', '2025-09-20', 2, 60.00, 'pending_payment', 'Nivel intermedio'),
('reservation_003', 'customer_003', 'provider_003', 'Cena rural tradicional', '2025-09-25', 6, 180.00, 'draft', 'Celebración cumpleaños');

-- Insert sample conversations
INSERT INTO conversations (id, customer_id, reservation_id, provider_id, last_message_at, open) VALUES
('conv_001', 'customer_001', 'reservation_001', 'provider_001', now() - interval '2 hours', true),
('conv_002', 'customer_002', 'reservation_002', 'provider_002', now() - interval '1 day', true),
('conv_003', 'customer_003', 'reservation_003', 'provider_003', now() - interval '30 minutes', true);

-- Insert sample messages
INSERT INTO messages (id, conversation_id, role, direction, content, raw_payload) VALUES
('msg_001', 'conv_001', 'user', 'inbound', 'Hola, quería información sobre el rafting', 
 '{"from": "+34612345678", "timestamp": "1693574400", "type": "text"}'),
('msg_002', 'conv_001', 'assistant', 'outbound', 'Hola Juan! El rafting está disponible para el 15 de septiembre. ¿Te interesa?',
 '{"to": "+34612345678", "timestamp": "1693574460"}'),
('msg_003', 'conv_002', 'user', 'inbound', 'Quiero hacer una reserva de senderismo',
 '{"from": "+34698765432", "timestamp": "1693574500", "type": "text"}'),
('msg_004', 'conv_003', 'user', 'inbound', 'Información sobre cenas rurales para grupos',
 '{"from": "+34655443322", "timestamp": "1693574600", "type": "text"}');

-- Insert sample webhook events (for testing)
INSERT INTO webhook_events (external_event_id, source, payload, processed) VALUES
('whatsapp_001', 'whatsapp', 
 '{"object": "whatsapp_business_account", "entry": [{"id": "123", "changes": [{"value": {"messages": [{"from": "+34612345678", "text": {"body": "Hola"}}]}}]}]}', 
 true),
('whatsapp_002', 'whatsapp',
 '{"object": "whatsapp_business_account", "entry": [{"id": "124", "changes": [{"value": {"messages": [{"from": "+34698765432", "text": {"body": "Info senderismo"}}]}}]}]}',
 false);

-- Verification queries
DO $$
DECLARE
    provider_count int;
    customer_count int;
    reservation_count int;
BEGIN
    SELECT COUNT(*) INTO provider_count FROM providers;
    SELECT COUNT(*) INTO customer_count FROM customers;
    SELECT COUNT(*) INTO reservation_count FROM reservations;
    
    IF provider_count < 3 THEN
        RAISE EXCEPTION 'Expected at least 3 providers, got %', provider_count;
    END IF;
    
    IF customer_count < 3 THEN
        RAISE EXCEPTION 'Expected at least 3 customers, got %', customer_count;
    END IF;
    
    IF reservation_count < 3 THEN
        RAISE EXCEPTION 'Expected at least 3 reservations, got %', reservation_count;
    END IF;
    
    RAISE NOTICE 'Seed data verification passed: % providers, % customers, % reservations', 
                 provider_count, customer_count, reservation_count;
END $$;
