@echo off
REM Setup script for Reservas WhatsApp project (Windows)
REM This script helps configure the initial environment

echo 🚀 Setting up Reservas WhatsApp project...

REM Check if Docker is running
docker info >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Docker is not running. Please start Docker and try again.
    pause
    exit /b 1
)

REM Check if .env exists
if not exist .env (
    echo 📄 Creating .env file from .env.example...
    copy .env.example .env
    echo ✅ .env file created. Please edit it with your values before continuing.
    echo.
    echo 🔧 Critical values to change:
    echo   - POSTGRES_PASSWORD
    echo   - JWT_SECRET (32+ characters)
    echo   - N8N_BASIC_AUTH_PASSWORD
    echo   - N8N_DB_PASSWORD
    echo.
    echo Press Enter after editing .env to continue...
    pause >nul
)

REM Create necessary directories
echo 📁 Creating required directories...
if not exist volumes\db\data mkdir volumes\db\data
if not exist volumes\db\init mkdir volumes\db\init
if not exist volumes\storage mkdir volumes\storage
if not exist volumes\n8n mkdir volumes\n8n

REM Pull Docker images
echo 🐳 Pulling Docker images...
docker compose pull

REM Start services
echo 🎯 Starting services...
docker compose up -d

REM Wait for services to be healthy
echo ⏳ Waiting for services to start (this may take 2-3 minutes)...
timeout /t 30 /nobreak >nul

REM Check service status
echo 🔍 Checking service status...
docker compose ps

echo.
echo ✅ Setup complete!
echo.
echo 🌐 Services are available at:
echo   - Supabase Studio: http://localhost:3000
echo     User: supabase
echo     Pass: this_password_is_insecure_and_should_be_updated
echo.
echo   - n8n: http://localhost:5678
echo     User: admin
echo     Pass: [check your .env N8N_BASIC_AUTH_PASSWORD]
echo.
echo   - Supabase API: http://localhost:8000
echo.
echo 📋 Next steps:
echo   1. Access Supabase Studio and verify database schema
echo   2. Access n8n and configure Supabase credentials
echo   3. Configure WhatsApp Cloud API webhook
echo   4. Start implementing workflows!
echo.
echo 📖 For detailed instructions, see README.md
pause
