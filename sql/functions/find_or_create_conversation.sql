-- Función para Find/Create Conversation
-- Workflow: wf_inbound_router_v1
-- Nodo: 40_FindOrCreateConversation
-- Propósito: Buscar conversación abierta existente o crear nueva
-- 
-- Uso desde n8n:
-- URL: https://[proyecto].supabase.co/rest/v1/rpc/find_or_create_conversation
-- Body: {
--   "customer_id_param": "cust_1756780486139_ltdjyisro"
-- }

CREATE OR REPLACE FUNCTION find_or_create_conversation(customer_id_param text)
RETURNS json
LANGUAGE plpgsql
AS $$
DECLARE
    existing_conv conversations%ROWTYPE;
    new_conv conversations%ROWTYPE;
BEGIN
    -- Buscar conversación existente abierta
    SELECT * INTO existing_conv
    FROM conversations 
    WHERE customer_id = customer_id_param 
      AND status = 'open'
    ORDER BY created_at DESC
    LIMIT 1;
    
    -- Si existe conversación abierta, actualizarla
    IF existing_conv.id IS NOT NULL THEN
        UPDATE conversations 
        SET last_message_at = NOW()
        WHERE id = existing_conv.id
        RETURNING * INTO existing_conv;
        
        RETURN row_to_json(existing_conv);
    ELSE
        -- Si no existe, crear nueva conversación
        INSERT INTO conversations (id, customer_id, status, last_message_at)
        VALUES (
            'conv_' || extract(epoch from now())::bigint || '_' || substr(md5(random()::text), 1, 8),
            customer_id_param,
            'open',
            NOW()
        )
        RETURNING * INTO new_conv;
        
        RETURN row_to_json(new_conv);
    END IF;
END;
$$;

-- Ejemplo de uso directo en SQL:
-- SELECT * FROM find_or_create_conversation('cust_1756780486139_ltdjyisro');

-- Notas:
-- - Busca conversación abierta más reciente del customer
-- - Si existe: actualiza last_message_at y retorna la existente  
-- - Si no existe: crea nueva conversación con open=true
-- - Siempre retorna JSON con la conversación (existente o nueva)
