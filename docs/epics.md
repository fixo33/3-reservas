---
title: Epics – Sistema Automatizado de Reservas WhatsApp
version: 0.1.0
date: 2025-08-30
status: draft
source: prd.md (v1.1.0) + architecture.md (v0.8.0)
---

# Resumen
Este documento define las epics del MVP y fases inmediatas, alineadas con el PRD (v1.1.0) y la Arquitectura. Cada epic incluye: Outcome, KPIs, Alcance, Exclusiones, Dependencias, Riesgos, Métricas, Historias iniciales (map a RF), Historias nuevas (gaps), DoR / DoD específicas y Criterios de éxito.

Formato Historias: `USx.y` donde x = nº epic, y = secuencia. Nuevas historias derivadas (no presentes en sección 7 del PRD) marcadas con `(NEW)`.

Leyenda Prioridad: MUST (necesario para Go-Live MVP), SHOULD (aporta valor alto, puede postergar ligeramente), LATER (post-MVP / fase posterior).

---
## Epic 1. Conversational Inbound & Intent Orchestration
**Outcome:** Mensajes entrantes de WhatsApp se persisten, clasifican y encaminan automáticamente permitiendo recopilar slots y avanzar la reserva con mínima intervención humana.
**Leading KPIs:** % conversaciones que alcanzan awaiting_payment sin intervención (≥60%); % mensajes sin intent <15% (tras iteración 1). 
**RFs Core:** RF1, RF2, parte RF3, RF12 (reintentos envío). 
**Alcance:** Webhook; normalización teléfono; upsert customer/conversation; clasificación (reglas + fallback LLM); extracción slots básicos; FSM decisión siguiente pregunta; reintentos mensajería; correlation / idempotencia inbound.
**Exclusiones:** Memoria avanzada/RAG (Epic 8/ futuro), intents ML entrenado profundo.
**Dependencias:** Credenciales WhatsApp; dataset inicial intents (≥30 ejemplos). 
**Riesgos:** Ambigüedad intent → Mitigación: fallback prompt + logging baja confianza. Saturación n8n → delimitar lógica pesada al backend.
**Métricas Técnicas:** http_request_duration webhook; intent_unclassified_total; messages_total; retries_outbound_total.
**Historias Iniciales:**
- US1.1 (RF1) Persistir evento inbound y crear/vincular customer + conversation.
- US1.2 (RF1) Normalizar número a formato E.164 y generar hash.
- US1.3 (RF2) Clasificar intent con reglas + fallback LLM cuando score < threshold.
- US1.4 (RF2) Extraer slots (actividad, fecha, personas) y almacenar en contexto conversación.
- US1.5 (RF3) FSM decide siguiente prompt basado en slots faltantes.
- US1.6 (RF12) Reintentos envío outbound con backoff e idempotency key.
**Nuevas Historias (NEW):**
- US1.7 (NEW) Correlation ID propagado desde webhook a logs y eventos.
- US1.8 (NEW) Registro intent confidence buckets para métricas.
**Prioridad:** Todas MUST salvo US1.8 (SHOULD).
**DoR (Definition of Ready):** dataset ≥30 ejemplos etiquetados; intents y slots enumerados; endpoint WhatsApp validado con prueba ping.
**DoD (Definition of Done):** 95% llamadas webhook responden <1.5s (p95); cobertura unit tests clasificación ≥70%; métricas intent_unclassified_total expuestas.

## Epic 2. Reservation Core & Pricing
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

## Epic 3. Payment Instruction & Lifecycle
**Outcome:** Emisión consistente de instrucciones de pago y registro payment inicial alineado a reserva.
**RFs Core:** RF5.
**Historias Iniciales:**
- US3.1 (RF5) Generar instrucciones pago plantilla localized (ES/EN).
- US3.2 (RF5) Crear registro payment (status=pending) junto a instrucciones.
- US3.3 (RF5) Enviar mensaje con retry y tracking delivery.
**Nuevas Historias:**
- US3.4 (NEW) Versionado plantillas pago y rollback rápido (SHOULD).
- US3.5 (NEW) Parámetros cálculo (impuestos/fees) externalizados (LATER).
**KPIs:** payment_instruction_to_proof_time (later); instructions_sent_total.
**DoR:** Plantilla aprobada; diccionario variables (amount, method, deadline).
**DoD:** Mensajes contienen correlation_id; fallback reenvío manual documentado.

## Epic 4. Payment Proof & OCR Verification
**Outcome:** Comprobantes capturados y verificados automáticamente con pipeline OCR, habilitando confirmación rápida o revisión manual.
**RFs Core:** RF6, RF7, RF16 (manual_review UI).
**Historias Iniciales:**
- US4.1 (RF6) Subir comprobante y crear payment_proof (status=pending).
- US4.2 (RF6) Calcular sha256 y phash + set expires_at(90d).
- US4.3 (RF6) Lanzar job OCR y transición payment_submitted→payment_verifying.
- US4.4 (RF7) Parsear importe y comparar con esperado.
- US4.5 (RF7) Actualizar estados payment y reserva (confirmed / retry / rejected).
- US4.6 (RF16) Vista panel cola manual_review filtrable.
**Nuevas Historias:**
- US4.7 (NEW) Reintento OCR manual desde panel (SHOULD).
- US4.8 (NEW) Heurística detección duplicados por phash (SHOULD).
- US4.9 (NEW) Regla tolerancia configurable (MUST si pricing variable). 
**KPIs:** ocr_accuracy_rate; payment_verification_duration_seconds; payment_proofs_manual_review_rate.
**DoR:** Tolerancia importe acordada; imagenes ejemplo ≥10; contenedor OCR accesible.
**DoD:** ≥80% acierto dataset prueba; métricas OCR exportadas; logs no contienen texto completo.

## Epic 5. Confirmation & Provider Notifications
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

## Epic 6. Admin Panel & Operational Tools
**Outcome:** Operadores gestionan reservas, pagos y revisión manual con visibilidad estado.
**RFs Core:** RF9, RF16.
**Historias Iniciales:**
- US6.1 (RF9) Login panel con roles.
- US6.2 (RF9) Lista reservas con filtros (status, fecha rango).
- US6.3 (RF9) Detalle reserva (timeline transitions + comprobante).
- US6.4 (RF16) Cola manual_review aceptar/rechazar comprobante.
**Nuevas Historias:**
- US6.5 (NEW) Paginación cursor mensajes conversación (MUST para escalar).
- US6.6 (NEW) Búsqueda por phone hash (SHOULD).
- US6.7 (NEW) Export CSV reservas (LATER).
**KPIs:** panel_response_time p95; manual_review_throughput.
**DoR:** Diseño wireframes básico; endpoints definidos.
**DoD:** Filtros combinables; response <500ms p95 para list ≤50 items.

## Epic 7. Observability & Auditability
**Outcome:** Sistema observable con métricas negocio/técnicas y auditoría completa.
**RFs Core:** RF10, RF11.
**Historias Iniciales:**
- US7.1 (RF11) Endpoint /metrics con contadores y histogramas mínimos.
- US7.2 (RF10) Persistir audit_log en cada transición estado.
- US7.3 (RF10) Exponer reservation_state_transitions en API.
**Nuevas Historias:**
- US7.4 (NEW) Dashboard Grafana base (reservations funnel, OCR, intents) (MUST).
- US7.5 (NEW) Alertas (error rate webhook >X%, ocr_latency p95 >60s) (SHOULD).
- US7.6 (NEW) Correlation ID enforcement middleware (MUST si no cubierto en Epic 1).
**KPIs:** reservas_conversions_total; ocr_latency_seconds; webhook_error_rate.
**DoR:** Lista métricas priorizadas; acceso Prometheus/Grafana.
**DoD:** Dashboards versionados; alertas probadas disparando datos sintéticos.

## Epic 8. Expiration, Reminders & Compliance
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

## Epic 9. Resilience & Platform Operations
**Outcome:** Plataforma robusta ante fallos externos y preparada para escalar moderadamente.
**RFs Core:** RF12 (parte resiliencia), RF17.
**Historias Iniciales:**
- US9.1 (RF17) Implementar circuit breaker soft WhatsApp (contador errores sliding window).
- US9.2 (RF12) DLQ manual para mensajes fallidos tras retries.
- US9.3 (NEW) Middleware Idempotency-Key para endpoints críticos (MUST).
- US9.4 (NEW) Backup snapshot script + verificación (MUST).
**Nuevas Historias:**
- US9.5 (NEW) Health detailed endpoint con dependencias (SHOULD).
- US9.6 (NEW) Canary check WhatsApp API cada X min (LATER).
**KPIs:** circuit_breaker_open_total; api_rate_limit_exceeded_total; backup_success_total.
**DoR:** Umbrales circuit breaker definidos; política backup acordada.
**DoD:** Simulación fallo externo gatilla breaker y se recupera; backup restore test concluido.

---
## Mapeo RF → Epic
| RF | Epic |
|----|------|
| RF1 | 1 |
| RF2 | 1 |
| RF3 | 1 & 2 |
| RF4 | 2 |
| RF5 | 3 |
| RF6 | 4 |
| RF7 | 4 |
| RF8 | 5 |
| RF9 | 6 |
| RF10 | 7 |
| RF11 | 7 |
| RF12 | 1 & 9 |
| RF13 | 8 |
| RF14 | 8 |
| RF15 | 8 |
| RF16 | 4 & 6 |
| RF17 | 9 |

---
## Backlog Consolidado (Listado Historial Inicial)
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
## Definition of Ready (Global)
Una historia se considera READY si: objetivo claro, criterios aceptación definidos (Given/When/Then o lista bullets), dependencias externas identificadas y disponibles, mock/plantilla aprobada (si aplica), impacto en métricas/mejoras identificado, riesgos conocidos documentados.

## Definition of Done (Global)
Código mergeado en main, tests automatizados (unit >60% línea en módulo afectado o prueba E2E para flujo), métricas/ logs añadidos si relevante, documentación mínima (README sección módulo o comentario JSDoc), revisión seguridad PII (sin datos sensibles en logs), no hay TODO críticos sin issue asociado, CI verde.

## Próximos Pasos
1. Priorizar MUST de Epics 1 y 2 para Sprint 1 (Secuenciar: US1.1→1.5 + US2.1→2.3 en paralelo si recursos). 
2. Grooming detallado  (añadir criterios aceptación por historia). 
3. Incorporar estimaciones (story points) y capacidad equipo.
4. Generar tablero (columns: Backlog, Ready, In Progress, Review, Done) + swimlanes por Epic.
5. Revisar semanalmente métricas baseline para comparar post-Go-Live.

---
Changelog
- 0.1.0 (2025-08-30): Versión inicial epics y backlog consolidado.
