#!/bin/bash

# Script de Despliegue de Supabase para VPS - Proyecto Reservas
# Este script configura automáticamente Supabase para el sistema de reservas

set -e

echo "🚀 Iniciando despliegue de Supabase para Sistema de Reservas..."

# Verificar que Docker está instalado
if ! command -v docker &> /dev/null; then
    echo "❌ Docker no está instalado. Instálalo primero."
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose no está instalado. Instálalo primero."
    exit 1
fi

# Crear directorio de configuración si no existe
mkdir -p supabase-project
cd supabase-project

# Verificar si existe .env
if [ ! -f .env ]; then
    if [ -f .env.example ]; then
        echo "📝 Copiando .env.example a .env..."
        cp .env.example .env
        echo "⚠️  IMPORTANTE: Edita el archivo .env con tus configuraciones antes de continuar."
        echo "📖 Consulta .env.production.template para la configuración recomendada."
        read -p "¿Has configurado el archivo .env? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            echo "❌ Configura .env primero y vuelve a ejecutar el script."
            exit 1
        fi
    else
        echo "❌ No se encontró .env.example. Asegúrate de estar en el directorio correcto."
        exit 1
    fi
fi

# Verificar configuraciones críticas
echo "🔍 Verificando configuraciones críticas..."

# Verificar que no se usen valores por defecto inseguros
if grep -q "your-super-secret" .env; then
    echo "❌ Aún tienes valores por defecto en .env. Cambia todas las variables marcadas como inseguras."
    exit 1
fi

# Crear directorios necesarios
echo "📁 Creando estructura de directorios..."
mkdir -p volumes/{db,storage,functions,api,logs,pooler}
mkdir -p volumes/db/data

# Configurar permisos
echo "🔐 Configurando permisos..."
sudo chown -R $USER:$USER volumes/
chmod -R 755 volumes/

# Configurar firewall para puertos necesarios
echo "🔥 Configurando firewall..."
sudo ufw allow 8000/tcp comment "Supabase Kong HTTP"
sudo ufw allow 8443/tcp comment "Supabase Kong HTTPS"  
sudo ufw allow 3000/tcp comment "Supabase Studio"
sudo ufw allow 5432/tcp comment "PostgreSQL"
sudo ufw allow 6543/tcp comment "Supavisor Pool"

# Verificar espacio en disco
echo "💾 Verificando espacio en disco..."
AVAILABLE_SPACE=$(df -BG . | tail -1 | awk '{print $4}' | sed 's/G//')
if [ "$AVAILABLE_SPACE" -lt 10 ]; then
    echo "⚠️  Advertencia: Menos de 10GB disponibles. Supabase necesita espacio para la DB."
fi

# Verificar memoria RAM
echo "🧠 Verificando memoria RAM..."
TOTAL_RAM=$(free -g | grep "Mem:" | awk '{print $2}')
if [ "$TOTAL_RAM" -lt 2 ]; then
    echo "⚠️  Advertencia: Menos de 2GB RAM. Considera ajustar los pools de conexiones."
fi

# Iniciar servicios
echo "🚀 Iniciando servicios de Supabase..."
docker-compose up -d

# Esperar a que los servicios estén listos
echo "⏳ Esperando a que los servicios estén listos..."
sleep 30

# Verificar servicios
echo "🏥 Verificando estado de servicios..."
if docker-compose ps | grep -q "Up"; then
    echo "✅ Servicios de Supabase iniciados correctamente"
else
    echo "❌ Algunos servicios fallaron al iniciar"
    docker-compose logs
    exit 1
fi

# Mostrar información de acceso
echo ""
echo "🎉 ¡Supabase desplegado exitosamente!"
echo ""
echo "📊 URLs de Acceso:"
echo "   🎛️  Supabase Studio: http://$(hostname -I | awk '{print $1}'):3000"
echo "   🔌 API REST: http://$(hostname -I | awk '{print $1}'):8000"
echo "   🗄️  PostgreSQL: $(hostname -I | awk '{print $1}'):5432"
echo "   🔄 Connection Pool: $(hostname -I | awk '{print $1}'):6543"
echo ""
echo "🔑 Credenciales:"
echo "   📺 Studio Username: $(grep DASHBOARD_USERNAME .env | cut -d'=' -f2)"
echo "   🔒 Studio Password: $(grep DASHBOARD_PASSWORD .env | cut -d'=' -f2)"
echo ""
echo "📋 Próximos pasos:"
echo "   1. Configura tu dominio/proxy reverso para HTTPS"
echo "   2. Actualiza las URLs en .env con tu dominio"
echo "   3. Ejecuta las migraciones de la base de datos del proyecto"
echo "   4. Configura los esquemas específicos para reservas"
echo ""
echo "🛠️  Comandos útiles:"
echo "   Ver logs: docker-compose logs -f"
echo "   Reiniciar: docker-compose restart"  
echo "   Parar: docker-compose down"
echo "   Backup DB: docker-compose exec db pg_dump -U postgres > backup.sql"
echo ""
echo "⚠️  Importante: Configura HTTPS antes de usar en producción!"
