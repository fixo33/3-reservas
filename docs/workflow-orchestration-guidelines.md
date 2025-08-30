---
title: Guía Implementación Workflows n8n – Inbound & Core
version: 0.1.0
date: 2025-08-30
status: draft
sources:
  - architecture.md (v0.8.0)
  - prd.md (v1.1.0)
  - epics.md (v0.1.0)
---

# Objetivo
Documentar la estrategia recomendada para construir el primer (y sucesivos) workflows n8n del sistema de reservas, priorizando rapidez de entrega, control de costos (tokens/LLM), trazabilidad y mantenibilidad (versionado en repo). Esta guía cubre: enfoque de intervención, alcance del primer workflow, convenciones, blueprint de nodos y uso prudente del MCP n8n.

## 1. Epic de Inicio
- Se inicia en **Epic 1: Conversational Inbound & Intent Orchestration**, incluyendo un corte vertical mínimo de Epics 2 y 3 para llegar hasta `awaiting_payment` y envío de instrucciones de pago.

## 2. Modelo de Intervención
| Opción | Pros | Contras | Decisión |
|--------|------|---------|----------|
| Solo humano | Control credenciales | Más lento, riesgo inconsistencia |  |
| Solo agente (MCP) | Automatización | Acceso bloqueado, alto consumo tokens |  |
| **Híbrido** | Diseño + JSON por agente; montaje, credenciales y test humano | Requiere coordinación | **Elegida** |

## 3. Alcance Primer Workflow (`wf_inbound_router_v1`)
Objetivo: Transformar un webhook WhatsApp en acciones de negocio: upsert customer/conversation, clasificar intent/slots, decidir siguiente paso (preguntar slot, crear reserva, emitir instrucciones pago) y responder al usuario.

## 4. Convenciones
- Carpeta repo: `orchestrator/workflows/` (añadir README).
- Archivo JSON: `wf_inbound_router_v1.json`.
- Numeración nodos: saltos de 10 (`10_`, `20_`) para insertar sin renombrar.
- Nombre nodo: `<NN>_<Dominio>_<Accion>` p.ej. `30_Intent_Rules`.
- Output estándar Function: 
```json
{
  "correlationId": "req_01H...",
  "conversationId": "conv_...",
  "customerId": "cust_...",
  "intent": { "label": "reserve", "confidence": 0.82 },
  "slots": { "activity": "kayak", "date": "2025-09-01", "partySize": 4 },
  "missingSlots": ["date"],
  "action": "ASK_SLOT"
}
```
- Correlation ID: generar si no viene (`req_<ulid>`), propagar en headers (`X-Correlation-ID`).

## 5. Blueprint Nodos (Versión Mínima)
| Nº | Tipo Nodo | Nombre | Función | Entradas / Salidas Clave |
|----|-----------|--------|---------|--------------------------|
| 10 | Webhook | 10_Webhook_Inbound | Recibe evento WhatsApp | Body bruto, headers |
| 20 | Function | 20_NormalizePhone | E.164 + hash SHA256 | phoneE164, phoneHash |
| 30 | HTTP Request | 30_UpsertConversation | POST `/conversations/inbound` | conversationId, customerId |
| 40 | Function | 40_ExtractText | Texto principal / flags media | text, hasMedia |
| 50 | Switch/IF | 50_Intent_Rules | Clasificación reglas | intent.label, confidence |
| 60 | IF + LLM (opcional) | 60_Intent_FallbackLLM | Sólo si confidence <0.6 | intent.label/confidence |
| 70 | Function | 70_BuildIntentObject | Normaliza salida reglas/LLM | intent, slots prelim |
| 80 | HTTP Request | 80_UpdateContext | PATCH `/conversations/{id}/context` | context actualizado |
| 90 | Function | 90_DecideAction | Determina acción FSM light | action, missingSlots |
| 100 | IF | 100_Action_CreateReservation | Ruta crear reserva | — |
| 110 | HTTP Request | 110_CreateReservation | POST `/reservations` | reservationId |
| 120 | IF | 120_Action_SendPaymentInstr | Ruta instrucciones pago | — |
| 130 | HTTP Request | 130_CreatePayment | POST `/payments` (si no existe) | paymentId |
| 140 | HTTP Request | 140_SendPaymentInstr | POST `/messages/payment-instructions` | ack |
| 150 | Function | 150_ComposeReply | Plantilla respuesta usuario | replyText |
| 160 | HTTP Request | 160_SendWhatsAppMessage | Envío mensaje final | status |
| 170 | Function | 170_ResponsePayload | Minimiza salida | { ok: true } |
| 180 | Respond to Webhook | 180_Reply | 200 JSON | HTTP response |

## 6. Lógica Acción (FSM Light en Nodo 90)
| Condición | Acción |
|-----------|--------|
| Slots incompletos | ASK_SLOT |
| Slots completos y sin reserva | CREATE_RESERVATION |
| Reserva en `awaiting_payment` sin payment creado | SEND_PAYMENT_INSTRUCTIONS |
| Caso contrario | ACK (responder confirmación / eco) |

## 7. Reglas Intent (Ejemplo Simplificado)
- `reserve|reservar|quiero reservar` → intent=`reserve`
- Regex fecha `\b\d{4}-\d{2}-\d{2}\b` → slot `date`
- Número 1–20 tras palabras `personas|pax` → slot `partySize`
- Palabras actividad (lista seed: kayak, rafting, senderismo) → slot `activity`

## 8. Uso LLM (Fallback Controlado)
Activar sólo si: `confidence < 0.6 OR intent='unknown'`. Prompt compacto:
```
You are a classifier. Given user message return JSON {intent, confidence (0-1), slots{activity?,date?,partySize?}}. Activity list: kayak, rafting, senderismo. Date format YYYY-MM-DD.
Message: "<texto>"
```
Truncar historial a últimos 3 mensajes concatenados si se necesita contexto.

## 9. Buenas Prácticas n8n
- Cortar workflows: inbound, payment_proof, reminders, expirations.
- No almacenar credenciales en Function nodes (usar cred refs).
- Reintentos: configurar en HTTP nodes (3 intentos exponential) + lógica idempotente backend.
- Logs sensibles: sanitizar números y emails en Functions antes de debug.
- Fail Fast: tiempo máximo LLM (<3s) timeout para no bloquear webhook.

## 10. Estrategia Versionado
- Cambios breaking → incrementar sufijo: `wf_inbound_router_v2.json`.
- Mantener carpeta `deprecated/` para versiones previas hasta desactivación.
- Changelog en cabecera JSON (campo `notes`).

## 11. Validación Pre-Deploy (Checklist)
- [ ] Endpoints backend responden 2xx (mock o real).
- [ ] Test manual: mensaje con slots completos crea reserva + payment instructions.
- [ ] Test mensaje parcial pide slot faltante correcto.
- [ ] Intent desconocido dispara fallback LLM y no rompe tiempo (<1.5s p95).
- [ ] Correlation ID presente en logs backend y n8n (muestra sample).
- [ ] Reintento nodo envío WhatsApp simulado (forzar 500) y se evita duplicado (idempotency-key).

## 12. Uso del MCP n8n (Opcional)
Recomendado sólo para:
- `list_nodes` → inventario rápido.
- `validate_node_operation` → asegurar campos obligatorios HTTP/LLM.
- `get_node_documentation` → snippet mínimo.
Evitar generar workflow completo (coste tokens). Dividir en sub-consultas por grupo de nodos.

Prompt ejemplo validación HTTP node:
```
Validar nodo HTTP Request n8n para POST /api/v1/reservations. Campos: URL env(API_BASE_URL), path /api/v1/reservations, método POST, headers {Authorization: Bearer {{ $env.API_KEY }}, X-Correlation-ID}, body JSON {activity_id, customer_id, start_date, end_date, party_size}. Devuélveme sólo campos obligatorios y ejemplos sin descripciones largas.
```

## 13. Próximos Workflows
- `wf_payment_proof_processing_v1`: manejar media webhook, crear proof, lanzar OCR.
- `wf_payment_reminder_v1`: cron; enviar recordatorio 6h.
- `wf_reservation_expirer_v1`: cron; transición a expired.

## 14. Riesgos Específicos
| Riesgo | Mitigación |
|--------|------------|
| Drift JSON vs instancia | Exportar tras cada cambio manual y commit | 
| Duplicados reserva por reintentos | Header Idempotency-Key + comprobación backend |
| LLM latencia alta | Umbral fallback + timeout + cache intent (futuro) |
| Exposición PII | Sanitizar en Function antes de log |

## 15. Métricas a Instrumentar Desde Inicio
- `intent_unclassified_total`
- `workflow_inbound_duration_seconds` (timer Function inicio/fin)
- `instructions_sent_total`
- `retries_outbound_total`

## 16. Checklist Go-Live Workflow Inbound
- [ ] 3 casos prueba: slots completos / slots faltantes / intent ambiguo.
- [ ] Reserva creada visible en panel (mock si panel no listo).
- [ ] Instrucciones pago enviadas (payload correcto).
- [ ] Métricas base recogidas 24h.
- [ ] Documentado en README orchestrator.

---
Changelog
- 0.1.0 (2025-08-30): Versión inicial guía.
