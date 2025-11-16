# 📋 Seguimiento de Escenarios - Asistente de Reservas MVP

**Copia esta tabla a Notion** → Crea una base de datos con los campos: Escenario, Estado, Criticidad, Tipo, Notas

---

## 🟥 ESCENARIOS CRÍTICOS (CORE - DEBE ESTAR 100% LISTO)

| # | Escenario | Estado | Criticidad | Tipo | Descripción |
|---|-----------|--------|-----------|------|-------------|
| 1 | **Reserva Exitosa Completa** | ⬜ | CRÍTICA | Core | Cliente inicia → clasifica → extrae slots → crea reserva → calcula precio → envía instrucciones pago → comprobante → OCR valida → confirmada → notifica proveedor |
| 3 | **Slots Incompletos / Preguntas Clarificadoras** | ⬜ | CRÍTICA | Core | Cliente no completa datos → Sistema solicita clarificación iterativa → Completa slots → Crea reserva |
| 5 | **Validación de Pago - Importe Correcto** | ⬜ | CRÍTICA | Core | Comprobante recibido → OCR extrae importe → Coincide con esperado ± tolerancia → Reserva confirmada |
| 6 | **Validación de Pago - Importe Incorrecto** | ⬜ | CRÍTICA | Core | Comprobante recibido → OCR extrae importe → No coincide → manual_review → Operador decide |

---

## 🟧 ESCENARIOS ALTOS (CORE/RESILIENCE - MUY IMPORTANTE)

| # | Escenario | Estado | Criticidad | Tipo | Descripción |
|---|-----------|--------|-----------|------|-------------|
| 2 | **Información de Actividad / FAQ** | ⬜ | ALTA | Core | Cliente pregunta sobre actividad → Búsqueda en wf_knowledge_v1 → Retorna FAQ o escalación |
| 4 | **No Disponibilidad - Ofrecer Alternativas** | ⬜ | ALTA | Core | Actividad no disponible → Ofrece alternativas (similares) → Cliente elige otra |
| 10 | **Cancelación por Cliente** | ⬜ | ALTA | Core | Cliente solicita cancelación → Estado pasa a cancelled → Notificación |
| 13 | **Error API WhatsApp - Circuit Breaker** | ⬜ | ALTA | Resilience | Envío falla → Detección ráfaga → Pausa temporal → Reintentos x3 exponencial → DLQ si falla todo |
| 14 | **Multi-turno Conversación** | ⬜ | ALTA | Core | Cliente múltiples mensajes → Mantiene contexto → Clasifica cada turno → Actualiza FSM |

---

## 🟨 ESCENARIOS MEDIOS (AUTOMATIZACIÓN / PANEL - IMPORTANTE)

| # | Escenario | Estado | Criticidad | Tipo | Descripción |
|---|-----------|--------|-----------|------|-------------|
| 7 | **Validación de Pago - OCR No Extrae** | ⬜ | MEDIA | Core | OCR falla/legibilidad baja → Escalación a manual_review → Operador revisa manualmente |
| 8 | **Recordatorio de Comprobante Pendiente** | ⬜ | MEDIA | Automation | 6h sin comprobante → Envía recordatorio automático (idempotente) |
| 9 | **Expiración de Reserva (TTL)** | ⬜ | MEDIA | Automation | 24h en awaiting_payment → Transición automática a expired → Log razón |
| 11 | **Cancelación Administrativa** | ⬜ | MEDIA | Panel | Admin cancela desde panel → Reserva confirmada pasa a cancelled → Notificación |
| 12 | **Reintentos Pago (Limitados)** | ⬜ | MEDIA | Core | Importe rechazado → X reintentos (ej. 2) → Si fallan todos → manual_review permanente |
| 15 | **Intent Ambiguo / Fallback LLM** | ⬜ | MEDIA | Core | Mensaje no coincide patrones → LLM fallback lo etiqueta → FSM decide siguiente acción |
| 16 | **Operador Revisa Reservas Pendientes** | ⬜ | MEDIA | Panel | Operador accede panel → Filtra por estado → Ve prioridades → Toma decisiones manual_review |
| 17 | **Admin Consulta Métricas Diarias** | ⬜ | MEDIA | Panel | Admin ve métricas (nuevas, pagos, tasa conversión, TTM) → Evalúa rendimiento |
| 18 | **Timeline de Eventos (Auditoría)** | ⬜ | MEDIA | Audit | Panel muestra línea temporal de reserva → Cada transición con timestamp → Auditoría completa |
| 20 | **Intent No-Reserva (Greeting/Info)** | ⬜ | MEDIA | Core | Cliente saluda/horarios/contacto → Clasifica como greeting/info_request → Respuesta informativa |

---

## 🟩 ESCENARIOS BAJOS (MANTENIMIENTO)

| # | Escenario | Estado | Criticidad | Tipo | Descripción |
|---|-----------|--------|-----------|------|-------------|
| 19 | **Purga Programada de Comprobantes** | ⬜ | BAJA | Maintenance | Job diario → >90 días → Elimina archivo → Retiene hash/metadatos → Conformidad |

---

## 📊 RESUMEN DE PROGRESO

```
Total Escenarios: 20

CRÍTICA (4):        ████░░░░░░░░░░░░ 4/4
ALTA (5):           ███░░░░░░░░░░░░░░ 5/5
MEDIA (10):         ██░░░░░░░░░░░░░░░ 10/10
BAJA (1):           ░░░░░░░░░░░░░░░░░ 1/1

Completados:   0/20  (0%)
En Progreso:   0/20  (0%)
No Iniciados:  20/20 (100%)
Bloqueados:    0/20  (0%)
```

---

## 🎯 CÓMO USAR ESTE TRACKING

### En Notion:
1. Copia la tabla anterior a una nueva base de datos
2. Crea columnas:
   - **Escenario** (Title)
   - **Estado** (Status: No iniciado, En progreso, Completado, Bloqueado)
   - **Criticidad** (Select: CRÍTICA, ALTA, MEDIA, BAJA)
   - **Tipo** (Select: Core, Automation, Panel, Audit, Resilience, Maintenance)
   - **Descripción** (Rich text)
   - **Notas** (Rich text para detalles de implementación)
   - **Links** (URL para referencias en workflows/código)

### Actualización:
- Marca "En progreso" cuando empiezas
- Marca "Completado" cuando terminas y pasas pruebas
- Marca "Bloqueado" si hay dependencia/problema
- Añade notas con links a workflows n8n o commits

### Vista Recomendada:
- **Board View**: Agrupa por Estado (visualiza flujo completo)
- **Table View**: Ordena por Criticidad (prioridades claras)
- **Calendar**: Si añades fechas de inicio/fin

---

## 📌 ESTADOS Y TRANSICIONES ESPERADAS

```
No iniciado
    ↓
En progreso (implementación + testing)
    ↓
Completado (pasa validaciones + tests + documentado)

ó

En progreso
    ↓
Bloqueado (dependencia/problema encontrado)
    ↓
En progreso (resuelto)
    ↓
Completado
```

---

## 🚀 SUGERENCIA DE ORDEN DE IMPLEMENTACIÓN (By Priority)

### Semana 1 - MVP Core
1. ✅ Escenario 1: Reserva Exitosa Completa
2. ✅ Escenario 3: Slots Incompletos (depende de 1)
3. ✅ Escenario 5: Validación Pago - Correcto (depende de 1)

### Semana 2 - Validación & Resilience
4. ✅ Escenario 6: Validación Pago - Incorrecto (depende de 5)
5. ✅ Escenario 7: OCR No Extrae (depende de 6)
6. ✅ Escenario 13: Error API WhatsApp (infraestructura)

### Semana 2.5 - Info & Alternatives
7. ✅ Escenario 2: Info FAQ (depende de 1)
8. ✅ Escenario 4: No Disponibilidad (depende de 1)
9. ✅ Escenario 20: Intent No-Reserva (depende de 1)

### Semana 3 - Automatización
10. ✅ Escenario 8: Recordatorio Comprobante (depende de 1)
11. ✅ Escenario 9: Expiración TTL (depende de 1)
12. ✅ Escenario 14: Multi-turno (depende de 1)
13. ✅ Escenario 15: Intent Ambiguo (depende de 1)

### Semana 4 - Panel & Operaciones
14. ✅ Escenario 16: Operador Revisa Reservas (panel)
15. ✅ Escenario 17: Admin Métricas (panel)
16. ✅ Escenario 18: Timeline Eventos (panel)
17. ✅ Escenario 11: Cancelación Admin (panel)
18. ✅ Escenario 10: Cancelación Cliente (depende de 1)

### Semana 5 - Optimización
19. ✅ Escenario 12: Reintentos Pago (refinamiento)
20. ✅ Escenario 19: Purga Comprobantes (mantenimiento)

---

## 🔗 REFERENCIAS RÁPIDAS

| Escenario | Workflow n8n | Archivo | SQL |
|-----------|-------------|---------|-----|
| 1-10 | wf_inbound_router_v1 | - | reservations |
| 2 | wf_knowledge_v1 | - | documents |
| 5-6 | wf_payment_proof_processing | - | payment_proofs |
| 8 | wf_reminder_scheduled | - | reservations |
| 9 | wf_expiration_job | - | reservations |
| 11,16-18 | Panel (Next.js) | apps/panel/src | reservations, audit_log |
| 13 | wf_inbound_router_v1 + circuit-breaker | - | webhook_events |
| 19 | wf_purge_scheduled | scripts/jobs | payment_proofs |

---

## ✅ CHECKLIST FINAL (MVP GO-LIVE)

- [ ] Escenarios 1-6 completados y testeados
- [ ] Escenarios 13, 14 operativos (resilience)
- [ ] Escenarios 2, 4, 20 funcionando (UX conversacional)
- [ ] Panel (escenarios 16-18) operativo lectura
- [ ] Logs auditables para cada transición
- [ ] Métricas expuestas y verificadas
- [ ] Testing E2E de flujo completo (happy path + exception paths)
- [ ] Documentación actualizada
- [ ] Backup/Restore verificado

---

**Última actualización:** 28 de octubre de 2025  
**Status PRD:** v1.1.0  
**Total Escenarios:** 20 (4 CRÍTICA, 5 ALTA, 10 MEDIA, 1 BAJA)

