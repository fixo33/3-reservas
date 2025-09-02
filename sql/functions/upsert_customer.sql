-- Función para UPSERT de customers
-- Workflow: wf_inbound_router_v1
-- Nodo: 30_UpsertCustomer
-- Propósito: Crear o actualizar customer basado en phone_hash_sha256 único
-- 
-- Uso desde n8n:
-- URL: https://[proyecto].supabase.co/rest/v1/rpc/upsert_customer
-- Body: {
--   "phone_e164_param": "+593963307963",
--   "phone_hash_sha256_param": "49b613ae_13", 
--   "name_param": "Fabian Silva"
-- }

CREATE OR REPLACE FUNCTION upsert_customer(
  phone_e164_param text,
  phone_hash_sha256_param text,
  name_param text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
AS $$
DECLARE
  result_record customers%ROWTYPE;
BEGIN
  INSERT INTO customers (id, phone_e164, phone_hash_sha256, name)
  VALUES (
    'cust_' || extract(epoch from now())::bigint || '_' || substr(md5(random()::text), 1, 8),
    phone_e164_param, 
    phone_hash_sha256_param, 
    name_param
  )
  ON CONFLICT (phone_hash_sha256)
  DO UPDATE SET
    name = COALESCE(EXCLUDED.name, customers.name),
    updated_at = NOW()
  RETURNING * INTO result_record;
  
  RETURN row_to_json(result_record);
END;
$$;

-- Ejemplo de uso directo en SQL:
-- SELECT * FROM upsert_customer('+593963307963', '49b613ae_13', 'Fabian Silva');

-- Notas:
-- - Genera ID único con timestamp + hash aleatorio
-- - ON CONFLICT actualiza solo nombre si no es NULL
-- - Actualiza updated_at en conflictos
-- - Retorna el registro completo (creado o actualizado)
