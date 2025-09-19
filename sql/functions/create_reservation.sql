
-- Function: create_reservation
-- Description: Creates a new reservation and links it to a customer.
-- Parameters:
--   p_customer_phone_number: The E.164 phone number of the customer.
--   p_activity_id: The UUID of the activity being reserved.
--   p_scheduled_date: The scheduled date for the activity.
--   p_seats: The number of seats to reserve.
--   p_total_amount_cents: The total amount in cents.
--   p_currency: The currency code (e.g., 'EUR').
--   p_notes: Optional notes for the reservation.
-- Returns: The UUID of the newly created reservation.

CREATE OR REPLACE FUNCTION create_reservation(
    p_customer_phone_number TEXT,
    p_activity_id UUID,
    p_scheduled_date TIMESTAMPTZ,
    p_seats INTEGER,
    p_total_amount_cents INTEGER,
    p_currency TEXT,
    p_notes TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_customer_id UUID;
    v_reservation_id UUID;
BEGIN
    -- Step 1: Find the customer_id based on the phone number.
    -- This assumes the customer has been created previously by the inbound workflow.
    SELECT id INTO v_customer_id
    FROM public.customers
    WHERE phone_number = p_customer_phone_number;

    -- If customer is not found, raise an exception.
    -- The main workflow should ensure the customer exists before calling this.
    IF v_customer_id IS NULL THEN
        RAISE EXCEPTION 'Customer with phone number % not found', p_customer_phone_number;
    END IF;

    -- Step 2: Insert the new reservation with the 'awaiting_payment' status.
    INSERT INTO public.reservations (
        customer_id,
        activity_id,
        status,
        scheduled_date,
        seats,
        total_amount_cents,
        currency,
        notes
    )
    VALUES (
        v_customer_id,
        p_activity_id,
        'awaiting_payment', -- Default status for a new pre-reservation
        p_scheduled_date,
        p_seats,
        p_total_amount_cents,
        p_currency,
        p_notes
    )
    RETURNING id INTO v_reservation_id;

    -- Step 3: Return the ID of the new reservation.
    RETURN v_reservation_id;
END;
$$ LANGUAGE plpgsql;

-- Example Usage (for testing in Supabase SQL Editor):
/*
SELECT create_reservation(
    p_customer_phone_number := '+34000000000', -- Replace with a phone from your customers table
    p_activity_id := 'your-activity-uuid', -- Replace with a valid activity UUID
    p_scheduled_date := '2025-10-15 10:00:00',
    p_seats := 2,
    p_total_amount_cents := 5000,
    p_currency := 'EUR',
    p_notes := 'Test reservation from SQL function.'
);
*/
