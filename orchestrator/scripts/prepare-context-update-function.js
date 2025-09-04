// Story 1.2: Intent Classification & Slot Extraction
// Node: 23_UpdateConversationContext
// Purpose: Update conversation context in Supabase database

// Input expected: message data with context_update prepared
const conversationId = $json.conversation?.id || $json.conversation_id || '';
const contextUpdate = $json.context_update || {};

// Validate required data
if (!conversationId) {
  return {
    error: 'Missing conversation_id',
    success: false,
    timestamp: new Date().toISOString()
  };
}

if (!contextUpdate || Object.keys(contextUpdate).length === 0) {
  return {
    error: 'Missing context_update data',
    success: false,
    timestamp: new Date().toISOString()
  };
}

// Prepare the payload for Supabase function call
const payload = {
  conversation_id: conversationId,
  new_context: contextUpdate  // Keep as object, don't stringify
};

// Return the prepared data for HTTP Request node
return {
  // Original data passthrough
  ...($json),
  
  // Prepared payload for Supabase
  supabase_payload: payload,
  
  // Headers for the request
  headers: {
    'Content-Type': 'application/json',
    'apikey': process.env.SUPABASE_ANON_KEY || '',
    'Authorization': `Bearer ${process.env.SUPABASE_ANON_KEY || ''}`
  },
  
  // Debug info
  context_update_debug: {
    conversation_id: conversationId,
    context_keys: Object.keys(contextUpdate),
    slots_count: Object.keys(contextUpdate.slots || {}).length,
    intent: contextUpdate.current_intent,
    confidence: contextUpdate.intent_confidence,
    preparation_timestamp: new Date().toISOString()
  }
};
