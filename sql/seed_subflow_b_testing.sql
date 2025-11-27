-- Seed data for Sub-Workflow B Testing (Pre-event Reminders)
-- Archivo: sql/seed_subflow_b_testing.sql
-- Propósito: Crear datos de prueba para testing del sub-workflow B
-- Instrucciones: Ejecutar en Supabase SQL Editor

-- ============================================================================
-- CLEANUP: Limpiar datos de prueba anteriores (opcional)
-- ============================================================================

-- DELETE FROM reservation_logs WHERE reservation_id LIKE 'test-subflow-b-%';
-- DELETE FROM reservations WHERE id LIKE 'test-subflow-b-%';
-- DELETE FROM customers WHERE id LIKE 'test-customer-subflow-b-%';


-- ============================================================================
-- TEST 1: Recordatorio 72h
-- ============================================================================

-- Crear cliente de prueba para 72h
INSERT INTO customers (id, name, email, phone, created_at)
VALUES (
  'test-customer-subflow-b-72h',
  'Cliente Test 72h',
  'test72h@example.com',
  '+34612345678',
  now()
) ON CONFLICT (id) DO NOTHING;

-- Crear reserva confirmada con evento en ~72h
INSERT INTO reservations (
  id,
  status,
  customer_id,
  event_at,
  activity,
  location,
  provider_phone,
  checklist,
  reminder_tags,
  last_reminder_sent,
  created_at
) VALUES (
  'test-subflow-b-72h-v1',
  'confirmed',
  'test-customer-subflow-b-72h',
  now() + interval '72 hours' + interval '10 minutes', -- Dentro de ventana ±30min
  'Actividad de Test 72h',
  'Madrid, España',
  '+34611111111',
  '• Traer documento de identidad\n• Llegar 15 minutos antes\n• Traer ropa cómoda',
  '[]'::text[],
  NULL,
  now()
) ON CONFLICT (id) DO NOTHING;

-- Verificación Test 1
-- SELECT id, status, event_at, reminder_tags, last_reminder_sent FROM reservations WHERE id = 'test-subflow-b-72h-v1';


-- ============================================================================
-- TEST 2: Recordatorio 24h
-- ============================================================================

-- Crear cliente de prueba para 24h
INSERT INTO customers (id, name, email, phone, created_at)
VALUES (
  'test-customer-subflow-b-24h',
  'Cliente Test 24h',
  'test24h@example.com',
  '+34612345679',
  now()
) ON CONFLICT (id) DO NOTHING;

-- Crear reserva confirmada con evento en ~24h
INSERT INTO reservations (
  id,
  status,
  customer_id,
  event_at,
  activity,
  location,
  provider_phone,
  checklist,
  reminder_tags,
  last_reminder_sent,
  created_at
) VALUES (
  'test-subflow-b-24h-v1',
  'confirmed',
  'test-customer-subflow-b-24h',
  now() + interval '24 hours' + interval '5 minutes', -- Dentro de ventana ±30min
  'Actividad de Test 24h',
  'Barcelona, España',
  '+34622222222',
  '• Confirmar asistencia\n• Revisar la ubicación\n• Preparar el equipo',
  '[]'::text[],
  NULL,
  now()
) ON CONFLICT (id) DO NOTHING;

-- Verificación Test 2
-- SELECT id, status, event_at, reminder_tags FROM reservations WHERE id = 'test-subflow-b-24h-v1';


-- ============================================================================
-- TEST 3: Recordatorio 2h
-- ============================================================================

-- Crear cliente de prueba para 2h
INSERT INTO customers (id, name, email, phone, created_at)
VALUES (
  'test-customer-subflow-b-2h',
  'Cliente Test 2h',
  'test2h@example.com',
  '+34612345680',
  now()
) ON CONFLICT (id) DO NOTHING;

-- Crear reserva confirmada con evento en ~2h
INSERT INTO reservations (
  id,
  status,
  customer_id,
  event_at,
  activity,
  location,
  provider_phone,
  checklist,
  reminder_tags,
  last_reminder_sent,
  created_at
) VALUES (
  'test-subflow-b-2h-v1',
  'confirmed',
  'test-customer-subflow-b-2h',
  now() + interval '2 hours' + interval '15 minutes', -- Dentro de ventana ±30min
  'Actividad de Test 2h',
  'Valencia, España',
  '+34633333333',
  '• Salir ya\n• Llevar entrada\n• Traer carnet',
  '[]'::text[],
  NULL,
  now()
) ON CONFLICT (id) DO NOTHING;

-- Verificación Test 3
-- SELECT id, status, event_at, reminder_tags FROM reservations WHERE id = 'test-subflow-b-2h-v1';


-- ============================================================================
-- TEST 4: Idempotencia - Reserva que ya tiene 'r72' tag
-- ============================================================================

-- Crear cliente para test de idempotencia
INSERT INTO customers (id, name, email, phone, created_at)
VALUES (
  'test-customer-subflow-b-idem',
  'Cliente Test Idempotencia',
  'testidem@example.com',
  '+34612345681',
  now()
) ON CONFLICT (id) DO NOTHING;

-- Crear reserva con tag 'r72' ya presente
INSERT INTO reservations (
  id,
  status,
  customer_id,
  event_at,
  activity,
  location,
  provider_phone,
  checklist,
  reminder_tags,
  last_reminder_sent,
  created_at
) VALUES (
  'test-subflow-b-idem-72h',
  'confirmed',
  'test-customer-subflow-b-idem',
  now() + interval '72 hours',
  'Test Idempotencia 72h',
  'Sevilla, España',
  '+34644444444',
  '• Ya se envió recordatorio',
  ARRAY['r72']::text[],
  now() - interval '1 hour',
  now()
) ON CONFLICT (id) DO NOTHING;

-- Verificación Test 4
-- SELECT id, reminder_tags, last_reminder_sent FROM reservations WHERE id = 'test-subflow-b-idem-72h';
-- Este recordatorio NO debe ser enviado nuevamente


-- ============================================================================
-- TEST 5: Múltiples Recordatorios en Cascada (24h + 2h)
-- ============================================================================

-- Crear cliente para cascada
INSERT INTO customers (id, name, email, phone, created_at)
VALUES (
  'test-customer-subflow-b-cascade',
  'Cliente Test Cascada',
  'testcascade@example.com',
  '+34612345682',
  now()
) ON CONFLICT (id) DO NOTHING;

-- Crear reserva que está en ventana 24h Y 2h simultáneamente
-- (evento en ~26h caería en ambas ventanas en ejecuciones futuras)
INSERT INTO reservations (
  id,
  status,
  customer_id,
  event_at,
  activity,
  location,
  provider_phone,
  checklist,
  reminder_tags,
  last_reminder_sent,
  created_at
) VALUES (
  'test-subflow-b-cascade-multi',
  'confirmed',
  'test-customer-subflow-b-cascade',
  now() + interval '26 hours', -- Entre 24h y 48h
  'Test Cascada Multi-recordatorio',
  'Bilbao, España',
  '+34655555555',
  '• Múltiples recordatorios esperados\n• En orden: 24h, luego 2h',
  '[]'::text[],
  NULL,
  now()
) ON CONFLICT (id) DO NOTHING;

-- Verificación Test 5
-- SELECT id, event_at, reminder_tags FROM reservations WHERE id = 'test-subflow-b-cascade-multi';


-- ============================================================================
-- TEST 6: Reserva Fuera de Ventanas (Sin Recordatorio)
-- ============================================================================

-- Crear cliente para "no match"
INSERT INTO customers (id, name, email, phone, created_at)
VALUES (
  'test-customer-subflow-b-nomatch',
  'Cliente Test Sin Recordatorio',
  'testnomatch@example.com',
  '+34612345683',
  now()
) ON CONFLICT (id) DO NOTHING;

-- Crear reserva FUERA de cualquier ventana (evento en 5 días)
INSERT INTO reservations (
  id,
  status,
  customer_id,
  event_at,
  activity,
  location,
  provider_phone,
  checklist,
  reminder_tags,
  last_reminder_sent,
  created_at
) VALUES (
  'test-subflow-b-nomatch',
  'confirmed',
  'test-customer-subflow-b-nomatch',
  now() + interval '5 days', -- Fuera de todas las ventanas (72h, 24h, 2h)
  'Test Sin Recordatorio',
  'Málaga, España',
  '+34666666666',
  '• No se debe enviar recordatorio',
  '[]'::text[],
  NULL,
  now()
) ON CONFLICT (id) DO NOTHING;

-- Verificación Test 6
-- SELECT id, event_at, reminder_tags FROM reservations WHERE id = 'test-subflow-b-nomatch';
-- Este NO debe generar logs de recordatorio


-- ============================================================================
-- VERIFICACIÓN GLOBAL
-- ============================================================================

-- Ver todas las reservas de prueba
SELECT
  id,
  status,
  customer_id,
  event_at,
  activity,
  reminder_tags,
  created_at,
  (event_at - now()) AS time_until_event
FROM reservations
WHERE id LIKE 'test-subflow-b-%'
ORDER BY event_at;

-- Verificar clientes creados
SELECT
  id,
  name,
  phone,
  created_at
FROM customers
WHERE id LIKE 'test-customer-subflow-b-%'
ORDER BY created_at DESC;

-- Ver logs de recordatorios (después de ejecutar el workflow)
-- SELECT
--   reservation_id,
--   type,
--   created_at,
--   payload,
--   result
-- FROM reservation_logs
-- WHERE reservation_id LIKE 'test-subflow-b-%'
-- ORDER BY created_at DESC;


-- ============================================================================
-- NOTAS
-- ============================================================================

-- 1. Los tiempos son aproximados. En producción, el workflow ejecuta cada 15 minutos.
--    Las ventanas son: ±30 minutos del objetivo (72h, 24h, 2h)

-- 2. Después de ejecutar el workflow:
--    - reminder_tags debe contener 'r72', 'r24', o 'r2' según el recordatorio
--    - Se debe crear un log en reservation_logs con type='reminder_Xh_sent'

-- 3. Para limpiar datos de prueba:
--    DELETE FROM reservation_logs WHERE reservation_id LIKE 'test-subflow-b-%';
--    DELETE FROM reservations WHERE id LIKE 'test-subflow-b-%';
--    DELETE FROM customers WHERE id LIKE 'test-customer-subflow-b-%';

-- 4. Verificar credenciales y configuración:
--    - Evolution API instance "Reservas" debe estar activa
--    - Supabase credentials deben estar configuradas en n8n
--    - Variables de entorno: SUPABASE_URL, SUPABASE_ANON_KEY
