# 🎯 CHEAT SHEET: 20 Escenarios MVP (Quick Reference)

**Imprime esto o póntelo como favorito en Notion** ⭐

---

## 📊 RESUMEN UNA PÁGINA

```
ASISTENTE DE RESERVAS - VAMOS RURAL
Versión MVP | PRD v1.1.0

TOTAL ESCENARIOS: 20

CRÍTICA (4):  ████░░░░░░ [0/4]   Must Have
ALTA (5):     █████░░░░░ [0/5]   Should Have  
MEDIA (10):   ██████████░░░░░░░░ [0/10]  Nice to Have
BAJA (1):     ██░░░░░░░░░░░░░░░░ [0/1]   Future
```

---

## 🔴 CRÍTICA (Semana 1-2)

| # | Escenario | Status | Link |
|---|-----------|--------|------|
| 1 | Reserva Exitosa | ⬜ | wf_inbound_router_v1 |
| 3 | Slots Incompletos | ⬜ | wf_inbound_router_v1 |
| 5 | Pago Correcto | ⬜ | wf_payment_proof_processing |
| 6 | Pago Incorrecto | ⬜ | wf_payment_proof_processing |

**Objetivo:** Funciona flujo básico (pending → awaiting_payment → confirmed)  
**Testing:** Happy path + 1 error case  
**Done When:** Pasa E2E sin error

---

## 🟠 ALTA (Semana 2-3)

| # | Escenario | Status | Link |
|---|-----------|--------|------|
| 2 | Info FAQ | ⬜ | wf_knowledge_v1 |
| 4 | No Disponible | ⬜ | wf_inbound_router_v1 |
| 10 | Cancelación | ⬜ | wf_inbound_router_v1 |
| 13 | Error API | ⬜ | circuit_breaker |
| 14 | Multi-turno | ⬜ | wf_inbound_router_v1 |

**Objetivo:** Conversación robusta, errores manejados  
**Testing:** 5+ casos diferentes  
**Done When:** Zero customer confusion

---

## 🟡 MEDIA (Semana 3-4)

| # | Escenario | Status | Link |
|---|-----------|--------|------|
| 7 | OCR Falla | ⬜ | wf_payment_proof_processing |
| 8 | Recordatorio | ⬜ | wf_reminder_scheduled |
| 9 | Expiración | ⬜ | wf_expiration_job |
| 11 | Cancel Admin | ⬜ | Panel |
| 12 | Reintentos | ⬜ | wf_payment_proof_processing |
| 15 | Intent Ambiguo | ⬜ | wf_inbound_router_v1 |
| 16 | Op Revisa | ⬜ | Panel |
| 17 | Métricas | ⬜ | Panel |
| 18 | Timeline | ⬜ | Panel |
| 20 | No-Reserva | ⬜ | wf_inbound_router_v1 |

**Objetivo:** Automatización funciona, panel operativo  
**Testing:** Batch testing, stress test  
**Done When:** Operador puede manejar carga

---

## 🟢 BAJA (Semana 5+)

| # | Escenario | Status | Link |
|---|-----------|--------|------|
| 19 | Purga | ⬜ | wf_purge_scheduled |

**Objetivo:** Limpieza automática datos  
**Done When:** Job corre sin errores

---

## ⚡ DEPENDENCIES (Lo que bloquea qué)

```
1 (Reserva) ──→ 3 (Slots), 5 (Pago OK), 10 (Cancel), 14 (Multi), 20 (No-Res)
5 (Pago OK) ──→ 6 (Pago NO), 7 (OCR)
6 (Pago NO) ──→ 7 (OCR)
Todos ────────→ 2 (FAQ), 4 (Alt)
```

**Regla:** No puedes hacer E6 sin E5 hecho ✋

---

## 📅 ROADMAP (Ideal)

```
SEMANA 1: 1,3,5         (30% hecho)
SEMANA 2: +6,7,13,2,4,20 (60% hecho) ← MVP Ready
SEMANA 3: +8,9,14,15    (80% hecho)
SEMANA 4: +16,17,18,11,10 (95% hecho) ← Go Live Ready
SEMANA 5: +12,19       (100% hecho) ← All Done
```

---

## 🎯 DAILY CHECKLIST

**Cada mañana:**
- [ ] ¿Qué escenario hago hoy?
- [ ] ¿Está desbloqueado (sin deps)?
- [ ] ¿Tengo los recursos?

**Cada tarde:**
- [ ] ¿Avancé? → Update Notion
- [ ] ¿Bloqueado? → Notify team
- [ ] ¿Completado? → Run tests

**Viernes EOW:**
- [ ] % total actualizado
- [ ] Bloqueadores identificados
- [ ] Next week plan listo

---

## ✅ DEFINICIÓN "COMPLETADO"

Escenario está **DONE** cuando:

- [x] Código implementado
- [x] Tests pasan (unit + E2E)
- [x] Documentado
- [x] Tested en staging
- [x] Code review passed
- [x] Nota de implementación en Notion

---

## 🚨 SI ESTÁS BLOQUEADO

1. ⚠️ Marca como "Bloqueado" en Notion
2. 📝 Escribe razón en Notas
3. 🔗 Menciona qué escenario bloquea
4. 🆘 Notify team ASAP
5. ⏸️ Pasa a siguiente escenario (si posible)

---

## 🔥 CRITICAL PATH (Must do first)

```
START → 1 (Reserva)
        ├→ 3 (Slots) ✓
        ├→ 5 (Pago) ✓
        └→ 6 (Pago Erro) ✓
           ├→ 7 (OCR) ✓
           └→ 13 (Error API) ✓
              └→ 2,4,20 + Testing
                 → READY FOR MVP
```

**Tiempo Critical Path:** ~12 días

---

## 📊 PROGRESS TEMPLATE

Copy to Notion cada viernes:

```
WEEK X PROGRESS

Completados:    0/20 (0%)
En Progreso:    X escenarios
Bloqueados:     Y escenarios
No Iniciados:   Z escenarios

Semáforo:
🟢 On Track | 🟡 Slight Delay | 🔴 Blocked

Notas:
- Hito: ...
- Bloqueador: ...
- Siguiente: ...
```

---

## 🎁 LINKS RÁPIDOS

| Recurso | URL |
|---------|-----|
| PRD Completo | `/docs/prd.md` |
| Escenarios | `/docs/ESCENARIOS-MVP-TRACKING.md` |
| Notion Setup | `/docs/NOTION-IMPORT-GUIDE.md` |
| Dashboard Template | `/docs/NOTION-DASHBOARD-TEMPLATE.md` |
| wf_inbound_router_v1 | n8n instance |
| wf_knowledge_v1 | n8n instance |
| Supabase Console | https://supabase.com |

---

## 💡 QUICK WINS (Para avanzar rápido)

✅ **Escenario 1:** Core, sin dependencias
✅ **Escenario 3:** Rápido (parsing slots)
✅ **Escenario 20:** Fácil (if/else simple)
✅ **Escenario 2:** Ya existe (wf_knowledge_v1)

**Haz estos primero para sentir progreso** 💪

---

## 🎯 MVP GO-LIVE CRITERIA

```
MUST:
✅ Escenario 1,3,5,6 = 100% (Core funciona)
✅ Escenario 13 = 100% (Resiliente)
✅ Logs auditables

SHOULD:
✅ Escenario 2,4,20 = 100% (UX buena)
✅ Escenario 8,9 = 100% (Auto jobs)

NICE:
✅ Escenario 16,17,18 = 90% (Panel OK)
✅ Tests E2E covertura ≥80%
```

---

## 📈 TRACKING VIEW (Notion)

```
🎯 BOARD VIEW: Agrupar por Estado
   ⬜ No Iniciado (20)
      ⬜ Escenario 1
      ⬜ Escenario 2
      ...
   
   🟠 En Progreso (0)
   
   ✅ Completado (0)
   
   🔒 Bloqueado (0)

🎯 TABLE VIEW: Sort by Criticidad
   CRÍTICA (4)     → ████░░░░░░
   ALTA (5)        → █████░░░░░
   MEDIA (10)      → ██████████░░░░░░░░
   BAJA (1)        → ██░░░░░░░░░░░░░░░░

🎯 FILTER: "Mi Sprint"
   Estado = "En Progreso"
   (Qué hago hoy)
```

---

## 🚀 POWER TIPS

**1. Notion Sync:** 
   - Actualiza async (no bloquees trabajo)
   - Viernes review (5 min)

**2. Paralelización:**
   - CRÍTICA en serie (1→3→5→6)
   - ALTA en paralelo (2,4,10 simultáneo)

**3. Testing Strategy:**
   - CRÍTICA: Unit + E2E (100% coverage)
   - ALTA: E2E (80% coverage)
   - MEDIA: Manual OK si urgente

**4. Documentation:**
   - Un párrafo = suficiente
   - "Hizo X porque Y" es todo

**5. Celebrations:**
   - ✅ Completa 4 CRÍTICA? 🎉
   - ✅ Completa 9 ALTA? 🚀
   - ✅ Completa 20? MVP LIVE 🎊

---

## 🔄 WEEKLY RHYTHM

**MONDAY 9:00 AM**
- Sync: ¿Qué estamos haciendo?
- Plan: 5 escenarios máx esta semana

**DAILY 5:00 PM**
- Quick: ¿Avancé? → Update Notion

**FRIDAY 4:00 PM**
- Review: ¿Dónde estamos?
- Unblock: ¿Qué necesitamos?
- Plan: Next week

---

## 📞 WHO TO ASK

| Pregunta | Ask |
|----------|-----|
| Cómo implementar wf_x | Dev |
| ¿Este escenario es crítico? | Product |
| ¿Testing suficiente? | QA |
| ¿Deployment ready? | DevOps |
| ¿Falta algo en PRD? | Owner |

---

## 🎯 SUCCESS METRICS

**By EOW Semana 2:**
- ✅ Escenarios 1,3,5,6 completados
- ✅ 0 P1 bugs abiertos
- ✅ Flujo happy path funciona

**By EOW Semana 4:**
- ✅ 15/20 escenarios completados
- ✅ Panel operativo
- ✅ Ready para UAT

**By EOW Semana 5:**
- ✅ 20/20 escenarios completados
- ✅ Todos tests pasan
- ✅ **MVP LIVE** 🚀

---

**Version:** 1.0  
**Updated:** 28 Oct 2025  
**Bookmark:** ⭐ Quick reference

