-- =============================================================================
-- ASSIGN ADMIN ROLES TO EXISTING USERS
-- =============================================================================
-- Este script asigna roles de administrador a usuarios existentes.
-- Ejecutar en el SQL Editor de Supabase Dashboard.
--
-- Propósito: Solucionar el error "Access denied: Invalid role assignment"
-- Fecha: 2025-10-06
-- =============================================================================

-- Actualizar usuario admin principal con rol de administrador
UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  COALESCE(raw_user_meta_data, '{}'), 
  '{role}', 
  '"admin"'
)
WHERE email = 'admin@reservas.com';

-- Actualizar usuario owner con rol de administrador
UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  COALESCE(raw_user_meta_data, '{}'), 
  '{role}', 
  '"admin"'
)
WHERE email = 'owner@reservas.com';

-- Actualizar usuario de desarrollo con rol de administrador
UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  COALESCE(raw_user_meta_data, '{}'), 
  '{role}', 
  '"admin"'
)
WHERE email = 'devawsofware@gmail.com';

-- Verificar que los roles se asignaron correctamente
SELECT 
  id,
  email,
  raw_user_meta_data->>'role' as assigned_role,
  raw_user_meta_data,
  created_at,
  updated_at
FROM auth.users 
WHERE email IN ('admin@reservas.com', 'owner@reservas.com', 'devawsofware@gmail.com')
ORDER BY email;

-- =============================================================================
-- INSTRUCCIONES DE USO:
-- =============================================================================
-- 1. Accede al SQL Editor en tu Dashboard de Supabase (https://supabase.devaw.xyz)
-- 2. Copia y pega este script completo
-- 3. Ejecuta el script
-- 4. Verifica que la consulta SELECT muestre assigned_role = 'admin'
-- 5. Intenta hacer login nuevamente en la aplicación
-- =============================================================================

-- =============================================================================
-- SCRIPT ALTERNATIVO: Crear usuario admin desde cero (si no existe)
-- =============================================================================
-- Descomenta las líneas siguientes si necesitas crear un usuario admin nuevo:

/*
-- Eliminar usuario anterior si existe (opcional)
-- DELETE FROM auth.users WHERE email = 'admin@reservas.com';

-- Crear nuevo usuario con rol admin
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  recovery_sent_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_sent_at
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'admin@reservas.com',
  crypt('password123', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{"provider":"email","providers":["email"]}',
  '{"role":"admin","first_name":"Admin","last_name":"User"}',
  NOW(),
  NOW(),
  NOW()
);
*/