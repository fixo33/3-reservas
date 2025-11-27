-- Seed SQL para probar Sub-flow A (recordatorio de pago / expiración)
-- Fecha generación: 2025-11-27T00:00:00Z
-- Uso: ejecutar en Supabase SQL editor o con psql/supabase-cli

BEGIN;

-- Inserta dos clientes de prueba
INSERT INTO public.customers (id, phone_e164, phone_hash_sha256, name, created_at)
VALUES
  ('TESTCUST01', '+34611111111', encode(digest('+34611111111', 'sha256'), 'hex'), 'Cliente Prueba 1', now()),
  ('TESTCUST02', '+34622222222', encode(digest('+34622222222', 'sha256'), 'hex'), 'Cliente Prueba 2', now())
ON CONFLICT (id) DO NOTHING;

-- Inserta dos reservas: una de 7h (debe recibir recordatorio) y otra de 25h (debe expirar)
INSERT INTO public.reservations (id, customer_id, provider_id, status, start_date, end_date, guest_count, total_amount_eur, pricing_breakdown, created_at, event_at)
VALUES
  (
    'TESTRESV01',
    'TESTCUST01',
    '01PROVIDER001',
    'awaiting_payment',
    current_date + 3,
    current_date + 4,
    2,
    100.00,
    '{}'::jsonb,
    now() - interval '7 hours',
    now() + interval '3 days'
  ),
  (
    'TESTRESV02',
    'TESTCUST02',
    '01PROVIDER001',
    'awaiting_payment',
    current_date + 5,
    current_date + 6,
    2,
    150.00,
    '{}'::jsonb,
    now() - interval '25 hours',
    now() + interval '5 days'
  )
ON CONFLICT (id) DO NOTHING;

-- Opcional: limpiar campos de control para garantizar estado inicial esperado
UPDATE public.reservations
SET reminder_count = 0,
    last_reminder_sent = NULL,
    reminder_tags = ARRAY[]::text[],
    sent_post_survey = false
WHERE id IN ('TESTRESV01','TESTRESV02');

-- Verificaciones rápidas
SELECT id, status, created_at, reminder_count, last_reminder_sent, event_at
FROM public.reservations
WHERE id IN ('TESTRESV01','TESTRESV02');

SELECT id, phone_e164, name FROM public.customers WHERE id IN ('TESTCUST01','TESTCUST02');

COMMIT;

-- Instrucciones:
-- 1) Importa/ejecuta este archivo en tu entorno de pruebas de Supabase.
-- 2) Importa `orchestrator/workflows/wf_followup_subflow_A.json` en n8n y ejecuta el workflow manualmente.
-- 3) Revisa `reservation_logs` y las columnas `reminder_count` / `last_reminder_sent`.
