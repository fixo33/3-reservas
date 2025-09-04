-- Story 1.2: Fix - Updated SQL Function without updated_at column
-- SQL Function: update_conversation_context (FIXED VERSION)
-- Purpose: Update conversation context with intent classification and extracted slots

-- First, ensure the context column exists in conversations table
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS context JSONB DEFAULT '{}';

-- Create GIN index for efficient JSONB searches
CREATE INDEX IF NOT EXISTS idx_conversations_context ON conversations USING GIN(context);

-- Function to update conversation context with merge logic (FIXED)
CREATE OR REPLACE FUNCTION update_conversation_context(
  conversation_id_param text,
  new_context_param jsonb
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_context jsonb;
  merged_context jsonb;
  updated_row conversations%ROWTYPE;
BEGIN
  -- Get current context
  SELECT context INTO current_context 
  FROM conversations 
  WHERE id = conversation_id_param;
  
  -- If conversation doesn't exist, raise exception
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversation with id % not found', conversation_id_param;
  END IF;
  
  -- Merge contexts: new context takes precedence
  -- For slots, we merge them intelligently
  IF current_context ? 'slots' AND new_context_param ? 'slots' THEN
    -- Merge slots preserving existing and adding new ones
    merged_context := current_context || jsonb_build_object(
      'slots', COALESCE(current_context->'slots', '{}'::jsonb) || (new_context_param->'slots')
    );
    -- Then merge the rest of new_context
    merged_context := merged_context || new_context_param;
  ELSE
    -- Simple merge for other cases
    merged_context := COALESCE(current_context, '{}'::jsonb) || new_context_param;
  END IF;
  
  -- Add metadata
  merged_context := merged_context || jsonb_build_object(
    'last_updated', to_char(NOW(), 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'version', COALESCE((merged_context->>'version')::int, 0) + 1
  );
  
  -- Update the conversation (REMOVED updated_at reference)
  UPDATE conversations 
  SET context = merged_context
  WHERE id = conversation_id_param
  RETURNING * INTO updated_row;
  
  -- Return success response with updated context (REMOVED updated_at reference)
  RETURN json_build_object(
    'success', true,
    'conversation_id', conversation_id_param,
    'context', updated_row.context,
    'updated_timestamp', to_char(NOW(), 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  );
  
EXCEPTION
  WHEN OTHERS THEN
    -- Return error response
    RETURN json_build_object(
      'success', false,
      'error', SQLERRM,
      'conversation_id', conversation_id_param
    );
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION update_conversation_context(text, jsonb) TO authenticated;

-- Add helpful comment
COMMENT ON FUNCTION update_conversation_context(text, jsonb) IS 
'Updates conversation context with intelligent merging. Preserves existing slots and adds new ones. Used by n8n workflow for intent classification and slot extraction.';
