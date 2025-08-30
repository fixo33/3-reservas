# Epic 2. Reservation Core & Pricing
**Outcome:** Creación robusta de reservas con estados iniciales coherentes y cálculos de precio consistentes.
**RFs Core:** RF3 (parte lógica FSM para crear), RF4.
**Métricas:** reservations_created_total; reservations_invalid_transition_total.
**Historias Iniciales:**
- US2.1 (RF4) Crear reserva con slots completos (awaiting_payment) calculando importe base.
- US2.2 (RF4) Validar invariantes (fechas, party_size, price >0) y generar state transition.
- US2.3 (RF3) Integrar FSM con cambios estado inicial.
**Nuevas Historias:**
- US2.4 (NEW) Pricing adjustments simples (ej. multiplicador temporada) (LATER si no datos iniciales).
**Prioridad:** US2.1-2.3 MUST; US2.4 SHOULD.
**DoR:** Modelo pricing base definido; lista actividades seeded.
**DoD:** Reservas inválidas devuelven 422 con error_code; índice provider_id,status usado en plan de consulta (EXPLAIN analizado).
