/**
 * Fix 1: Webhook Deduplication Function
 * Node: 50_Persist_Webhook_Event_Fixed
 * Purpose: Prevent duplicate webhook processing with time-window deduplication
 */

// Input data from previous node
const phoneData = $('20_normalize_phone').item.json;

// Generate unique event ID with time window for deduplication
function generateUniqueEventId(messageId, correlationId) {
  // STRATEGY: Use messageId as primary dedup key since each user message has unique messageId
  // The issue is SAME messageId being sent multiple times by WhatsApp webhook (retries/duplicates)
  
  // Use 1-minute windows to deduplicate webhook retries of SAME message
  const now = new Date();
  const windowStart = new Date(now.getTime() - (now.getTime() % (1 * 60 * 1000))); // 1-min window
  const windowTimestamp = windowStart.getTime();
  
  // Primary dedup: messageId + time window (ignore correlationId for true deduplication)
  const uniqueEventId = `${messageId || 'no_msg'}_${windowTimestamp}`;
  
  return {
    unique_event_id: uniqueEventId,
    dedup_window: windowStart.toISOString(),
    original_message_id: messageId,
    correlation_id: correlationId
  };
}

// Generate the unique event ID
const eventId = generateUniqueEventId(
  phoneData.messageId, 
  phoneData.correlationId
);

// Prepare webhook event payload for Supabase
const webhookPayload = {
  external_event_id: eventId.unique_event_id,
  source: 'whatsapp',
  payload: phoneData.originalPayload,
  processed: true,
  processed_at: new Date().toISOString(),
  // Additional metadata for debugging
  deduplication_metadata: {
    original_message_id: eventId.original_message_id,
    correlation_id: phoneData.correlationId,
    dedup_window: eventId.dedup_window,
    phone_hash_partial: phoneData.phoneHashSha256.substring(0, 8)
  }
};

// Debug logging
console.log('WEBHOOK_DEDUPLICATION:', {
  original_message_id: eventId.original_message_id,
  unique_event_id: eventId.unique_event_id,
  dedup_window: eventId.dedup_window,
  correlation_id: phoneData.correlationId
});

// Return payload for HTTP request
return {
  // Original phone data (pass through)
  ...phoneData,
  
  // Webhook event data
  webhook_payload: webhookPayload,
  
  // Deduplication info for monitoring
  deduplication_info: eventId,
  
  // Flags
  deduplication_enabled: true,
  timestamp: new Date().toISOString()
};
