// Story 1.2: Intent Classification & Slot Extraction  
// Node: 23b_UpdateConversationContext_Body
// Purpose: Prepare exact body for Supabase HTTP Request

const conversationId = $json.supabase_payload?.conversation_id || '';
const newContext = $json.supabase_payload?.new_context || {};

// Return exactly what Supabase expects
return {
  conversation_id_param: conversationId,
  new_context_param: newContext  // This will be properly serialized as JSONB
};
