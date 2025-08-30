---
title: PRD – Sistema Automatizado de Reservas (Versión Estándar)
version: 1.1.0
date: 2025-08-30
status: draft
owner: Producto
sources:
  - brief.md
  - prd-propuesta-c.md
  - analisis-conversaciones.md
  - entities-mvp.md
  - flujos-interacciones-clientes.md
---

# 1. Resumen Ejecutivo
Construir un sistema automatizado para gestionar reservas de actividades vía WhatsApp (MVP canal único) con panel administrativo, validación básica de pagos mediante OCR + revisión manual, comunicación a proveedores y observabilidad. Objetivo: reducir fricción operativa, aumentar conversión y garantizar trazabilidad extremo a extremo.

# 2. Problema / Oportunidad
- Operación manual actual → alta carga, inconsistencias y poca visibilidad.
- Falta de trazabilidad (mensajes dispersos, comprobantes sin estructurar).
- Escalabilidad limitada (crecimiento de conversaciones sin tooling ni automatización de estados/pagos).

# 3. Objetivos (SMART)
1. Automatizar ≥60% de interacciones estándar hasta la solicitud de pago en el primer mes post-MVP.
2. Reducir tiempo medio primer mensaje → solicitud de pago a <12 min (p90) tras mes 2.
3. Lograr verificación (automática + manual) del 95% de comprobantes en <120 min laborales.
4. Aumentar ratio conversación→reserva confirmada al ≥35% (base desconocida, establecer línea en semana 2).

# 4. KPIs Principales
- Conversión funnel: lead → calificado → reserva iniciada → pago solicitado → pago recibido → reserva confirmada.
- Tiempos: (a) inicio→solicitud pago, (b) comprobante→confirmación.
- % pagos verificados automáticamente (OCR + heurística) vs manual.
- % escalados a humano / causas.
- Ratio discrepancias de precio detectadas.
- % mensajes sin clasificación de intención (calidad NL pipeline).

# 5. Alcance Funcional (In / Out MVP)
IN (MVP):
- Webhook WhatsApp Cloud API: recepción/envío texto + media (imágenes comprobante).
- Detección básica de intención + extracción slots principales (actividad, fecha, nº personas, email, método pago, comprobante sí/no).
- Flujo núcleo reserva hasta confirmación (FSM actualizada: pending → awaiting_payment → payment_submitted → payment_verifying → confirmed; posibilidad de cancelled / expired).
- Registro estructurado de reservas, pagos, comprobantes, mensajes y eventos.
- Panel mínimo (Next.js) lectura: listado reservas, detalle, estado pago, comprobante + logs.
- Notificación proveedor (WhatsApp/email) al confirmar.
- OCR PoC (Tesseract/local o API) + heurística importe = esperado ± tolerancia.
- Observabilidad básica: métricas clave (conteo eventos, latencia pasos) + logs estructurados.
- Seguridad mínima: control acceso panel (roles: operator, admin, webhook, system) + retención comprobantes (política 90 días cifrada + hashes).

OUT (Futuro / No MVP inmediato):
- Conciliación bancaria real / integración API bancaria.
- Marketplace multi-tenant / multi-operador externo.
- Pagos Stripe / links inteligentes (fase posterior).
- Facturación fiscal oficial.
- Multicanal completo (email inbound, webchat) – solo outbound email MVP.
- Reembolsos automáticos según clima.
- Sistema reputación proveedores.
- Soporte multimoneda.
- RAG / embeddings operativos avanzados (fase posterior F4, sólo preparación mínima de tablas en arquitectura; fuera de MVP funcional efectivo).

# 6. Usuarios / Personas
- Operador interno: gestiona incidencias, valida pagos dudosos, reprograma.
- Administrador: configura actividades, proveedores, usuarios y revisa métricas.
- Cliente final: interactúa por WhatsApp para informarse y reservar.
- Proveedor: recibe notificaciones de reserva confirmada (pasivo en MVP).

# 7. Historias de Usuario (Selección Prioritaria MVP)
1. Como cliente quiero iniciar una conversación y recibir preguntas claras para proporcionar fecha y nº de personas.
2. Como sistema quiero solicitar el comprobante tras enviar instrucciones de pago si la reserva pasó a awaiting_payment.
3. Como operador quiero ver en el panel reservas pendientes de comprobante para priorizar seguimiento.
4. Como sistema quiero validar automáticamente el importe del comprobante para acelerar confirmación.
5. Como sistema quiero notificar al proveedor cuando la reserva se confirma para garantizar ejecución.
6. Como operador quiero filtrar reservas por estado (awaiting_payment, payment_submitted, payment_verifying) para gestionar cola.
7. Como administrador quiero ver métricas daily (nuevas reservas, pagos, confirmaciones) para evaluar rendimiento.
8. Como sistema quiero detectar intents básicos para encaminar conversación sin bloquear por intentos ambiguos.

# 8. Requisitos Funcionales Detallados (MVP)
RF1 Webhook inbound WhatsApp persiste evento, normaliza número, vincula/crea customer y conversation.
RF2 Clasificador intención v1 (reglas + keywords + fallback LLM) etiqueta mensaje y retorna slots extraídos simples.
RF3 Router de estado (FSM) actualiza contexto y decide siguiente acción (preguntar falta de slot, ofrecer instrucciones pago, confirmar etc.).
RF4 Creación de reserva cuando se dispone de actividad + fecha + personas (status=awaiting_payment inicial si requiere pago por adelantado).
RF5 Emisión instrucciones pago (plantilla) con importe calculado (pricing base + posibles ajustes simples).
RF6 Recepción comprobante: almacenar media (URL) + crear registro payment_proof + lanzar OCR (reserva pasa a payment_submitted / payment_verifying según pipeline).
RF7 Validación OCR: extraer texto, buscar importe numérico, comparar con esperado; si coincide → payment.status=confirmed y reserva→confirmed; si no → payment.status=rejected o ruta a manual_review (reserva vuelve a awaiting_payment o queda en payment_verifying según política reintentos).
RF8 Confirmación reserva: enviar WhatsApp + email cliente + notificación proveedor; reserva estado=confirmed.
RF9 Panel: login, tabla reservas (filtros: estado, fecha), vista detalle (datos cliente, actividad, pago, comprobante, timeline eventos).
RF10 Registro eventos auditable (audit_log + logs_eventos) consultable.
RF11 Métricas expuestas (endpoint /metrics o integración Prometheus) con contadores clave.
RF12 Reintentos envío mensaje en caso de error API (x3 exponencial) + DLQ manual si falla.
RF13 Expiración automática de reservas en awaiting_payment tras TTL configurable (ej. 24h) generando transición a expired y log de razón.
RF14 Recordatorio automático de comprobante a las X horas (ej. 6h) si sigue awaiting_payment (workflow n8n) sin duplicar mensajes (idempotencia).
RF15 Purga programada de archivos originales de comprobantes tras 90 días conservando hashes/metadatos (job diario) + cola panel manual_review para comprobantes en estado verifying o rechazados para reevaluación.
RF16 Implementación cola manual_review en panel: listado, toma de decisión (aceptar/rechazar) aplicando transición consistente.
RF17 Circuit breaker soft para WhatsApp API: detección ráfaga errores, pausa temporal reintentos y métrica de estado.

# 9. Requisitos No Funcionales
- Seguridad: enmascarar email y teléfono en logs no necesarios; HTTPS en transporte; roles RBAC panel (admin, operator/agent, webhook, system); política retención comprobantes 90 días cifrados (hashes y metadatos persistentes); minimización PII (sin texto OCR completo en logs).
- Rendimiento: p95 respuesta webhook <1.5s (excluyendo tareas async OCR / notificaciones).
- Escalabilidad inicial: soportar 50–100 conversaciones/día (target recursos modestos VPS + Supabase; Redis sólo si métricas lo justifican >1k conv/día).
- Observabilidad: métricas: total_messages, reservations_created, payments_validated, intent_unclassified, ocr_failures, ocr_latency_seconds, webhook_error_rate, payment_verification_duration_seconds.
- Fiabilidad: reintento idempotente para creación de reserva y validación comprobante; uso header Idempotency-Key en operaciones críticas (crear reserva, subir comprobante, confirmar).
- Resiliencia externa: circuit breaker soft (WhatsApp / email) + rate limiting en proxy.
- Trazabilidad: cada cambio estado reserva genera audit_log + registro en reservation_state_transitions.
- Mantenibilidad: contratos tipados centralizados (shared-types) evitando divergencias; OpenAPI 3.1 generado automáticamente.
- Backup & RPO: snapshot diario DB (RPO ≤24h) y verificación restauración mensual (RTO objetivo <4h) [detallar en arquitectura ops].

# 10. Modelo de Datos (Resumen)
Basado en `entities-mvp.md` con tablas: activity, provider, customer, reservation, payment, payment_proof, conversation, message, audit_log, webhook_event, user. Estados y enums conforme documento entidades.

# 11. Integraciones Externas
- WhatsApp Cloud API (webhook + send message).
- OCR: Tesseract local o servicio (abstract interface). PoC: proceso batch en worker asíncrono.
- Email (SendGrid / SMTP) para confirmaciones.
- (Opcional) Prometheus scrape /metrics.

# 12. Arquitectura / Componentes
- n8n orchestación: workflows clave (inbound_router, payment_request, payment_proof_processing, reservation_confirm, reminders).
- Postgres + Prisma/SQL migrations.
- Servicio OCR (container sidecar) + cola Redis para jobs.
- Panel Next.js (SSR) consumiendo API interna (REST simple o n8n HTTP nodes expuestos detrás de gateway).
- Storage comprobantes: bucket S3/Supabase Storage (firma temporal en panel).

# 13. Flujos Principales
1. Inbound Mensaje → Clasificar → FSM decide → Solicitar datos faltantes o crear reserva / solicitar pago.
2. Envío Instrucciones Pago → Espera comprobante (timer recordatorio 6h) → Recepción → OCR → Validar → Confirmar.
3. No disponibilidad → ofrecer alternativas (lookup actividades similares por categoría/ubicación).
4. Post-confirmación → Notificación proveedor + email cliente.

# 14. Estados y Transiciones (Reserva)

FSM Actualizada (alineada con arquitectura):

Estados: pending, awaiting_payment, payment_submitted, payment_verifying, confirmed, cancelled, expired

Transiciones principales:
- pending → awaiting_payment (slots completos / pricing calculado)
- awaiting_payment → payment_submitted (comprobante subido)
- payment_submitted → payment_verifying (OCR iniciado / en cola)
- payment_verifying → confirmed (importe válido)
- payment_verifying → awaiting_payment (importe inválido / retry)
- awaiting_payment → expired (timeout TTL)
- pending|awaiting_payment → cancelled (client_cancel)
- confirmed → cancelled (admin_cancel policy)

Estados eliminados / diferidos:
- completed (se pospone hasta introducir post-actividad; fuera de alcance MVP actual)
- payment_received (desglosado ahora en payment_submitted + payment_verifying para mayor granularidad del pipeline OCR)

Mapping antiguo → nuevo:
- payment_received → payment_submitted / payment_verifying según etapa
- completed → (futuro) potencial estado post-actividad; hoy se mantiene en confirmed hasta cierre operativo.

Reglas clave:
- Sólo awaiting_payment puede expirar.
- confirmed es terminal salvo cancelación administrativa.
- Reintentos limitados comprobante configurable (ej. 2) antes de escalar manual_review.

# 15. Roadmap / Fases
F1 (Sem 1-2): Webhook, intents básicos, creación reserva, instrucciones pago, panel lectura simple.
F2 (Sem 2-3): OCR + flujo comprobante, validación automática, confirmación + notificaciones, panel pagos.
F3 (Sem 3-4): Métricas Prometheus, mejoras panel (filtros, auditoría), recordatorios, alternativas automáticas simple.
F4 (Sem 4-6): RAG conocimiento actividades/políticas, optimización intents ML, dashboards ampliados, hardening seguridad.

# 16. Criterios de Aceptación (MVP Go-Live)
CA1 Flujo completo reserva confirmada (pending→awaiting_payment→payment_submitted→payment_verifying→confirmed) sin intervención humana para caso simple (actividad existente + pago correcto).
CA2 Panel muestra reservas y estados actualizándose en <5s tras evento (polling o websocket simple) e incluye filtros para awaiting_payment, payment_submitted, payment_verifying.
CA3 OCR con ≥80% de acierto importe esperado en comprobantes legibles; latencia media verificación <30s y p95 <60s.
CA4 Métricas expuestas (incluyendo ocr_latency_seconds, webhook_error_rate) y contadores incrementan correctamente tras eventos simulados.
CA5 Logs auditables de cada transición estado disponibles (audit_log + reservation_state_transitions) con correlation_id.
CA6 Purga de comprobantes >90 días elimina binario y preserva hashes (prueba controlada).

# 17. Métricas Técnicas / Calidad
- Coverage flujos n8n test: smoke de nodos críticos (simulación inbound).
- Ratio mensajes sin intent → <15% tras primera iteración ML/reglas.
- Latencia OCR job promedio <30s (cola baja).

# 18. Riesgos y Mitigaciones
R1 Retrasos proveedor → Alternativas + recordatorios → fallback escalado humano.
R2 OCR bajo desempeño → Ajustar thresholds + cola revisión manual + dataset incremental.
R3 Escalada volumen mensajes → Añadir caching / batching clasificación + horizontalizar n8n workers.
R4 Pérdida de mensajes webhook → Persistir raw webhook_event y reintentos idempotentes.
R5 Fugas PII en logs → Filtro sanitizador + revisión seguridad.
R6 Desalineación estados (PRD vs implementación) → Contrato único shared-types + revisión FSM en grooming inicial cada sprint.
R7 Abuso API (rate limit) → Rate limiting proxy + circuit breaker soft + métricas error.
R8 Crecimiento almacenamiento comprobantes > política → Purga automática 90d + alertas si job falla.

# 19. Supuestos
- Credenciales WhatsApp listas antes Sprint 1.
- Lista actividades inicial cargada manualmente (seed script) antes pruebas E2E.
- Operador disponible para manual_review horario laboral.

# 20. Out of Scope (Reiteración)
Conciliación bancaria, multimoneda, factura fiscal, multi-tenant, reembolsos automáticos, reputación proveedores avanzada, canal inbound email.

# 21. Anexos
- Detalle intents y entidades: ver `analisis-conversaciones.md` secciones 4 y 5.
- Esquema completo ER y campos: ver `entities-mvp.md`.
- Diagramas de flujos conversacionales: ver `flujos-interacciones-clientes.md`.
- Propuesta detallada fases y variaciones: ver `prd-propuesta-c.md`.

# 22. Próximos Pasos Inmediatos
1. Validar este PRD actualizado (FSM y nuevos RF) con stakeholders (marcar secciones CHANGE si se modifica).
2. Generar migraciones SQL a partir del modelo entidades (ya definidas en arquitectura) y añadir triggers updated_at.
3. Definir mapping intent→acción (tabla FSM) y crear backlog de historias faltantes (RF13–RF17 desglosar en historias).
4. Preparar dataset arranque (ej. 30 ejemplos anotados) para intent classifier v1.
5. Diseñar job purga comprobantes (90d) + prueba de restauración backup base.
6. Definir métricas dashboards iniciales (lista mínima) y alertas umbral.
7. Redactar definiciones DoR/DoD por epic.
8. Implementar workflow inbound siguiendo `workflow-orchestration-guidelines.md` (versión mínima hasta awaiting_payment + pago) y versionarlo en repo.

---
CHANGE LOG
- 1.1.0 (2025-08-30): Alineación FSM con arquitectura, nuevos RF (13-17), política retención detallada, métricas ampliadas, riesgos adicionales.
- 1.0.0 (2025-08-30): Versión inicial generada automáticamente a partir de documentos base.
