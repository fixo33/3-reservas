-- Story 1.3: Webhook Deduplication Function
-- Purpose: Insert webhook event with conflict handling (deduplication)
-- Usage: Replaces direct INSERT in node 50_Persist_Webhook_Event

CREATE OR REPLACE FUNCTION insert_webhook_event_safe(
    external_event_id_param text,
    source_param text,
    payload_param jsonb,
    processed_param boolean DEFAULT true,
    processed_at_param timestamptz DEFAULT now()
) RETURNS TABLE (
    id bigint,
    external_event_id text,
    was_duplicate boolean,
    operation text
) 
LANGUAGE plpgsql
AS $$
DECLARE
    result_record webhook_events%ROWTYPE;
    is_duplicate boolean := false;
BEGIN
    -- Try to insert the webhook event
    INSERT INTO webhook_events (
        external_event_id,
        source,
        payload,
        processed,
        processed_at,
        created_at
    ) VALUES (
        external_event_id_param,
        source_param,
        payload_param,
        processed_param,
        processed_at_param,
        now()
    )
    ON CONFLICT (external_event_id) DO NOTHING
    RETURNING * INTO result_record;
    
    -- Check if we actually inserted (no conflict)
    IF result_record.id IS NOT NULL THEN
        -- New record inserted
        RETURN QUERY SELECT 
            result_record.id,
            result_record.external_event_id,
            false as was_duplicate,
            'inserted' as operation;
    ELSE
        -- Conflict occurred - get existing record
        SELECT * INTO result_record 
        FROM webhook_events 
        WHERE webhook_events.external_event_id = external_event_id_param;
        
        RETURN QUERY SELECT 
            result_record.id,
            result_record.external_event_id,
            true as was_duplicate,
            'duplicate_skipped' as operation;
    END IF;
    
EXCEPTION
    WHEN OTHERS THEN
        -- Log error but don't fail the workflow
        RAISE NOTICE 'Error in insert_webhook_event_safe: %', SQLERRM;
        
        -- Return error result
        RETURN QUERY SELECT 
            -1::bigint as id,
            external_event_id_param,
            false as was_duplicate,
            ('error: ' || SQLERRM) as operation;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION insert_webhook_event_safe TO authenticated;
GRANT EXECUTE ON FUNCTION insert_webhook_event_safe TO anon;
