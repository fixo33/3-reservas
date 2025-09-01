# Connectivity Troubleshooting Checklist

Lista de verificación para diagnosticar problemas de conectividad en el sistema de reservas.

## 🔍 Quick Health Check

### 1. Supabase Database
```bash
# Test 1: Basic connection
psql -h <SUPABASE_HOST> -U postgres -d postgres -c "SELECT 1;"

# Test 2: Tables exist
psql -h <SUPABASE_HOST> -U postgres -d postgres -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public';"

# Test 3: Function works
psql -h <SUPABASE_HOST> -U postgres -d postgres -c "SELECT generate_ulid();"
```

**Expected Results:**
- ✅ Connection successful
- ✅ 7 tables listed (customers, providers, reservations, conversations, webhook_events, messages, payment_proofs)
- ✅ ULID function returns 32-character string

### 2. n8n Instance
```bash
# Test 1: n8n accessible
curl -I http://localhost:5678/

# Test 2: Health endpoint (if configured)
curl http://localhost:5678/webhook/health

# Test 3: Basic auth working
curl -u admin:password http://localhost:5678/rest/workflows
```

**Expected Results:**
- ✅ HTTP 200 or 401 (auth required)
- ✅ Health endpoint responds
- ✅ API accessible with credentials

### 3. n8n → Supabase Connection
```bash
# Test in n8n workflow or via API
curl -X POST http://localhost:5678/webhook/test-supabase \
  -H "Content-Type: application/json" \
  -d '{"test": true}'
```

**Expected Results:**
- ✅ Workflow executes successfully
- ✅ Test record inserted in Supabase
- ✅ No credential errors in n8n logs

### 4. WhatsApp Webhook
```bash
# Test 1: Webhook endpoint accessible
curl -I <N8N_WEBHOOK_URL>/webhook/whatsapp

# Test 2: WhatsApp verification
curl -X GET "<N8N_WEBHOOK_URL>/webhook/whatsapp?hub.mode=subscribe&hub.challenge=test&hub.verify_token=<TOKEN>"

# Test 3: Simulate WhatsApp message
curl -X POST <N8N_WEBHOOK_URL>/webhook/whatsapp \
  -H "Content-Type: application/json" \
  -d '{"object":"whatsapp_business_account","entry":[{"changes":[{"value":{"messages":[{"from":"test","text":{"body":"test"}}]}}]}]}'
```

**Expected Results:**
- ✅ Webhook URL responds
- ✅ Challenge verification returns challenge value
- ✅ Message payload processed without errors

### 5. NestJS API
```bash
# Test 1: API health
curl http://localhost:3005/health

# Test 2: Supabase connection via API
curl http://localhost:3005/test-supabase

# Test 3: Environment variables
curl http://localhost:3005/config
```

**Expected Results:**
- ✅ Health check passes
- ✅ Supabase test query succeeds
- ✅ Required env vars present

## 🚨 Common Issues & Solutions

### Issue 1: Supabase Connection Failed
**Symptoms:**
- Connection timeout
- Authentication failed
- SSL errors

**Solutions:**
```bash
# Check credentials
echo $SUPABASE_URL
echo $SUPABASE_SERVICE_ROLE_KEY

# Test with service role key
curl -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
     -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
     "$SUPABASE_URL/rest/v1/customers?select=count"

# Verify SSL/TLS
openssl s_client -connect <supabase-host>:443 -servername <supabase-host>
```

### Issue 2: n8n Webhook Not Receiving
**Symptoms:**
- WhatsApp messages not reaching n8n
- n8n webhook returns 404/500
- Timeout errors

**Solutions:**
```bash
# Check n8n logs
docker logs <n8n-container-id>

# Verify webhook URL is public
curl -I <PUBLIC_WEBHOOK_URL>

# Test local tunneling (ngrok)
ngrok http 5678
# Update webhook URL in WhatsApp dashboard
```

### Issue 3: Database Schema Issues
**Symptoms:**
- Tables missing
- Constraint violations
- Function not found errors

**Solutions:**
```bash
# Run schema verification
psql -f scripts/verify-schema.sql

# Re-apply migration if needed
psql -f scripts/migrations/001_initial_schema.sql

# Check for conflicts
psql -c "SELECT schemaname, tablename FROM pg_tables WHERE schemaname = 'public';"
```

### Issue 4: Environment Variables Missing
**Symptoms:**
- Undefined variables in logs
- Connection configuration errors
- API keys not found

**Solutions:**
```bash
# Check .env file exists and is loaded
cat .env | grep -v "^#" | grep -v "^$"

# Verify variables in running process
docker exec <container> env | grep SUPABASE
docker exec <container> env | grep WHATSAPP

# Reload environment
docker-compose down && docker-compose up -d
```

### Issue 5: WhatsApp API Rate Limits
**Symptoms:**
- HTTP 429 errors
- Message delivery failures
- API quota exceeded

**Solutions:**
```bash
# Check rate limit headers
curl -I -H "Authorization: Bearer $WHATSAPP_ACCESS_TOKEN" \
  "https://graph.facebook.com/v17.0/$WHATSAPP_PHONE_NUMBER_ID/messages"

# Implement exponential backoff in n8n
# Monitor usage in Facebook Developer Console
```

## 🔧 Diagnostic Scripts

### Full System Check
```bash
#!/bin/bash
echo "=== System Health Check ==="

# 1. Supabase
echo "Testing Supabase..."
psql -h $SUPABASE_HOST -U postgres -d postgres -c "SELECT 'Supabase OK' as status;" 2>/dev/null || echo "❌ Supabase FAILED"

# 2. n8n
echo "Testing n8n..."
curl -s -I http://localhost:5678/ | head -1 | grep -q "200\|401" && echo "✅ n8n OK" || echo "❌ n8n FAILED"

# 3. API  
echo "Testing API..."
curl -s http://localhost:3005/health | grep -q "ok" && echo "✅ API OK" || echo "❌ API FAILED"

# 4. Webhook
echo "Testing Webhook..."
curl -s -I $N8N_WEBHOOK_URL/webhook/whatsapp | head -1 | grep -q "200\|405" && echo "✅ Webhook OK" || echo "❌ Webhook FAILED"

echo "=== Check Complete ==="
```

### Environment Validation
```bash
#!/bin/bash
echo "=== Environment Validation ==="

required_vars=(
  "SUPABASE_URL"
  "SUPABASE_SERVICE_ROLE_KEY" 
  "WHATSAPP_ACCESS_TOKEN"
  "WHATSAPP_PHONE_NUMBER_ID"
  "N8N_WEBHOOK_URL"
)

for var in "${required_vars[@]}"; do
  if [ -z "${!var}" ]; then
    echo "❌ $var is not set"
  else
    echo "✅ $var is set"
  fi
done
```

## 📞 Support Contacts

- **Supabase Issues**: Check Supabase Dashboard status
- **WhatsApp API Issues**: Facebook Developer Support
- **n8n Issues**: n8n Community Forum
- **Application Issues**: Check logs in `./logs/` directory

## 📋 Emergency Reset

If all else fails, complete reset:

```bash
# 1. Stop all services
docker-compose down -v

# 2. Clean docker volumes  
docker volume prune -f

# 3. Reset database
psql -f scripts/reset-dev.sql

# 4. Re-apply schema
psql -f scripts/migrations/001_initial_schema.sql

# 5. Restart services
docker-compose up -d

# 6. Verify all connections
./scripts/health-check.sh
```
