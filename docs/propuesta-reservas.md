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
Resumen: MVP rápido y económico que prioriza validar el flujo end‑to‑end usando soluciones gestionadas económicas. Recomendado para pruebas controladas y validación de negocio.

Componentes principales
- n8n (self‑hosted ligero o n8n cloud).
- WhatsApp Cloud API o Twilio (nodo HTTP de n8n si hace falta).
- Google Sheets como fuente de actividades/proveedores (fácil de editar por el cliente).
- Google Drive para almacenar comprobantes (o carpeta local si prefieres).
- OCR: Tesseract (contenedor Docker) para extracción inicial.
- LLM: OpenAI gpt‑3.5 (llamado SOLO en casos ambiguos según el flujo híbrido OCR→LLM).
- Email: SMTP (Gmail/SendGrid simple).
- Escalado: marcar filas en Sheets y notificar operador por email.
- Logging: eventos y audit_log simplificado en Sheets + logs de n8n.

Cobertura de requisitos
- Cubre los requisitos funcionales mínimos (recepción/envío WhatsApp, respuestas automáticas, historial básico, confirmaciones y validación de comprobantes) usando la estrategia híbrida: OCR determinista → LLM solo en casos ambiguos.
- Multilingüe: mediante prompts por idioma en el LLM.

Trade‑offs
- Muy bajo coste e instalación rápida; no recomendado para cargas altas ni datos sensibles sin cifrado.
- OCR local (Tesseract) tiene menor precisión vs OCR cloud; por eso llamamos al LLM solo cuando el OCR es ambiguo.

Estimación aproximada
- Nodos n8n: ~15–25.
- Horas desarrollo: 80–140 h (2–4 semanas).
- Entregables: export n8n workflow, scripts de sync (Sheets ↔ placeholder), README de despliegue, pruebas smoke y prompts base.
- Costes operativos: API WhatsApp, OpenAI (uso reducido por invocar LLM solo en ~10–30% de comprobantes), hosting n8n.

Recomendado para: validar el flujo y la UX con mínima inversión y obtener datos reales para mejora posterior.

---

## Propuesta B — Intermedia (MVP robusto) — Recomendado para producción
Resumen: MVP de producción ligera, directo a Postgres/Supabase y object storage. Implementa el flujo híbrido con OCR cloud y LLM como segunda línea para casos ambiguos.

Componentes principales
- n8n (Docker en VPS o contenedor gestionado).
- WhatsApp Cloud API (principal) con Twilio como fallback.
- Postgres (o Supabase) para las entidades (activity, reservation, payment, audit_log).
- Object Storage (S3 / DigitalOcean Spaces) para almacenar comprobantes.
- OCR: Google Vision o AWS Textract para extracción robusta.
- LLM: OpenAI gpt‑3.5 (o gpt‑4 si se requiere mayor precisión) invocado solo en casos no resueltos por reglas deterministas.
- Email: SendGrid / SES.
- Logging: audit_log en DB + Sentry / Papertrail para errores.
- Escalado humano: creación de tickets en DB y notificaciones Slack/email a operadores.

Cobertura de requisitos
- Cubre todos los requisitos funcionales mínimos con mayor fiabilidad y trazabilidad; escalable para 500+ consultas/mes.

Trade‑offs
- Coste inicial y dependencia de servicios cloud; justificado por mayor precisión y soporte a producción.

Estimación aproximada
- Nodos n8n: ~20–35.
- Horas desarrollo: 160–260 h (4–6 semanas).
- Entregables: workflows n8n, migraciones y scripts DB, docker-compose / IaC mínima, pruebas de integración, documentación operativa.

Recomendado para: despliegue en producción con acceso a la BBDD del cliente y requisitos de trazabilidad y seguridad.

---

## Propuesta C — Completa / Producto (Mayor coste)
Resumen: solución productizada con panel de control, auth, RAG para conocimiento operativo, ML adicional para detección de fraude y observabilidad completa.

Componentes adicionales
- Dashboard (Next.js) para gestión de proveedores, reservas y revisión de comprobantes.
- Auth y permisos (Supabase/Auth0/Keycloak) para controlar acceso.
- RAG: Pinecone / Weaviate + pipeline ETL para documentos y FAQs (mejora respuestas LLM).
- LLM premium (gpt‑4) para casos complejos y mejores justificaciones.
- ML/Clasificador de fraude (opcional) entrenado con comprobantes históricos.
- Observabilidad: Sentry, métricas (Prometheus/Grafana) y backups automáticos.
- Alternativa multi‑dispositivo WhatsApp: whatsapp-web.js como opción (mayor mantenimiento).

Estimación
- Horas: 300–500 h (8–12 semanas).
- Nodos n8n: 30–50.

Recomendado para: organización que requiere producto consolidado, panel administrativo y escalabilidad a largo plazo.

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
