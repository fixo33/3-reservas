# 1.1 Starter Template or Existing Project
Estado: Greenfield (N/A starter template existente).

Decisiones base (v0.1.0) y actualización (v0.2.0):
- Hosting compute: VPS propio (Docker Compose) para n8n, API Nest.js, OCR sidecar, observabilidad (Prometheus, Grafana, Loki), reverse proxy.
- ACTUALIZACIÓN v0.2.0: Un único Supabase para DB (Postgres gestionado), Auth (GoTrue), Storage (comprobantes), pgvector (RAG), y tablas de memoria conversacional; se elimina Postgres autogestionado. Redis queda opcional (cola/cache futura) y no imprescindible para MVP.
- Panel Next.js desplegado inicialmente en el mismo VPS (contenedor); opción de migrar a Vercel más adelante.
- Orquestación: n8n core medio plazo; workflow definitions versionadas en paquete `orchestrator`.
- OCR: Tesseract local (contenedor) + heurísticas importe; posible external API si accuracy insuficiente.
- Coste objetivo: rango "bajo" (<150€/mes) → combinación VPS + Supabase tier free/low.
- Cumplimiento: GDPR básico (minimización PII en logs, retención controlada).
- Autenticación panel: Supabase Auth (roles mapeados a roles internos); abstracción `AuthService` para futura migración si se desea auth propio.
- Escalado 6 meses: >1k conversaciones/día → plan separar compute (escala horizontal n8n workers) y evaluar Redis para rate limiting / locking.
- Idiomas: Español / Inglés (intents multi-locale + embeddings almacenados con campo locale).
- Monitoring stack: Open source self-host + métricas negocio expuestas desde API y n8n.
- IaC: aún no (posterior Terraform cuando se agregue staging / separar recursos críticos).
- Flujo Git: main + PRs cortas (trunk light).

Riesgos tempranos mitigados: sobrecarga n8n (solución: delimitar hasta dónde llega la lógica de estado, delegar validaciones al backend), OCR precisión (<80%) (canalizar a manual_review sin bloquear), saturación Postgres (índices correctos en mensajes y reservas, colas asíncronas para tareas pesadas).
