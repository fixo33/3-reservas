# 13. Flujos Principales

1. Inbound Mensaje → Clasificar → FSM decide → Solicitar datos faltantes o crear reserva / solicitar pago.
2. Envío Instrucciones Pago → Espera comprobante (timer recordatorio 6h) → Recepción → OCR → Validar → Confirmar.
3. No disponibilidad → ofrecer alternativas (lookup actividades similares por categoría/ubicación).
4. Post-confirmación → Notificación proveedor + email cliente.
