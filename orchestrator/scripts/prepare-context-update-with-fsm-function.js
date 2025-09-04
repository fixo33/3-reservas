/**
 * Fix: Conversation Loop - Update Context with FSM State
 * Node: 23a_PrepareContextUpdateWithFSM
 * Purpose: Prepare context update INCLUDING FSM state to prevent loops
 */

// Input: data with slot extraction results + FSM decision (if exists)
const conversationId = $json.conversation?.id || $json.conversation_id || '';
const contextUpdate = $json.context_update || {};
const fsmDecision = $json.fsm_decision || null;

console.log('DEBUG - FSM Context Update:', {
  conversation_id: conversationId,
  has_fsm_decision: !!fsmDecision,
  fsm_state: fsmDecision?.next_state,
  context_slots: Object.keys(contextUpdate.slots || {})
});

// Validate required data
if (!conversationId) {
  return {
    error: 'Missing conversation_id',
    success: false,
    timestamp: new Date().toISOString()
  };
}

// Build enhanced context update that includes FSM state
const enhancedContextUpdate = {
  // Original context (slots, intent, etc.)
  ...contextUpdate,
  
  // FSM State persistence (CRITICAL for preventing loops)
  fsm_state: fsmDecision?.next_state || 'initial',
  fsm_updated_at: new Date().toISOString(),
  
  // FSM history for debugging
  fsm_history: [
    {
      from_state: fsmDecision?.current_state || 'initial',
      to_state: fsmDecision?.next_state || 'initial',
      action: fsmDecision?.action || 'UNKNOWN',
      timestamp: new Date().toISOString(),
      reasoning: fsmDecision?.reasoning || 'No FSM decision provided'
    }
  ],
  
  // Enhanced metadata
  last_updated: new Date().toISOString(),
  version: (contextUpdate.version || 0) + 1
};

// Prepare the payload for Supabase function call
const payload = {
  conversation_id_param: conversationId,
  new_context_param: enhancedContextUpdate
};

console.log('ENHANCED_CONTEXT_UPDATE:', {
  conversation_id: conversationId,
  fsm_state: enhancedContextUpdate.fsm_state,
  slots_count: Object.keys(enhancedContextUpdate.slots || {}).length,
  version: enhancedContextUpdate.version
});

// Return the prepared data for HTTP Request node
return {
  // Original data passthrough
  ...($json),
  
  // Enhanced context update
  context_update: enhancedContextUpdate,
  
  // Prepared payload for Supabase RPC call
  supabase_payload: payload,
  
  // Debug info
  fsm_persistence: {
    conversation_id: conversationId,
    fsm_state_saved: enhancedContextUpdate.fsm_state,
    fsm_updated_at: enhancedContextUpdate.fsm_updated_at,
    context_version: enhancedContextUpdate.version,
    preparation_timestamp: new Date().toISOString()
  }
};
