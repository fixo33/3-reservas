# Configurar Webhook en Evolution API para enviar a n8n

# Paso 1: Configurar el webhook
curl -X POST "https://tu-evolution-api-url.com/webhook/set/Reservas" \
  -H "Content-Type: application/json" \
  -H "apikey: TU_API_KEY_AQUI" \
  -d '{
    "enabled": true,
    "url": "https://n8n2.devaw.xyz/webhook-test/42ba15df-2930-4d15-bce0-6b06b81cfdec",
    "webhook_by_events": false,
    "webhook_base64": false,
    "events": [
      "MESSAGES_UPSERT",
      "MESSAGES_UPDATE", 
      "SEND_MESSAGE"
    ]
  }'

# Paso 2: Verificar que se configuró correctamente
curl -X GET "https://tu-evolution-api-url.com/webhook/find/Reservas" \
  -H "apikey: TU_API_KEY_AQUI"

# Respuesta esperada:
# {
#   "enabled": true,
#   "url": "https://n8n2.devaw.xyz/webhook-test/...",
#   "webhookByEvents": false,
#   "events": ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "SEND_MESSAGE"]
# }