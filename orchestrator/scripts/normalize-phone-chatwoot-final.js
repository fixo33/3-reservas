/**
 * Función de normalización de teléfonos para n8n - Chatwoot Webhook
 * Nodo: 20_normalize_phone
 * Workflow: wf_inbound_router_v1
 * 
 * Propósito:
 * - Extrae datos del webhook Chatwoot
 * - Filtra solo mensajes incoming (no outgoing)
 * - Normaliza número de teléfono a formato E.164
 * - Genera hash determinista para privacidad
 * - Crea correlation ID para trazabilidad
 * 
 * CHANGELOG: 
 * - Migrado de WhatsApp Cloud API a Chatwoot webhook
 * - Añadido filtrado de mensajes outgoing vs incoming
 * - Incluidos datos específicos de Chatwoot (conversationId, inboxId, etc.)
 */

// Phone normalization and hash generation (n8n compatible)

// Extract phone from Chatwoot payload
const payload = $input.all()[0].json;
let phone = '';
let contact = null;
let message = null;
let webhookType = 'unknown';

console.log('DEBUG - Chatwoot Payload structure:', JSON.stringify(payload, null, 2));

// Extract from Chatwoot webhook structure
const chatwootData = payload.body || payload; // Handle both wrapped and direct payload

// STEP 1: Detect if this is an incoming message (from customer)
if (chatwootData.message_type === 'incoming' && chatwootData.event === 'message_created') {
  webhookType = 'incoming_message';
  
  // Extract sender info (customer)
  contact = chatwootData.sender;
  phone = contact?.phone_number || '';
  
  // Extract message info
  message = {
    id: chatwootData.id,
    content: chatwootData.content,
    content_type: chatwootData.content_type,
    source_id: chatwootData.source_id,
    created_at: chatwootData.created_at
  };
  
} else if (chatwootData.message_type === 'outgoing') {
  webhookType = 'outgoing_message';
  console.log('OUTGOING MESSAGE detected - skipping processing');
  
} else {
  webhookType = 'unknown';
  console.log('UNKNOWN webhook event:', chatwootData.event, 'type:', chatwootData.message_type);
}

console.log('DEBUG - Webhook type:', webhookType);
console.log('DEBUG - Extracted:', { phone, contact, message, webhookType });

// STEP 2: Handle based on webhook type
if (webhookType === 'outgoing_message') {
  // OUTGOING MESSAGE - Return minimal data and flag to skip further processing
  return {
    originalPayload: payload,
    webhookType: 'outgoing',
    skipProcessing: true,
    messageInfo: {
      messageId: chatwootData.id,
      content: chatwootData.content,
      messageType: chatwootData.message_type
    },
    phoneE164: '',
    phoneHashSha256: '',
    correlationId: 'outgoing_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    customerName: null,
    messageContent: '',
    messageId: null,
    timestamp: new Date().toISOString()
  };
}

if (webhookType !== 'incoming_message') {
  // UNKNOWN TYPE - Return error data
  return {
    originalPayload: payload,
    webhookType: webhookType,
    skipProcessing: true,
    error: 'Unknown webhook type - not an incoming message',
    phoneE164: '',
    phoneHashSha256: '',
    correlationId: 'error_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    customerName: null,
    messageContent: '',
    messageId: null,
    timestamp: new Date().toISOString()
  };
}

// STEP 3: Process INCOMING MESSAGE normally
// Normalize to E.164 format
function normalizeToE164(phoneNumber) {
  if (!phoneNumber) return '';
  
  console.log('DEBUG - Normalizing phone:', phoneNumber);
  
  // Si ya tiene +, úsalo directamente
  if (phoneNumber.startsWith('+')) {
    return phoneNumber;
  }
  
  // Si no tiene +, agrégalo
  return '+' + phoneNumber;
}

const phoneE164 = normalizeToE164(phone);
console.log('DEBUG - Normalized phone:', phoneE164);

// Simple hash function since crypto.createHash is not available in n8n
function simpleHash(str) {
  let hash = 0;
  if (str.length === 0) return hash.toString();
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(16) + '_' + str.length;
}

// Use simple deterministic hash (not SHA-256 but consistent)
const phoneHashSha256 = simpleHash(phoneE164);

// Generate correlation ID using timestamp and random
const correlationId = 'req_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);

// STEP 4: Return Chatwoot message data
return {
  originalPayload: payload,
  webhookType: 'incoming_message',
  skipProcessing: false,
  phoneE164,
  phoneHashSha256,
  correlationId,
  customerName: contact?.name || null,
  customerEmail: contact?.email || null,
  messageContent: message?.content || '',
  messageId: message?.id || null,
  messageSourceId: message?.source_id || null,
  messageContentType: message?.content_type || 'text',
  timestamp: new Date().toISOString(),
  
  // Chatwoot specific data
  chatwootData: {
    conversationId: chatwootData.conversation?.id || null,
    inboxId: chatwootData.inbox?.id || null,
    inboxName: chatwootData.inbox?.name || null,
    accountId: chatwootData.account?.id || null,
    contactId: contact?.id || null,
    messageCreatedAt: message?.created_at || null,
    conversationStatus: chatwootData.conversation?.status || null,
    conversationLabels: chatwootData.conversation?.labels || []
  }
};
