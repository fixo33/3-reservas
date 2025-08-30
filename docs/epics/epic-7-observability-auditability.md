# Epic 7. Observability & Auditability
**Outcome:** Sistema observable con métricas negocio/técnicas y auditoría completa.
**RFs Core:** RF10, RF11.
**Historias Iniciales:**
- US7.1 (RF11) Endpoint /metrics con contadores y histogramas mínimos.
- US7.2 (RF10) Persistir audit_log en cada transición estado.
- US7.3 (RF10) Exponer reservation_state_transitions en API.
**Nuevas Historias:**
- US7.4 (NEW) Dashboard Grafana base (reservations funnel, OCR, intents) (MUST).
- US7.5 (NEW) Alertas (error rate webhook >X%, ocr_latency p95 >60s) (SHOULD).
- US7.6 (NEW) Correlation ID enforcement middleware (MUST si no cubierto en Epic 1).
**KPIs:** reservas_conversions_total; ocr_latency_seconds; webhook_error_rate.
**DoR:** Lista métricas priorizadas; acceso Prometheus/Grafana.
**DoD:** Dashboards versionados; alertas probadas disparando datos sintéticos.
