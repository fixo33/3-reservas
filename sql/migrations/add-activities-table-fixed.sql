-- Migration: Add Activities Table (Fixed)
-- Fecha: 2025-01-04
-- Descripción: Separar activities de providers según arquitectura diseñada
-- Fix: Usar gen_random_uuid() en lugar de generate_ulid() problemático

BEGIN;

-- Crear tabla activities según arquitectura 4-data-models.md
CREATE TABLE IF NOT EXISTS activities (
    id text PRIMARY KEY DEFAULT replace(gen_random_uuid()::text, '-', ''),
    provider_id text REFERENCES providers(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text,
    base_price_cents integer NOT NULL,
    currency text NOT NULL DEFAULT 'EUR',
    capacity integer,
    duration_minutes integer,
    location text,
    active boolean DEFAULT true,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Índices para performance según Story 1.5
CREATE INDEX IF NOT EXISTS idx_activities_provider ON activities(provider_id);
CREATE INDEX IF NOT EXISTS idx_activities_active ON activities(active);
CREATE INDEX IF NOT EXISTS idx_activities_price ON activities(base_price_cents);
CREATE INDEX IF NOT EXISTS idx_activities_title ON activities USING gin(to_tsvector('spanish', title));

-- Trigger para updated_at (reutilizar función existente)
CREATE TRIGGER update_activities_updated_at 
    BEFORE UPDATE ON activities
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Migrar datos existentes de providers type='activity' a activities
-- Solo si existen datos, sino skip
INSERT INTO activities (id, provider_id, title, description, base_price_cents, capacity)
SELECT 
    'ACT_' || replace(gen_random_uuid()::text, '-', ''),
    p.id,
    p.name,
    COALESCE((p.contact_info->>'description')::text, 'Actividad rural'),
    COALESCE((p.pricing_rules->>'base_price_eur')::decimal * 100, 2500)::integer,
    COALESCE((p.pricing_rules->>'capacity')::integer, 10)
FROM providers p 
WHERE p.type = 'activity'
AND NOT EXISTS (SELECT 1 FROM activities WHERE provider_id = p.id);

-- Datos semilla específicos para Story 1.5 testing
INSERT INTO activities (id, provider_id, title, description, base_price_cents, capacity, duration_minutes, location) 
VALUES 
    ('ACT_CASA_RURAL_01', '01PROVIDER001', 'Casa Rural El Roble - Estancia Completa', 
     'Alojamiento rural completo con desayuno incluido. Hasta 6 personas.', 
     8000, 6, 1440, 'Sierra Norte'),
    ('ACT_SENDERISMO_01', '01PROVIDER002', 'Senderismo Guiado - Ruta Montaña', 
     'Ruta de senderismo guiada por senderos locales. Incluye almuerzo campestre.', 
     2500, 12, 240, 'Parque Natural'),
    ('ACT_KAYAK_01', '01PROVIDER002', 'Kayak en el Río - Aventura Acuática',
     'Descenso en kayak por el río local. Incluye equipo y monitor.', 
     4500, 8, 180, 'Río Guadalquivir'),
    ('ACT_CENA_RURAL_01', '01PROVIDER001', 'Cena Rural Tradicional',
     'Cena tradicional con productos locales. Ambiente rural auténtico.',
     3500, 20, 120, 'Casa Rural El Roble')
ON CONFLICT (id) DO NOTHING;

-- Actualizar providers para quitar confusion type activity
-- Mantener solo accommodation + limpiar duplicados
UPDATE providers 
SET type = 'accommodation' 
WHERE type = 'activity';

-- Verificar resultado
SELECT 'Migration activities table completada - ' || count(*) || ' actividades creadas' as status
FROM activities;

COMMIT;
