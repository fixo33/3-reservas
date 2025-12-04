-- Migration: Convert activities.active (boolean) to activities.status (enum)
-- Date: 2025-12-03
-- Purpose: Align database schema with application code that uses 3-state status enum

BEGIN;

-- Step 1: Add new status column as text
ALTER TABLE public.activities
ADD COLUMN status text;

-- Step 2: Migrate data from active boolean to status enum
UPDATE public.activities
SET status = CASE
  WHEN active = true THEN 'active'
  WHEN active = false THEN 'inactive'
  ELSE 'active' -- Default to active if NULL
END
WHERE status IS NULL;

-- Step 3: Set NOT NULL constraint on status column
ALTER TABLE public.activities
ALTER COLUMN status SET NOT NULL;

-- Step 4: Add CHECK constraint to ensure valid status values
ALTER TABLE public.activities
ADD CONSTRAINT check_activities_status_values
CHECK (status IN ('active', 'inactive', 'draft'));

-- Step 5: Drop old active column and its index
DROP INDEX IF EXISTS public.idx_activities_active;
ALTER TABLE public.activities
DROP COLUMN active;

-- Step 6: Create new index on status column (replaces old idx_activities_active)
CREATE INDEX idx_activities_status ON public.activities USING btree (status);

-- Step 7: Verify migration success
-- Check that all rows have valid status values
DO $$
DECLARE
  invalid_count INT;
BEGIN
  SELECT COUNT(*) INTO invalid_count
  FROM public.activities
  WHERE status NOT IN ('active', 'inactive', 'draft');

  IF invalid_count > 0 THEN
    RAISE EXCEPTION 'Migration failed: Found % rows with invalid status values', invalid_count;
  END IF;

  RAISE NOTICE 'Migration successful: All activities have valid status values';
END $$;

COMMIT;
