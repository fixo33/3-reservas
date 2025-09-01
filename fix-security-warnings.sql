-- OPCIONAL: Versión más segura de las funciones (si quieres eliminar los warnings)

-- Función ULID con search_path fijo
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
BEGIN
    time_value := extract(epoch from now()) * 1000;
    timestamp_part := '';
    
    FOR i IN 0..9 LOOP
        timestamp_part := substring(alphabet, (time_value % 32) + 1, 1) || timestamp_part;
        time_value := time_value / 32;
    END LOOP;
    
    randomness_part := '';
    FOR i IN 0..15 LOOP
        randomness_part := randomness_part || substring(alphabet, floor(random() * 32) + 1, 1);
    END LOOP;
    
    RETURN timestamp_part || randomness_part;
END;
$$;

-- Función updated_at con search_path fijo  
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;
