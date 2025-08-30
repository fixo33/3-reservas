# 18. Riesgos y Mitigaciones

R1 Retrasos proveedor → Alternativas + recordatorios → fallback escalado humano.
R2 OCR bajo desempeño → Ajustar thresholds + cola revisión manual + dataset incremental.
R3 Escalada volumen mensajes → Añadir caching / batching clasificación + horizontalizar n8n workers.
R4 Pérdida de mensajes webhook → Persistir raw webhook\_event y reintentos idempotentes.
R5 Fugas PII en logs → Filtro sanitizador + revisión seguridad.
R6 Desalineación estados (PRD vs implementación) → Contrato único shared-types + revisión FSM en grooming inicial cada sprint.
R7 Abuso API (rate limit) → Rate limiting proxy + circuit breaker soft + métricas error.
R8 Crecimiento almacenamiento comprobantes > política → Purga automática 90d + alertas si job falla.
