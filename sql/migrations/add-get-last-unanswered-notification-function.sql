-- Migration: add-get-last-unanswered-notification-function.sql
-- Crea función RPC para obtener la última notificación sin responder
-- Historia: 1.16 - Flujo de Comunicación con Proveedores
-- Fecha: 18 de octubre de 2025

-- Dropar función existente si existe
DROP FUNCTION IF EXISTS public.get_last_unanswered_notification(text) CASCADE;

CREATE FUNCTION public.get_last_unanswered_notification(p_provider_id text)
RETURNS TABLE (
    id uuid,
    provider_id text,
    provider_phone text,
    action text,
    payload jsonb,
    ref_token character varying,
    message_id text,
    sent_at timestamp with time zone,
    status text,
    provider_response_raw jsonb,
    provider_response_interpretation jsonb,
    linked_client_message_id text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    conversation_state text,
    answered_at timestamp with time zone,
    retry_count integer,
    priority integer,
    activity_id text,
    customer_id text,
    customer_phone text,
    customer_name text,
    reservation_id text
) 
LANGUAGE sql
STABLE
AS $$
    SELECT 
        pn.id,
        pn.provider_id,
        pn.provider_phone,
        pn.action,
        pn.payload,
        pn.ref_token,
        pn.message_id,
        pn.sent_at,
        pn.status,
        pn.provider_response_raw,
        pn.provider_response_interpretation,
        pn.linked_client_message_id,
        pn.created_at,
        pn.updated_at,
        pn.conversation_state,
        pn.answered_at,
        pn.retry_count,
        pn.priority,
        pn.activity_id::text,
        pn.customer_id,
        pn.customer_phone,
        pn.customer_name,
        pn.reservation_id
    FROM public.provider_notifications pn
    WHERE 
        pn.provider_id = p_provider_id
        AND pn.status = 'sent'
        AND pn.provider_response_raw IS NULL
        AND pn.answered_at IS NULL
    ORDER BY pn.sent_at DESC
    LIMIT 1;
$$;

-- Comentario para documentación
COMMENT ON FUNCTION public.get_last_unanswered_notification(text) IS 'Obtiene la última notificación de proveedor que fue enviada pero aún no ha sido respondida. Filtra por: status=sent, sin respuesta del proveedor, sin answered_at. Retorna solo 1 registro ordenado por sent_at DESC. Incluye datos del cliente (customer_id, customer_phone, customer_name, reservation_id) para identificar a quién responder.';

