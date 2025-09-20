Análisis global según la planificación en los archivos de epics, arquitectura y PRD:

---

## 1. Estado actual (implementado)

- El sub-workflow de pre-reserva (Story 1.6) está completo y probado.
- El workflow principal de orquestación inbound (`wf_inbound_router_v1`) está activo y cubre la lógica de entrada, clasificación de intención, delegación a humano y llamada a subworkflows.
- El subworkflow de delegación a humano está implementado.

---

## 2. Comparación con la planificación global

### Epics (docs/epics)
- Hay 9 epics principales, cada uno con funcionalidades y flujos propios.
- Solo el Epic 2 (Reservation Core & Pricing) está cubierto con el subworkflow de pre-reserva.
- Los epics de pagos, notificaciones, panel admin, observabilidad, recordatorios, resiliencia, etc., aún no tienen workflows implementados según los archivos adjuntos.

### Arquitectura (docs/architecture)
- La arquitectura contempla componentes para orquestación conversacional, integración con Chatwoot, Supabase, agentes IA, observabilidad, seguridad y despliegue.
- Solo la parte de orquestación inbound y reserva está implementada.
- Faltan workflows para pagos, verificación OCR, notificaciones, panel admin, métricas avanzadas, recordatorios y resiliencia.

### PRD (docs/prd)
- El PRD define alcance funcional, KPIs, usuarios, requisitos funcionales y no funcionales, integraciones, estados de reserva, roadmap y criterios de aceptación.
- El MVP cubre solo la reserva y orquestación básica.
- Faltan flujos para pagos, confirmaciones, recordatorios, panel de administración, monitoreo, y manejo de errores/operaciones.

---

## 3. ¿Qué falta por implementar?

### Workflows y subworkflows pendientes (por epic y PRD):

1. **Epic 3: Payment Instruction Lifecycle**
   - Workflow para instrucciones de pago y validación.
2. **Epic 4: Payment Proof OCR Verification**
   - Workflow para verificación de comprobantes de pago vía OCR.
3. **Epic 5: Confirmation Provider Notifications**
   - Workflow para notificaciones de confirmación a proveedores.
4. **Epic 6: Admin Panel Operational Tools**
   - Workflows para herramientas operativas del panel admin.
5. **Epic 7: Observability & Auditability**
   - Workflows para métricas, logs, auditoría y monitoreo.
6. **Epic 8: Expiration Reminders & Compliance**
   - Workflow para recordatorios de expiración y cumplimiento.
7. **Epic 9: Resilience & Platform Operations**
   - Workflows para manejo de errores, reintentos y operaciones de plataforma.

### Nodos y flujos faltantes:
- Nodos de integración con sistemas de pago.
- Nodos de OCR y validación documental.
- Nodos de notificación y mensajería avanzada.
- Nodos de administración y gestión operativa.
- Nodos de monitoreo, métricas y alertas.
- Nodos de recordatorio y cumplimiento.
- Nodos de resiliencia y recuperación ante fallos.

---

## 4. Resumen cuantitativo

- **Epics cubiertos:** 1/9 (solo reservas)
- **Workflows/subworkflows faltantes:** Al menos 7 principales (uno por epic no cubierto)
- **Nodos y flujos faltantes:** Decenas, según cada epic y PRD (mínimo 5-10 por workflow nuevo)
- **Integraciones faltantes:** Pagos, OCR, notificaciones, panel admin, monitoreo, recordatorios, resiliencia.

---

## 5. Conclusión

Solo está implementado el flujo de reservas y delegación a humano.  
**Faltan por implementar al menos 7 workflows/subworkflows principales y sus nodos, para cubrir todos los epics y requisitos del PRD y arquitectura.**  
El MVP cubre solo una parte del alcance funcional global.