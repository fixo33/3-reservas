-- SOLUCIÓN: Función ULID corregida con tipos compatibles

CREATE OR REPLACE FUNCTION generate_ulid() RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER 
SET search_path = public
AS $$
DECLARE
    timestamp_part text;
    randomness_part text;
    alphabet text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    time_value bigint;
    i integer;
    char_index integer;
BEGIN
    -- Timestamp part (10 characters)
    time_value := extract(epoch from now()) * 1000;
    timestamp_part := '';
    
    FOR i IN 0..9 LOOP
        char_index := (time_value % 32)::integer + 1;
        timestamp_part := substring(alphabet, char_index, 1) || timestamp_part;
        time_value := time_value / 32;
    END LOOP;
    
    -- Randomness part (16 characters)
    randomness_part := '';
    FOR i IN 0..15 LOOP
        char_index := floor(random() * 32)::integer + 1;
        randomness_part := randomness_part || substring(alphabet, char_index, 1);
    END LOOP;
    
    RETURN timestamp_part || randomness_part;
END;
$$;
