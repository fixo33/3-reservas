# Epic 8. Expiration, Reminders & Compliance
**Outcome:** Gobernanza de tiempos y retención: reservas expiran correctamente, recordatorios automáticos y purga de comprobantes conforme política.
**RFs Core:** RF13, RF14, RF15.
**Historias Iniciales:**
- US8.1 (RF13) Job expiración reservas awaiting_payment.
- US8.2 (RF14) Workflow recordatorio comprobante 6h.
- US8.3 (RF15) Job purga comprobantes >90d (conserva hashes/meta).
**Nuevas Historias:**
- US8.4 (NEW) Métrica expirations_total y reminder_sent_total (MUST).
- US8.5 (NEW) Flag suspensión purga (maintenance mode) (LATER).
**KPIs:** expirations_total; reminder_effectiveness_rate (= reservas confirmadas tras reminder / reminders enviados).
**DoR:** TTL definido; ventana mantenimiento acordada.
**DoD:** Jobs idempotentes; logs purga con conteo ficheros; pruebas integradas.
