# Propuesta de soluciones — Agente Autónomo de Reservas (n8n)

Breve: aquí están las 3 propuestas —empezando por la menos costosa—, el mapeo a los requisitos mínimos, estimaciones y siguientes pasos.

## Plan corto
- Incluir checklist de requisitos mínimos.
- Presentar Propuesta A (básica), B (intermedia) y C (completa), ordenadas de menor a mayor coste.
- Añadir estimaciones, riesgos, supuestos y siguientes pasos concretos.

---

## Checklist de requisitos (mínimos) — cobertura requerida
- Comunicación por WhatsApp vía API (p. ej. WhatsApp Cloud o Twilio).
- Respuesta a FAQs y gestión de consultas.
- Toma de decisiones autónoma dentro del flujo de reserva.
- Escalado a agente humano cuando corresponda.
- Historial completo de conversaciones.
- Mensaje de confirmación por WhatsApp al cliente.
- Multilingüe (español / inglés).
- Conexión a la base de datos de actividades.
- Consulta de disponibilidad, precios y detalles.
- Comunicación automática con proveedores (por WhatsApp).
- Confirmación al proveedor por WhatsApp y por email.
- Guía para pagos (transferencia / BIZUM).
- Recepción y validación automática de comprobantes (MVP).
- Email de confirmación al cliente.
- Generación opcional de enlaces de Stripe.
- Diseño n8n escalable y robusto.
- Logging y registro de errores.

---

## Suposiciones clave
- Para la propuesta básica se propone usar Supabase + Google Drive como fuente/almacenamiento para reducir costes de infraestructura.
- LLM: OpenAI (gpt-5-nano) por coste/velocidad; como opción, gpt-5 en versiones posteriores.
- OCR: Tesseract (self-hosted) en la propuesta muy económica; OCR en la nube para las propuestas B y C.

---

## Contrato mínimo (inputs / outputs / criterios)
- Inputs: webhook de WhatsApp (texto y media), registro de actividades (base de datos) e imagen del comprobante.
- Outputs: mensajes por WhatsApp a cliente y proveedor, email(s) de confirmación, y registro de reservation/payment en la BD o en una hoja (sheet).
- Modos de error: OCR no coincide → escalado a humano; LLM no entiende o no localiza la información → escalado a humano.
- Criterio de éxito: reserva registrada y confirmada, notificaciones enviadas y payment.validated = true.

---

## Propuesta A — Muy básica (Menor costo)
Resumen: MVP rápido y económico que prioriza validar el flujo end‑to‑end usando soluciones gestionadas de bajo coste. Recomendado para pruebas controladas y validación de la propuesta de negocio.

Componentes principales
- n8n (self‑hosted ligero o n8n Cloud).
- WhatsApp Cloud API o Twilio (por nodo HTTP de n8n si es necesario).
- Base de datos relacional (preferible PostgreSQL: la BBDD del cliente). Si no hay acceso inmediato, se puede provisionar una instancia de Supabase para desarrollo y edición manual.
- Almacenamiento de comprobantes: Supabase Storage, S3 o Google Drive (evitar almacenar binarios en la BD).
- OCR: Tesseract (contenedor Docker) para la extracción inicial.
- LLM: OpenAI gpt‑3.5 (invocado SOLO en casos ambiguos, siguiendo el flujo híbrido OCR → LLM).
- Email: SMTP (Gmail o SendGrid en configuración simple).
- Escalado humano: crear ticket/registro en la BD y notificar al operador por email, Telegram o Slack.
- Logging: audit_log simplificado en la BD y logs de n8n.

Cobertura de requisitos
- Cubre los requisitos funcionales mínimos (recepción/envío por WhatsApp, respuestas automáticas, historial, confirmaciones y validación de comprobantes) mediante la estrategia híbrida: OCR determinista → LLM solo en casos ambiguos.
- Multilingüe: gestionado con prompts específicos por idioma en el LLM.

Trade‑offs
- Muy bajo coste e instalación rápida; no recomendado para cargas altas ni para datos sensibles sin cifrado.
- El OCR local (Tesseract) tiene menor precisión que un OCR en la nube; por eso el LLM solo se usa cuando el OCR es ambiguo.
- Dado que el cliente ha indicado que dispone de una base de datos (BBDD), lo ideal es conectarse a esa BBDD desde el inicio. Si no es posible dar acceso de inmediato, se puede provisionar Supabase para desarrollo y edición manual. En la Propuesta A NO se desarrollarán flujos de sincronización Google Sheets → BD (para evitar tiempo y coste adicionales). En su lugar se entregará una guía para que el cliente o su técnico actualicen clientes, proveedores, agentes y actividades en Supabase o en su BBDD.

- Colas / Redis: NO se incluyen por defecto en la Propuesta A (carga estimada baja). En su lugar se diseñarán workflows asíncronos e idempotentes que permitan añadir colas más adelante sin cambios drásticos. Si el cliente desea activarlas desde el inicio, su implementación añadiría aproximadamente 8–20 h para infraestructura y configuración.

Estimación aproximada
- Nodos n8n: ~15–25.
- Estimación: (10 días – 18 días).
- Precio: 200 USD
- Entregables: export del workflow n8n, README de despliegue, pruebas smoke y prompts base; guía paso a paso para que el cliente actualice datos en Supabase o en su BBDD (instrucciones para añadir/editar clientes, proveedores, agentes y actividades).
- Costes operativos: API de WhatsApp, OpenAI y hosting de n8n.

Recomendado para: validar el flujo y la experiencia de usuario con una inversión mínima; conectar a la BBDD del cliente cuando sea posible para evitar migraciones desde Sheets.

---

## Propuesta B — Intermedia (MVP robusto) — Recomendado para producción
Resumen: MVP de producción ligera, conectado a Postgres/Supabase y object storage. Implementa el flujo híbrido con OCR en la nube y LLM como segunda línea para casos ambiguos. Opcionalmente incluye el desarrollo de flujos de sincronización Google Sheets → BD para clientes que prefieran editar en Sheets.

Componentes principales
- n8n (Docker en VPS o contenedor gestionado).
- WhatsApp Cloud API (principal) con Twilio como fallback.
- PostgreSQL (o Supabase) para las entidades (activity, reservation, payment, audit_log).
- Object Storage (S3 / DigitalOcean Spaces) para almacenar comprobantes.
- LLM: OpenAI gpt‑5 invocado solo en casos no resueltos por reglas deterministas.
- Email: SendGrid o SES.
- Logging: audit_log en la BD y Sentry / Papertrail para errores.
- Escalado humano: creación de tickets en la BD y notificaciones por email, Telegram o Slack a los operadores.

Cobertura de requisitos
- Cubre todos los requisitos funcionales mínimos con mayor fiabilidad y trazabilidad; escalable para 1000+ consultas/mes.

Trade‑offs
- Coste inicial y dependencia de servicios cloud; justificado por mayor precisión y soporte a producción.
- Incluir sincronización Sheets→BD añade complejidad: manejo de conflictos, validaciones y pruebas extra.

- Colas / Redis: en la Propuesta B se recomiendan como opción para producción (mejoran resiliencia, reintentos, priorización y separación de workers para OCR/LLM/notificaciones). Activarlas desde el despliegue añadiría aproximadamente 8–20 h para infra y pruebas.

Estimación aproximada
- Nodos n8n: ~20–35.
- Horas de desarrollo: 2–4 semanas
- Precio: 350 USD
- Entregables: workflows n8n, migraciones y scripts para la BD, docker-compose / IaC mínima, pruebas de integración y documentación operativa. Opcional: flujo Sheets→BD y/o formularios web simples para edición por usuarios no técnicos.

Recomendado para: despliegue en producción cuando se dispone del acceso a la BBDD del cliente y se requieren trazabilidad y seguridad.

---

## Propuesta C — Completa / Producto (Mayor coste)
Resumen: solución productizada con panel de control, autenticación, RAG para conocimiento operativo, ML adicional para detección de fraude y observabilidad completa.

Componentes adicionales
- Dashboard (Next.js) para la gestión de proveedores, reservas y la revisión de comprobantes.
- Panel de control para configuraciones avanzadas.
- Autenticación y permisos (Supabase / Auth0 / Keycloak) para controlar accesos.
- RAG: Pinecone o Weaviate + pipeline ETL para documentos y FAQs (mejora las respuestas del LLM).
- LLM (gpt‑5) para casos complejos y justificaciones más detalladas.
- Observabilidad: Sentry, métricas con Prometheus/Grafana y backups automáticos.
- Alternativa a la "API Web Business de Meta" multi‑dispositivo para WhatsApp: whatsapp-web.js (requiere más mantenimiento).

- Colas / Redis: en la Propuesta C se incluyen colas y workers por defecto (Redis, dead‑letter queues, workers separados y monitorización). Esto requiere configuración adicional y pruebas (estimado +24–60 h según requisitos de observabilidad y tuning).

Estimación
- Horas: (4–6 semanas).
- Precio: 600 USD
- Nodos n8n: 30–50.

- Recomendado para: organización que requiere producto consolidado, panel administrativo y escalabilidad a largo plazo.

---

## Mapeo rápido: cuál propuesta cumple qué requisitos
- A: cubre los requisitos funcionales mínimos; limitado en escalabilidad y aspectos de seguridad; ideal para despliegue rápido o local.
- B: cubre todos los requisitos mínimos y es escalable.
- C: añade panel de administración, autenticación, RAG y endurecimiento para producción.

---

## Riesgos y mitigaciones (principales)
- OCR con baja calidad de imagen → fallback a revisión humana y umbral de confianza.
- LLM fuera de contexto → limitar acciones críticas (no confirmar sin validación de pago).
- Problemas en la entrega por WhatsApp → reintentos y alertas a operadores.
- Fraude en comprobantes → controles adicionales, metadatos y validación manual.
- GDPR y retención de comprobantes → definir política de retención y cifrado cuando aplique.

---

## Tests y control de calidad mínimos
- Smoke test: webhook simulado con mensaje e imagen que recorra todo el flujo.
- Tests unitarios para los scripts de transformación.
- Pruebas de integración: verificación de creación de reserva y envío de notificaciones.

---

## Siguientes pasos concretos (elige y provee lo necesario)
1. Indica la propuesta a ejecutar (A / B / C).
2. Proporciona (o autoriza mocks):
   - Credenciales de WhatsApp (Meta / Twilio) o número de prueba.
   - Acceso a la BBDD (si eliges B/C) o Google Sheet de prueba (si eliges A).
   - API key de OpenAI.
3. Entrega: plan semanal, entregables y cronograma detallado.

---

## Estimación resumida (Propuesta A)
- Nodos n8n: 15–25.
- Horas: 80–140 h.
- Tiempo: 2–4 semanas.
- Entregables: export del workflow, README, scripts y pruebas smoke.

---

## Notas finales

Puedo convertir este documento en un PRD o en historias de usuario si lo prefieres; indica el nivel de detalle que deseas y generaré las historias / tareas n8n correspondientes.

---

Archivo creado automáticamente el 26/08/2025.
