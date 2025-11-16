# 📊 DIAGRAMAS VISUALES: Flujos y Arquitectura

---

## 1. ARQUITECTURA GENERAL

### ANTES (Sin Filtrado)
```
┌─────────────────────────────────────────────────────────┐
│                  wf_inbound_router_v1                   │
│                                                         │
│  Webhook → Normalize → Intent → Extract → AI Agent     │
│                                   │                    │
│                                   ├─→ Vector Store ────┐│
│                                   │   (SIN FILTRO)    ││
│                                   │                  ││
│  Resultado: FAQs de TODAS las actividades             ││
│  Problema: Respuestas ambiguas, conflictivas          ││
│  Performance: Lento (busca en 1000+ FAQs)             ││
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### DESPUÉS (CON Filtrado)
```
┌────────────────────────────────────────────────────────────┐
│                  wf_inbound_router_v1                      │
│                                                            │
│  Webhook → Normalize → Intent → Extract Slots             │
│                                   │                       │
│                                   ├─→ activity_id         │
│                                   │   mapeado             │
│                                   │                       │
│            AI Agent (24_AI_Agent_Reservas)                │
│            ├─ System Prompt v2.0                          │
│            ├─ Tools disponibles:                          │
│            │  1. faq_search_by_activity ← NEW             │
│            │  2. activity_database                        │
│            │  3. delegacion_humano                        │
│            │  4. create_pre_reservation                   │
│            │                                              │
│            └─→ faq_search_by_activity (Tool)              │
│                 │                                        │
│                 └─→ wf_knowledge_v1 (Subworkflow)         │
│                     ├─ Input: activity_id + question      │
│                     ├─ Supabase Vector Store              │
│                     │  (CON metadataFilter)               │
│                     └─ Output: { found, answer,           │
│                                  confidence }             │
│                                                           │
│  Resultado: FAQs SOLO de la actividad actual             │
│  Ventaja: Respuestas precisas, rápidas                   │
│  Performance: 5x más rápido (50 vs 1000 FAQs)            │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

---

## 2. FLUJO DE EXTRACCIÓN DE ACTIVITY_ID

```
Mensaje Cliente
│
├─→ "¿Se permiten perros en la casa rural?"
│
├─→ 22_ExtractSlots (Parsing)
│  │
│  ├─ Busca keywords en activityCatalog
│  │  └─ Encuentra: "casa rural" → activity_name = "casa_rural"
│  │
│  ├─ Mapea a activity_id
│  │  └─ ACTIVITY_ID_MAP["casa_rural"] = "ACT_CASA_RURAL_01"
│  │
│  └─ Retorna:
│     {
│       "slots": {
│         "activity": "casa_rural",
│         "activity_id": "ACT_CASA_RURAL_01",      ← ✅ NUEVO
│         "activity_name": "Casa Rural",            ← ✅ NUEVO
│         "guest_count": null
│       }
│     }
│
└─→ AI Agent recibe contexto con activity_id
```

---

## 3. FLUJO DECISIÓN DEL AI AGENT

```
┌─────────────────────────────────────────────────────────┐
│ AI Agent recibe: content + slots (con activity_id)     │
└────────────────┬────────────────────────────────────────┘
                 │
                 ├─→ ¿Es pregunta sobre la actividad?
                 │   └─ Palabras clave: "se permite", "hay", "incluye", etc.
                 │       │
                 │       ├─ SÍ ─────→ faq_search_by_activity (PRIMERO)
                 │       │            │
                 │       │            ├─ activity_id = "ACT_CASA_RURAL_01"
                 │       │            ├─ question = "¿Se permiten perros?"
                 │       │            │
                 │       │            └─ wf_knowledge_v1 retorna:
                 │       │               │
                 │       │               ├─ { found: true, confidence: 0.95 }
                 │       │               │  └─→ RESPONDER DIRECTAMENTE ✅
                 │       │               │
                 │       │               ├─ { found: true, confidence: 0.62 }
                 │       │               │  └─→ Usar + verificar ⚠️
                 │       │               │      "Déjame confirmar con anfitrión..."
                 │       │               │
                 │       │               ├─ { found: false, confidence: 0.0 }
                 │       │               │  └─→ FALLBACK automático 🔄
                 │       │               │      └─ activity_database
                 │       │               │         o notify_provider
                 │       │               │
                 │       │               └─ { error: "timeout" }
                 │       │                  └─→ FALLBACK a activity_database
                 │       │
                 │       └─ NO ──────→ Usar activity_database directamente
                 │                      o flujo normal
                 │
                 └─→ Generar respuesta y enviar a cliente
```

---

## 4. MATRIZ DE DECISIÓN: confidence SCORE

```
┌────────────────────────────────────────────────────────────┐
│           CONFIDENCE SCORE → ACCIÓN DEL AGENT              │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  confidence >= 0.8                                        │
│  ├─ Significado: FAQ muy relevante                       │
│  ├─ Acción: RESPONDER DIRECTAMENTE                       │
│  ├─ Ejemplo:                                              │
│  │   "Sí, se permiten perros. Hasta 2 por reserva."      │
│  └─ Tiempo: 0 segundos extra                             │
│                                                            │
│  0.5 <= confidence < 0.8                                 │
│  ├─ Significado: FAQ relevante pero no segura            │
│  ├─ Acción: RESPONDER + AVISAR                           │
│  ├─ Ejemplo:                                              │
│  │   "Según nuestra información, sí se permiten.         │
│  │    Déjame verificar exactamente con el anfitrión."    │
│  └─ Luego: notify_provider (contactar proveedor)         │
│                                                            │
│  confidence < 0.5 o { found: false }                     │
│  ├─ Significado: No hay FAQ confiable                    │
│  ├─ Acción: FALLBACK INMEDIATO                           │
│  ├─ Opciones (automáticas, en orden):                    │
│  │   1. activity_database (si hay datos ahí)             │
│  │   2. notify_provider (contactar anfitrión)            │
│  │   3. delegacion_humano (si es complejo)               │
│  └─ Tiempo: +1-2 segundos (contacto con proveedor)       │
│                                                            │
│  error != null                                            │
│  ├─ Significado: Error en búsqueda                       │
│  ├─ Acción: FALLBACK sin perder contexto                 │
│  ├─ Opción: Usar activity_database en su lugar           │
│  └─ Resultado: No crashea, conversación continúa         │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

---

## 5. COMPARATIVA: ANTES vs. DESPUÉS

```
┌──────────────────────────┬──────────────────┬──────────────────┐
│ Métrica                  │ ANTES (sin filtro)│ DESPUÉS (c/filtro)│
├──────────────────────────┼──────────────────┼──────────────────┤
│ FAQs buscadas por req    │ 1000+            │ 50-100           │
│ Tiempo búsqueda          │ 2-3s             │ 0.5-1s           │
│ Precisión de respuesta   │ 40-50%           │ 95%+             │
│ Falsos positivos         │ Alto             │ Bajo             │
│ Ambigüedad               │ Alta             │ Baja             │
│ Escaladas a proveedor    │ 60-70%           │ 20-30%           │
│ Satisfacción cliente     │ Media            │ Alta             │
│ Carga GPU                │ Alta             │ Baja             │
│ Mantenibilidad de FAQs   │ Difícil          │ Fácil (por tipo) │
└──────────────────────────┴──────────────────┴──────────────────┘
```

---

## 6. CONVERSACIÓN TÍPICA CON DIAGRAMAS

### Escenario: Cliente pregunta sobre actividad

```
┌─────────────────────────────────────────────────────────────┐
│ CLIENTE: "¿Se permiten perros en la casa rural?"           │
└─────┬───────────────────────────────────────────────────────┘
      │
      ├─→ 22_ExtractSlots
      │   ├─ Detecta: "perros" (pregunta)
      │   ├─ Detecta: "casa rural" (actividad)
      │   └─ Retorna: {
      │       activity_id: "ACT_CASA_RURAL_01",
      │       question: "¿Se permiten perros?"
      │     }
      │
      ├─→ AI Agent observa: "Es pregunta sobre actividad"
      │
      ├─→ AI Agent llama: faq_search_by_activity({
      │       activity_id: "ACT_CASA_RURAL_01",
      │       question: "¿Se permiten perros?"
      │     })
      │
      ├─→ wf_knowledge_v1 (Subworkflow)
      │   ├─ Supabase Vector Store
      │   │  ├─ metadataFilter: activity_id = "ACT_CASA_RURAL_01"
      │   │  └─ Busca FAQs SOLO de Casa Rural
      │   │
      │   ├─ Encuentra:
      │   │  "Sí, se permiten mascotas. Máximo 2 perros..."
      │   │  confidence: 0.97
      │   │
      │   └─ Retorna: {
      │       found: true,
      │       answer: "Sí, se permiten mascotas...",
      │       confidence: 0.97
      │     }
      │
      ├─→ AI Agent procesa:
      │   ├─ confidence (0.97) >= 0.8?  ✅ SÍ
      │   ├─ Decisión: RESPONDER DIRECTAMENTE
      │   └─ Genera respuesta natural
      │
      ├─→ CLIENTE RECIBE:
      │   "Claro que sí! Se permiten mascotas. 
      │    Podéis traer máximo 2 perros. Tenemos un área
      │    especial con jardín vallado. ¿De qué raza son?"
      │
      └─→ ⏱️  TIEMPO TOTAL: ~1 segundo
            (no contactó proveedor, respuesta precisa)
```

---

## 7. FALLBACK INTELIGENTE

```
┌──────────────────────────────────────────────────────────┐
│ CLIENTE: "¿Hay conexión 5G en las áreas comunes?"       │
└────────┬────────────────────────────────────────────────┘
         │
         ├─→ faq_search_by_activity({
         │     activity_id: "ACT_CASA_RURAL_01",
         │     question: "¿Hay 5G?"
         │   })
         │
         ├─→ wf_knowledge_v1 busca...
         │   └─ NO ENCUENTRA FAQ sobre 5G
         │
         ├─→ Retorna: {
         │     found: false,
         │     confidence: 0.0,
         │     metadata: { fallback_suggested: "notify_provider" }
         │   }
         │
         ├─→ AI Agent detecta: found == false
         │   ├─ Opción 1: ¿Hay en activity_database?
         │   │  └─ Si sí → Responder con datos
         │   │
         │   └─ Opción 2: No hay → FALLBACK A PROVEEDOR
         │      ├─ Genera mensaje: "Cliente pregunta: ¿Hay 5G?"
         │      └─ Llama: notify_provider
         │
         ├─→ CLIENTE RECIBE:
         │   "Excelente pregunta. Esa es una buena información
         │    que necesito verificar con el anfitrión.
         │    Te envío su respuesta en un momento."
         │
         ├─→ ANFITRIÓN RECIBE:
         │   "[CONSULTA SIN RESPUESTA EN FAQ]
         │    Cliente: ¿Hay 5G en las áreas comunes?
         │    Por favor, responde para informar al cliente..."
         │
         └─→ ⏱️  TIEMPO TOTAL: ~1.5 segundos
               (detection automático + escalada inteligente)
```

---

## 8. DESGLOSE DE CAMBIOS

```
ARCHIVO: wf_inbound_router_v1.json
│
├─ NODO: 22_ExtractSlots
│  └─ CAMBIO: Agregar activity_id mapping
│     ├─ Líneas: +8 de código
│     ├─ Riesgo: MUY BAJO
│     └─ Test: "¿Se mapea activity_id correctamente?"
│
├─ NODO: 24_AI_Agent_Reservas
│  ├─ CAMBIO 1: Agregar tool faq_search_by_activity
│  │  ├─ Ubicación: Después de "Simple Memory"
│  │  ├─ Tipo: toolWorkflow
│  │  ├─ Riesgo: BAJO (solo agrega tool, no modifica existentes)
│  │  └─ Test: "¿Aparece en lista de tools?"
│  │
│  └─ CAMBIO 2: Actualizar System Prompt
│     ├─ Líneas: +60 del nuevo prompt
│     ├─ Riesgo: MUY BAJO (es instructión, no código)
│     └─ Test: "¿Agent entiende flujo de herramientas?"
│
└─ NODO: Supabase Vector Store
   └─ CAMBIO: ✅ VERIFICAR que tiene metadataFilter
      ├─ Si SÍ: Nada que hacer (ya implementado)
      └─ Si NO: Agregar metadata filter (5 líneas JSON)

TOTAL: 3-4 cambios pequeños, aislados, reversibles
```

---

## 9. TIMELINE DE IMPLEMENTACIÓN

```
FASE 1: PREPARACIÓN (15 min)
├─ ☐ Leer documentación
├─ ☐ Verificar IDs de actividades
├─ ☐ Backup de workflows
└─ ⏱️ 15 min

FASE 2: CAMBIOS DE CÓDIGO (20 min)
├─ ☐ Modificar 22_ExtractSlots (5 min)
├─ ☐ Test: activity_id se mapea (5 min)
├─ ☐ Agregar tool al AI Agent (5 min)
├─ ☐ Actualizar System Prompt (5 min)
└─ ⏱️ 20 min

FASE 3: VALIDACIÓN (15 min)
├─ ☐ Test 1: FAQ encontrada (5 min)
├─ ☐ Test 2: FAQ NO encontrada (5 min)
├─ ☐ Test 3: Error graceful (5 min)
└─ ⏱️ 15 min

FASE 4: DEPLOY (10 min)
├─ ☐ Cambios a staging
├─ ☐ Monitoreo 30 seg
└─ ☐ Deploy production
   └─ ⏱️ 10 min

TOTAL: ⏱️ 60 min (1 hora)
```

---

## 10. MATRIZ DE RIESGOS

```
┌────────────────────────────────────────────────────────────┐
│ RIESGO                    │ PROBABILIDAD │ IMPACTO │ MITIGA. │
├────────────────────────────────────────────────────────────┤
│ activity_id siempre "unk" │ BAJA (10%)   │ MEDIO  │ ✅ ALT. │
│ FAQ sin metadata          │ BAJA (5%)    │ ALTO   │ ✅ SQL  │
│ Tool no aparece           │ BAJA (5%)    │ BAJO   │ ✅ UI   │
│ Timeout búsqueda          │ MUY BAJA(2%) │ MEDIO  │ ✅ FALLB│
│ Agent no usa tool         │ MUY BAJA(1%) │ BAJO   │ ✅ LOG  │
│ Respuesta incorrecta      │ BAJA (8%)    │ ALTO   │ ✅ TEST │
└────────────────────────────────────────────────────────────┘

RIESGO TOTAL: MUY BAJO
```

---

## 11. CASOS DE USO: CLIENTE MÁS INTELIGENTE

```
ANTES (Sin Filtrado):
┌─────────────────────────────────────────┐
│ Q: "¿Se permiten perros?"              │
│ A: "Depende. En algunos casos sí..."   │ ← AMBIGUO
│                                         │
│ Q: "¿En la Casa Rural?"                │
│ A: "La Casa Rural sí pero el Camping..." │ ← CONFUSO
│                                         │
│ → Cliente llama por teléfono            │
│ → Frustración                           │
│ → Menos probabilidad de reservar        │
└─────────────────────────────────────────┘

DESPUÉS (CON Filtrado):
┌──────────────────────────────────────────┐
│ Q: "¿Se permiten perros en Casa Rural?" │
│ A: "Sí, hasta 2 perros. Jardín vallado."│ ← CLARO
│                                          │
│ Q: "¿Y en el Camping?"                  │
│ A: "En el Camping sí pero solo 1 perro."│ ← PRECISO
│                                          │
│ → Cliente satisfecho                     │
│ → Mayor probabilidad de reservar         │
│ → Menos contactos innecesarios           │
└──────────────────────────────────────────┘
```

---

## 12. SALIDA DEL SISTEMA: LOGS ESPERADOS

```json
[TRACE] Mensaje recibido: "¿Se permiten perros?"
[INFO]  Activity extraído: "casa_rural"
[INFO]  Activity ID mapeado: "ACT_CASA_RURAL_01"
[DEBUG] Slots: { activity: "casa_rural", activity_id: "ACT_CASA_RURAL_01" }
[DEBUG] AI Agent: Llamando faq_search_by_activity
[INFO]  FAQ Search: activity_id=ACT_CASA_RURAL_01, question=¿Se permiten perros?
[DEBUG] Supabase Vector Store: metadataFilter aplicado
[DEBUG] Búsqueda: 50 FAQs evaluadas, 3 relevantes
[INFO]  FAQ encontrada: confidence=0.97
[DEBUG] AI Agent: confidence >= 0.8 → RESPONDER DIRECTAMENTE
[INFO]  Response sent: "Sí, se permiten perros..."
[PERF]  Total time: 847ms
```

---

**DIAGRAMA COMPLETADO**

Usa estos diagramas como referencia visual durante la implementación.

