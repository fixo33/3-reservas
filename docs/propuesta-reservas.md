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
- Para la propuesta básica se usará Google Sheets + Google Drive como fuente/almacenamiento para reducir coste de infra.
- LLM: OpenAI (gpt-3.5) por coste/velocidad; opcional gpt-4 en versiones posteriores.
- OCR: Tesseract (self-hosted) en la propuesta muy barata; OCR cloud en propuestas B/C.
- Si quieres usar la BBDD existente (Postgres), elegir Propuesta B mínimo.

---

## Contrato mínimo (inputs / outputs / criterios)
- Inputs: webhook WhatsApp (texto + media), registro de actividades (sheet o DB), imagen comprobante.
- Outputs: mensaje WhatsApp cliente/proveedor, email de confirmación, reservation/payment en DB o sheet.
- Error modes: OCR no coincide → escalado humano; LLM no entiende → escalado.
- Criterio éxito: reserva registrada y confirmada, notificaciones enviadas, payment.validated=true.

---

## Propuesta A — Muy básica (Menor costo)
Resumen: MVP rápido en n8n usando Google Sheets/Drive, OpenAI y Tesseract para validar flujo end-to-end barato.

Componentes principales
- n8n (self‑hosted o n8n cloud).
- WhatsApp Cloud API o Twilio integrado vía nodos HTTP de n8n.
- Google Sheets (datos de actividades, proveedores, reservas de prueba).
- Google Drive para almacenar comprobantes.
- OCR: Tesseract (contenedor simple).
- LLM: OpenAI gpt-3.5 con prompts por idioma.
- Email: SMTP (Gmail/SendGrid).
- Escalado: registro en Sheets + notificación por email a operador.
- Logging: eventos en Sheets + logs de n8n.

Cobertura de requisitos
- Cubre la mayoría de requisitos funcionales mínimos. 
- Validación de comprobantes: básica (OCR + matching importe); necesita tolerancia/umbral.
- Multilingüe: via prompts.
- No usa BBDD relacional de producción (Sheets sustituye temporalmente).

Trade‑offs
- Muy barato y rápido pero menos seguro y no recomendable para alto volumen.
- OCR y fiabilidad menor que servicios cloud.

Estimación aproximada
- Nodos n8n: ~15–25.
- Horas desarrollo: 80–140 h (2–4 semanas).
- Entregables: export n8n workflow, scripts simples, README de despliegue, pruebas de smoke.
- Costes operativos: WhatsApp API, OpenAI, servidor n8n (bajo).

Recomendado para: validar negocio y flujo con mínimo coste.

---

## Propuesta B — Intermedia (MVP robusto) — Recomendado para producción
Resumen: integración directa con Postgres/Supabase, almacenamiento objeto (S3), OCR cloud y mejores prácticas de logging.

Componentes principales
- n8n (Docker / VPS).
- WhatsApp Cloud API (principal) + Twilio fallback.
- Postgres (o Supabase) para entidades reales.
- Object Storage (S3 / DigitalOcean Spaces) para comprobantes.
- OCR: Google Vision o AWS Textract.
- LLM: OpenAI gpt-3.5 (o gpt-4 si se necesita mayor precisión).
- Email: SendGrid / SES.
- Logging: tabla audit_log + Sentry / Papertrail.
- Escalado humano: tickets en DB + notificaciones Slack/email.

Cobertura de requisitos
- Cubre todos los requisitos mínimos de forma robusta.
- Escalable para 500+ consultas/mes.

Trade‑offs
- Coste inicial y dependencia de servicios cloud; mejor fiabilidad y seguridad.

Estimación aproximada
- Nodos n8n: ~20–35.
- Horas desarrollo: 160–260 h (4–6 semanas).
- Entregables: workflows n8n, scripts de migración, docker-compose / IaC mínima, pruebas de integración, documentación.

Recomendado para: producción real con acceso a la BBDD del cliente.

---

## Propuesta C — Completa / Producto (Mayor coste)
Resumen: producto completo con dashboard, auth, RAG, observabilidad y CI/CD.

Componentes adicionales
- Dashboard (Next.js), Auth (Supabase/Auth0/Keycloak).
- RAG en Pinecone / Weaviate + proceso ETL para docs.
- LLM premium (gpt-4) si se requiere.
- Observabilidad completa, backups y políticas de seguridad/retención.
- Alternativa multi‑dispositivo WhatsApp: servidor whatsapp-web.js (más mantenimiento).

Estimación
- Horas: 300–500 h (8–12 semanas).
- Nodos n8n: 30–50.

Recomendado para: empresa que quiere producto listo para escala y soporte a largo plazo.

---

## Mapeo rápido: cuál propuesta cumple qué requisitos
- A: cubre requisitos funcionales mínimos; limitado en escalabilidad/seguridad.
- B: cubre todo lo mínimo y es escalable para 500+ mensuales.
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
   - Preferencia OCR (Tesseract o cloud).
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
