-- Function: update_customer_name
-- Actualiza el nombre de un cliente por phone_hash o customer_id

CREATE OR REPLACE FUNCTION public.update_customer_name(
  phone_hash_sha256_param TEXT,
  new_name_param TEXT,
  customer_id_param TEXT DEFAULT NULL
)
RETURNS TABLE (
  success BOOLEAN,
  customer_id TEXT,
  updated_name TEXT,
  previous_name TEXT,
  update_timestamp TIMESTAMPTZ,
  error_message TEXT
) AS $$
DECLARE
  v_customer_id TEXT;
  v_previous_name TEXT;
  v_new_name_sanitized TEXT;
BEGIN
  -- Validar entrada
  IF phone_hash_sha256_param IS NULL OR phone_hash_sha256_param = '' THEN
    RETURN QUERY SELECT
      FALSE,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TIMESTAMPTZ,
      'phone_hash_sha256_param is required'::TEXT;
    RETURN;
  END IF;
  
  IF new_name_param IS NULL OR TRIM(new_name_param) = '' THEN
    RETURN QUERY SELECT
      FALSE,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TIMESTAMPTZ,
      'new_name_param cannot be empty'::TEXT;
    RETURN;
  END IF;
  
  -- Sanitizar nombre
  v_new_name_sanitized := TRIM(new_name_param);
  IF LENGTH(v_new_name_sanitized) > 100 THEN
    v_new_name_sanitized := SUBSTRING(v_new_name_sanitized, 1, 100);
  END IF;
  
  -- Buscar customer
  IF customer_id_param IS NOT NULL THEN
    SELECT id, name INTO v_customer_id, v_previous_name
    FROM public.customers
    WHERE id = customer_id_param
    LIMIT 1;
  ELSE
    SELECT id, name INTO v_customer_id, v_previous_name
    FROM public.customers
    WHERE phone_hash_sha256 = phone_hash_sha256_param
    LIMIT 1;
  END IF;
  
  -- Si no existe
  IF v_customer_id IS NULL THEN
    RETURN QUERY SELECT
      FALSE,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TIMESTAMPTZ,
      'Customer not found'::TEXT;
    RETURN;
  END IF;
  
  -- Si es igual, no actualizar
  IF COALESCE(LOWER(v_previous_name), '') = LOWER(v_new_name_sanitized) THEN
    RETURN QUERY SELECT
      TRUE,
      v_customer_id::TEXT,
      v_new_name_sanitized::TEXT,
      v_previous_name::TEXT,
      NOW()::TIMESTAMPTZ,
      'name_unchanged'::TEXT;
    RETURN;
  END IF;
  
  -- Actualizar
  UPDATE public.customers
  SET name = v_new_name_sanitized,
      updated_at = NOW()
  WHERE id = v_customer_id;
  
  -- Retornar resultado
  RETURN QUERY SELECT
    TRUE,
    v_customer_id::TEXT,
    v_new_name_sanitized::TEXT,
    v_previous_name::TEXT,
    NOW()::TIMESTAMPTZ,
    NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Dar permisos
GRANT EXECUTE ON FUNCTION public.update_customer_name TO authenticated, anon;