-- Function: get_reservations_by_phonehash_and_amount
-- Description: Devuelve reservas pending para un phone_hash y opcionalmente filtra por amount con tolerancia porcentual.
-- Returns a simple match_score to help selecting the best candidate.
-- Usage (PostgREST/RPC): POST /rpc/get_reservations_by_phonehash_and_amount with JSON {"p_phone_hash":"...","p_amount":100.0,"p_pct_tolerance":0.2,"p_limit":5}

CREATE OR REPLACE FUNCTION public.get_reservations_by_phonehash_and_amount(
  p_phone_hash text,
  p_amount numeric DEFAULT NULL,
  p_pct_tolerance numeric DEFAULT 0.2, -- 20%
  p_limit integer DEFAULT 5
)
RETURNS TABLE (
  id text,
  customer_id text,
  provider_id text,
  status text,
  start_date date,
  end_date date,
  guest_count integer,
  total_amount_eur numeric,
  pricing_breakdown jsonb,
  created_at timestamptz,
  updated_at timestamptz,
  match_score numeric
)
LANGUAGE sql
AS $$
  SELECT r.id, r.customer_id, r.provider_id, r.status, r.start_date, r.end_date,
         r.guest_count, r.total_amount_eur, r.pricing_breakdown, r.created_at, r.updated_at,
    CASE
      WHEN p_amount IS NULL THEN 0
      WHEN r.total_amount_eur IS NULL THEN 0
      ELSE 1 - (abs(r.total_amount_eur - p_amount) / nullif(p_amount,0))
    END as match_score
  FROM reservations r
  JOIN customers c ON c.id = r.customer_id
  WHERE c.phone_hash_sha256 = p_phone_hash
    AND r.status = 'pending'
    AND (p_amount IS NULL OR (abs(r.total_amount_eur - p_amount) <= (p_amount * p_pct_tolerance)))
  ORDER BY match_score DESC, r.created_at DESC
  LIMIT p_limit;
$$;

-- Optional GRANT example:
-- GRANT EXECUTE ON FUNCTION public.get_reservations_by_phonehash_and_amount(text, numeric, numeric, integer) TO "service_role";
