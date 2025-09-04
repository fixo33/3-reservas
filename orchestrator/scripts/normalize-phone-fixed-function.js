/**
 * Fixed: Webhook Type Detection & Phone Normalization
 * Nodo: 20_normalize_phone_fixed
 * Workflow: wf_inbound_router_v1
 * 
 * Propósito:
 * - Detecta tipo de webhook (message vs status)
 * - Solo procesa mensajes del usuario
 * - Filtra status updates automáticamente
 * - Normaliza número de teléfono a formato E.164
 * - Genera hash determinista para privacidad
 */

// Extract phone from WhatsApp payload
const payload = $input.all()[0].json;
let phone = '';
let contact = null;
let message = null;
let webhookType = 'unknown';

console.log('DEBUG - Payload structure:', JSON.stringify(payload, null, 2));

// STEP 1: Detect webhook type
if (payload.messages && payload.messages.length > 0) {
  webhookType = 'message';
  message = payload.messages[0];
  phone = message.from;
  
  // Extract contact info if available
  if (payload.contacts?.[0]) {
    contact = payload.contacts[0];
  }
  
} else if (payload.statuses && payload.statuses.length > 0) {
  webhookType = 'status';
  // Status updates don't need full processing
  console.log('STATUS UPDATE detected - skipping message processing');
  
  // For status updates, we can extract the recipient for logging
  const status = payload.statuses[0];
  phone = status.recipient_id; // This is who received the status
  
} else {
  webhookType = 'unknown';
  console.log('UNKNOWN webhook type:', Object.keys(payload));
}

console.log('DEBUG - Webhook type:', webhookType);
console.log('DEBUG - Extracted:', { phone, contact, message, webhookType });

// STEP 2: Handle based on webhook type
if (webhookType === 'status') {
  // STATUS UPDATE - Return minimal data and flag to skip further processing
  return {
    originalPayload: payload,
    webhookType: 'status',
    skipProcessing: true,
    statusInfo: {
      messageId: payload.statuses[0].id,
      status: payload.statuses[0].status,
      recipientId: payload.statuses[0].recipient_id,
      timestamp: payload.statuses[0].timestamp
    },
    phoneE164: '',
    phoneHashSha256: '',
    correlationId: 'status_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    customerName: null,
    messageContent: '',
    messageId: null,
    timestamp: new Date().toISOString()
  };
}

if (webhookType !== 'message') {
  // UNKNOWN TYPE - Return error data
  return {
    originalPayload: payload,
    webhookType: webhookType,
    skipProcessing: true,
    error: 'Unknown webhook type - not a message or status',
    phoneE164: '',
    phoneHashSha256: '',
    correlationId: 'error_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    customerName: null,
    messageContent: '',
    messageId: null,
    timestamp: new Date().toISOString()
  };
}

// STEP 3: Process MESSAGE normally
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

// STEP 4: Return message data
return {
  originalPayload: payload,
  webhookType: 'message',
  skipProcessing: false,
  phoneE164,
  phoneHashSha256,
  correlationId,
  customerName: contact?.profile?.name || null,
  messageContent: message?.text?.body || message?.type || '',
  messageId: message?.id || null,
  timestamp: new Date().toISOString()
};
