# 12. Arquitectura / Componentes

* n8n orchestación: workflows clave (inbound\_router, payment\_request, payment\_proof\_processing, reservation\_confirm, reminders).
* Postgres + Prisma/SQL migrations.
* Servicio OCR (container sidecar) + cola Redis para jobs.
* Panel Next.js (SSR) consumiendo API interna (REST simple o n8n HTTP nodes expuestos detrás de gateway).
* Storage comprobantes: bucket S3/Supabase Storage (firma temporal en panel).
