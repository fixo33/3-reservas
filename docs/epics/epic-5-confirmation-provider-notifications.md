# Epic 5. Confirmation & Provider Notifications
**Outcome:** Confirmaciones se comunican en tiempo y forma a cliente y proveedor de modo idempotente.
**RFs Core:** RF8.
**Historias Iniciales:**
- US5.1 (RF8) Mensaje confirmación cliente.
- US5.2 (RF8) Email confirmación cliente (plantilla simple).
- US5.3 (RF8) Notificación proveedor (WhatsApp/email) con datos esenciales.
**Nuevas Historias:**
- US5.4 (NEW) Confirmación idempotente (header Idempotency-Key) (MUST).
- US5.5 (NEW) Registro fallos notificación proveedor y retry separado (SHOULD).
**KPIs:** confirmations_sent_total; confirmation_latency_seconds.
**DoR:** Plantillas aprobadas; campos mínimos definidos.
**DoD:** Confirmación duplicada no crea transiciones adicionales; métricas incrementan.
