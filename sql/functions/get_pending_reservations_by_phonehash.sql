-- Function: get_pending_reservations_by_phonehash
-- Description: Devuelve reservas con status = 'pending' para un phone_hash dado (limit configurable).
-- Usage (PostgREST/RPC): POST /rpc/get_pending_reservations_by_phonehash  with JSON {"p_phone_hash":"...","p_limit":5}

CREATE OR REPLACE FUNCTION get_pending_reservations_by_phonehash(
  p_phone_hash text,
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
  updated_at timestamptz
)
LANGUAGE sql
AS $$
  SELECT r.id, r.customer_id, r.provider_id, r.status, r.start_date, r.end_date,
         r.guest_count, r.total_amount_eur, r.pricing_breakdown, r.created_at, r.updated_at
  FROM reservations r
  JOIN customers c ON c.id = r.customer_id
  WHERE c.phone_hash_sha256 = p_phone_hash
    AND r.status = 'awaiting_payment'
  ORDER BY r.created_at DESC
  LIMIT p_limit;
$$;

-- Optional: grant execute to a specific role (do NOT grant to public/anon without RLS)
-- Example:
-- GRANT EXECUTE ON FUNCTION public.get_pending_reservations_by_phonehash(text, integer) TO "service_role";
