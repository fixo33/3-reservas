# Backlog Consolidado (Listado Historial Inicial)
Formato: ID | Prioridad | Descripción corta | RF | Epic

(MUST) US1.1 Persistir evento inbound | RF1 | 1
(MUST) US1.2 Normalizar teléfono | RF1 | 1
(MUST) US1.3 Clasificar intent | RF2 | 1
(MUST) US1.4 Extraer slots | RF2 | 1
(MUST) US1.5 FSM next prompt | RF3 | 1
(MUST) US1.6 Reintentos envío | RF12 | 1
(SHOULD) US1.7 Correlation ID logs | - | 1
(SHOULD) US1.8 Métrica buckets intent | - | 1
(MUST) US2.1 Crear reserva | RF4 | 2
(MUST) US2.2 Validar invariantes | RF4 | 2
(MUST) US2.3 Integrar FSM creación | RF3 | 2
(SHOULD) US2.4 Pricing adjustments | - | 2
(MUST) US3.1 Plantilla instrucciones pago | RF5 | 3
(MUST) US3.2 Crear payment pending | RF5 | 3
(MUST) US3.3 Enviar instrucciones con retry | RF5 | 3
(SHOULD) US3.4 Versionado plantillas | - | 3
(LATER) US3.5 Parametrización fees | - | 3
(MUST) US4.1 Subir comprobante | RF6 | 4
(MUST) US4.2 Hash + phash + expiry | RF6 | 4
(MUST) US4.3 Lanzar OCR job | RF6 | 4
(MUST) US4.4 Validar importe OCR | RF7 | 4
(MUST) US4.5 Actualizar estados payment/reserva | RF7 | 4
(MUST) US4.6 Cola manual_review UI | RF16 | 4/6
(SHOULD) US4.7 Reintento OCR manual | - | 4
(SHOULD) US4.8 Detección duplicados phash | - | 4
(MUST) US4.9 Tolerancia configurable | - | 4
(MUST) US5.1 Mensaje confirmación cliente | RF8 | 5
(MUST) US5.2 Email confirmación cliente | RF8 | 5
(MUST) US5.3 Notificación proveedor | RF8 | 5
(MUST) US5.4 Idempotencia confirmación | - | 5
(SHOULD) US5.5 Retry notificación proveedor | - | 5
(MUST) US6.1 Login panel roles | RF9 | 6
(MUST) US6.2 Lista reservas + filtros | RF9 | 6
(MUST) US6.3 Detalle reserva timeline | RF9 | 6
(MUST) US6.4 Cola manual_review acciones | RF16 | 6
(MUST) US6.5 Cursor mensajes | - | 6
(SHOULD) US6.6 Búsqueda phone hash | - | 6
(LATER) US6.7 Export CSV reservas | - | 6
(MUST) US7.1 Endpoint /metrics | RF11 | 7
(MUST) US7.2 Audit log transitions | RF10 | 7
(MUST) US7.3 State history API | RF10 | 7
(MUST) US7.4 Dashboard base | - | 7
(SHOULD) US7.5 Alertas umbrales | - | 7
(MUST) US7.6 Correlation ID enforcement | - | 7
(MUST) US8.1 Job expiración reservas | RF13 | 8
(MUST) US8.2 Recordatorio comprobante | RF14 | 8
(MUST) US8.3 Purga comprobantes 90d | RF15 | 8
(MUST) US8.4 Métricas expirations/reminders | - | 8
(LATER) US8.5 Flag suspensión purga | - | 8
(MUST) US9.1 Circuit breaker WhatsApp | RF17 | 9
(MUST) US9.2 DLQ outbound mensajes | RF12 | 9
(MUST) US9.3 Middleware Idempotency-Key | - | 9
(MUST) US9.4 Backup script + restore test | - | 9
(SHOULD) US9.5 Health detailed endpoint | - | 9
(LATER) US9.6 Canary WhatsApp check | - | 9

---