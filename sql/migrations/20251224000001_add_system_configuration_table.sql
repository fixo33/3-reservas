-- Migration: Add system_configuration table for global settings
-- Date: 2024-12-24
-- Purpose: Store global configuration including payment methods

-- Create system_configuration table
CREATE TABLE IF NOT EXISTS system_configuration (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_key text NOT NULL UNIQUE,
  config_value jsonb NOT NULL,
  description text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create index on config_key for faster lookups
CREATE INDEX IF NOT EXISTS idx_system_configuration_config_key 
  ON system_configuration(config_key);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_system_configuration_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS system_configuration_updated_at_trigger 
  ON system_configuration;

CREATE TRIGGER system_configuration_updated_at_trigger
  BEFORE UPDATE ON system_configuration
  FOR EACH ROW
  EXECUTE FUNCTION update_system_configuration_updated_at();

-- Insert initial payment methods configuration
INSERT INTO system_configuration (config_key, config_value, description)
VALUES (
  'payment_methods',
  '{
    "bizum": {
      "enabled": true,
      "phone": "654380848",
      "holder": "VamosRural"
    },
    "transfer": {
      "enabled": true,
      "iban": "ES0600817140030002182830",
      "bank_name": "OpenBank",
      "beneficiary": "VamosRural",
      "concept_template": "{activity_name} - {customer_name}"
    },
    "stripe": {
      "enabled": false,
      "public_key": "pk_live_...",
      "webhook_secret": "whsec_...",
      "success_url_template": "https://panel.vamosrural.com/reservations/{reservation_id}/success",
      "cancel_url_template": "https://panel.vamosrural.com/reservations/{reservation_id}/cancel",
      "note": "Integración futura. secret_key se gestiona como variable de entorno"
    }
  }'::jsonb,
  'Global payment methods configuration for the business'
) ON CONFLICT (config_key) DO NOTHING;

-- Enable RLS (if not already enabled)
ALTER TABLE system_configuration ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS system_configuration_admin_read ON system_configuration;
DROP POLICY IF EXISTS system_configuration_admin_update ON system_configuration;
DROP POLICY IF EXISTS system_configuration_service_read ON system_configuration;

-- RLS Policy: Allow authenticated users (admin) to read configuration
CREATE POLICY system_configuration_admin_read
  ON system_configuration FOR SELECT
  TO authenticated
  USING (true);

-- RLS Policy: Allow authenticated users (admin) to update configuration
CREATE POLICY system_configuration_admin_update
  ON system_configuration FOR UPDATE
  TO authenticated
  USING (true);

-- RLS Policy: Allow service role (API) to read configuration
CREATE POLICY system_configuration_service_read
  ON system_configuration FOR SELECT
  TO service_role
  USING (true);

-- RLS Policy: Allow service role (API) to update configuration
CREATE POLICY system_configuration_service_update
  ON system_configuration FOR UPDATE
  TO service_role
  USING (true);

-- Grant permissions
GRANT SELECT ON system_configuration TO authenticated;
GRANT UPDATE ON system_configuration TO authenticated;
GRANT SELECT ON system_configuration TO service_role;
GRANT UPDATE ON system_configuration TO service_role;
