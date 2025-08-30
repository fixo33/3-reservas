# Análisis de Conversaciones (10 casos reales)

## 1. Objetivo
Extraer patrones conversacionales, intenciones, entidades, estados y oportunidades de automatización para: (a) diseñar el Agente de Reservas (Opción C) en n8n + LLM + BDD, (b) definir modelo de datos y eventos para el dashboard administrativo, (c) priorizar mejoras y features futuras.

## 2. Metodología
Lectura cualitativa de 10 hilos reales. Se identifican: fases del journey, intenciones primarias/secundarias, entidades clave (slots), fricciones, triggers de cambio de estado, oportunidades de RAG y decisiones que hoy dependen de humano.

## 3. Journey Conversacional Canonizado
1. Inicio / Saludo
2. Descubrimiento (qué actividad / validación encaje)
3. Calificación (fecha, nº personas, edades, nivel, localización)
4. Consulta de disponibilidad (proveedor / BDD / manual)
5. Presentación de alternativas (si no disponible / variaciones: duración, ubicación, tipo)
6. Aclaración logística (material, horario, punto encuentro, clima, menores, duración real)
7. Cierre económico (precio, desglose, diferencias detectadas, política variaciones)
8. Intento de reserva → Solicitud de datos para pago
9. Pago y comprobante (transferencia / Bizum / posible Stripe futuro)
10. Validación / registro reserva (confirmación + email + contacto proveedor)
11. Pre-actividad (recordatorios, envío ubicación, resolución últimas dudas)
12. Post-actividad (feedback, reseña, cupón / cross-sell)
13. Cambios / cancelaciones / reprogramaciones

## 4. Taxonomía de Intenciones (Intent Set v1)
Primarias:
- CONSULTAR_ACTIVIDAD
- CONSULTAR_DISPONIBILIDAD
- CONSULTAR_PRECIO
- CONSULTAR_LOGISTICA (ubicación, material, duración, clima, parking)
- COMPARAR_OPCIONES / ALTERNATIVAS
- INICIAR_RESERVA
- PROPORCIONAR_DATOS_PAGO
- ENVIAR_COMPROBANTE
- CONFIRMAR_PAGO (estado)
- SOLICITAR_CONFIRMACION (email / WhatsApp)
- PREGUNTAR_ERROR_PRECIO / DISCREPANCIA
- SOLICITAR_CAMBIO / REPROGRAMACION
- SOLICITAR_CANCELACION
- CONSULTAR_POLITICA (devolución, menores, playa vs temporada alta)
- CONSULTAR_METEOROLOGIA / IMPACTO
- PREGUNTAR_NIVEL / APTITUD / SEGURIDAD
- AGRUPAR_ACTIVIDADES / PLANIFICACION_ITINERARIO
- CONSULTAR_ALOJAMIENTO (no core, pero aparece)
- SOLICITAR_FACTURA (implícito, no aparece pero probable)
- CONFIRMAR_ASISTENCIA / PRE_EVENTO
- DAR_FEEDBACK_POSITIVO
- SOLICITAR_REEMBOLSO (implícito vía políticas)
- PREGUNTAR_ID_PROVEEDOR / CONTACTO

Secundarias / contexto:
- SMALL_TALK / AFECTO
- AGRADECIMIENTO
- DISCULPA
- HUMOR / EMPATIA

Triggers de Escalado Humano:
- DISCREPANCIA_PRECIO
- FALTA_DISPONIBILIDAD + NEGOCIACION
- SOLICITUDES NO OFERTADAS (alojamientos)
- CAMBIO_ULTIMA_HORA / REPROGRAMACION

## 5. Entidades / Slots (con tipos sugeridos)
- actividad_id (string)
- categoria (enum: caballos, surf, granja, joyería, etc.)
- ubicacion (string / geohash)
- fecha (date)
- hora_preferida (time / interval)
- duracion (int minutos)
- personas_total (int)
- adultos (int)
- menores (int)
- edades (array<int>)
- experiencia_nivel (enum: ninguno, básico, medio, avanzado)
- precio_unitario (decimal)
- precio_total (decimal)
- moneda (EUR fixed por ahora)
- metodo_pago (enum: transferencia, bizum, stripe_future)
- estado_pago (enum: pendiente, enviado_comprobante, verificado, rechazado, en_revision)
- comprobante_url (string)
- email_cliente (email)
- nombre_cliente (string)
- canal_origen (enum: whatsapp, web, referral)
- proveedor_id (string)
- estado_reserva (enum: iniciado, pendiente_pago, en_validacion, confirmado, cancelado, reprogramado, completado, no_show)
- motivo_cambio (string enum)
- clima_relevante (bool)
- politica_especial (enum: menores, temporada_alta_playa, etc.)
- codigo_descuento (string)
- link_reseña_enviado (bool)
- reseña_recibida (bool)

## 6. Modelo de Estado de la Reserva (FSM simplificada)
INICIO → CALIFICACION → BUSCANDO_DISPONIBILIDAD → OFERTANDO_OPCIONES → PENDIENTE_DECISION_CLIENTE → PENDIENTE_PAGO → PAGO_ENVIADO → VALIDANDO_PAGO → CONFIRMADA → PRE_EVENTO → EN_CURSO (opcional) → COMPLETADA → POST_SEGUIMIENTO → CERRADA

Transiciones especiales: PENDIENTE_PAGO → (timeout) → SEGUIMIENTO_PENDIENTE; CONFIRMADA → SOLICITUD_REPROGRAMACION → REPROGRAMADA.

## 7. Eventos (Logging/Estructura para observabilidad/RAG)
- message_received {from:user|agent, intent, raw_text}
- reservation_created {reserva_id, actividad_id, slots}
- availability_checked {actividad_id, fecha, resultado}
- alternative_offered {lista_opciones}
- price_presented {precio_total, desglose}
- discrepancy_detected {precio_prev, precio_actual, causa}
- payment_requested {metodo, importe}
- payment_proof_received {reserva_id}
- payment_validated {reserva_id, status}
- reservation_confirmed {reserva_id}
- reminder_sent {tipo}
- provider_notified {proveedor_id}
- post_feedback_requested {reserva_id}
- review_link_sent
- reprogram_request {reserva_id, nueva_fecha}
- cancellation_request {reserva_id, motivo}
- escalation_triggered {razon}

## 8. Heurísticas y Reglas Detectadas
- Siempre se solicita pago antes de confirmar y enviar email + contacto proveedor.
- Bizum requiere captura (ausencia de justificante explícito en algunos casos → pedir screenshot).
- Discrepancia de precio: pedir disculpas, explicar componente (desplazamiento) y reafirmar valor.
- Menores: limitar ciertas actividades o exigir acompañamiento (regla de caballos <14 años).
- Temporada alta limita rutas (playa) → política condicional por periodo.
- Después del pago: pedir email antes de enviar confirmación.
- Post-actividad: siempre enviar: (a) descuento, (b) link reseña.
- Cambios última hora: reprogramación sin fricción (si proveedor confirma) -> estado especial.

## 9. Conocimiento para RAG (Colecciones)
1. Actividades (descripción, duración, ubicación, políticas, precios base, variaciones)
2. Políticas (cancelación, menores, temporada alta, clima, reembolsos)
3. Logística (material incluido, punto encuentro, parking, necesidades eléctricas, equipamiento adicional)
4. Pagos (métodos, pasos, qué es un comprobante válido, tiempos confirmación)
5. Proveedores (contacto, cobertura geográfica, lead time confirmación)
6. Scripts conversacionales (plantillas para: solicitud pago, disculpa error, seguimiento post-actividad, reprogramación)
7. Recomendaciones / Itinerarios (plantillas adaptativas según perfil: familia, pareja, nivel 0, con niños pequeños)

## 10. Esquema de Dataset de Entrenamiento (JSON ejemplo)
```json
{
  "conversation_id": "abc123",
  "turns": [
    {"role": "user", "text": "Hola, quería reservar surf", "intents": ["INICIAR_RESERVA"], "entities": {"actividad": "surf"}},
    {"role": "agent", "text": "¿Para qué fecha y cuántas personas?", "intents": ["SOLICITAR_SLOTS"], "entities": {}}
  ],
  "final_state": "PENDIENTE_PAGO"
}
```

## 11. Clasificadores / Modelos Necesarios
- Intent classifier (multi-intent; ~25 etiquetas iniciales)
- Entity extraction (actividad, fecha, nº personas, ubicación, método pago, email, horario preferido)
- State tracker (reglas + fallback LLM)
- Payment proof detector (classification: message+media → probable comprobante?)
- Discrepancy detector (precio comunicado vs calculado actual)
- Sentiment / engagement (priorizar follow-up si tono de duda + inactividad)

## 12. Métricas Clave para Dashboard
Embudo:
- Leads (inicio conversación)
- Conversaciones calificadas
- Reservas iniciadas
- Pagos solicitados
- Pagos recibidos
- Reservas confirmadas
- Feedback recibido
- Reseñas generadas

Operativas:
- Tiempo medio: primer mensaje → solicitud pago
- Tiempo medio: comprobante recibido → confirmación
- Ratio abandono post-solicitud pago
- Ratio discrepancias precio
- % escalados a humano
- Reprogramaciones / cancelaciones por causa
- Actividad más consultada vs más reservada (gap interés→conversión)
- NPS proxy (sentiment + reseñas)

Calidad Datos:
- % mensajes sin clasificación automática
- % entidades críticas ausentes (fecha, nº personas) tras N turnos

## 13. Oportunidades de Automatización / Mejora
| Área | Oportunidad | Implementación Inicial |
|------|-------------|------------------------|
| Discrepancias Precio | Validar precio + desplazamiento antes de enviar | Pre-check en n8n + función pricing |
| Recordatorios Pago | Mensaje automático tras X horas sin comprobante | Job programado / cola Redis |
| Validación Comprobante | OCR + heurística importe + IBAN | PoC con Tesseract + regex |
| Alternativas | Si no disponible: sugerir automáticamente similar por proximidad | Embeddings + filtro categoría |
| Políticas Temporada | Mensajería condicional (playa, monitores) | Feature flag por fecha |
| Seguimiento Post | Programar follow-up + cupón + link reseña | Evento en cola differida |
| Itinerarios | Generación semi-automática personalizada | Prompt templating + RAG |
| Detección Intención Alojamiento | Redirigir / clarificar alcance | Intent + respuesta fija |
| Reprogramación | Flujo simplificado con actualización estado | Endpoint PATCH reserva |

## 14. Edge Cases / Riesgos
- Comprobante legible pero importe incorrecto (parcial) → estado EN_REVISION.
- Doble pago (cliente reenvía por incertidumbre) → reconciliación.
- Actividad multi-proveedor (selección optimizada por disponibilidad/hora).
- Horarios saturados temporada alta → cola de espera / lista interés.
- Actividades dependientes de clima (surf, paddle) → condicional cancelación / reembolso automático.
- Política menores variable por proveedor.
- Inconsistencias manuales en copy (emojis, duplicados) → normalizar para analytics.

## 15. Diseño de Tablas (Esquema Base Simplificado)
reservas(id, cliente_id, actividad_id, fecha, hora, personas_total, adultos, menores, estado, precio_total, metodo_pago, estado_pago, created_at, updated_at)
clientes(id, nombre, email, telefono, idioma, created_at)
actividades(id, nombre, categoria, duracion_min, base_price, ubicacion, politica_id)
pagos(id, reserva_id, importe, metodo, comprobante_url, estado, raw_ocr_text, hash_comprobante)
mensajes(id, conversation_id, reserva_id, role, intent_detectado, texto, timestamp)
proveedores(id, nombre, contacto, zona, lead_time_horas)
logs_eventos(id, reserva_id, tipo_evento, payload_json, created_at)

## 16. Workflows n8n Recomendados
1. webhook_whatsapp_inbound → clasificadores → router estado → acciones.
2. availability_check -> proveedor_api/manual -> response composer.
3. payment_request & reminder scheduler.
4. payment_proof_processing (media download + OCR + validación).
5. reservation_confirm -> email + proveedor_notification.
6. pre_activity_reminder (T -24h / T -2h).
7. post_activity_followup (reseña + cupón / fallback).
8. discrepancy_resolution (trigger on price mismatch).
9. reprogram_cancellation_flow.
10. knowledge_sync_ETL (actividades + políticas → embeddings store).

## 17. Plantillas Conversacionales (resumido)
- Solicitud datos mínimos: “Perfecto, para continuar necesito fecha, nº de personas (adultos/niños) y si tenéis experiencia previa.”
- Solicitud comprobante: “Cuando hagas el Bizum/transferencia envíame captura para validar y enviarte la confirmación.”
- Discrepancia precio: “Gracias por avisar. El precio inicial no incluía desplazamiento. El total actualizado es X€, ¿te parece bien continuar?”
- No disponibilidad: “Esa franja está ocupada, puedo ofrecerte (a) misma actividad en <alternativa> a las <hora>, (b) actividad similar en <ubicación>.”

## 18. Historias de Usuario Derivadas (Nuevas / Complementarias)
- Como cliente quiero recibir un recordatorio si no envío el comprobante en X horas para no perder mi reserva.
- Como operador quiero ver una lista de discrepancias de precio detectadas automáticamente para corregirlas rápido.
- Como sistema quiero validar que cada reserva confirmada tiene email y comprobante asociado para asegurar completitud.
- Como cliente quiero recibir alternativas automáticamente si mi opción no está disponible para decidir más rápido.
- Como operador quiero un panel de reprogramaciones pendientes para priorizar contacto.

## 19. Roadmap Técnico (Incrementos Cortos)
Wave 1: Intent classifier + slots + FSM reglas
Wave 2: OCR pago + pricing pre-check + reminders
Wave 3: RAG actividades/políticas + alternativas semánticas
Wave 4: Reprogramaciones automáticas + dashboards avanzados

## 20. Recomendación de Documentación
Mantener este análisis separado del `brief.md`. El brief sigue siendo sintético; este documento evoluciona como "Conversational Design Spec". Referenciarlo desde el PRD en sección de anexos.

---
**Próximos Pasos Propuestos:**
1. Añadir referencia desde `brief.md` (si se aprueba).
2. Definir esquema JSON de eventos e iniciar colección de logs.
3. Preparar 20–30 ejemplos anotados iniciales para bootstrap de intent/entity.
4. Diseñar workflow n8n v0 (inbound → router → plantillas). 

¿Deseas que proceda a crear la referencia en el `brief.md` y generar un esquema JSON base para eventos? 
