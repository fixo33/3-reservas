/**
 * Script de prueba para normalize-phone-function.js con payload de Chatwoot
 */

// Simular el entorno de n8n
const $input = {
  all: () => [{
    json: {
      body: {
        "account": {
          "id": 2,
          "name": "DevawSoftware"
        },
        "additional_attributes": {},
        "content_attributes": {},
        "content_type": "text",
        "content": "l",
        "conversation": {
          "additional_attributes": {},
          "can_reply": true,
          "channel": "Channel::Whatsapp",
          "contact_inbox": {
            "id": 1,
            "contact_id": 1,
            "inbox_id": 1,
            "source_id": "593963307963",
            "created_at": "2025-09-15T16:05:11.431Z",
            "updated_at": "2025-09-15T16:05:11.431Z",
            "hmac_verified": false,
            "pubsub_token": "1c6whvRjFHrs8f14tk9k9Daj"
          },
          "id": 1,
          "inbox_id": 1,
          "status": "open",
          "labels": [
            "humano"
          ]
        },
        "created_at": "2025-09-15T20:33:41.069Z",
        "id": 13,
        "inbox": {
          "id": 1,
          "name": "DevAW"
        },
        "message_type": "incoming",
        "private": false,
        "sender": {
          "account": {
            "id": 2,
            "name": "DevawSoftware"
          },
          "additional_attributes": {},
          "avatar": "",
          "custom_attributes": {
            "bot": false
          },
          "email": null,
          "id": 1,
          "identifier": null,
          "name": "Fabian Silva",
          "phone_number": "+593963307963",
          "thumbnail": "",
          "blocked": false
        },
        "source_id": "wamid.HBgMNTkzOTYzMzA3OTYzFQIAEhgWM0VCMDJFMUI2M0NERDE1MzM0MzYxRAA=",
        "event": "message_created"
      }
    }
  }]
};

// Cargar y ejecutar la función
const fs = require('fs');
const normalizePhoneCode = fs.readFileSync('./normalize-phone-function.js', 'utf8');

// Ejecutar el código en un contexto controlado
try {
  const result = eval(`(function() {
    ${normalizePhoneCode}
  })()`);
  
  console.log('=== RESULTADO DE LA FUNCIÓN ===');
  console.log(JSON.stringify(result, null, 2));
  
  console.log('\n=== VALIDACIONES ===');
  console.log('✓ Teléfono normalizado:', result.phoneE164);
  console.log('✓ Hash generado:', result.phoneHashSha256);
  console.log('✓ Nombre del cliente:', result.customerName);
  console.log('✓ Contenido del mensaje:', result.messageContent);
  console.log('✓ Tipo de webhook:', result.webhookType);
  console.log('✓ Skip processing:', result.skipProcessing);
  console.log('✓ Conversation ID:', result.chatwootData?.conversationId);
  console.log('✓ Inbox ID:', result.chatwootData?.inboxId);
  
} catch (error) {
  console.error('❌ Error al ejecutar la función:', error.message);
  console.error(error.stack);
}
