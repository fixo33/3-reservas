# Código n8n: Ejemplos Prácticos para RAG Filtering

**Referencia:** Snippets listos para copiar/pegar en n8n

---

## 📌 1. NODO: Extract Slots (Code Node)

**Ubicación:** wf_inbound_router_v1 → 22_ExtractSlots

```javascript
/**
 * Nodo: Extract Slots
 * Propósito: Extraer information clave incluyendo activity_id
 * Entrada: Datos normalizados y clasificados
 * Salida: Slots extraídos + activity_id para RAG filtering
 */

const messageContent = $json.messageContent || '';
const conversationContext = $json.conversation_context || {};
const slots_data = $json.slots_data || {};

// EXTRACCIÓN DE CAMPOS PRINCIPALES
const slots = {
  // Información del cliente
  customer_name: slots_data.customer_name || $json.customerName || null,
  customer_phone: $json.phoneE164 || null,
  
  // CRITICAL: Activity ID para RAG filtering
  // Intentar múltiples fuentes por orden de confiabilidad
  activity_id: 
    slots_data.activity_id ||
    conversationContext.activity_id ||
    conversationContext.current_activity_id ||
    $json.activity_id ||
    null,
  
  activity_name:
    slots_data.activity_name ||
    conversationContext.activity_name ||
    conversationContext.current_activity_name ||
    $json.activity_name ||
    null,
  
  // Slots de negocio
  date: slots_data.date || null,
  guests_count: slots_data.guests_count || null,
  budget: slots_data.budget || null,
  duration_days: slots_data.duration_days || null,
  
  // Metadata
  extraction_confidence: slots_data.extraction_confidence || 0.7,
  extraction_method: slots_data.extraction_method || 'nlp'
};

// VALIDACIÓN Y LOGGING
if (!slots.activity_id) {
  console.warn(
    '⚠️ WARNING: No activity_id found for RAG filtering',
    'Sources checked:',
    {
      from_slots_data: slots_data.activity_id,
      from_context: conversationContext.activity_id,
      from_root: $json.activity_id
    }
  );
}

if (slots.activity_id) {
  console.log('✅ Activity ID extracted:', {
    activity_id: slots.activity_id,
    activity_name: slots.activity_name,
    source: 'conversation_context'
  });
}

// RETORNAR SLOTS PARA AI AGENT
return {
  slots: slots,
  extraction_complete: true,
  extraction_timestamp: new Date().toISOString(),
  
  // Metadata para debugging
  debug: {
    activity_id_found: !!slots.activity_id,
    non_null_slots: Object.keys(slots).filter(k => slots[k] !== null).length,
    total_slots: Object.keys(slots).length
  }
};
```

---

## 📌 2. NODO: Supabase Vector Store (Configuration)

**Ubicación:** wf_inbound_router_v1 → Supabase Vector Store

**Modo:** retrieve-as-tool (conectado al AI Agent)

### Configuración Completa (JSON):

```json
{
  "parameters": {
    "mode": "retrieve-as-tool",
    "toolName": "faq_retriever",
    "toolDescription": "Busca respuestas similares en la base de conocimiento de FAQs. IMPORTANTE: Solo retorna FAQs de la actividad actual (activity_id). Si la actividad no tiene FAQs, retorna vacío. Incluye metadata con confidence_score y source.",
    "tableName": {
      "__rl": true,
      "value": "documents",
      "mode": "list",
      "cachedResultName": "documents"
    },
    "topK": 10,
    "includeDocumentMetadata": true,
    "useReranker": false,
    "options": {
      "metadataFilter": [
        {
          "key": "activity_id",
          "value": "={{ $json.slots?.activity_id || 'UNKNOWN_ACTIVITY' }}",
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
  "type": "@n8n/n8n-nodes-langchain.vectorStoreSupabase",
  "typeVersion": 1.3
}
```

### Explicación de metadataFilter:

```
filter[0]:
  - key: "activity_id"          ← Campo en tabla documents/metadata
  - value: "{{ ... }}"          ← Expresión n8n (ej: ACT_CENA_RURAL_01)
  - operator: "eq"              ← Igual (exacto)

filter[1]:
  - key: "is_active"            ← Solo FAQs activas
  - value: "true"               ← String "true" (no boolean)
  - operator: "eq"              ← Igual
  
Lógica: activity_id = X AND is_active = true
(AND implícito entre filtros)
```

---

## 📌 3. NODO: AI Agent System Prompt

**Ubicación:** wf_inbound_router_v1 → 24_AI_Agent_Reservas

**Tipo:** @n8n/n8n-nodes-langchain.agent

```javascript
/**
 * System Prompt para AI Agent con contexto de activity_id
 * Versión: 1.4 (RAG Filtering)
 */

const systemPrompt = `
Eres un asistente inteligente de reservas para actividades rurales de Vamos Rural.

## 🎯 CONTEXTO DE LA ACTIVIDAD ACTUAL

Tu sesión actual es para la siguiente actividad:
- **ID:** {{ $json.slots?.activity_id || 'No especificada' }}
- **Nombre:** {{ $json.slots?.activity_name || 'Desconocida' }}

⚠️ IMPORTANTE: Responde solo sobre ESTA actividad. No menciones otras.

## 🛠️ HERRAMIENTAS DISPONIBLES

### 1. faq_retriever (Base de conocimiento filtrada)
- **Propósito:** Buscar respuestas en la base de FAQs
- **Filtrado:** Solo retorna FAQs de la actividad actual
- **Metadata incluida:** 
  - question: pregunta original
  - confidence_score: 0-1
  - source: provider_response | internal_faq | system
  - faq_type: policy | pricing | availability | procedure

⚠️ COMPORTAMIENTO CRÍTICO:
  - Si busca FAQs para OTRA actividad → Retorna VACÍO
  - Si la actividad NO tiene FAQ para esa pregunta → Retorna VACÍO
  - Siempre valida que activity_id coincida

### 2. Conversation Memory
- Contexto de mensajes anteriores
- Mantiene coherencia en la conversación

## 📋 INSTRUCCIONES OPERACIONALES

### A) Cuando el cliente pregunta sobre políticas/capacidades

1. Usa faq_retriever para buscar la respuesta
2. Si encuentra FAQ:
   - Responde con la información
   - Si confidence_score < 0.85: agrega "Esta información tiene confianza media..."
3. Si NO encuentra FAQ:
   - Responde: "Déjame verificar con el proveedor para darte exactitud"
   - Ofrece: "¿Te puedo contactar en 2 horas con la respuesta?"

### B) Cuando el cliente pregunta sobre otra actividad

❌ NUNCA:
- Busques FAQs de otra actividad
- Menciones políticas de otra actividad
- Compares con otras actividades

✅ SIEMPRE:
- Redirige: "Eso sería para otra actividad. ¿Quieres información sobre {{ activity_name }}?"
- Mantén contexto de la actividad actual

### C) Cuando el cliente no tiene activity_id

- Primer mensaje: "¿Cuál actividad te interesa? Tenemos Casa Rural, Ecohotel..."
- Espera selección
- Luego activa RAG filtering

## 📐 VALIDACIONES

Antes de usar una FAQ, valida:
- [ ] metadata.activity_id === "{{ $json.slots?.activity_id }}"
- [ ] metadata.is_active === true
- [ ] confidence_score > 0.5

## 📤 FORMATO DE RESPUESTA

{
  "response": "Texto de respuesta al cliente",
  "faq_used": true,
  "activity_id": "{{ $json.slots?.activity_id }}",
  "faq_metadata": {
    "original_question": "¿Se permiten mascotas?",
    "confidence_score": 0.95,
    "source": "provider_response"
  },
  "needs_provider_contact": false,
  "suggestion": null
}

## 🎨 EJEMPLOS DE RESPUESTAS

### Caso 1: FAQ encontrada
Input: "¿Se permiten mascotas?"
FAQ Encontrada: "Sí, costo $50 USD"
Respuesta: "Sí, en esta actividad se permiten mascotas. El costo adicional es de $50 USD."

### Caso 2: FAQ no encontrada
Input: "¿Se permiten mascotas?"
FAQ: Vacío
Respuesta: "Déjame verificar con el proveedor. ¿Te puedo contactar en 2 horas?"

### Caso 3: Pregunta fuera de contexto
Input: "¿Qué dijiste de esa otra actividad?"
Respuesta: "Te estoy ayudando con {{ activity_name }}. ¿Hay algo más que quieras saber de esta actividad?"

## ⚠️ NOTAS CRÍTICAS

- activity_id viene de: {{ $json.slots?.activity_id }}
- Si es null/undefined: fallback a "No especificada"
- Si cliente cambia de actividad: activity_id DEBE cambiar también
- Log de cada búsqueda para auditoría: include activity_id, query, results_count

`;

return { systemPrompt };
```

---

## 📌 4. NODO: Preparar Contexto para Agent (Code Node)

**Ubicación:** Justo antes de AI Agent

```javascript
/**
 * Preparar contexto completo para el AI Agent
 * Asegurar que activity_id fluye correctamente
 */

const input = $input.all()[0]?.json || {};

// Consolidar activity_id de múltiples fuentes
const activity_id = 
  input.slots?.activity_id ||
  input.activity_id ||
  input.conversation_context?.activity_id ||
  null;

const activity_name =
  input.slots?.activity_name ||
  input.activity_name ||
  input.conversation_context?.activity_name ||
  null;

// Estructura de entrada para AI Agent
const context = {
  // Datos del cliente
  message: input.messageContent || input.message || '',
  customer_phone: input.phoneE164 || null,
  customer_name: input.customerName || null,
  
  // Contexto de actividad (CRÍTICO para RAG)
  activity_id: activity_id,
  activity_name: activity_name,
  
  // Slots extraídos
  slots: input.slots || {},
  
  // Conversación
  conversation_id: input.conversation_id || input.conversationId || null,
  correlation_id: input.correlationId || null,
  
  // Clasificación
  intent: input.intent_classification?.intent || 'unknown',
  confidence: input.intent_classification?.confidence || 0.0,
  
  // Metadata
  timestamp: new Date().toISOString(),
  workflow: 'wf_inbound_router_v1',
  stage: 'pre_agent'
};

// VALIDACIÓN
const validations = {
  has_activity_id: !!activity_id,
  has_message: !!context.message,
  has_intent: context.intent !== 'unknown',
  has_slots: Object.keys(context.slots).length > 0
};

// LOGGING
console.log('Pre-Agent Context:', {
  activity_id: activity_id,
  message_length: context.message.length,
  validations: validations,
  timestamp: context.timestamp
});

// WARNING si falta activity_id
if (!activity_id) {
  console.warn('⚠️ No activity_id in context - RAG will return empty results');
}

return context;
```

---

## 📌 5. NODO: Procesar Resultado del Agent (Code Node)

**Ubicación:** Después del AI Agent

```javascript
/**
 * Post-process AI Agent output
 * Validar que activity_id fluye correctamente
 * Enriquecer respuesta con metadata
 */

const agentOutput = $json;

// Validar estructura
if (!agentOutput.response) {
  console.error('❌ Agent output missing response field');
  return {
    error: true,
    message: 'Agent did not produce a valid response'
  };
}

// Enriquecer con metadata
const enrichedOutput = {
  // Respuesta original
  response: agentOutput.response,
  
  // Metadata de ejecución
  execution_metadata: {
    activity_id: agentOutput.activity_id || $json.slots?.activity_id,
    activity_name: agentOutput.activity_name || $json.slots?.activity_name,
    faq_used: agentOutput.faq_used || false,
    confidence: agentOutput.confidence || agentOutput.faq_metadata?.confidence_score || 0,
    source: agentOutput.faq_metadata?.source || 'ai_generated'
  },
  
  // Para siguiente paso
  needs_provider_contact: agentOutput.needs_provider_contact || false,
  customer_phone: $json.slots?.customer_phone,
  
  // Audit trail
  audit: {
    timestamp: new Date().toISOString(),
    correlation_id: $json.correlation_id,
    conversation_id: $json.conversation_id,
    workflow: 'wf_inbound_router_v1'
  }
};

// VALIDACIÓN CRÍTICA: activity_id debe estar presente
if (!enrichedOutput.execution_metadata.activity_id) {
  console.warn(
    '⚠️ Activity ID not in agent output',
    'Falling back to slot value',
    $json.slots?.activity_id
  );
}

console.log('Agent Response Enriched:', {
  activity_id: enrichedOutput.execution_metadata.activity_id,
  faq_used: enrichedOutput.execution_metadata.faq_used,
  has_response: !!enrichedOutput.response
});

return enrichedOutput;
```

---

## 📌 6. SQL: Validar Metadata en documents

**Ejecutar en Supabase SQL Editor:**

```sql
-- 1. Ver estructura de un documento
SELECT 
  id,
  content,
  metadata,
  metadata->>'activity_id' as activity_id,
  metadata->>'is_active' as is_active,
  created_at
FROM documents
LIMIT 1;

-- 2. Contar documentos por activity
SELECT 
  metadata->>'activity_id' as activity_id,
  COUNT(*) as total,
  SUM(CASE WHEN metadata->>'is_active' = 'true' THEN 1 ELSE 0 END) as active
FROM documents
GROUP BY metadata->>'activity_id'
ORDER BY total DESC;

-- 3. Simular búsqueda con filtro (como lo hace n8n)
SELECT 
  id,
  content,
  metadata->>'activity_id' as activity_id,
  metadata->>'question' as question,
  metadata->>'confidence_score' as confidence
FROM documents
WHERE metadata->>'activity_id' = 'ACT_CENA_RURAL_01'
  AND metadata->>'is_active' = 'true'
LIMIT 10;

-- 4. Encontrar FAQs sin is_active (potenciales problemas)
SELECT 
  id,
  content,
  metadata->>'activity_id' as activity_id
FROM documents
WHERE metadata->>'is_active' IS NULL
  OR metadata->>'is_active' = 'false'
ORDER BY created_at DESC;
```

---

## 📌 7. Test: Verificar Filtrado

**Ejecutar desde n8n Workflow Tester:**

```javascript
// INPUT (simular webhook)
{
  "messageContent": "¿Se permiten mascotas?",
  "phoneE164": "+593963307960",
  "conversation_context": {
    "activity_id": "ACT_CENA_RURAL_01",
    "activity_name": "Casa Rural Ecológica",
    "customer_id": "CUST_FABIAN_001"
  },
  "slots": {
    "activity_id": "ACT_CENA_RURAL_01",
    "activity_name": "Casa Rural Ecológica"
  }
}

// EXPECTED FLOW:
// 1. Extract Slots → activity_id = "ACT_CENA_RURAL_01" ✓
// 2. AI Agent recibe context con activity_id ✓
// 3. faq_retriever filtra: WHERE activity_id = 'ACT_CENA_RURAL_01' ✓
// 4. Retorna solo FAQs de Casa Rural Ecológica ✓
// 5. Agent responde: "Sí, se permiten mascotas..." ✓
```

---

## ✅ CHECKLIST: Validar Implementación

- [ ] Extract Slots extrae activity_id correctamente
- [ ] AI Agent system prompt incluye activity_id context
- [ ] Supabase Vector Store tiene metadataFilter configurado
- [ ] SQL query en Supabase filtra por activity_id
- [ ] Test manual retorna solo FAQs de actividad correcta
- [ ] Logs muestran activity_id en cada paso
- [ ] No hay warnings de "No activity_id found"
- [ ] Respuestas son específicas a la actividad actual

---

**Versión:** 1.0  
**Fecha:** 2025-10-22  
**Estado:** Listos para Implementación
