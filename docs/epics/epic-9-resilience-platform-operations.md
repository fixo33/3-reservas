# Epic 9. Resilience & Platform Operations
**Outcome:** Plataforma robusta ante fallos externos y preparada para escalar moderadamente.
**RFs Core:** RF12 (parte resiliencia), RF17.
**Historias Iniciales:**
- US9.1 (RF17) Implementar circuit breaker soft WhatsApp (contador errores sliding window).
- US9.2 (RF12) DLQ manual para mensajes fallidos tras retries.
- US9.3 (NEW) Middleware Idempotency-Key para endpoints críticos (MUST).
- US9.4 (NEW) Backup snapshot script + verificación (MUST).
**Nuevas Historias:**
- US9.5 (NEW) Health detailed endpoint con dependencias (SHOULD).
- US9.6 (NEW) Canary check WhatsApp API cada X min (LATER).
**KPIs:** circuit_breaker_open_total; api_rate_limit_exceeded_total; backup_success_total.
**DoR:** Umbrales circuit breaker definidos; política backup acordada.
**DoD:** Simulación fallo externo gatilla breaker y se recupera; backup restore test concluido.

---