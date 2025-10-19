// Code Node para filtrar mensajes en n8n
// Solo procesar mensajes de proveedores, no todos los mensajes

const webhookData = $json.body; // El payload está en .body
const message = webhookData.data;
const fromPhone = message.key.remoteJid.replace('@s.whatsapp.net', '');

// Verificar si es un proveedor en base de datos
// (esto evita procesar mensajes de clientes normales)
const isProviderMessage = !message.key.fromMe; // No es del sistema

// Verificar si es respuesta citada de proveedor
// ESTRUCTURA CORREGIDA: contextInfo está al nivel del data, no dentro de extendedTextMessage
const isQuotedReply = message.contextInfo?.quotedMessage;

// Solo procesar si es mensaje de proveedor Y tiene contexto relevante
if (isProviderMessage && (isQuotedReply || needsProviderCheck(message.message.conversation))) {
  return {
    processMessage: true,
    messageType: isQuotedReply ? 'quoted_reply' : 'independent',
    providerPhone: fromPhone,
    
    // Datos del mensaje actual
    currentMessage: message.message.conversation,
    
    // Datos del mensaje citado (si existe)
    quotedMessage: isQuotedReply ? message.contextInfo.quotedMessage.conversation : null,
    
    // Contexto completo
    messageContent: message.message,
    fullContext: message,
    
    // Datos adicionales útiles
    messageTimestamp: message.messageTimestamp,
    messageId: message.key.id,
    chatwootData: {
      messageId: message.chatwootMessageId,
      conversationId: message.chatwootConversationId,
      inboxId: message.chatwootInboxId
    }
  };
} else {
  // Mensaje normal, que Chatwoot lo maneje
  return {
    processMessage: false,
    reason: 'Not a provider message requiring automation'
  };
}

function needsProviderCheck(text) {
  // Lógica para determinar si un mensaje independiente necesita procesamiento
  const providerKeywords = ['precio', 'disponibilidad', 'cancelar', 'cambiar', 'confirmar'];
  return providerKeywords.some(keyword => text?.toLowerCase().includes(keyword));
}