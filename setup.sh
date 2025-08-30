#!/bin/bash

# Setup script for Reservas WhatsApp project
# This script helps configure the initial environment

set -e

echo "🚀 Setting up Reservas WhatsApp project..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if .env exists
if [ ! -f .env ]; then
    echo "📄 Creating .env file from .env.example..."
    cp .env.example .env
    echo "✅ .env file created. Please edit it with your values before continuing."
    echo ""
    echo "🔧 Critical values to change:"
    echo "  - POSTGRES_PASSWORD"
    echo "  - JWT_SECRET (32+ characters)"
    echo "  - N8N_BASIC_AUTH_PASSWORD"
    echo "  - N8N_DB_PASSWORD"
    echo ""
    echo "Press Enter after editing .env to continue..."
    read -r
fi

# Create necessary directories
echo "📁 Creating required directories..."
mkdir -p volumes/db/data
mkdir -p volumes/db/init
mkdir -p volumes/storage
mkdir -p volumes/n8n

# Set permissions
echo "🔐 Setting permissions..."
chmod -R 755 volumes/

# Pull Docker images
echo "🐳 Pulling Docker images..."
docker compose pull

# Start services
echo "🎯 Starting services..."
docker compose up -d

# Wait for services to be healthy
echo "⏳ Waiting for services to start (this may take 2-3 minutes)..."
sleep 30

# Check service status
echo "🔍 Checking service status..."
docker compose ps

echo ""
echo "✅ Setup complete!"
echo ""
echo "🌐 Services are available at:"
echo "  - Supabase Studio: http://localhost:3000"
echo "    User: supabase"
echo "    Pass: this_password_is_insecure_and_should_be_updated"
echo ""
echo "  - n8n: http://localhost:5678"
echo "    User: admin"
echo "    Pass: [check your .env N8N_BASIC_AUTH_PASSWORD]"
echo ""
echo "  - Supabase API: http://localhost:8000"
echo ""
echo "📋 Next steps:"
echo "  1. Access Supabase Studio and verify database schema"
echo "  2. Access n8n and configure Supabase credentials"
echo "  3. Configure WhatsApp Cloud API webhook"
echo "  4. Start implementing workflows!"
echo ""
echo "📖 For detailed instructions, see README.md"
