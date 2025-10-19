-- Migration: add-provider-notifications-table.sql
-- Crea la tabla provider_notifications para trazabilidad de comunicaciones con proveedores

CREATE TABLE public.provider_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    reservation_id text,
    provider_id text,
    provider_phone text NOT NULL,
    action text NOT NULL,
    payload jsonb,
    ref_token character varying(8) NOT NULL,
    idempotency_key text,
    message_id text,
    sent_at timestamp with time zone,
    status text DEFAULT 'pending'::text NOT NULL,
    provider_response_raw jsonb,
    provider_response_interpretation jsonb,
    linked_client_message_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
    activity_id text,
);

CREATE UNIQUE INDEX provider_notifications_ref_token_key ON public.provider_notifications USING btree (ref_token);
CREATE INDEX idx_provider_notifications_provider_id ON public.provider_notifications(provider_id);
CREATE INDEX idx_provider_notifications_status ON public.provider_notifications(status);