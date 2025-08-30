# Epic 1. Conversational Inbound & Intent Orchestration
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
