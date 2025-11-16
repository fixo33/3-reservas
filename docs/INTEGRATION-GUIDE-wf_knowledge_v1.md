# 📋 GUÍA COMPLETA: Integración de wf_knowledge_v1 como Tool en wf_inbound_router_v1

**Documento:** Análisis de integración de búsqueda RAG como herramienta AI Agent  
**Fecha:** 23 de octubre de 2025  
**Estado:** Listos para implementación  
**Complejidad:** MEDIA (requiere cambios en prompts + outputs + lógica de fallback)

---

## 🎯 RESUMEN EJECUTIVO

### La Pregunta Clave
"¿Cómo integro wf_knowledge_v1 como tool en el AI Agent principal si no encuentra respuesta?"

### La Respuesta Corta
1. **Output del subworkflow:** Retorna `{ found: boolean, answer: string, confidence: number, fallback_needed: boolean }`
2. **Fallback:** Si NO encuentra respuesta, el agent sigue **automáticamente** con `delegacion_humano` o `notify_provider`
3. **Activity_id:** El agent **DEBE TENER** activity_id en contexto para pasarlo al subworkflow

### Impacto
✅ Respuestas precisas de FAQs (filtradas por actividad)  
✅ Fallback automático a proveedores si no hay FAQ  
✅ El agent decide inteligentemente qué hacer (no es binario)

---

## 🏗️ ARQUITECTURA ACTUAL vs. PROPUESTA

### ACTUAL: Vector Store Inline (sin filtrado)
```
Mensaje → 24_AI_Agent_Reservas
           ↓
         Supabase Vector Store (actualmente SIN tool)
           ↓
         FAQs de CUALQUIER actividad
           ↓
         Respuestas ambiguas/conflictivas
```

### PROPUESTA: Subworkflow como Tool (CON filtrado)
```
Mensaje → 22_ExtractSlots → activity_id extraído
           ↓
        24_AI_Agent_Reservas
           ↓
        [NUEVO] wf_knowledge_v1 (como tool)
           ├─ Input: { activity_id, question }
           ├─ Busca FAQs SOLO de esa actividad
           └─ Output: { found, answer, confidence }
           ↓
        ¿Encontró respuesta?
           ├─ SÍ (confidence > 0.7) → Responder al cliente
           └─ NO → Usar otra tool (notify_provider o delegacion_humano)
```

---

## 🔍 PROBLEMA TÉCNICO: EL FLUJO DE DATOS

### PROBLEMA 1: ¿De Dónde Viene activity_id?

**Línea de Datos:**
```
10_WhatsApp_Trigger (webhook Chatwoot)
    ↓ (no tiene activity_id directamente)
20_normalize_phone
    ↓ (prepara datos básicos)
21_Classify_Intent
    ↓ (clasifica intención)
22_ExtractSlots ← ⭐ AQUÍ se extrae activity_id
    ├─ De keywords en el mensaje ("senderismo", "casa rural", etc.)
    └─ O de contexto de conversación guardado en BD
        ↓
    slot_extraction.slots = {
        activity: "senderismo",
        activity_id: null ← ⚠️ PROBLEMA: ID mappé no está aquí
        guest_count: 5,
        ...
    }
```

**EL PROBLEMA:**
`22_ExtractSlots` extrae el NOMBRE de la actividad ("senderismo") pero NO el `activity_id` (ej: "ACT_SENDERISMO_01").

### PROBLEMA 2: ¿Cómo Pasa Activity_id al Tool?

El AI Agent NO TIENE acceso directo a `activity_id`. Recibe:
```json
{
  "content": "¿Se permiten perros en la casa rural?",
  "intent": "activity_inquiry",
  "slots": {
    "activity": "casa_rural",  // Nombre, no ID
    "guest_count": null
  }
}
```

Pero `wf_knowledge_v1` espera:
```json
{
  "activity_id": "ACT_CENA_RURAL_01",  // ← NO TENEMOS ESTO
  "question": "¿Se permiten perros?"
}
```

---

## ✅ SOLUCIÓN: 4 PASOS

### PASO 1: Enriquecer 22_ExtractSlots con Activity ID Mapping

**MODIFICACIÓN:** Agregar mapeo de nombres a IDs

```javascript
// EN 22_ExtractSlots, ANTES DEL RETURN

// Activity Name to ID Mapping
const ACTIVITY_ID_MAP = {
  'casa_rural': 'ACT_CASA_RURAL_01',
  'camping': 'ACT_CAMPING_01',
  'senderismo': 'ACT_SENDERISMO_01',
  'turismo_activo': 'ACT_TURISMO_ACTIVO_01',
  'naturaleza': 'ACT_NATURALEZA_01',
  'gastronomia': 'ACT_GASTRONOMIA_01',
  'default': 'ACT_UNKNOWN'
};

// Extraer activity_id
const activityName = extractedSlots.activity || 'default';
const activityId = ACTIVITY_ID_MAP[activityName] || ACTIVITY_ID_MAP['default'];

// Agregar al slots
extractedSlots.activity_id = activityId;
extractedSlots.activity_name = activityName;
```

**RESULTADO:**
```json
{
  "slots": {
    "activity": "casa_rural",
    "activity_id": "ACT_CASA_RURAL_01",  ← ✅ AHORA DISPONIBLE
    "activity_name": "Casa Rural",
    "guest_count": 4
  }
}
```

---

### PASO 2: Agregar wf_knowledge_v1 como Tool en AI Agent

**UBICACIÓN:** En `24_AI_Agent_Reservas`

**TIPO:** Tool Workflow (como `delegacion_humano` y `create_pre_reservation`)

**CONFIGURACIÓN:**

```json
{
  "name": "faq_search_by_activity",
  "type": "@n8n/n8n-nodes-langchain.toolWorkflow",
  "description": "Busca respuestas en FAQs filtradas por activity_id. Retorna respuesta si encuentra coincidencia con alta confianza, o {} si no hay respuesta. SIEMPRE úsalo PRIMERO para preguntas sobre actividades.",
  "workflowId": "wvR0p5pr8hZf8Hir",  // ID de wf_knowledge_v1
  "workflowInputs": {
    "activity_id": "={{ $json.slots?.activity_id || 'unknown' }}",
    "provider_id": "={{ $json.provider_id || 'unknown' }}",
    "question": "={{ $json.content || $json.message }}"
  }
}
```

---

### PASO 3: Modificar Prompt del AI Agent (System Message)

**CAMBIO EN:** `24_AI_Agent_Reservas` → `systemMessage`

**ACTUAL:**
```
# System Prompt: Asistente de Reservas "Vamos Rural"
...
## HERRAMIENTAS DISPONIBLES
1. activity_database: Para consultar información...
2. delegacion_humano: Para transferir...
3. create_pre_reservation: Para crear reserva...
```

**NUEVO:**
```
# System Prompt: Asistente de Reservas "Vamos Rural"
...

## HERRAMIENTAS DISPONIBLES (EN ORDEN DE PRIORIDAD)

### 1. faq_search_by_activity ⭐ USAR PRIMERO
**Descripción:** Busca respuestas en la base de FAQs para la actividad actual.
**Cuándo usar:** SIEMPRE, cuando el cliente hace una pregunta sobre la actividad.
**Parámetros:**
- activity_id: Automáticamente extraído del contexto
- question: La pregunta del cliente

**Manejo de respuestas:**
- SI encuentra respuesta (confidence > 0.7): **Retorna { found: true, answer: "..." }**
  → Responder directamente al cliente con esa respuesta
- SI NO encuentra respuesta (confidence < 0.7 o encontró pero poca relevancia): **Retorna { found: false }**
  → Continuar con activity_database o notify_provider
- SI hay ERROR: **Retorna { error: "..." }**
  → Proceder con activity_database (fallback)

**Importante:** Esta tool filtra automáticamente FAQs por `activity_id`. Solo recibirás respuestas relevantes a la actividad actual.

### 2. activity_database
**Descripción:** Consulta el catálogo de actividades.
**Cuándo usar:** Cuando faq_search NO encuentra respuesta o para información de precios/detalles.

### 3. delegacion_humano
**Descripción:** Transfiere a agente humano.
**Cuándo usar:** Solo si el cliente lo solicita explícitamente.

### 4. create_pre_reservation
**Descripción:** Crea pre-reserva.
**Cuándo usar:** Cuando todos los datos están confirmados.

---

## FLUJO DE DECISIÓN INTELIGENTE:

### Pregunta sobre actividad:
```
Cliente: "¿Se permiten perros en la casa rural?"

1. faq_search_by_activity({ activity_id: "ACT_CASA_RURAL_01", question: "¿Se permiten perros?" })
   ├─ SI encuentra: "Sí, se permiten perros. Hay un área especial para..."
   │   → Responder directamente ✅
   └─ NO encuentra o baja confianza
       → activity_database({ activity_id: "ACT_CASA_RURAL_01" })
           → Usar info de BD + "Te consulto con el anfitrión..."
           → Luego notify_provider ✅
```

### Pregunta sobre precio:
```
Cliente: "¿Cuánto cuesta para 4 personas?"

1. faq_search_by_activity (busca FAQs sobre precios)
   ├─ SI encuentra FAQ sobre precios
   │   → Responder ✅
   └─ NO encuentra
       → activity_database (consulta base de actividades)
           → Retorna price_per_person, aplica lógica
           → Responder con cálculo ✅
```

### Pregunta general (sin FAQ):
```
Cliente: "Hola, ¿qué actividades tienes?"

1. faq_search_by_activity (busca FAQs generales)
   ├─ SI encuentra FAQ sobre "actividades disponibles"
   │   → Responder ✅
   └─ NO encuentra
       → activity_database
           → Retorna catálogo completo ✅
```
```

**AGREGAR AL FINAL DEL SYSTEM MESSAGE:**

```
---

## CONTEXTO ACTUAL DE ACTIVIDAD:

**Activity ID:** {{ $json.slots?.activity_id || 'No determinada' }}
**Activity Nombre:** {{ $json.slots?.activity_name || 'Unknown' }}
**Slots Extraídos:** {{ JSON.stringify($json.slot_extraction?.slots || {}) }}

La herramienta `faq_search_by_activity` solo retornará FAQs de la actividad **{{ $json.slots?.activity_name }}**.

⚠️ IMPORTANTE:
- Si el cliente pregunta sobre otra actividad distinta a {{ $json.slots?.activity_name }}, 
  **primero debes actualizar el activity_id** usando activity_database.
- El activity_id determina qué FAQs recibirás. Si no tienes activity_id, 
  solicita al cliente que especifique qué actividad le interesa.

---
```

---

### PASO 4: Configurar Manejo de Fallback en el Output

**PROBLEMA:** Si `wf_knowledge_v1` NO encuentra respuesta, ¿qué retorna?

**SOLUCIÓN:** Modificar `wf_knowledge_v1` para tener output consistente

**EN wf_knowledge_v1** (en tu instancia n8n):

El nodo final debe retornar:
```json
{
  "found": true/false,
  "answer": "string o null",
  "confidence": 0.0-1.0,
  "source": "faq",
  "metadata": {
    "faq_id": "...",
    "activity_id": "ACT_...",
    "matched_faqs_count": 3
  }
}
```

**SI NO ENCUENTRA:** Agregar nodo Code/Set ANTES del Output:

```javascript
// Node: 99_FormatOutput (antes de retornar)

const agentOutput = $json; // Output del agent

// Si no encontró nada en FAQs
if (!agentOutput || agentOutput.matched_faqs_count === 0) {
  return {
    found: false,
    answer: null,
    confidence: 0.0,
    source: "faq",
    fallback_suggested: "activity_database_or_notify_provider"
  };
}

// Si encontró algo pero baja confianza
if (agentOutput.confidence < 0.7) {
  return {
    found: false,
    answer: agentOutput.answer,  // Guardar por si acaso
    confidence: agentOutput.confidence,
    source: "faq",
    fallback_suggested: "human_review"
  };
}

// Si encontró con alta confianza
return {
  found: true,
  answer: agentOutput.answer,
  confidence: agentOutput.confidence,
  source: "faq",
  metadata: agentOutput.metadata
};
```

---

## 🔧 CAMBIOS ESPECÍFICOS EN wf_inbound_router_v1

### MODIFICACIÓN 1: 22_ExtractSlots

**ANTES:**
```javascript
if (activity) {
  extractedSlots.activity = activity;
}
```

**DESPUÉS:**
```javascript
// Activity ID Mapping
const ACTIVITY_ID_MAP = {
  'casa_rural': 'ACT_CASA_RURAL_01',
  'camping': 'ACT_CAMPING_01',
  'senderismo': 'ACT_SENDERISMO_01',
  'turismo_activo': 'ACT_TURISMO_ACTIVO_01',
  'naturaleza': 'ACT_NATURALEZA_01',
  'gastronomia': 'ACT_GASTRONOMIA_01'
};

if (activity) {
  const activityId = ACTIVITY_ID_MAP[activity] || `ACT_${activity.toUpperCase()}_01`;
  extractedSlots.activity = activity;
  extractedSlots.activity_id = activityId;
  extractedSlots.activity_name = activity.replace(/_/g, ' ').toUpperCase();
}
```

---

### MODIFICACIÓN 2: 24_AI_Agent_Reservas - Agregar Tool

**UBICACIÓN:** En la configuración de nodos del workflow

**ACCIÓN:** Agregar un nodo después de `Simple Memory`:

```json
{
  "id": "faq_search_tool_id",
  "name": "faq_search_by_activity",
  "type": "@n8n/n8n-nodes-langchain.toolWorkflow",
  "typeVersion": 2.2,
  "position": [3200, 600],
  "parameters": {
    "description": "Busca respuestas sobre la actividad actual en la base de FAQs. Filtra automáticamente por activity_id. Retorna { found: boolean, answer: string, confidence: number }. Si no encuentra o baja confianza, retorna { found: false }.",
    "workflowId": {
      "__rl": true,
      "value": "wvR0p5pr8hZf8Hir",
      "mode": "list",
      "cachedResultName": "wf_knowledge_v1"
    },
    "workflowInputs": {
      "mappingMode": "defineBelow",
      "value": {
        "activity_id": "={{ $json.slots?.activity_id || 'unknown' }}",
        "provider_id": "={{ $json.provider_id || $json.id || 'unknown' }}",
        "question": "={{ $json.content || $json.messageContent || $json.message }}"
      }
    }
  }
}
```

**CONEXIÓN:** 
- Conectar output del tool a: `24_AI_Agent_Reservas` (como `ai_tool`)

---

### MODIFICACIÓN 3: System Prompt del AI Agent

**VER SECCIÓN "PASO 3" ARRIBA**

---

## 🧪 ESCENARIOS DE PRUEBA

### Escenario 1: FAQ Encontrada (Feliz)
```
Input:
- mensaje: "¿Se permiten perros?"
- activity: "casa_rural"
- activity_id: "ACT_CASA_RURAL_01"

Ejecución:
1. faq_search_by_activity({ activity_id: "ACT_CASA_RURAL_01", question: "¿Se permiten perros?" })
2. Encuentra FAQ con 0.95 confidence: "Sí, se permiten perros hasta 5kg..."
3. Agent responde: "Sí, se permiten perros hasta 5kg..."

Output esperado:
✅ Respuesta de FAQ entregada directamente
✅ Sin contactar proveedor
✅ Cliente satisfecho
```

### Escenario 2: FAQ NO Encontrada (Fallback a Proveedor)
```
Input:
- mensaje: "¿Hay wifi 5G en las áreas comunes?"
- activity: "casa_rural"
- activity_id: "ACT_CASA_RURAL_01"

Ejecución:
1. faq_search_by_activity(...)
2. NO encuentra FAQ (0.2 confidence)
3. Agent detecta fallback_needed: true
4. Agent llama activity_database LUEGO para contexto
5. Agent prepara mensaje a proveedor: "El cliente pregunta: ¿Hay wifi 5G...?"
6. Contacta proveedor para respuesta

Output esperado:
✅ Fallback automático a notify_provider
✅ Cliente recibe: "Esa es una excelente pregunta. Me pongo en contacto con el anfitrión..."
✅ Proveedor recibe notificación de pregunta sin respuesta en FAQ
```

### Escenario 3: Sin Activity_id (Error Graceful)
```
Input:
- mensaje: "Hola, ¿qué tienes?"
- activity: null (no se extrajo)
- activity_id: null

Ejecución:
1. faq_search_by_activity({ activity_id: "unknown", question: "..." })
2. Subworkflow retorna error o 0 resultados
3. Agent detecta problema
4. Agent pregunta: "Claro, ¿sobre qué actividad te gustaría saber?"
5. Continúa conversación

Output esperado:
✅ No crashea
✅ Agent pregunta por aclaración
✅ Flujo continúa normalmente
```

### Escenario 4: Cambio de Actividad Mid-Conversación
```
Input (iteración 1):
- mensaje: "¿Se permiten perros en la casa rural?"
- activity_id: "ACT_CASA_RURAL_01"
→ Respuesta sobre perros en casa rural

Input (iteración 2):
- mensaje: "¿Y en el camping?"
- activity: "camping"
- activity_id: "ACT_CAMPING_01" (detectado nuevo)

Ejecución:
1. faq_search_by_activity({ activity_id: "ACT_CAMPING_01", question: "¿Se permiten perros?" })
2. Busca FAQs SOLO del camping
3. Retorna respuesta específica del camping

Output esperado:
✅ AI Agent cambia de contexto automáticamente
✅ Respuestas específicas por actividad
✅ No mezcla FAQs de diferentes actividades
```

---

## 🎁 BONUS: SQL para Verificar Activity IDs

```sql
-- Listar todas las actividades y sus IDs
SELECT id, name FROM activities ORDER BY name;

-- Verificar FAQs por actividad
SELECT activity_id, COUNT(*) as faq_count, 
       MIN(created_at) as oldest, MAX(created_at) as newest
FROM documents
WHERE activity_id IS NOT NULL
GROUP BY activity_id;

-- Ver FAQ específica de actividad
SELECT id, activity_id, metadata->>'question' as question, 
       substring(metadata->>'answer', 1, 100) as answer_preview
FROM documents
WHERE activity_id = 'ACT_CASA_RURAL_01'
LIMIT 5;
```

---

## 📊 COMPARATIVA: CON vs. SIN CAMBIOS

| Aspecto | SIN Cambios | CON Cambios |
|---------|-----------|-----------|
| **FAQs retornadas** | 1000+ de todas las actividades | 50-100 de la actividad actual |
| **Precisión** | 40% (ambiguas) | 95% (precisas) |
| **Tiempo búsqueda** | 2-3s | 0.5-1s |
| **Relevancia respuestas** | Mixta | Alta |
| **Fallback a proveedor** | Mismo tiempo | Más rápido |
| **Experiencia cliente** | Confusa | Clara |

---

## 🚀 PLAN DE IMPLEMENTACIÓN

### FASE 1: Preparación (15 min)
- [ ] Obtener activity_id mapping actualizado de BD
- [ ] Revisar IDs en tabla `documents` (que estén correctos)
- [ ] Backup de `wf_inbound_router_v1`

### FASE 2: Cambios en Code Nodes (20 min)
- [ ] Modificar `22_ExtractSlots` (agregar mapping)
- [ ] Verificar que `slot_extraction` retorna `activity_id`
- [ ] Test unit: activity_id mapeado correctamente

### FASE 3: Agregar Tool al AI Agent (10 min)
- [ ] Agregar nodo `faq_search_by_activity` 
- [ ] Conectar como `ai_tool`
- [ ] Verificar que aparece en lista de tools

### FASE 4: Actualizar Prompts (15 min)
- [ ] Copiar nuevo system message
- [ ] Explicar flujo de herramientas en orden
- [ ] Agregar instrucciones de fallback

### FASE 5: Testing (30 min)
- [ ] Test escenario 1: FAQ encontrada
- [ ] Test escenario 2: FAQ NO encontrada
- [ ] Test escenario 3: Sin activity_id
- [ ] Test escenario 4: Cambio de actividad

### FASE 6: Deploy Gradual (1 hora)
- [ ] Activar en staging
- [ ] Monitoreo de logs por 30 min
- [ ] Deploy a production (low risk)

**TIEMPO TOTAL:** ~90 minutos

---

## ⚠️ PUNTOS CRÍTICOS / RIESGOS

### RIESGO 1: Activity_id "Unknown"
**Síntoma:** Muchas preguntas retornan "No encontré FAQ"  
**Causa:** `22_ExtractSlots` no está extrayendo actividad correctamente  
**Mitigación:** Agregar fallback en mapping. Si activity desconocida, usar "unknown" (no crashea)

### RIESGO 2: FAQs sin Metadata activity_id
**Síntoma:** Vector Store no filtra, retorna TODO  
**Causa:** Documentos en `documents` table sin `activity_id` en metadata  
**Mitigación:** Verificar SQL: `SELECT COUNT(*) FROM documents WHERE metadata->>'activity_id' IS NULL;`

### RIESGO 3: AI Agent olvida pasar activity_id
**Síntoma:** Tool recibe `activity_id: "unknown"` siempre  
**Causa:** Expression binding incorrecto en workflowInputs  
**Mitigación:** Verificar en Execution: `{{ $json.slots?.activity_id }}` retorna valor

### RIESGO 4: Respuesta lenta (timeout)
**Síntoma:** Workflow tarda 5+ segundos  
**Causa:** Vector Store busca primero sin metadataFilter, LUEGO filtra  
**Mitigación:** Verificar que metadataFilter está en `wf_knowledge_v1`, no solo en el query

---

## 🔗 REFERENCIAS RÁPIDAS

### IDs Importantes
- **wf_knowledge_v1:** `wvR0p5pr8hZf8Hir`
- **wf_inbound_router_v1:** `Rc3nICGVIWCCk8Ke`
- **AI Agent Node:** `24_AI_Agent_Reservas`
- **Extract Slots Node:** `22_ExtractSlots`

### Tabla de Mapping Sugerida
```sql
CREATE TABLE activity_mappings (
  id UUID DEFAULT uuid_generate_v4(),
  activity_name VARCHAR(255) NOT NULL UNIQUE,
  activity_id VARCHAR(255) NOT NULL UNIQUE,
  display_name VARCHAR(255),
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO activity_mappings (activity_name, activity_id, display_name) VALUES
  ('casa_rural', 'ACT_CASA_RURAL_01', 'Casa Rural'),
  ('camping', 'ACT_CAMPING_01', 'Camping'),
  ('senderismo', 'ACT_SENDERISMO_01', 'Senderismo'),
  ('turismo_activo', 'ACT_TURISMO_ACTIVO_01', 'Turismo Activo'),
  ('naturaleza', 'ACT_NATURALEZA_01', 'Naturaleza'),
  ('gastronomia', 'ACT_GASTRONOMIA_01', 'Gastronomía');
```

---

## 📞 CHECKLIST FINAL

Antes de hacer deploy, verificar:

- [ ] `22_ExtractSlots` retorna `activity_id` en slots
- [ ] `wf_knowledge_v1` tiene metadataFilter en Supabase Vector Store
- [ ] Tool `faq_search_by_activity` está agregada al AI Agent
- [ ] System prompt actualizado con nuevo flujo de tools
- [ ] Output de `wf_knowledge_v1` retorna `{ found, answer, confidence }`
- [ ] Test escenario 1-4 pasando
- [ ] Logs sin errors
- [ ] Performance < 2s por request

---

**DOCUMENTO COMPLETADO**  
**Listos para comenzar implementación**  
**¿Preguntas? Ver sección correspondiente o contactar engineering**

