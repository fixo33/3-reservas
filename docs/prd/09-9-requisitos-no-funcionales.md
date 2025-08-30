# 9. Requisitos No Funcionales

* Seguridad: enmascarar email y teléfono en logs no necesarios; HTTPS en transporte; roles RBAC panel (admin, operator/agent, webhook, system); política retención comprobantes 90 días cifrados (hashes y metadatos persistentes); minimización PII (sin texto OCR completo en logs).
* Rendimiento: p95 respuesta webhook <1.5s (excluyendo tareas async OCR / notificaciones).
* Escalabilidad inicial: soportar 50–100 conversaciones/día (target recursos modestos VPS + Supabase; Redis sólo si métricas lo justifican >1k conv/día).
* Observabilidad: métricas: total\_messages, reservations\_created, payments\_validated, intent\_unclassified, ocr\_failures, ocr\_latency\_seconds, webhook\_error\_rate, payment\_verification\_duration\_seconds.
* Fiabilidad: reintento idempotente para creación de reserva y validación comprobante; uso header Idempotency-Key en operaciones críticas (crear reserva, subir comprobante, confirmar).
* Resiliencia externa: circuit breaker soft (WhatsApp / email) + rate limiting en proxy.
* Trazabilidad: cada cambio estado reserva genera audit\_log + registro en reservation\_state\_transitions.
* Mantenibilidad: contratos tipados centralizados (shared-types) evitando divergencias; OpenAPI 3.1 generado automáticamente.
* Backup & RPO: snapshot diario DB (RPO ≤24h) y verificación restauración mensual (RTO objetivo <4h) \[detallar en arquitectura ops].
