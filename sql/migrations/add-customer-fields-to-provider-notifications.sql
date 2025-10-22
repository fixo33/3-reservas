-- Migration: add-customer-fields-to-provider-notifications.sql
-- Agrega campos de cliente a provider_notifications para rastrear a quién responder
-- Historia: 1.16 - Flujo de Comunicación con Proveedores
-- Fecha: 21 de octubre de 2025

-- Agregar columnas si no existen
DO $$ 
BEGIN
    -- customer_id
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' AND column_name = 'customer_id'
    ) THEN
        ALTER TABLE public.provider_notifications ADD COLUMN customer_id TEXT;
        COMMENT ON COLUMN public.provider_notifications.customer_id IS 'ID del cliente que hizo la consulta (para responder al cliente correcto)';
    END IF;

    -- customer_phone
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' AND column_name = 'customer_phone'
    ) THEN
        ALTER TABLE public.provider_notifications ADD COLUMN customer_phone TEXT;
        COMMENT ON COLUMN public.provider_notifications.customer_phone IS 'Número de teléfono del cliente (formato E.164 +5939...) para enviar respuesta';
    END IF;

    -- customer_name
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' AND column_name = 'customer_name'
    ) THEN
        ALTER TABLE public.provider_notifications ADD COLUMN customer_name TEXT;
        COMMENT ON COLUMN public.provider_notifications.customer_name IS 'Nombre del cliente (para personalizacar respuesta)';
    END IF;

    -- reservation_id
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'provider_notifications' AND column_name = 'reservation_id'
    ) THEN
        ALTER TABLE public.provider_notifications ADD COLUMN reservation_id TEXT;
        COMMENT ON COLUMN public.provider_notifications.reservation_id IS 'ID de la reserva asociada (si aplica)';
    END IF;
END $$;

-- Crear índices para búsquedas rápidas por cliente
CREATE INDEX IF NOT EXISTS idx_provider_notifications_customer_phone 
ON public.provider_notifications(customer_phone) 
WHERE customer_phone IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_provider_notifications_customer_id 
ON public.provider_notifications(customer_id) 
WHERE customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_provider_notifications_customer_lookup 
ON public.provider_notifications(customer_id, customer_phone, provider_id, status) 
WHERE status = 'sent';

-- Documentación


COMMENT ON TABLE public.provider_notifications IS 'Notificaciones a proveedores sobre consultas de clientes. Incluye identificadores de cliente para rastreo y respuesta.';

ALTER TABLE provider_notifications 
ADD COLUMN IF NOT EXISTS customer_id TEXT,
ADD COLUMN IF NOT EXISTS customer_phone TEXT,
ADD COLUMN IF NOT EXISTS customer_name TEXT,
ADD COLUMN IF NOT EXISTS reservation_id TEXT;

-- Index para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_provider_notifications_customer 
ON provider_notifications(customer_id, customer_phone);