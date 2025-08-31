#!/bin/bash

# Script de despliegue para VPS con n8n/PostgreSQL existentes
# Ejecutar como: sudo ./deploy-vps.sh

set -e

echo "🚀 Iniciando despliegue VPS para proyecto Reservas..."

# Verificar Docker y Docker Compose
if ! command -v docker &> /dev/null; then
    echo "❌ Docker no está instalado"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose no está instalado"
    exit 1
fi

# Verificar que existe el archivo .env
if [ ! -f .env ]; then
    echo "❌ Archivo .env no encontrado"
    echo "💡 Copia .env.vps.example a .env y configúralo:"
    echo "   cp .env.vps.example .env"
    echo "   nano .env"
    exit 1
fi

# Verificar conectividad PostgreSQL
echo "🔍 Verificando conectividad PostgreSQL..."
source .env
if ! PGPASSWORD=$POSTGRES_PASSWORD psql -h $POSTGRES_HOST -p $POSTGRES_PORT -U postgres -d postgres -c "SELECT 1;" &> /dev/null; then
    echo "❌ No se puede conectar a PostgreSQL"
    echo "   Host: $POSTGRES_HOST:$POSTGRES_PORT"
    echo "   Verifica credenciales en .env"
    exit 1
fi
echo "✅ PostgreSQL conectado correctamente"

# Crear directorios necesarios
echo "📁 Creando directorios..."
mkdir -p volumes/storage
mkdir -p volumes/api

# Verificar si Kong config existe
if [ ! -f volumes/api/kong.yml ]; then
    echo "⚠️  Archivo kong.yml no encontrado, creando configuración básica..."
    cat > volumes/api/kong.yml << 'EOF'
_format_version: "3.0"
_transform: true

services:
  - name: auth-v1
    url: http://auth:9999/
    routes:
      - name: auth-v1-all
        strip_path: true
        paths:
          - "/auth/v1/"

  - name: rest-v1
    url: http://rest:3000/
    routes:
      - name: rest-v1-all
        strip_path: true
        paths:
          - "/rest/v1/"

  - name: realtime-v1
    url: http://realtime:4000/socket/
    routes:
      - name: realtime-v1-all
        strip_path: true
        paths:
          - "/realtime/v1/"

  - name: storage-v1
    url: http://storage:5000/
    routes:
      - name: storage-v1-all
        strip_path: true
        paths:
          - "/storage/v1/"

  - name: meta
    url: http://meta:8080/
    routes:
      - name: meta-all
        strip_path: true
        paths:
          - "/pg/"
EOF
fi

# Crear usuarios Supabase en PostgreSQL si no existen
echo "👤 Configurando usuarios Supabase en PostgreSQL..."
PGPASSWORD=$POSTGRES_PASSWORD psql -h $POSTGRES_HOST -p $POSTGRES_PORT -U postgres -d postgres << 'EOF'
-- Crear usuarios Supabase si no existen
DO $$
BEGIN
    -- anon role
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN NOINHERIT;
    END IF;
    
    -- authenticated role  
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN NOINHERIT;
    END IF;
    
    -- service_role
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
    END IF;
    
    -- authenticator user
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticator') THEN
        CREATE USER authenticator NOINHERIT;
        GRANT anon, authenticated, service_role TO authenticator;
    END IF;
    
    -- supabase_admin user
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_admin') THEN
        CREATE USER supabase_admin;
        GRANT ALL PRIVILEGES ON DATABASE postgres TO supabase_admin;
    END IF;
    
    -- supabase_auth_admin user
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
        CREATE USER supabase_auth_admin NOINHERIT CREATEROLE;
    END IF;
    
    -- supabase_storage_admin user
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_storage_admin') THEN
        CREATE USER supabase_storage_admin NOINHERIT;
    END IF;
    
    -- supabase_realtime_admin user
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_realtime_admin') THEN
        CREATE USER supabase_realtime_admin;
    END IF;
END
$$;

-- Establecer passwords (cambiar por los de tu .env)
ALTER USER authenticator PASSWORD 'your_postgres_password';
ALTER USER supabase_admin PASSWORD 'your_postgres_password';  
ALTER USER supabase_auth_admin PASSWORD 'your_postgres_password';
ALTER USER supabase_storage_admin PASSWORD 'your_postgres_password';
ALTER USER supabase_realtime_admin PASSWORD 'your_postgres_password';

-- Crear schemas necesarios
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS _realtime;
CREATE SCHEMA IF NOT EXISTS storage;

-- Permisos básicos
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON SCHEMA auth TO supabase_auth_admin;
GRANT ALL ON SCHEMA storage TO supabase_storage_admin;
GRANT ALL ON SCHEMA _realtime TO supabase_realtime_admin;

SELECT 'Usuarios Supabase configurados correctamente';
EOF

echo "✅ Usuarios Supabase configurados"

# Detener contenedores existentes si existen
echo "🛑 Deteniendo contenedores existentes..."
docker-compose -f docker-compose.vps.yml down --remove-orphans || true

# Levantar servicios
echo "🐳 Levantando servicios Docker..."
docker-compose -f docker-compose.vps.yml up -d

# Esperar a que los servicios estén listos
echo "⏳ Esperando servicios..."
sleep 30

# Verificar estado de servicios
echo "🔍 Verificando estado de servicios..."
docker-compose -f docker-compose.vps.yml ps

# Test de conectividad básica
echo "🧪 Probando conectividad..."

# Test Kong
if curl -s http://localhost:8001 > /dev/null; then
    echo "✅ Kong API Gateway: OK"
else
    echo "❌ Kong API Gateway: FAIL"
fi

# Test Studio
if curl -s http://localhost:3001 > /dev/null; then
    echo "✅ Supabase Studio: OK (http://localhost:3001)"
else
    echo "❌ Supabase Studio: FAIL"
fi

echo ""
echo "🎉 Despliegue completado!"
echo ""
echo "📋 Información importante:"
echo "   - Supabase Studio: http://tu-ip:3001"
echo "   - Kong Admin: http://tu-ip:8001"
echo "   - Tu n8n existente: sigue funcionando normalmente"
echo "   - PostgreSQL: usando tu instancia existente"
echo ""
echo "🔧 Configuración nginx recomendada:"
echo "   - Proxy para Studio: location /studio/ -> http://localhost:3001"
echo "   - Proxy para Kong: location /supabase/ -> http://localhost:8001" 
echo ""
echo "📖 Próximos pasos:"
echo "   1. Configurar nginx reverse proxy"
echo "   2. Aplicar schema SQL inicial"
echo "   3. Configurar credenciales Supabase en tu n8n"
echo "   4. Configurar webhook WhatsApp en tu n8n"
