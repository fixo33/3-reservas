# Sistema de Reservas - WhatsApp + n8n + Supabase

Sistema completo de gestión de reservas turísticas con integración WhatsApp, orquestación n8n y backend Supabase.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Docker & Docker Compose  
- PostgreSQL (via Supabase)
- WhatsApp Business API Account

### Setup

1. **Clone & Install**
```bash
git clone <repo-url>
cd 3-reservas
npm install
```

2. **Environment Setup**
```bash
cp .env.example .env
# Editar .env con tus credenciales
```

3. **Start Infrastructure**
```bash
# Supabase + n8n
docker-compose up -d

# API Development
npm run api:dev
```

4. **Apply Database Schema**
```bash
# Run migration
psql -h <supabase-host> -U postgres -d postgres -f scripts/migrations/001_initial_schema.sql

# Seed test data
psql -h <supabase-host> -U postgres -d postgres -f scripts/seeds/001_basic_data.sql
```

## 📁 Project Structure

```
3-reservas/
├── apps/                    # Applications
│   └── api/                # NestJS REST API
├── packages/               # Shared packages
│   └── shared-types/       # TypeScript type definitions
├── orchestrator/           # n8n workflows and scripts
│   ├── workflows/          # Exported n8n workflows
│   └── scripts/           # Import/export utilities
├── scripts/               # Database scripts
│   ├── migrations/        # Database migrations
│   └── seeds/            # Test data
├── docs/                  # Documentation
│   ├── stories/          # User stories
│   ├── architecture/     # Technical docs
│   └── prd/             # Product requirements
└── supabase-project/     # Supabase configuration
```

## � Development

### API Development
```bash
npm run api:dev      # Start API in development mode
npm run api:build    # Build API for production
```

### Types Development
```bash
npm run types:build  # Build shared types package
```

### Original Setup Guide

### 1. Preparar el entorno

```bash
# Clonar o acceder al proyecto
cd c:\Users\USER\Desktop\DEV\FREELANCE\workflows-n8n\3-reservas

# Copiar el archivo de variables de entorno
cp .env.example .env

# Editar .env con tus valores reales
notepad .env
```

### 2. Configurar variables críticas en .env

**OBLIGATORIO cambiar estos valores:**

```env
# Database - CAMBIAR
POSTGRES_PASSWORD=tu-password-super-seguro-aqui

# JWT - CAMBIAR - Generar nuevo token de 32+ caracteres
JWT_SECRET=tu-jwt-secreto-con-al-menos-32-caracteres-muy-largo

# n8n Auth - CAMBIAR
N8N_BASIC_AUTH_PASSWORD=tu-password-n8n-aqui
N8N_DB_PASSWORD=tu-password-db-n8n-aqui

# SMTP - CONFIGURAR si quieres emails
SMTP_HOST=smtp.gmail.com
SMTP_USER=tu-email@gmail.com
SMTP_PASS=tu-password-email

# WhatsApp - CONFIGURAR después
WHATSAPP_ACCESS_TOKEN=TU_TOKEN_WHATSAPP
WHATSAPP_PHONE_NUMBER_ID=TU_PHONE_ID
```

### 3. Levantar servicios

```bash
# Levantar todos los servicios
docker compose up -d

# Ver logs si hay problemas
docker compose logs -f
```

### 4. Verificar servicios

Después de 2-3 minutos, estos servicios estarán disponibles:

- **Supabase Studio**: http://localhost:3000
  - Usuario: `supabase`
  - Password: `this_password_is_insecure_and_should_be_updated`

- **n8n**: http://localhost:5678
  - Usuario: `admin` (del .env)
  - Password: `tu-password-n8n-aqui` (del .env)

- **Supabase API**: http://localhost:8000

### 5. Configurar credenciales en n8n

1. Ir a n8n → Credentials → Add Credential
2. Buscar "Supabase" o "PostgreSQL"
3. Configurar:
   - **Host**: `db`
   - **Database**: `postgres`
   - **User**: `postgres`
   - **Password**: El valor de `POSTGRES_PASSWORD` de tu .env
   - **Port**: `5432`
   - **SSL**: `require`

## 📋 Checklist de Verificación

### Base de datos:
- [ ] Conectar a Supabase Studio
- [ ] Ver tablas: customers, conversations, messages, webhook_events
- [ ] Verificar datos sample en activities

### n8n:
- [ ] Acceder a n8n interface
- [ ] Crear credencial Supabase exitosamente
- [ ] Test de conexión a DB funciona

### Red:
- [ ] Todos los containers en estado "running"
- [ ] No hay errores en logs de servicios críticos

## 🔧 Configuración WhatsApp Cloud API

### Después del setup inicial:

1. **Facebook Developer Account**:
   - Ir a https://developers.facebook.com
   - Crear App → Business → WhatsApp

2. **Configurar Webhook en Facebook**:
   - URL: `http://tu-dominio-publico.com:5678/webhook/whatsapp`
   - Para desarrollo local: usar ngrok o similar
   
3. **Obtener credenciales**:
   - Access Token
   - Phone Number ID
   - Webhook Verify Token

4. **Actualizar .env** con valores reales

## 🛠️ Comandos útiles

```bash
# Ver estado de servicios
docker compose ps

# Ver logs específico
docker compose logs supabase-db
docker compose logs n8n

# Reiniciar servicio específico
docker compose restart n8n

# Parar todo
docker compose down

# Limpiar y empezar de nuevo (CUIDADO: borra datos)
docker compose down -v
docker compose up -d
```

## 🚨 Troubleshooting

### Problema: n8n no conecta a Supabase
- Verificar que `db` container esté running
- Usar hostname `db` (no `localhost`) en credencial n8n
- Verificar password en .env

### Problema: Supabase Studio no carga
- Esperar 2-3 minutos después de `docker compose up`
- Verificar logs: `docker compose logs studio`

### Problema: Puertos ocupados
- Cambiar puertos en .env:
  ```env
  STUDIO_PORT=3001
  N8N_PORT=5679
  KONG_HTTP_PORT=8001
  ```

## 📚 Próximos pasos

1. **Completar Story 0.1**: Verificar todos los checkpoints
2. **Configurar WhatsApp**: Seguir guía oficial Facebook
3. **Implementar Story 1.1**: Crear primer workflow en n8n
4. **Testing**: Enviar mensaje test WhatsApp → n8n → DB

## 🔒 Seguridad

**IMPORTANTE para producción:**
- [ ] Cambiar todos los passwords por defecto
- [ ] Generar nuevos JWT secrets y API keys
- [ ] Configurar firewall y SSL/TLS
- [ ] Configurar backup de datos
- [ ] No exponer puertos DB en producción
