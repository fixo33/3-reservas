# 📊 DASHBOARD DE ESCENARIOS - VamosRural MVP

**Copia estos bloques a tu página de Notion para un seguimiento visual**

---

## 📈 RESUMEN EJECUTIVO (Actualizar cada viernes)

```
🎯 TOTAL ESCENARIOS: 20

✅ Completados:   [ ] 0  → 0%
🟠 En Progreso:   [ ] 0  → 0%
⬜ No Iniciados:  [ ] 20 → 100%
🔒 Bloqueados:    [ ] 0  → 0%

VELOCIDAD: 0 escenarios/semana
ETA GO-LIVE: TBD
```

---

## 🎯 POR CRITICIDAD

### 🔴 CRÍTICA (Bloquer MVP)
**Status:** 0/4 completados

```
□ 1. Reserva Exitosa Completa              | ░░░░░░░░░░ 0%
□ 3. Slots Incompletos                     | ░░░░░░░░░░ 0%
□ 5. Validación Pago - Correcto            | ░░░░░░░░░░ 0%
□ 6. Validación Pago - Incorrecto          | ░░░░░░░░░░ 0%
```

**DEBE terminar antes de:** Semana 2 (go-live preparación)

---

### 🟠 ALTA (Primera Línea post-MVP)
**Status:** 0/5 completados

```
□ 2. Info FAQ                              | ░░░░░░░░░░ 0%
□ 4. No Disponibilidad                     | ░░░░░░░░░░ 0%
□ 10. Cancelación Cliente                  | ░░░░░░░░░░ 0%
□ 13. Error API WhatsApp                   | ░░░░░░░░░░ 0%
□ 14. Multi-turno Conversación             | ░░░░░░░░░░ 0%
```

**DEBE terminar antes de:** Semana 3 (estabilización)

---

### 🟡 MEDIA (Refinamiento)
**Status:** 0/10 completados

```
□ 7. OCR No Extrae                         | ░░░░░░░░░░ 0%
□ 8. Recordatorio Comprobante              | ░░░░░░░░░░ 0%
□ 9. Expiración TTL                        | ░░░░░░░░░░ 0%
□ 11. Cancelación Admin                    | ░░░░░░░░░░ 0%
□ 12. Reintentos Pago                      | ░░░░░░░░░░ 0%
□ 15. Intent Ambiguo                       | ░░░░░░░░░░ 0%
□ 16. Operador Revisa                      | ░░░░░░░░░░ 0%
□ 17. Métricas Admin                       | ░░░░░░░░░░ 0%
□ 18. Timeline Eventos                     | ░░░░░░░░░░ 0%
□ 20. Intent No-Reserva                    | ░░░░░░░░░░ 0%
```

**DEBE terminar antes de:** Semana 4 (hardening)

---

### 🟢 BAJA (Mantenimiento)
**Status:** 0/1 completados

```
□ 19. Purga Comprobantes                   | ░░░░░░░░░░ 0%
```

**PUEDE hacerse en:** Semana 5+ (post-go-live)

---

## 📅 GANTT TIMELINE

```
SEMANA   1   2   3   4   5
CRÍTICA  ███████
ALTA           ███████
MEDIA               ███████████
BAJA                    ███

Hitos Clave:
├─ Semana 1: Básico funciona
├─ Semana 2: MVP + go-live ready
├─ Semana 3: Estabilización
├─ Semana 4: Optimización
└─ Semana 5: Hardening + mantenimiento
```

---

## 📊 GRÁFICO: % POR TIPO

```
Core (11):         ███████████░░░░░░░░ 55%
Automation (2):    ██░░░░░░░░░░░░░░░░░ 10%
Panel (4):         ████░░░░░░░░░░░░░░░ 20%
Audit (1):         ██░░░░░░░░░░░░░░░░░ 5%
Resilience (1):    ██░░░░░░░░░░░░░░░░░ 5%
Maintenance (1):   ██░░░░░░░░░░░░░░░░░ 5%
```

---

## 🔗 DEPENDENCIAS

```
SEMANA 1 - Fundación
├─ Escenario 1: Reserva Exitosa
├─ Escenario 3: Slots Incompletos (depende 1)
└─ Escenario 5: Pago Correcto (depende 1)
       ↓
SEMANA 2 - Validación
├─ Escenario 6: Pago Incorrecto (depende 5)
├─ Escenario 7: OCR No Extrae (depende 6)
└─ Escenario 13: Error API (independiente)
       ↓
SEMANA 2-3 - Conversación
├─ Escenario 2: Info FAQ (depende 1)
├─ Escenario 4: No Disponibilidad (depende 1)
├─ Escenario 20: Intent No-Reserva (depende 1)
└─ Escenario 14: Multi-turno (depende 1)
       ↓
SEMANA 3-4 - Automatización
├─ Escenario 8: Recordatorio (depende 1)
├─ Escenario 9: Expiración (depende 1)
└─ Escenario 15: Intent Ambiguo (depende 1)
       ↓
SEMANA 4 - Panel & Ops
├─ Escenario 16: Operador Revisa (panel)
├─ Escenario 17: Métricas Admin (panel)
├─ Escenario 18: Timeline (panel)
├─ Escenario 11: Cancelación Admin (panel)
└─ Escenario 10: Cancelación Cliente (depende 1)
       ↓
SEMANA 5 - Refinamiento
├─ Escenario 12: Reintentos (refinamiento)
└─ Escenario 19: Purga (mantenimiento)
```

---

## 📋 CHECKLIST POR SEMANA

### SEMANA 1 - MVP Core (Debe estar 100%)
- [ ] Escenario 1 completado + tests
- [ ] Escenario 3 completado + tests
- [ ] Escenario 5 completado + tests
- [ ] Logs auditables generados
- [ ] Métricas básicas registradas
- **Validación:** Flujo completo happy path sin errores

### SEMANA 2 - Validación & Resilience (95%)
- [ ] Escenario 6 completado + tests
- [ ] Escenario 7 completado + tests (manual_review funciona)
- [ ] Escenario 13 completado (circuit breaker activo)
- [ ] Escenario 2 completado (FAQ search)
- [ ] Escenario 4 completado (alternativas ofrecidas)
- [ ] Escenario 20 completado (no-reserva handling)
- **Validación:** Casos de error manejados gracefully

### SEMANA 3 - Automatización (90%)
- [ ] Escenario 8 completado (recordatorios funcionando)
- [ ] Escenario 9 completado (expiración automática)
- [ ] Escenario 14 completado (contexto multi-turno)
- [ ] Escenario 15 completado (intent ambiguo manejado)
- **Validación:** Background jobs ejecutándose sin issues

### SEMANA 4 - Panel & Operaciones (85%)
- [ ] Escenario 16 completado (panel lectura operador)
- [ ] Escenario 17 completado (métricas admin)
- [ ] Escenario 18 completado (timeline auditoría)
- [ ] Escenario 11 completado (cancelación admin)
- [ ] Escenario 10 completado (cancelación cliente)
- **Validación:** Panel operativo, UX testada

### SEMANA 5 - Refinamiento & Go-Live (100%)
- [ ] Escenario 12 completado (reintentos configurables)
- [ ] Escenario 19 completado (purga automática)
- [ ] Testing E2E completo
- [ ] Documentación actualizada
- [ ] Backup & Restore verificado
- **Validación:** MVP listo para producción

---

## 🚨 RIESGOS Y PUNTOS CRÍTICOS

| # | Riesgo | Mitigation | Owner |
|---|--------|-----------|-------|
| R1 | Escenario 1 retrasa todo | Empezar día 1, daily standup | [Assign] |
| R2 | OCR bajo desempeño | PoC antes semana 2 | [Assign] |
| R3 | API WhatsApp instable | Circuit breaker preventivo (E13) | [Assign] |
| R4 | Manual_review abrumado | Automation threshold bien calibrado | [Assign] |
| R5 | Panel no listo para ops | Wireframes semana 1 | [Assign] |

---

## 📞 REUNIONES & DEMOS

| Semana | Reunión | Demo | Attendees |
|--------|---------|------|-----------|
| 1 | Monday Kickoff | - | All |
| 1 | Friday Check-in | Escenarios 1,3,5 | Tech team |
| 2 | Weekly Standup | Escenarios 1-7 | Tech + Product |
| 2 | Friday Check-in | Error handling | Tech team |
| 3 | Weekly Standup | Automation jobs | Tech + Ops |
| 3 | UAT prep | Manual_review mock | Tech + Ops + Admin |
| 4 | Weekly Standup | Panel demo | Tech + Product + UX |
| 4 | Go-live readiness | Full flow | All stakeholders |
| 5 | Post-launch review | Metrics + perf | All |

---

## 📌 NOTAS OPERACIONALES

```
🎯 MVP Definition:
   - Escenarios 1-7 + 13-14 = MVP mínimo viable
   - Escenarios 2, 4, 20 = UX conversacional (muy recomendado)
   - Escenarios 8-12, 15-18 = Refinamiento (preferible antes go-live)
   - Escenario 19 = Nice-to-have (semana 5+)

⚠️ Criterios de éxito por escenario:
   - CRÍTICA: 100% pase todos los tests, 0 bugs conocidos
   - ALTA: 100% funcional, máx 1 bug menor permitido
   - MEDIA: 95%+ funcional, 2-3 bugs menores aceptables
   - BAJA: Best-effort, puede diferirse a post-go-live

📊 Métricas de tracking:
   - Escenarios completados/semana
   - Bugs críticos encontrados vs resueltos
   - Tiempo promedio por escenario
   - % cobertura testing
   - % escenarios bloqueados y razón

🔄 Reprioritización:
   Si algo se retrasa, siguiente orden:
   1. Mantén CRÍTICA al 100%
   2. Reduce MEDIA (puede esperar)
   3. Acelera o auto ALTA
   4. BAJA → post-go-live
```

---

## 🎁 PLANTILLAS PARA COPIAR A NOTION

### Botón: "Marcar Como Completado"
```
Click → Cambiar Estado a "Completado"
      → Añadir fecha actual en "Fecha Fin"
      → Crear tarea de "Testing Completar Escenario"
```

### Database Properties Recomendadas:
- **Escenario** (Title)
- **Estado** (Status)
- **Criticidad** (Select)
- **Tipo** (Select)
- **Descripción** (Text)
- **Notas** (Text)
- **% Progreso** (Number slider)
- **Fecha Inicio** (Date)
- **Fecha Fin** (Date)
- **Horas Estimadas** (Number)
- **Horas Reales** (Number)
- **Links** (URL - workflow/commit)
- **Bloqueado por** (Relation a otro escenario)
- **Bloquea a** (Relation a otro escenario)

---

## 📥 QUICK IMPORT

**3 pasos para empezar:**

1. Copia el archivo `ESCENARIOS-MVP-TRACKING.csv`
2. Abre tu página Notion
3. Pega aquí → Notion crea tabla automáticamente ✨

---

**Dashboard Version:** 1.0  
**Last Updated:** 28 Oct 2025  
**Next Review:** Weekly on Friday EOD  

