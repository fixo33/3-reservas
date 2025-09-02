/**
 * Función de normalización de teléfonos para n8n
 * Nodo: 20_normalize_phone
 * Workflow: wf_inbound_router_v1
 * 
 * Propósito:
 * - Extrae datos del webhook WhatsApp Cloud API
 * - Normaliza número de teléfono a formato E.164
 * - Genera hash determinista para privacidad
 * - Crea correlation ID para trazabilidad
 */

// Phone normalization and hash generation (n8n compatible)

// Extract phone from WhatsApp payload
const payload = $input.all()[0].json;
let phone = '';
let contact = null;
let message = null;

console.log('DEBUG - Payload structure:', JSON.stringify(payload, null, 2));

// Extract from WhatsApp webhook structure - CORREGIDO
// El payload real viene directamente, no dentro de entry[0].changes[0].value
if (payload.messages?.[0]) {
  message = payload.messages[0];
  phone = message.from;
}

if (payload.contacts?.[0]) {
  contact = payload.contacts[0];
  if (!phone) phone = contact.wa_id;
}

console.log('DEBUG - Extracted:', { phone, contact, message });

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

return {
  originalPayload: payload,
  phoneE164,
  phoneHashSha256,
  correlationId,
  customerName: contact?.profile?.name || null,
  messageContent: message?.text?.body || message?.type || '',
  messageId: message?.id || null,
  timestamp: new Date().toISOString()
};
