
-- ------------------------------------------------------------------
-- Fecha de generación: 2025-11-27
-- Timestamp: 2025-11-27T00:00:00Z
-- Propósito: Añadir columnas requeridas por el Sub-flow A y crear
--            la tabla `reservation_logs` para auditoría e idempotencia.
-- Orden de ejecución recomendado:
--   1) Revisar en staging/backup: ejecutar en entorno de pruebas.
--   2) Ejecutar este script completo dentro de una transacción (ya usa BEGIN/COMMIT).
--   3) Verificar existencia de datos y ejecutar queries de validación.
-- ------------------------------------------------------------------

BEGIN;

-- Extensiones necesarias (pgcrypto proporciona gen_random_uuid)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1) Añadir columnas faltantes a `reservations`
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS event_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_reminder_sent timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_tags text[] DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS sent_post_survey boolean DEFAULT false;

-- 2) Crear tabla de logs de reserva para auditoría e idempotencia
CREATE TABLE IF NOT EXISTS public.reservation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id text NOT NULL,
  type text NOT NULL,
  payload jsonb,
  result jsonb,
  created_at timestamptz DEFAULT now()
);

-- 3) Índices recomendados para consultas del sub-flow A
CREATE INDEX IF NOT EXISTS idx_reservations_event_at ON public.reservations (event_at);
CREATE INDEX IF NOT EXISTS idx_reservations_status_created_at ON public.reservations (status, created_at);
CREATE INDEX IF NOT EXISTS idx_reservations_reminder_tags_gin ON public.reservations USING GIN (reminder_tags);

-- 4) Asegurar columnas auxiliares en payment_proofs si se usan en flujos
ALTER TABLE public.payment_proofs
  ADD COLUMN IF NOT EXISTS storage_object_id text,
  ADD COLUMN IF NOT EXISTS file_public_url text,
  ADD COLUMN IF NOT EXISTS file_signed_url text,
  ADD COLUMN IF NOT EXISTS original_url text;

COMMIT;

-- Nota: si su esquema usa nombres distintos (por ejemplo `total_amount_eur` vs `amount_total`)
-- ajuste las consultas n8n para usar la columna disponible o añada columnas equivalentes.
