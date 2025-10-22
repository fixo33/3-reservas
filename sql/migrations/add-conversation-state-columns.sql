-- Migration: add-conversation-state-columns.sql
-- Añade columnas de estado conversacional a provider_notifications
-- Historia: 1.16 - Flujo de Comunicación con Proveedores
-- Fecha: 16 de octubre de 2025

-- Añadir columna conversation_state (si no existe)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' 
        AND column_name = 'conversation_state'
    ) THEN
        ALTER TABLE provider_notifications 
        ADD COLUMN conversation_state TEXT DEFAULT 'pending' 
        CHECK (conversation_state IN ('pending', 'sent', 'awaiting_confirmation', 
                                     'answered', 'confirmed', 'timed_out', 'cancelled'));
        
        -- Actualizar registros existentes según su status actual
        UPDATE provider_notifications 
        SET conversation_state = CASE 
            WHEN status = 'pending' THEN 'pending'
            WHEN status = 'sent' THEN 'sent' 
            WHEN status = 'confirmed' THEN 'confirmed'
            WHEN status = 'rejected' THEN 'confirmed'
            ELSE 'pending'
        END;
        
        RAISE NOTICE 'Columna conversation_state agregada exitosamente';
    ELSE
        RAISE NOTICE 'Columna conversation_state ya existe';
    END IF;
END $$;

-- Añadir columna answered_at (si no existe)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' 
        AND column_name = 'answered_at'
    ) THEN
        ALTER TABLE provider_notifications 
        ADD COLUMN answered_at TIMESTAMPTZ;
        
        RAISE NOTICE 'Columna answered_at agregada exitosamente';
    ELSE
        RAISE NOTICE 'Columna answered_at ya existe';
    END IF;
END $$;

-- Añadir columna retry_count (si no existe)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' 
        AND column_name = 'retry_count'
    ) THEN
        ALTER TABLE provider_notifications 
        ADD COLUMN retry_count INTEGER DEFAULT 0;
        
        RAISE NOTICE 'Columna retry_count agregada exitosamente';
    ELSE
        RAISE NOTICE 'Columna retry_count ya existe';
    END IF;
END $$;

-- Añadir columna priority (si no existe)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' 
        AND column_name = 'priority'
    ) THEN
        ALTER TABLE provider_notifications 
        ADD COLUMN priority INTEGER DEFAULT 0;
        
        RAISE NOTICE 'Columna priority agregada exitosamente';
    ELSE
        RAISE NOTICE 'Columna priority ya existe';
    END IF;
END $$;

-- Crear índice para búsquedas eficientes (si no existe)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM pg_indexes 
        WHERE indexname = 'idx_provider_notifications_state'
    ) THEN
        CREATE INDEX idx_provider_notifications_state 
        ON provider_notifications(provider_id, conversation_state, sent_at);
        
        RAISE NOTICE 'Índice idx_provider_notifications_state creado exitosamente';
    ELSE
        RAISE NOTICE 'Índice idx_provider_notifications_state ya existe';
    END IF;
END $$;

-- Verificar que sent_at existe (debería estar ya)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' 
        AND column_name = 'sent_at'
    ) THEN
        RAISE NOTICE 'Columna sent_at ya existe ✓';
    ELSE
        RAISE NOTICE 'ADVERTENCIA: Columna sent_at no existe - revisar migración anterior';
    END IF;
END $$;

-- Mostrar estructura final de la tabla
DO $$
BEGIN
    RAISE NOTICE '=== ESTRUCTURA FINAL provider_notifications ===';
    RAISE NOTICE 'Verificar manualmente con: \d provider_notifications';
END $$;


ALTER TABLE provider_notifications 
ADD COLUMN IF NOT EXISTS customer_id TEXT,
ADD COLUMN IF NOT EXISTS customer_phone TEXT,
ADD COLUMN IF NOT EXISTS customer_name TEXT,
ADD COLUMN IF NOT EXISTS reservation_id TEXT;

-- Index para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_provider_notifications_customer 
ON provider_notifications(customer_id, customer_phone);