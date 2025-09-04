-- Story 1.3: FSM State Management Functions
-- Purpose: SQL functions for FSM state transitions and auditing

-- Function to update FSM state with auditing
CREATE OR REPLACE FUNCTION update_fsm_state(
  p_conversation_id UUID,
  p_new_state TEXT,
  p_previous_state TEXT DEFAULT NULL,
  p_reason TEXT DEFAULT NULL,
  p_context JSONB DEFAULT '{}'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current_context JSONB;
  v_state_history JSONB;
  v_new_history_entry JSONB;
  v_updated_context JSONB;
  v_result JSONB;
BEGIN
  -- Get current conversation context
  SELECT context INTO v_current_context
  FROM conversations 
  WHERE id = p_conversation_id;
  
  IF v_current_context IS NULL THEN
    v_current_context := '{}'::JSONB;
  END IF;
  
  -- Get existing state history or initialize empty array
  v_state_history := COALESCE(v_current_context->'state_history', '[]'::JSONB);
  
  -- Create new state history entry
  v_new_history_entry := jsonb_build_object(
    'from_state', COALESCE(p_previous_state, v_current_context->>'fsm_state', 'initial'),
    'to_state', p_new_state,
    'transitioned_at', to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'reason', COALESCE(p_reason, 'state_transition'),
    'conversation_id', p_conversation_id::TEXT
  );
  
  -- Append to state history (keep last 50 entries to avoid bloat)
  v_state_history := (v_state_history || v_new_history_entry);
  IF jsonb_array_length(v_state_history) > 50 THEN
    v_state_history := v_state_history #- '{0}'; -- Remove oldest entry
  END IF;
  
  -- Build updated context with new FSM state
  v_updated_context := v_current_context || jsonb_build_object(
    'fsm_state', p_new_state,
    'fsm_updated_at', to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'state_history', v_state_history
  ) || p_context;
  
  -- Update conversation with new context
  UPDATE conversations 
  SET 
    context = v_updated_context,
    updated_at = NOW()
  WHERE id = p_conversation_id;
  
  -- Build result
  v_result := jsonb_build_object(
    'success', true,
    'conversation_id', p_conversation_id,
    'previous_state', COALESCE(p_previous_state, v_current_context->>'fsm_state', 'initial'),
    'new_state', p_new_state,
    'transition_logged', true,
    'context_updated', true,
    'state_history_length', jsonb_array_length(v_state_history)
  );
  
  RETURN v_result;
  
EXCEPTION WHEN OTHERS THEN
  -- Return error details for debugging
  RETURN jsonb_build_object(
    'success', false,
    'error', SQLERRM,
    'conversation_id', p_conversation_id,
    'attempted_state', p_new_state
  );
END;
$$;

-- Function to get current FSM state with validation
CREATE OR REPLACE FUNCTION get_conversation_fsm_state(p_conversation_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_context JSONB;
  v_fsm_state TEXT;
  v_last_transition JSONB;
  v_result JSONB;
BEGIN
  -- Get conversation context
  SELECT context INTO v_context
  FROM conversations 
  WHERE id = p_conversation_id;
  
  IF v_context IS NULL THEN
    RETURN jsonb_build_object(
      'found', false,
      'conversation_id', p_conversation_id,
      'error', 'conversation_not_found'
    );
  END IF;
  
  -- Extract FSM state and last transition
  v_fsm_state := COALESCE(v_context->>'fsm_state', 'initial');
  
  -- Get last state transition
  IF v_context ? 'state_history' AND jsonb_array_length(v_context->'state_history') > 0 THEN
    v_last_transition := v_context->'state_history'->-1; -- Last element
  END IF;
  
  -- Build result
  v_result := jsonb_build_object(
    'found', true,
    'conversation_id', p_conversation_id,
    'current_state', v_fsm_state,
    'last_transition', v_last_transition,
    'state_history_length', COALESCE(jsonb_array_length(v_context->'state_history'), 0),
    'context_has_slots', v_context ? 'slots',
    'context_has_intent', v_context ? 'current_intent'
  );
  
  RETURN v_result;
  
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'found', false,
    'error', SQLERRM,
    'conversation_id', p_conversation_id
  );
END;
$$;

-- Function to validate FSM state transitions
CREATE OR REPLACE FUNCTION validate_fsm_transition(
  p_from_state TEXT,
  p_to_state TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_valid_states TEXT[] := ARRAY[
    'initial', 'collecting_activity', 'collecting_dates', 
    'collecting_party_size', 'collecting_contact', 'ready_for_booking',
    'providing_info', 'awaiting_confirmation', 'completed'
  ];
  v_result JSONB;
BEGIN
  -- Validate states exist
  IF p_from_state != ALL(v_valid_states) OR p_to_state != ALL(v_valid_states) THEN
    RETURN jsonb_build_object(
      'valid', false,
      'error', 'invalid_state',
      'valid_states', array_to_json(v_valid_states)
    );
  END IF;
  
  -- All transitions are currently valid (business rules can be added here)
  -- Future: Add business logic for invalid transitions
  
  RETURN jsonb_build_object(
    'valid', true,
    'from_state', p_from_state,
    'to_state', p_to_state,
    'reason', p_reason
  );
  
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'valid', false,
    'error', SQLERRM
  );
END;
$$;

-- Create index for FSM state queries if not exists
-- Note: Run these CREATE INDEX commands separately if using CONCURRENTLY
CREATE INDEX IF NOT EXISTS idx_conversations_fsm_state 
ON conversations USING GIN ((context->'fsm_state'));

CREATE INDEX IF NOT EXISTS idx_conversations_fsm_updated_at 
ON conversations USING BTREE ((context->>'fsm_updated_at'));

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION update_fsm_state TO authenticated;
GRANT EXECUTE ON FUNCTION get_conversation_fsm_state TO authenticated;
GRANT EXECUTE ON FUNCTION validate_fsm_transition TO authenticated;
