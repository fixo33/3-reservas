-- View: reservations_with_customer_hash
-- Description: Simplifica consultas REST uniendo reservations con customers.phone_hash_sha256
-- Uso: GET /rest/v1/reservations_with_customer_hash?phone_hash_sha256=eq.<HASH>&status=eq.pending

CREATE OR REPLACE VIEW public.reservations_with_customer_hash AS
SELECT r.*, c.phone_hash_sha256
FROM reservations r
JOIN customers c ON c.id = r.customer_id;

-- Opcional: crear índice materializado si necesitas performance extra (pero actualizará a demanda)
-- CREATE MATERIALIZED VIEW public.mv_reservations_with_customer_hash AS SELECT r.*, c.phone_hash_sha256 FROM reservations r JOIN customers c ON c.id = r.customer_id;
