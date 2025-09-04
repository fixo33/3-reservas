-- Story 1.3: FSM Database Indexes (Optional - for better performance)
-- Purpose: Create indexes for FSM queries with CONCURRENTLY option
-- Note: Execute each CREATE INDEX command separately (one at a time)

-- EXECUTE THIS COMMAND SEPARATELY:
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_conversations_fsm_state ON conversations USING GIN ((context->'fsm_state'));

-- EXECUTE THIS COMMAND SEPARATELY:
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_conversations_fsm_updated_at ON conversations USING BTREE ((context->>'fsm_updated_at'));

-- EXECUTE THIS COMMAND SEPARATELY:
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_conversations_slots ON conversations USING GIN ((context->'slots'));

-- EXECUTE THIS COMMAND SEPARATELY:
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_conversations_intent ON conversations USING GIN ((context->'current_intent'));

-- Alternative: Non-concurrent version (can be executed all at once)
CREATE INDEX IF NOT EXISTS idx_conversations_fsm_state 
ON conversations USING GIN ((context->'fsm_state'));

CREATE INDEX IF NOT EXISTS idx_conversations_fsm_updated_at 
ON conversations USING BTREE ((context->>'fsm_updated_at'));

CREATE INDEX IF NOT EXISTS idx_conversations_slots 
ON conversations USING GIN ((context->'slots'));

CREATE INDEX IF NOT EXISTS idx_conversations_intent 
ON conversations USING GIN ((context->'current_intent'));
