# 8. Requisitos Funcionales Detallados (MVP)

RF1 Webhook inbound WhatsApp persiste evento, normaliza número, vincula/crea customer y conversation.
RF2 Clasificador intención v1 (reglas + keywords + fallback LLM) etiqueta mensaje y retorna slots extraídos simples.
RF3 Router de estado (FSM) actualiza contexto y decide siguiente acción (preguntar falta de slot, ofrecer instrucciones pago, confirmar etc.).
RF4 Creación de reserva cuando se dispone de actividad + fecha + personas (status=awaiting\_payment inicial si requiere pago por adelantado).
RF5 Emisión instrucciones pago (plantilla) con importe calculado (pricing base + posibles ajustes simples).
RF6 Recepción comprobante: almacenar media (URL) + crear registro payment\_proof + lanzar OCR (reserva pasa a payment\_submitted / payment\_verifying según pipeline).
RF7 Validación OCR: extraer texto, buscar importe numérico, comparar con esperado; si coincide → payment.status=confirmed y reserva→confirmed; si no → payment.status=rejected o ruta a manual\_review (reserva vuelve a awaiting\_payment o queda en payment\_verifying según política reintentos).
RF8 Confirmación reserva: enviar WhatsApp + email cliente + notificación proveedor; reserva estado=confirmed.
RF9 Panel: login, tabla reservas (filtros: estado, fecha), vista detalle (datos cliente, actividad, pago, comprobante, timeline eventos).
RF10 Registro eventos auditable (audit\_log + logs\_eventos) consultable.
RF11 Métricas expuestas (endpoint /metrics o integración Prometheus) con contadores clave.
RF12 Reintentos envío mensaje en caso de error API (x3 exponencial) + DLQ manual si falla.
RF13 Expiración automática de reservas en awaiting\_payment tras TTL configurable (ej. 24h) generando transición a expired y log de razón.
RF14 Recordatorio automático de comprobante a las X horas (ej. 6h) si sigue awaiting\_payment (workflow n8n) sin duplicar mensajes (idempotencia).
RF15 Purga programada de archivos originales de comprobantes tras 90 días conservando hashes/metadatos (job diario) + cola panel manual\_review para comprobantes en estado verifying o rechazados para reevaluación.
RF16 Implementación cola manual\_review en panel: listado, toma de decisión (aceptar/rechazar) aplicando transición consistente.
RF17 Circuit breaker soft para WhatsApp API: detección ráfaga errores, pausa temporal reintentos y métrica de estado.
