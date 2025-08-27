# Propuesta de soluciones — Agente Autónomo de Reservas (n8n)

Breve: aquí están las 3 propuestas (empezando por la menos costosa), el mapeo a requisitos mínimos, estimaciones y próximos pasos.

## Plan corto
- Incluir checklist de requisitos mínimos.
- Presentar Propuesta A (básica, más barata), B (intermedia) y C (completa).
- Añadir estimaciones, riesgos, supuestos y siguientes pasos concretos.

---

## Checklist de requisitos (mínimos) — cobertura requerida
- Comunicación WhatsApp vía API (ej. WhatsApp Cloud / Twilio).
- Responder FAQ y gestionar consultas.
- Decisiones autónomas en el flujo de reserva.
- Escalado a humano.
- Historial de conversaciones.
- WhatsApp de confirmación al cliente.
- Multilingüe (español/inglés).
- Conexión a base de datos de actividades.
- Consulta disponibilidad/precios/detalles.
- Comunicación automática con proveedores (WhatsApp).
- WhatsApp + email de confirmación al proveedor.
- Guía para pagos (transferencia / BIZUM).
- Recepción y validación automática de comprobante (MVP).
- Email de confirmación al cliente.
- Generación opcional de links de Stripe.
- n8n: diseño escalable y robusto.
- Logging / registro de errores.
- Repositorio de código (Git).

---

## Suposiciones clave
- Para la propuesta básica se usará Supabase + Google Drive como fuente/almacenamiento para reducir coste de infra.
- LLM: OpenAI (gpt-5-nano) por coste/velocidad; opcional gpt-5 en versiones posteriores.
- OCR: Tesseract (self-hosted) en la propuesta muy barata; OCR cloud en propuestas B/C.

---

## Contrato mínimo (inputs / outputs / criterios)
- Inputs: webhook WhatsApp (texto + media), registro de actividades (DB), imagen comprobante.
- Outputs: mensaje WhatsApp cliente/proveedor, email de confirmación, reservation/payment en DB o sheet.
- Error modes: OCR no coincide → escalado humano; LLM no entiende o no encuentra información → escalado humano.
- Criterio éxito: reserva registrada y confirmada, notificaciones enviadas, payment.validated=true.

---

## Propuesta A — Muy básica (Menor costo)
Resumen: MVP rápido y económico que prioriza validar el flujo end‑to‑end usando soluciones gestionadas económicas. Recomendado para pruebas controladas y validación de negocio.

Componentes principales
- n8n (self‑hosted ligero o n8n cloud).
- WhatsApp Cloud API o Twilio (nodo HTTP de n8n si hace falta).
- Base de datos relacional (preferible Postgres: la BBDD del cliente). Si no hay acceso inmediato, se puede provisionar una instancia Supabase para desarrollo y edición manual.
- Almacenamiento de comprobantes: Supabase Storage / S3 / Google Drive (evitar binarios en la DB).
- OCR: Tesseract (contenedor Docker) para extracción inicial.
- LLM: OpenAI gpt‑3.5 (invocado SOLO en casos ambiguos siguiendo el flujo híbrido OCR→LLM).
- Email: SMTP (Gmail/SendGrid simple).
- Escalado: crear ticket/registro en la DB y notificar operador por email.
- Logging: audit_log simplificado en la DB + logs de n8n.

Cobertura de requisitos
- Cubre los requisitos funcionales mínimos (recepción/envío WhatsApp, respuestas automáticas, historial, confirmaciones y validación de comprobantes) usando la estrategia híbrida: OCR determinista → LLM solo en casos ambiguos.
- Multilingüe: mediante prompts por idioma en el LLM.

Trade‑offs
- Muy bajo coste e instalación rápida; no recomendado para cargas altas ni datos sensibles sin cifrado.
- OCR local (Tesseract) tiene menor precisión respecto a OCR cloud; por eso llamamos al LLM solo cuando el OCR es ambiguo.
- Dado que el cliente indica que ya tiene una BBDD, lo ideal es conectar a esa BBDD desde el inicio. Si el cliente no puede dar acceso inmediato, provisionar Supabase como entorno de desarrollo y edición manual es aceptable. En Propuesta A NO se desarrollará el flujo Google Sheets→DB (evita tiempo y coste extra). En su lugar se entregará una guía para que el cliente o su técnico actualicen clientes, proveedores, agentes y actividades en Supabase o en su BBDD.

- Colas / Redis: NO se incluyen por defecto en Propuesta A (carga estimada baja). En su lugar se diseñarán workflows asíncronos e idempotentes que permitan añadir colas más adelante sin cambios mayores. Si el cliente desea activarlas desde el inicio, añadiría ~8–20 h adicionales para infra y configuración.

Estimación aproximada
- Nodos n8n: ~15–25.
- Horas desarrollo: 80–140 h (2–4 semanas).
- Entregables: export n8n workflow, README de despliegue, pruebas smoke y prompts base; guía paso a paso para que el cliente actualice datos en Supabase o en su BBDD (instrucciones para añadir/editar clientes, proveedores, agentes y actividades).
- Costes operativos: API WhatsApp, OpenAI (uso reducido por invocar LLM solo en ~10–30% de comprobantes), hosting n8n.

Recomendado para: validar el flujo y la UX con mínima inversión; usar la BBDD del cliente cuando sea posible para evitar migraciones desde Sheets.

---

## Propuesta B — Intermedia (MVP robusto) — Recomendado para producción
Resumen: MVP de producción ligera, directo a Postgres/Supabase y object storage. Implementa el flujo híbrido con OCR cloud y LLM como segunda línea para casos ambiguos. Incluye, como opción, el desarrollo de flujos de sincronización Google Sheets → DB para clientes que prefieran editar en Sheets.

Componentes principales
- n8n (Docker en VPS o contenedor gestionado).
- WhatsApp Cloud API (principal) con Twilio como fallback.
- Postgres (o Supabase) para las entidades (activity, reservation, payment, audit_log).
- Object Storage (S3 / DigitalOcean Spaces) para almacenar comprobantes.
- LLM: OpenAI gpt‑5 invocado solo en casos no resueltos por reglas deterministas.
- Email: SendGrid / SES.
- Logging: audit_log en DB + Sentry / Papertrail para errores.
- Escalado humano: creación de tickets en DB y notificaciones Slack/email a operadores.

Cobertura de requisitos
- Cubre todos los requisitos funcionales mínimos con mayor fiabilidad y trazabilidad; escalable para 500+ consultas/mes.

Trade‑offs
- Coste inicial y dependencia de servicios cloud; justificado por mayor precisión y soporte a producción.
- Incluir sincronización Sheets→DB añade complejidad: manejo de conflictos, validaciones y pruebas extra.

- Colas / Redis: en Propuesta B se ofrece como opción recomendada para producción (mejora resiliencia, retries, priorización y separación de workers para OCR/LLM/notify). Activarlas desde el despliegue añade aproximadamente 8–20 h (configuración infra, colas y pruebas).

Estimación aproximada
- Nodos n8n: ~20–35.
- Horas desarrollo: 160–260 h (4–6 semanas). (Si se solicita el flujo Sheets→DB, añadir 16–40 h adicionales según tablas y validaciones requeridas.)
- Entregables: workflows n8n, migraciones y scripts DB, docker-compose / IaC mínima, pruebas de integración, documentación operativa. Opcional: flujo Sheets→DB y/o forms web simples para edición por usuarios no técnicos.

Recomendado para: despliegue en producción con acceso a la BBDD del cliente y requisitos de trazabilidad y seguridad.

---

## Propuesta C — Completa / Producto (Mayor coste)
Resumen: solución productizada con panel de control, auth, RAG para conocimiento operativo, ML adicional para detección de fraude y observabilidad completa.

Componentes adicionales
- Dashboard (Next.js) para gestión de proveedores, reservas y revisión de comprobantes.
- Panel de control para configuraciones avanzadas
- Auth y permisos (Supabase/Auth0/Keycloak) para controlar acceso.
- RAG: Pinecone / Weaviate + pipeline ETL para documentos y FAQs (mejora respuestas LLM).
- LLM (gpt‑5) para casos complejos y mejores justificaciones.
- Observabilidad: Sentry, métricas (Prometheus/Grafana) y backups automáticos.
- Alternativa multi‑dispositivo WhatsApp: whatsapp-web.js como opción (mayor mantenimiento).

- Colas / Redis: en Propuesta C se incluyen colas y workers como parte del diseño por defecto (Redis, dead‑letter queues, workers separados y monitorización). Esto requiere configuración adicional y pruebas (estimado +24–60 h según requisitos de observabilidad y tuning).

Estimación
- Horas: 300–500 h (8–12 semanas).
- Nodos n8n: 30–50.

Recomendado para: organización que requiere producto consolidado, panel administrativo y escalabilidad a largo plazo.

---

## Mapeo rápido: cuál propuesta cumple qué requisitos
- A: cubre requisitos funcionales mínimos; limitado en escalabilidad/seguridad; Ideal para despliegue en local.
- B: cubre todo lo mínimo y es escalable.
- C: añade panel, auth, RAG y producción hardened.

---

## Riesgos y mitigaciones (principales)
- OCR con baja calidad de imagen → fallback a revisión humana y umbral de confianza.
- LLM fuera de contexto → limitar acciones críticas (no confirmar sin validación de pago).
- Problemas entrega WhatsApp → reintentos y alerta a operador.
- Fraude en comprobantes → checks adicionales, metadatos y validación manual.
- GDPR / retención de comprobantes → definir política de retención y encriptación si aplica.

---

## Tests y control de calidad mínimos
- Smoke test: webhook simulado con mensaje+imagen que recorra el flujo.
- Tests unitarios para scripts de transformación.
- Integración: verificación de creación de reserva y notificaciones.

---

## Siguientes pasos concretos (elige y provee lo necesario)
1. Indica la propuesta a ejecutar (A / B / C).
2. Proporciona (o autoriza mocks):
   - Credenciales WhatsApp (Meta/Twilio) o número de prueba.
   - Acceso a BBDD (si B/C) o Google Sheet de prueba (si A).
   - API key OpenAI.
3. Entrega: plan semanal, entregables y cronograma detallado.

---

## Estimación resumida (Propuesta A)
- Nodos n8n: 15–25.
- Horas: 80–140 h.
- Tiempo: 2–4 semanas.
- Entregables: workflow export, README, scripts, pruebas smoke.

---

## Notas finales
- Puedo convertir este documento en un PRD o en historias de usuario si quieres; dime qué nivel de detalle prefieres y genero las historias / tasks n8n.


---

Archivo creado automáticamente el 26/08/2025.
