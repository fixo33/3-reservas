-- Schema Verification Script
-- Description: Validate database schema is correctly applied
-- Usage: Run after applying migrations

-- Check all required tables exist
SELECT 'Checking tables...' as status;

DO $$
DECLARE
    missing_tables text[] := array[]::text[];
    required_tables text[] := array['customers', 'providers', 'reservations', 'conversations', 'webhook_events', 'messages', 'payment_proofs'];
    table_name text;
BEGIN
    FOREACH table_name IN ARRAY required_tables
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = table_name
        ) THEN
            missing_tables := array_append(missing_tables, table_name);
        END IF;
    END LOOP;
    
    IF array_length(missing_tables, 1) > 0 THEN
        RAISE EXCEPTION 'Missing tables: %', array_to_string(missing_tables, ', ');
    ELSE
        RAISE NOTICE '✓ All tables exist';
    END IF;
END $$;

-- Check required indexes exist
SELECT 'Checking indexes...' as status;

DO $$
DECLARE
    missing_indexes text[] := array[]::text[];
    required_indexes text[] := array[
        'idx_customers_phone_hash',
        'idx_reservations_customer', 
        'idx_conversations_customer',
        'idx_messages_conversation',
        'idx_webhook_events_external_id'
    ];
    index_name text;
BEGIN
    FOREACH index_name IN ARRAY required_indexes
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_indexes 
            WHERE schemaname = 'public' AND indexname = index_name
        ) THEN
            missing_indexes := array_append(missing_indexes, index_name);
        END IF;
    END LOOP;
    
    IF array_length(missing_indexes, 1) > 0 THEN
        RAISE EXCEPTION 'Missing indexes: %', array_to_string(missing_indexes, ', ');
    ELSE
        RAISE NOTICE '✓ All indexes exist';
    END IF;
END $$;

-- Check constraints exist
SELECT 'Checking constraints...' as status;

DO $$
DECLARE
    constraint_count int;
BEGIN
    -- Check reservation status constraint
    SELECT COUNT(*) INTO constraint_count
    FROM information_schema.check_constraints 
    WHERE constraint_name LIKE '%reservations_status_check%';
    
    IF constraint_count = 0 THEN
        RAISE EXCEPTION 'Missing reservation status constraint';
    END IF;
    
    -- Check message role constraint  
    SELECT COUNT(*) INTO constraint_count
    FROM information_schema.check_constraints 
    WHERE constraint_name LIKE '%messages_role_check%';
    
    IF constraint_count = 0 THEN
        RAISE EXCEPTION 'Missing message role constraint';
    END IF;
    
    RAISE NOTICE '✓ All constraints exist';
END $$;

-- Check functions exist
SELECT 'Checking functions...' as status;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_proc 
        WHERE proname = 'generate_ulid'
    ) THEN
        RAISE EXCEPTION 'Missing generate_ulid function';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_proc 
        WHERE proname = 'update_updated_at_column'
    ) THEN
        RAISE EXCEPTION 'Missing update_updated_at_column function';
    END IF;
    
    RAISE NOTICE '✓ All functions exist';
END $$;

-- Check triggers exist
SELECT 'Checking triggers...' as status;

DO $$
DECLARE
    trigger_count int;
BEGIN
    SELECT COUNT(*) INTO trigger_count
    FROM information_schema.triggers 
    WHERE trigger_name LIKE '%update_%_updated_at';
    
    IF trigger_count < 4 THEN
        RAISE EXCEPTION 'Missing updated_at triggers (expected 4, got %)', trigger_count;
    END IF;
    
    RAISE NOTICE '✓ All triggers exist';
END $$;

-- Test basic functionality
SELECT 'Testing basic functionality...' as status;

DO $$
DECLARE
    test_id text;
BEGIN
    -- Test ULID generation
    SELECT generate_ulid() INTO test_id;
    IF test_id IS NULL OR length(test_id) != 32 THEN
        RAISE EXCEPTION 'ULID generation failed';
    END IF;
    
    -- Test can insert customer
    INSERT INTO customers (phone_e164, phone_hash_sha256, name) 
    VALUES ('+34999999999', encode(sha256('+34999999999'::bytea), 'hex'), 'Test User')
    RETURNING id INTO test_id;
    
    -- Clean up test data
    DELETE FROM customers WHERE id = test_id;
    
    RAISE NOTICE '✓ Basic functionality working';
END $$;

-- Summary
SELECT 
    'Schema verification completed successfully!' as status,
    current_timestamp as checked_at;

-- Show table counts
SELECT 
    schemaname,
    tablename,
    n_tup_ins as inserts,
    n_tup_upd as updates,
    n_tup_del as deletes
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
ORDER BY tablename;
