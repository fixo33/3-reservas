# 🚀 RAG Filtering - QUICK REFERENCE (Cheat Sheet)

**Usa este documento para acceso rápido durante implementación**

---

## 📍 UBICACIONES CLAVE

```
Workflow: wf_inbound_router_v1
├─ Nodo 1: Supabase Vector Store (id: 79bee4f3...)
├─ Nodo 2: 24_AI_Agent_Reservas  
└─ Nodo 3: 22_ExtractSlots

Workflow: wf_provider_reply_handler_v1
└─ Verificar: Nodo que inserta en `documents` tabla
```

---

## ⚡ CAMBIO 1: Supabase Vector Store (60 segundos)

**BUSCAR:**
```json
"options": {}
```

**REEMPLAZAR CON:**
```json
"options": {
  "metadataFilter": [
    {"key": "activity_id", "value": "={{ $json.slots?.activity_id || 'unknown' }}", "operator": "eq"},
    {"key": "is_active", "value": "true", "operator": "eq"}
  ]
}
```

✅ **Listo** → Vector Store filtra automáticamente

---

## ⚡ CAMBIO 2: AI Agent System Prompt (30 segundos)

**AGREGAR DESPUÉS de "Eres un asistente...":**
```
## CONTEXTO DE LA ACTIVIDAD:
- Activity ID: {{ $json.slots?.activity_id }}
- Activity: {{ $json.slots?.activity_name }}

⚠️ faq_retriever solo retorna FAQs de esta actividad
```

✅ **Listo** → Agent entiende filtrado

---

## ⚡ CAMBIO 3: Extract Slots (90 segundos)

**EN CODE NODE, AGREGAR ANTES DEL RETURN:**
```javascript
// Extraer activity_id
const activity_id = 
  slots_data.activity_id ||
  conversationContext.activity_id ||
  null;

const activity_name =
  slots_data.activity_name ||
  conversationContext.activity_name ||
  null;
```

**EN RETURN, AGREGAR:**
```javascript
slots: {
  // ... existentes ...
  activity_id: activity_id,
  activity_name: activity_name
}
```

✅ **Listo** → activity_id fluye al Agent

---

## 🧪 TEST RÁPIDO (2 minutos)

1. Ejecutar workflow con mensaje: "¿Se permiten mascotas?"
2. Con activity_id: "ACT_CENA_RURAL_01"
3. Verificar logs:
   - ✅ `activity_id: ACT_CENA_RURAL_01`
   - ✅ FAQs retornadas solo de esa actividad
   - ✅ Respuesta específica sin ambigüedad

---

## 🔍 VALIDACIÓN SQL (Copiar/Pegar)

```sql
-- Ver FAQs por actividad
SELECT 
  metadata->>'activity_id' as activity_id,
  COUNT(*) as total
FROM documents
GROUP BY metadata->>'activity_id'
LIMIT 5;

-- Ver FAQs de una actividad específica
SELECT content, metadata->>'activity_id', metadata->>'is_active'
FROM documents
WHERE metadata->>'activity_id' = 'ACT_CENA_RURAL_01'
  AND metadata->>'is_active' = 'true'
LIMIT 10;
```

---

## 🚨 TROUBLESHOOTING RÁPIDO

| Problema | Solución |
|----------|----------|
| "Retorna vacío" | Verificar que `activity_id` en slots = metadata.activity_id (case-sensitive) |
| "Retorna de todas las actividades" | Confirmar que `metadataFilter` está en `options` |
| "Logs muestran WARNING" | Verificar que activity_id viene de conversation_context |
| "Búsqueda lenta" | Verificar que índices existen en Supabase (ver docs) |

---

## 📊 ANTES vs DESPUÉS

```
❌ ANTES (Sin filtrado):
Usuario: "¿Se permiten mascotas?"
FAQ 1: "Casa Rural: Sí, $50"
FAQ 2: "Ecohotel: No"
FAQ 3: "Cabaña: Sí, $50 extra"
→ Confusión

✅ DESPUÉS (Con filtrado):
Usuario: "¿Se permiten mascotas?" [en Casa Rural]
FAQ: "Casa Rural: Sí, $50"
→ Claro y preciso
```

---

## 🎯 EXPRESIONES N8N CLAVE

```javascript
// Extraer activity_id seguro
$json.slots?.activity_id || 'unknown'

// Comparar valores
"operator": "eq"  // Igual

// Validar que existe
if (!$json.slots?.activity_id) {
  console.warn('⚠️ No activity_id');
}

// Pasar al siguiente nodo
return { activity_id: ... };
```

---

## 📋 MINI CHECKLIST

- [ ] Agregar metadataFilter a Supabase Vector Store
- [ ] Actualizar prompt del AI Agent
- [ ] Extraer activity_id en ExtractSlots
- [ ] Test manual: retorna solo FAQs correctas
- [ ] SQL validation: FAQs tienen activity_id
- [ ] Logs muestran activity_id en cada paso
- [ ] Sin warnings en ejecución

---

## 🔗 REFERENCIAS RÁPIDAS

| Documento | Uso |
|-----------|-----|
| `RAG-EXECUTIVE-SUMMARY.md` | Entender el problema (5 min) |
| `RAG-ARCHITECTURE-VISUAL.md` | Ver diagramas de flujo |
| `RAG-CODE-EXAMPLES.md` | Copiar código específico |
| `RAG-IMPLEMENTATION-CHECKLIST.md` | Paso a paso exacto |

---

## ⏱️ TIMELINE

```
Lectura de docs:      10 minutos
Implementación:       15 minutos  
Testing:             10 minutos
Validación SQL:       5 minutos
─────────────────────────────
TOTAL:               40 minutos
```

---

## ✅ CRITERIOS DE ÉXITO

| Criterio | Check |
|----------|-------|
| Vector Store filtra por activity_id | ✅ Debe estar en metadataFilter |
| AI Agent recibe activity_id | ✅ Debe estar en input |
| ExtractSlots extrae activity_id | ✅ Debe estar en return |
| Respuestas son específicas | ✅ Debe ser diferente por actividad |
| Sin FAQs de otra actividad | ✅ Debe retornar vacío si no existe |
| Logs muestran el flujo | ✅ Debe incluir activity_id |

---

## 🎓 CONCEPTO EN 30 SEGUNDOS

**Q:** ¿Por qué activity_id?  
**A:** Porque:
- Sin filtro: AI recibe info de múltiples actividades → Confusión
- Con filtro: AI recibe solo info de actividad actual → Precisión

**Q:** ¿Dónde está activity_id?  
**A:** Viene de `conversation_context` → Se extrae en slots → Se pasa al Agent → Vector Store lo usa para filtrar

**Q:** ¿Qué pasa si no existe?  
**A:** Fallback graceful → Vector Store filtra por 'unknown' → Retorna vacío → Agent sugiere contactar proveedor

---

## 💾 COPIAR/PEGAR CÓDIGO

### Supabase Vector Store options:
```json
{"metadataFilter": [{"key": "activity_id", "value": "={{ $json.slots?.activity_id || 'unknown' }}", "operator": "eq"}, {"key": "is_active", "value": "true", "operator": "eq"}]}
```

### Extract Slots - Agregar:
```javascript
activity_id: conversationContext.activity_id || $json.activity_id || null,
activity_name: conversationContext.activity_name || $json.activity_name || null
```

### AI Agent Prompt - Agregar:
```
## CONTEXTO: Activity {{ $json.slots?.activity_id }}
⚠️ Solo retorna FAQs de esta actividad
```

---

## 🆘 EMERGENCIA

**Si no funciona en 5 minutos:**

1. Verificar metadataFilter en JSON (copy/paste exacto)
2. Verificar activity_id en $json.slots (console.log)
3. Verificar que FAQs tienen activity_id en metadata (SQL query)
4. Revisar RAG-CODE-EXAMPLES.md para código completo

---

**Versión:** Quick Reference v1.0  
**Última actualización:** 2025-10-22  
**Status:** ✅ Listo para usar
