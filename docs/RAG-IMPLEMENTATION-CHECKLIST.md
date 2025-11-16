# Guía Práctica: Modificar JSONs para RAG Filtering

**Objetivo:** Cambios exactos a realizar en los archivos JSON de los workflows

---

## 📝 MODIFICACIÓN 1: wf_inbound_router_v1.json

### Ubicación del Nodo
```json
Node ID: "79bee4f3-4a9b-4a99-9321-47fb19b2705d"
Node Name: "Supabase Vector Store"
```

### Cambio Requerido

**BUSCAR:**
```json
      "parameters": {
        "mode": "retrieve-as-tool",
        "toolName": "faq_retriever",
        "toolDescription": "Busca respuestas similares en la base de conocimiento de FAQs antes de contactar a los proveedores. Utiliza búsqueda semántica para encontrar preguntas y respuestas relacionadas que ya han sido respondidas previamente.",
        "tableName": {
          "__rl": true,
          "value": "documents",
          "mode": "list",
          "cachedResultName": "documents"
        },
        "topK": 10,
        "options": {}
      },
```

**REEMPLAZAR CON:**
```json
      "parameters": {
        "mode": "retrieve-as-tool",
        "toolName": "faq_retriever",
        "toolDescription": "Busca respuestas similares en la base de conocimiento de FAQs de la actividad actual. Utiliza búsqueda semántica y filtrado por activity_id para encontrar preguntas y respuestas específicas de esta actividad.",
        "tableName": {
          "__rl": true,
          "value": "documents",
          "mode": "list",
          "cachedResultName": "documents"
        },
        "topK": 10,
        "includeDocumentMetadata": true,
        "options": {
          "metadataFilter": [
            {
              "key": "activity_id",
              "value": "={{ $json.slots?.activity_id || $json.activity_id || 'unknown' }}",
              "operator": "eq"
            },
            {
              "key": "is_active",
              "value": "true",
              "operator": "eq"
            }
          ]
        }
      },
```

### Cambios Detallados

| Elemento | Anterior | Nuevo | Razón |
|----------|----------|-------|-------|
| `toolDescription` | Genérica | Menciona "de la actividad actual" | Aclarar que filtra por activity |
| `includeDocumentMetadata` | No existía | `true` | Incluir metadata en resultados |
| `options` | `{}` (vacío) | `{"metadataFilter": [...]}` | **KEY:** Agregar filtros |
| metadataFilter[0] | N/A | activity_id = $json.slots.activity_id | **KEY:** Filtrar por actividad |
| metadataFilter[1] | N/A | is_active = "true" | Excluir FAQs inactivas |

---

## 📝 MODIFICACIÓN 2: Nodo AI Agent (24_AI_Agent_Reservas)

### Ubicación
```
Workflow: wf_inbound_router_v1.json
Node Name: "24_AI_Agent_Reservas"
Node Type: @n8n/n8n-nodes-langchain.agent
```

### Cambio Requerido (Buscar en node.parameters.systemPrompt)

**BUSCAR la sección:**
```javascript
Eres un asistente de reservas para actividades rurales.
```

**AGREGAR DESPUÉS DE ESA LÍNEA:**
```javascript
## CONTEXTO DE LA ACTIVIDAD ACTUAL:
- Activity ID: {{ $json.slots?.activity_id || 'desconocido' }}
- Activity Name: {{ $json.slots?.activity_name || 'desconocida' }}
```

**Y EN LA SECCIÓN DE HERRAMIENTAS DISPONIBLES:**

Buscar:
```
## HERRAMIENTAS DISPONIBLES:

1. **faq_retriever** (Buscar en base de conocimiento)
   - Busca FAQs relacionadas a la pregunta del cliente
```

Agregar después de "Busca FAQs relacionadas...":
```
   - ⚠️ IMPORTANTE: Solo retorna FAQs de la actividad actual (activity_id: {{ $json.slots?.activity_id }})
   - Si busca fuera de esta actividad, retorna vacío
   - Incluye metadata: activity_id, question, confidence_score, source
```

### Ejemplo del prompt COMPLETO

```javascript
const systemPrompt = `
Eres un asistente inteligente de reservas para actividades rurales.

## CONTEXTO DE LA ACTIVIDAD ACTUAL:
- Activity ID: {{ $json.slots?.activity_id || 'desconocido' }}
- Activity Name: {{ $json.slots?.activity_name || 'desconocida' }}

## HERRAMIENTAS DISPONIBLES:

1. **faq_retriever** (Buscar en base de conocimiento)
   - Busca FAQs relacionadas a la pregunta del cliente
   - ⚠️ IMPORTANTE: Solo retorna FAQs de la actividad actual
   - Si no encuentra respuesta para esta actividad: "No tengo información..."
   - Incluye metadata: activity_id, question, confidence_score, source

2. **conversation_memory** (Contexto de conversación)
   - Acceso a mensajes anteriores
   - Puede usar para mantener coherencia

## INSTRUCCIONES:

1. Cuando el cliente pregunte sobre políticas, capacidades, precios:
   - Usa faq_retriever para buscar respuesta
   - Responde con la información encontrada
   - Si confidence_score < 0.9, incluye: "Esto es con baja confianza..."

2. Si NO encuentras FAQ para esta actividad:
   - NO uses FAQs de otras actividades
   - Responde: "Déjame consultar con el proveedor..."
   - Sugiere esperar o dejar dato de contacto

3. Valida siempre que el FAQ pertenece a:
   - activity_id: {{ $json.slots?.activity_id }}
   - is_active: true

## FORMATO DE RESPUESTA:
{
  "response": "Texto de la respuesta",
  "faq_used": true|false,
  "activity_id": "{{ $json.slots?.activity_id }}",
  "confidence": 0.95,
  "needs_provider_contact": true|false,
  "metadata": {
    "source": "faq_retriever",
    "question_matched": "...",
    "faq_id": "..."
  }
}
`;
```

---

## 📝 MODIFICACIÓN 3: Nodo Extract Slots (22_ExtractSlots)

### Ubicación
```
Workflow: wf_inbound_router_v1.json
Node Name: "22_ExtractSlots"
Node Type: n8n-nodes-base.code
```

### Cambio en Code Node

**BUSCAR en la sección donde retorna slots:**
```javascript
return {
  slots: {
    date: ...
    guests_count: ...
    budget: ...
  }
};
```

**AGREGAR ANTES (después de extraer otros campos):**
```javascript
// NUEVO: Extraer activity_id para filtrado de RAG
let activity_id = null;
let activity_name = null;

// Intentar extraer de múltiples fuentes
if ($json.slots?.activity_id) {
  activity_id = $json.slots.activity_id;
  activity_name = $json.slots.activity_name;
} else if ($json.conversation_context?.activity_id) {
  activity_id = $json.conversation_context.activity_id;
  activity_name = $json.conversation_context.activity_name;
} else if ($json.context?.activity_id) {
  activity_id = $json.context.activity_id;
  activity_name = $json.context.activity_name;
}

// Log para debug
if (!activity_id) {
  console.warn('⚠️ WARNING: No activity_id found for RAG filtering');
}
```

**Y MODIFICAR el return:**
```javascript
return {
  slots: {
    // Existentes
    customer_name: extractedData.customer_name,
    customer_phone: extractedData.customer_phone,
    date: extractedData.date,
    guests_count: extractedData.guests_count,
    budget: extractedData.budget,
    
    // NUEVOS para RAG filtering
    activity_id: activity_id,
    activity_name: activity_name
  },
  extraction_complete: true,
  extraction_method: extractionMethod
};
```

---

## 📝 MODIFICACIÓN 4: wf_provider_reply_handler_v1.json

### Verificar Nodo que Inserta en documents

**Ubicación:** Buscar nodo que hace INSERT a tabla `documents`

**Debe incluir en metadata:**
```json
{
  "content": "{{ $json.ai_output.extractedAnswer }}",
  "metadata": {
    "activity_id": "{{ $json.notification.activity_id }}",
    "activity_name": "{{ $json.notification.activity_name }}",
    "question": "{{ $json.notification.question }}",
    "faq_type": "{{ $json.ai_output.responseType }}",
    "confidence_score": "{{ $json.ai_output.confidence }}",
    "source": "provider_response",
    "expires_at": "{{ new Date(Date.now() + 180*24*60*60*1000).toISOString() }}",
    "is_active": true,
    "provider_id": "{{ $json.notification.provider_id }}",
    "ref_token": "{{ $json.notification.ref_token }}",
    "created_by": "provider_reply_handler_v1"
  }
}
```

### Critical Check:
- ✅ `activity_id` viene de `$json.notification.activity_id` (desde wf_notify_provider_whatsapp_v1)
- ✅ `is_active` siempre es `true` al insertar (puede cambiar después)
- ✅ `expires_at` es 180 días desde ahora (6 meses)

---

## 🔍 VALIDACIÓN: Estructura Esperada Post-Cambios

### En wf_inbound_router_v1:

```json
"Supabase Vector Store": {
  "parameters": {
    "mode": "retrieve-as-tool",
    "toolName": "faq_retriever",
    "includeDocumentMetadata": true,
    "options": {
      "metadataFilter": [
        {"key": "activity_id", "value": "={{...}}", "operator": "eq"},
        {"key": "is_active", "value": "true", "operator": "eq"}
      ]
    }
  }
}
```

✅ **Verificar:** `metadataFilter` tiene 2 elementos (activity_id + is_active)

### En AI Agent:

```javascript
// Prompt contiene:
"## CONTEXTO DE LA ACTIVIDAD ACTUAL:"
"⚠️ IMPORTANTE: Solo retorna FAQs de la actividad actual"
"activity_id: {{ $json.slots?.activity_id }}"
```

✅ **Verificar:** Prompt menciona activity_id explícitamente

### En Extract Slots:

```javascript
// Code contiene:
activity_id = $json.slots?.activity_id || ...
activity_name = $json.slots?.activity_name || ...

return { slots: { activity_id, activity_name, ... } }
```

✅ **Verificar:** return incluye activity_id y activity_name

---

## 🧪 TEST MANUAL

### Test 1: Flujo sin actividad

**Setup:**
- Cliente pregunta sin mencionar actividad
- No hay activity_id en contexto

**Esperado:**
- Logs: `⚠️ WARNING: No activity_id found for RAG filtering`
- Vector Store retorna: `top_k=0` (sin coincidencias de activity_id)
- AI Agent responde: "Déjame consultar con el proveedor..."

### Test 2: Flujo con actividad

**Setup:**
- Dentro de conversación sobre "Casa Rural Ecológica"
- activity_id = "ACT_CENA_RURAL_01"
- Cliente pregunta: "¿Se permiten mascotas?"

**Esperado:**
- `$json.slots.activity_id` = "ACT_CENA_RURAL_01"
- Vector Store filtra: `WHERE activity_id = 'ACT_CENA_RURAL_01'`
- Retorna FAQ: "Sí está permitido, sin cargos"
- AI Agent responde con contexto correcto ✅

### Test 3: FAQ de otra actividad

**Setup:**
- Cliente en "Casa Rural Ecológica"
- Existe FAQ para "Ecohotel Amazonas" que dice "No mascotas"

**Esperado:**
- Vector Store NO retorna FAQ del Ecohotel
- AI Agent NO accede a esa información
- Respuesta diferente según actividad actual ✅

---

## 📋 CHECKLIST FINAL

Antes de considerar completado:

- [ ] Archivo `wf_inbound_router_v1.json` modificado:
  - [ ] Supabase Vector Store con metadataFilter
  - [ ] AI Agent prompt actualizado con activity_id context
  - [ ] Extract Slots extrae activity_id

- [ ] Archivo `wf_provider_reply_handler_v1.json` verificado:
  - [ ] Insert a documents incluye activity_id en metadata
  - [ ] is_active = true al insertar FAQs nuevas

- [ ] SQL validado:
  - [ ] Estructura metadata en tabla documents verificada
  - [ ] Ejemplos de FAQs con activity_id existen

- [ ] Testing completado:
  - [ ] Test sin activity_id (fallback graceful)
  - [ ] Test con activity_id (retorna solo FAQs correctas)
  - [ ] Test multi-actividad (cada una aislada)

- [ ] Documentación:
  - [ ] Esta guía completada
  - [ ] Logs de debug añadidos en nodos clave
  - [ ] Prompt del AI Agent documentado

---

## 🚀 DEPLOYMENT

1. **Backup:** Exportar workflows actual antes de cambios
2. **Cambiar:** Realizar modificaciones JSON en editor n8n o file manager
3. **Validar:** n8n debe mostrar ✓ sin errores en nodes
4. **Test:** Ejecutar test manual desde n8n UI
5. **Monitor:** Revisar logs de ejecuciones iniciales
6. **Gradual:** Activar workflows solo después de validación

---

**Fecha:** 2025-10-22  
**Estado:** Listo para implementación  
**Versión:** 1.0
