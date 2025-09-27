# Epic 6. Admin Panel & Operational Tools
**Outcome:** Operadores gestionan reservas, pagos y revisión manual con visibilidad estado.
**RFs Core:** RF9, RF16.
**Historias Iniciales:**
- US6.1 (RF9) Login panel con roles.
- US6.2 (RF9) Lista reservas con filtros (status, fecha rango).
- US6.3 (RF9) Detalle reserva (timeline transitions + comprobante).
- US6.4 (RF16) Cola manual_review aceptar/rechazar comprobante.
**Nuevas Historias:**
- ~~US6.5 (NEW) Paginación cursor mensajes conversación (MUST para escalar)~~ → **REPLACED** by Chatwoot Integration
- US6.5.1 (NEW) **Chatwoot iframe integration** (MUST - replaces conversation pagination)
- US6.6 (NEW) Búsqueda por phone hash (SHOULD).
- US6.7 (NEW) Export CSV reservas (LATER).

**Strategic Update (2025-09-27):**
- **Conversation Management Strategy Changed:** Leveraging existing Chatwoot interface instead of building custom pagination
- **Benefits:** Faster delivery (1-2 days vs 3-4 weeks), comprehensive UI, real-time updates, search, filters
- **Implementation:** iframe embedding + future SSO integration
**KPIs:** panel_response_time p95; manual_review_throughput.
**DoR:** Diseño wireframes básico; endpoints definidos.
**DoD:** Filtros combinables; response <500ms p95 para list ≤50 items.
