-- Añade referencia a 'activities' desde 'reservations'
-- Crea tabla 'activities' si no existe y agrega columna activity_id + FK en reservations
-- Fecha: 2025-11-27

BEGIN;

-- Añadir columna activity_id y FK si la tabla `activities` ya existe.
-- Si `activities` no existe, solo se crea la columna y el índice (sin FK).

-- 1) Añadir columna activity_id en reservations (si no existe)
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS activity_id text;

-- 2) Si la tabla activities existe, añadir la FK (si no existe) y el índice
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'activities') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint c WHERE c.conname = 'reservations_activity_id_fkey'
    ) THEN
      ALTER TABLE public.reservations
        ADD CONSTRAINT reservations_activity_id_fkey FOREIGN KEY (activity_id) REFERENCES public.activities(id) ON DELETE SET NULL;
    END IF;
  END IF;
END$$;

-- 3) Índice para consultas por activity
CREATE INDEX IF NOT EXISTS idx_reservations_activity ON public.reservations (activity_id);

COMMIT;

-- Nota: Si tu modelo usa otro nombre (por ejemplo 'activity' en vez de 'activities'), adapta este script.
