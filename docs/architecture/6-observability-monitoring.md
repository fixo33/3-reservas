# 6. Observability & Monitoring

Objetivo: Definir estrategia completa de observabilidad que permita diagnóstico rápido, alerting proactivo y análisis de rendimiento del sistema. Basado en stack Prometheus + Grafana + Loki con métricas de negocio específicas y trazabilidad end-to-end mediante correlation IDs.

### 6.1 Principios de Observabilidad
- **Three Pillars:** Métricas (Prometheus), Logs (Loki + Pino), Traces (futuro Tempo/Jaeger).
- **Business-First Metrics:** KPIs operativos (conversiones, SLA respuesta) antes que métricas puramente técnicas.
- **Correlation IDs:** Propagación request-id desde webhook WhatsApp hasta completion workflows.
- **Structured Logging:** JSON format con campos estándar (level, timestamp, correlation_id, component, action).
- **Alert Fatigue Prevention:** Alertas actionables únicamente; escalation basado en severidad y horario.
- **Self-Healing Where Possible:** Restart automático contenedores, retry automático failures transitorios.
- **Performance Budgets:** Umbrales definidos para latencia API (<200ms p95), throughput mensajes, memoria/CPU.

### 6.2 Métricas de Negocio (Business KPIs)

#### 6.2.1 Métricas Core de Reservas
```prometheus