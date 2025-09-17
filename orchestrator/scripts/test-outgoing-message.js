/**
 * Script de prueba para mensaje outgoing (del bot/agente)
 */

// Simular el entorno de n8n con mensaje outgoing
const $input = {
  all: () => [{
    json: {
      body: {
        "account": {
          "id": 2,
          "name": "DevawSoftware"
        },
        "content": "Hola, ¿en qué puedo ayudarte?",
        "content_type": "text",
        "conversation": {
          "id": 1,
          "status": "open"
        },
        "id": 14,
        "inbox": {
          "id": 1,
          "name": "DevAW"
        },
        "message_type": "outgoing",
        "sender": {
          "id": 2,
          "name": "Bot Assistant",
          "type": "user"
        },
        "event": "message_created"
      }
    }
  }]
};

// Cargar y ejecutar la función
const fs = require('fs');
const normalizePhoneCode = fs.readFileSync('./normalize-phone-function.js', 'utf8');

try {
  const result = eval(`(function() {
    ${normalizePhoneCode}
  })()`);
  
  console.log('=== RESULTADO MENSAJE OUTGOING ===');
  console.log('✓ Tipo de webhook:', result.webhookType);
  console.log('✓ Skip processing:', result.skipProcessing);
  console.log('✓ Teléfono procesado:', result.phoneE164 || 'N/A');
  console.log('✓ Correlation ID:', result.correlationId);
  
  if (result.skipProcessing) {
    console.log('✅ CORRECTO: Mensaje outgoing filtrado exitosamente');
  } else {
    console.log('❌ ERROR: Mensaje outgoing no fue filtrado');
  }
  
} catch (error) {
  console.error('❌ Error:', error.message);
}
