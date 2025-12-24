-- Migration: Add payment fields to reservations table
-- Date: 2024-12-24
-- Purpose: Track payment method, Stripe links for each reservation

-- Add payment-related columns to reservations table
ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS payment_method text 
    DEFAULT NULL
    CHECK (payment_method IS NULL OR payment_method IN ('bizum', 'transfer', 'stripe')),
  ADD COLUMN IF NOT EXISTS payment_link_url text,
  ADD COLUMN IF NOT EXISTS payment_link_id text,
  ADD COLUMN IF NOT EXISTS payment_link_expires_at timestamptz;

-- Create indexes for optimized queries
CREATE INDEX IF NOT EXISTS idx_reservations_payment_method 
  ON reservations(payment_method);

CREATE INDEX IF NOT EXISTS idx_reservations_payment_link_id 
  ON reservations(payment_link_id) WHERE payment_link_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_reservations_payment_method_status
  ON reservations(payment_method, status) WHERE payment_method IS NOT NULL;

-- Add comment to document the payment flow
COMMENT ON COLUMN reservations.payment_method IS 
'Payment method selected by client: bizum, transfer, or stripe.
 - bizum/transfer: Manual payment, verification via payment_proofs table
 - stripe: Automatic payment via Stripe Checkout, webhook updates status';

COMMENT ON COLUMN reservations.payment_link_url IS
'Stripe Checkout Session URL for online payments (only used when payment_method=stripe)';

COMMENT ON COLUMN reservations.payment_link_id IS
'Stripe Checkout Session ID for tracking payments (only used when payment_method=stripe)';

COMMENT ON COLUMN reservations.payment_link_expires_at IS
'Expiration timestamp for Stripe payment link (only used when payment_method=stripe)';

-- Data migration: Set payment_method for existing reservations based on business logic
-- For now, all existing reservations default to NULL (payment flow will determine it)
-- This allows new reservations to have explicit payment method selection
UPDATE reservations 
SET payment_method = NULL 
WHERE payment_method IS NULL;

-- Grant permissions for RLS
GRANT UPDATE ON reservations TO authenticated;
GRANT UPDATE ON reservations TO service_role;
