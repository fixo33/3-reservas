# Guía: RAG con Filtrado de Metadatos por activity_id

**Fecha:** 22 de octubre de 2025  
**Objeto:** Configurar el nodo Supabase Vector Store en `wf_inbound_router_v1` para filtrar FAQs por `activity_id`  
**Archivos:** wf_inbound_router_v1.json, wf_provider_reply_handler_v1.json

---

## 📋 PROBLEMA ACTUAL

El nodo "Supabase Vector Store" está configurado de manera genérica:
- Busca FAQs sin filtrar por actividad
- El AI Agent obtiene TODAS las FAQs relevantes, no solo las de la actividad actual
- Resultados mezclados de múltiples actividades → confusión en contexto

**Ejemplo:**
```
Usuario pregunta: "¿Se permiten mascotas?"

Sin filtrado:
- Casa Rural Ecológica (actividad A) → "Sí"
- Ecohotel Amazonas (actividad B) → "No"
- Cabaña Montaña (actividad C) → "Sí, $50 extra"
→ AI Agent confundido ❌

Con filtrado por activity_id:
- Casa Rural Ecológica (actividad A) → "Sí"
→ AI Agent responde correctamente ✅
```

---

## 🎯 SOLUCIÓN: Metadata Filtering en Supabase Vector Store

### Arquitectura de Datos en `documents` tabla

```sql
-- Estructura de la tabla documents (en Supabase)
CREATE TABLE documents (
  id BIGSERIAL PRIMARY KEY,
  content TEXT,
  metadata JSONB,  -- ← AQUÍ van los filtros
  embedding vector(1536),
  created_at TIMESTAMP
);

-- Ejemplo de fila
{
  "id": 1,
  "content": "Se permiten mascotas. Costo adicional: $50 USD",
  "metadata": {
    "activity_id": "ACT_CENA_RURAL_01",
    "activity_name": "Casa Rural Ecológica",
    "question": "¿Se permiten mascotas?",
    "faq_type": "policy",
    "confidence_score": 0.95,
    "source": "provider_response",
    "expires_at": "2026-04-22",
    "is_active": true
  },
  "embedding": [0.123, 0.456, ...],
  "created_at": "2025-10-22T00:00:00Z"
}
```

### Flujo de Filtrado

```
1. Cliente envía pregunta: "¿Se permiten mascotas?"
            ↓
2. wf_inbound_router_v1 extrae:
   - message: "¿Se permiten mascotas?"
   - activity_id: "ACT_CENA_RURAL_01"
   - conversation_id: "CONV_123"
            ↓
3. AI Agent prepara contexto CON FILTRO:
   {
     "query": "¿Se permiten mascotas?",
     "activity_id": "ACT_CENA_RURAL_01"
   }
            ↓
4. Supabase Vector Store ejecuta:
   - SELECT * FROM documents
   - WHERE similarity(embedding, query_embedding) > 0.7
   - AND metadata->>'activity_id' = 'ACT_CENA_RURAL_01'
   - ORDER BY similarity DESC LIMIT 10
            ↓
5. Retorna solo FAQs de "Casa Rural Ecológica"
            ↓
6. AI Agent responde en contexto correcto ✅
```

---

## 🔧 CONFIGURACIÓN PASO A PASO

### PASO 1: Nodo Supabase Vector Store - Configuración Base

**Ubicación:** `wf_inbound_router_v1.json` → Nodo "Supabase Vector Store" (id: 79bee4f3...)

**Configuración Actual:**
```json
{
  "parameters": {
    "mode": "retrieve-as-tool",
    "toolName": "faq_retriever",
    "toolDescription": "Busca respuestas similares en la base de conocimiento de FAQs...",
    "tableName": {
      "value": "documents",
      "mode": "list"
    },
    "topK": 10,
    "includeDocumentMetadata": true,
    "options": {}
  }
}
```

**NUEVO:** Agregar `metadataFilter` en options:

```json
{
  "parameters": {
    "mode": "retrieve-as-tool",
    "toolName": "faq_retriever",
    "toolDescription": "Busca respuestas similares en la base de conocimiento de FAQs restringidas a la actividad actual...",
    "tableName": {
      "value": "documents",
      "mode": "list"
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
  }
}
```

**Explicación:**
- `metadataFilter`: Array de condiciones (AND lógico)
- `key`: Campo en metadata JSONB
- `value`: Valor a comparar (puede ser expresión n8n `{{...}}`)
- `operator`: `eq` (igual), `ne` (no igual), `gt` (mayor), `lt` (menor), `in` (en lista)

### PASO 2: Ajustar Prompt del AI Agent

**Ubicación:** `wf_inbound_router_v1.json` → Nodo "24_AI_Agent_Reservas"

**AGREGAR a la sección de contexto:**

```javascript
/**
 * AI Agent - Hybrid Architecture (v1.4)
 * Incluir información sobre filtrado de FAQs
 */

const systemPrompt = `
Eres un asistente de reservas para actividades rurales.

## CONTEXTO DE LA ACTIVIDAD ACTUAL:
- Activity ID: {{ $json.slots?.activity_id || 'desconocido' }}
- Activity Name: {{ $json.slots?.activity_name || 'desconocida' }}

## HERRAMIENTAS DISPONIBLES:

1. **faq_retriever** (Buscar en base de conocimiento)
   - Busca FAQs relacionadas a la pregunta del cliente
   - IMPORTANTE: Solo retorna FAQs de la actividad actual
   - Si no encuentra respuesta: "No tengo información específica..."
   - Metadata incluye: activity_id, question, confidence_score, source

## INSTRUCCIONES:

1. Cuando el cliente pregunte sobre políticas, capacidades, precios:
   - Usa faq_retriever para buscar FAQs de ESTA actividad
   - Responde según la información encontrada
   - Incluye el confidence_score si es < 0.9

2. Si NO encuentras FAQ para esta actividad:
   - NO uses FAQs de otras actividades
   - Responde: "Déjame consultar con el proveedor..."
   - Sugiere contactar directamente con el proveedor

3. Siempre valida que el FAQ retornado sea de:
   - activity_id: {{ $json.slots?.activity_id }}
   - is_active: true

## FORMATO DE RESPUESTA:
{
  "response": "Texto de la respuesta",
  "faq_used": true|false,
  "activity_id": "{{ $json.slots?.activity_id }}",
  "confidence": 0.95,
  "needs_provider_contact": true|false
}
`;
```

### PASO 3: Modificar Nodo de Extracción de Slots

**Ubicación:** `wf_inbound_router_v1.json` → Nodo "22_ExtractSlots"

**Debe extraer y pasar `activity_id`:**

```javascript
/**
 * Extracción de slots mejorada - Incluir activity_id
 */

const slots = {
  // Slots existentes
  customer_name: extractedData.customer_name,
  customer_phone: extractedData.customer_phone,
  
  // NUEVO: activity_id para filtrado de RAG
  activity_id: extractedData.activity_id || 
               $json.conversation_context?.current_activity_id ||
               $json.context?.activity_id ||
               null,
  
  activity_name: extractedData.activity_name ||
                 $json.conversation_context?.activity_name ||
                 null,
  
  // Slots de negocio
  date: extractedData.date,
  guests_count: extractedData.guests_count,
  budget: extractedData.budget
};

// Validar que tenemos activity_id
if (!slots.activity_id) {
  console.warn('⚠️ WARNING: No activity_id extracted from conversation');
}

return { slots };
```

### PASO 4: Verificar Estructura en wf_provider_reply_handler_v1

En el workflow de reply handler, asegurarse que al guardar en `documents`:

```json
{
  "content": "Sí está permitido, no hay cargos adicionales",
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
    "ref_token": "{{ $json.notification.ref_token }}"
  }
}
```

---

## 📊 EJEMPLO COMPLETO: Configuración en n8n

### Paso 1: Nodo Code - Preparar contexto con activity_id

```javascript
// Nodo antes del AI Agent
return {
  query: $json.message || '',
  activity_id: $json.slots?.activity_id,
  activity_name: $json.slots?.activity_name,
  conversation_id: $json.conversation_id,
  context: {
    slots: $json.slots,
    classification: $json.intent_classification
  }
};
```

### Paso 2: Nodo AI Agent

**System Prompt simplificado:**
```
Eres asistente de reservas de actividades rurales.

Contexto actual:
- Actividad: {{ $json.activity_name }}
- ID: {{ $json.activity_id }}

Usa faq_retriever para buscar políticas de ESTA actividad.
Si no encuentra, sugiere contactar proveedor.
```

**Tools conectados:**
- ✅ Supabase Vector Store (con metadata filter por activity_id)
- ✅ OpenAI Chat Model
- ✅ Memory Buffer Window

### Paso 3: Nodo después del Agent

```javascript
// Validar que la respuesta tiene activity_id
const response = $json.ai_response;

if (!response.activity_id) {
  console.warn('⚠️ Agent response missing activity_id');
}

return {
  ...response,
  verified_activity_id: response.activity_id,
  quality_score: response.confidence || 0.8
};
```

---

## 🔍 SQL: Validar Estructura de Metadatos

Ejecutar en Supabase SQL Editor para verificar:

```sql
-- Ver ejemplos de documentos con metadata
SELECT 
  id,
  content,
  metadata->>'activity_id' as activity_id,
  metadata->>'activity_name' as activity_name,
  metadata->>'faq_type' as faq_type,
  metadata->>'is_active' as is_active,
  created_at
FROM documents
LIMIT 10;

-- Contar FAQs por actividad
SELECT 
  metadata->>'activity_id' as activity_id,
  metadata->>'activity_name' as activity_name,
  COUNT(*) as total_faqs,
  SUM(CASE WHEN metadata->>'is_active' = 'true' THEN 1 ELSE 0 END) as active_faqs
FROM documents
GROUP BY 
  metadata->>'activity_id',
  metadata->>'activity_name'
ORDER BY total_faqs DESC;

-- Buscar FAQs específicas de una actividad
SELECT 
  id,
  content,
  metadata->>'question' as question,
  metadata->>'confidence_score' as confidence,
  metadata->>'source' as source
FROM documents
WHERE metadata->>'activity_id' = 'ACT_CENA_RURAL_01'
  AND metadata->>'is_active' = 'true'
ORDER BY created_at DESC;
```

---

## ⚙️ CAMBIOS EN JSON (Snippet para copiar/pegar)

### En wf_inbound_router_v1.json - Nodo "Supabase Vector Store"

**Reemplazar:**
```json
"options": {}
```

**Con:**
```json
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
```

### En prompt del AI Agent

**AGREGAR al system prompt:**
```
## CONTEXTO DE LA ACTIVIDAD:
Activity ID: {{ $json.slots?.activity_id }}
Activity: {{ $json.slots?.activity_name }}

⚠️ IMPORTANTE: faq_retriever solo retorna FAQs de esta actividad.
Si no encuentra respuesta, contacter al proveedor.
```

---

## 📈 VENTAJAS DE ESTE ENFOQUE

| Aspecto | Beneficio |
|--------|-----------|
| **Precisión** | AI responde según contexto de actividad correcto |
| **Escalabilidad** | Funciona con N actividades sin duplication |
| **Mantenibilidad** | FAQs centralizadas pero filtradas |
| **Auditability** | activity_id en metadata para trazabilidad |
| **Performance** | Menos vectores a procesar (filtrado en DB) |
| **Consistencia** | Misma estructura en ambos workflows |

---

## 🚀 CHECKLIST DE IMPLEMENTACIÓN

- [ ] Revisar estructura de metadata en tabla `documents`
- [ ] Agregar `metadataFilter` al nodo Supabase Vector Store en wf_inbound_router_v1
- [ ] Actualizar prompt del AI Agent con activity_id context
- [ ] Modificar nodo de extracción de slots para incluir activity_id
- [ ] Verificar que wf_provider_reply_handler_v1 guarda activity_id en metadata
- [ ] Ejecutar queries SQL de validación
- [ ] Testear con pregunta de cliente:
  - [ ] Mensaje: "¿Se permiten mascotas?"
  - [ ] Verificar que solo retorna FAQs de actividad actual
  - [ ] Confirmar activity_id en metadata de resultados
- [ ] Validar en logs que AI Agent recibe activity_id correcto
- [ ] Documentar activity_id para nuevas FAQs guardadas

---

## 🔗 REFERENCIAS

**Documentación n8n:**
- Supabase Vector Store: https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.vectorstoresupabase/
- Metadata Filtering: https://docs.n8n.io/integrations/builtin/cluster-nodes/langchain-root-nodes/vector-store-metadata-filter/
- AI Agent: https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/

**LangChain (base technology):**
- Vector Store Filtering: https://js.langchain.com/docs/integrations/vectorstores/supabase/

**Supabase:**
- Vector Search: https://supabase.com/docs/guides/ai/vector-search

---

## ⚠️ TROUBLESHOOTING

### Problema: "No metadata matches" error
**Solución:** Verificar que:
- `activity_id` existe en `$json.slots`
- Sintaxis de filtro es válida JSON
- Valores en metadata coinciden exactamente (case-sensitive)

### Problema: Retorna resultados de múltiples actividades
**Solución:** 
- Verificar que `metadataFilter` está configurado
- Revisar que `topK` no es muy alto (reduce relevancia)
- Aumentar umbral de similarity en options

### Problema: AI Agent ignora filtro
**Solución:**
- Confirmar que Vector Store está conectado como "tool" al Agent
- Revisar que AI Agent tiene acceso a datos de entrada con activity_id
- Ver logs de ejecución del Agent

---

**Última actualización:** 2025-10-22  
**Estado:** Listo para implementación
