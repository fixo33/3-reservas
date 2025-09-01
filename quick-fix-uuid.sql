-- ALTERNATIVA SIMPLE: Cambiar a UUID por ahora

-- Modificar tabla customers para usar UUID por defecto
ALTER TABLE customers ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;

-- Las demás tablas también
ALTER TABLE providers ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
ALTER TABLE reservations ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
ALTER TABLE conversations ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
ALTER TABLE messages ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
ALTER TABLE payment_proofs ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
