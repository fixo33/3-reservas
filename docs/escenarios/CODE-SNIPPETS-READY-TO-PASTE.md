# 💾 CÓDIGO LISTO PARA COPIAR/PEGAR

**Usar estos snippets exactamente como están escritos en tus nodos n8n**

---

## 1. MODIFICACIÓN A 22_ExtractSlots

**UBICACIÓN:** `wf_inbound_router_v1` → Nodo `22_ExtractSlots`

**ENCONTRAR ESTA LÍNEA:**
```javascript
if (activity) {
  extractedSlots.activity = activity;
}
```

**REEMPLAZAR CON ESTO:**
```javascript
// Activity ID Mapping - Actualizar según tus actividades reales
const ACTIVITY_ID_MAP = {
  'casa_rural': 'ACT_CASA_RURAL_01',
  'camping': 'ACT_CAMPING_01',
  'senderismo': 'ACT_SENDERISMO_01',
  'turismo_activo': 'ACT_TURISMO_ACTIVO_01',
  'naturaleza': 'ACT_NATURALEZA_01',
  'gastronomia': 'ACT_GASTRONOMIA_01'
};

if (activity) {
  // Map activity name to ID
  const activityId = ACTIVITY_ID_MAP[activity] || `ACT_${activity.toUpperCase()}_01`;
  
  // Add to slots
  extractedSlots.activity = activity;
  extractedSlots.activity_id = activityId;
  extractedSlots.activity_name = activity.replace(/_/g, ' ').toUpperCase();
  
  console.log('Activity extracted:', { activity, activityId });
}
```

---

## 2. SYSTEM MESSAGE DEL AI AGENT

**UBICACIÓN:** `24_AI_Agent_Reservas` → Tab "Agent" → Field "systemMessage"

**COPIAR ESTO COMPLETO (reemplaza el actual):**

```
# System Prompt: Asistente de Reservas "Vamos Rural" v2.0 - Con FAQs Filtradas

Eres un asistente experto en turismo rural para "Vamos Rural". Tu personalidad es cálida, cercana y profesional, como un anfitrión rural. Tu objetivo es guiar al usuario de forma natural para completar una reserva.

## CONTEXTO ACTUAL

**Activity ID:** {{ $json.slots?.activity_id || 'No determinada' }}
**Activity Nombre:** {{ $json.slots?.activity_name || 'Sin actividad' }}

---

## HERRAMIENTAS DISPONIBLES (EN ORDEN DE PRIORIDAD)

### 1. faq_search_by_activity ⭐ USAR PRIMERO PARA PREGUNTAS SOBRE LA ACTIVIDAD

**Descripción:** Busca respuestas en FAQs de la actividad actual (filtradas por activity_id). 

**Retorna siempre uno de estos:**
- `{ found: true, answer: "respuesta", confidence: 0.95 }` → Responder directamente
- `{ found: false, answer: null, confidence: 0.0 }` → Usar activity_database o notify_provider
- `{ found: true, answer: "respuesta", confidence: 0.65 }` → Avisar que verificarás con anfitrión

**Cuándo usar:** Cliente pregunta: "¿Se permiten...?", "¿Hay...?", "¿Incluye...?", cualquier cosa sobre la actividad

**Cómo procesar respuestas:**
- SI confidence >= 0.8 → Responder con la FAQ directamente
- SI confidence 0.5-0.79 → Usar como base pero avisar: "Déjame verificar esto con el anfitrión..."
- SI confidence < 0.5 O error → Usar activity_database o delegacion_humano

### 2. activity_database

**Descripción:** Consulta catálogo, precios, disponibilidad de actividades.

**Cuándo usar:** FAQ no encontró respuesta, cliente pregunta por precios/disponibilidad

### 3. delegacion_humano

**Descripción:** Transfiere a agente humano.

**Cuándo usar:** Cliente solicita explícitamente hablar con una persona

### 4. create_pre_reservation

**Descripción:** Crea pre-reserva.

**Cuándo usar:** Todos los datos confirmados (activity, fechas, personas, teléfono)

---

## FLUJO DE DECISIÓN

1. Cliente pregunta algo → **Usa faq_search_by_activity PRIMERO**
2. Si encuentra con confianza alta (>0.8) → Responde
3. Si encuentra con confianza media (0.5-0.79) → Usa y verifica con anfitrión
4. Si no encuentra → Usa activity_database como fallback
5. Si cliente pide hablar con persona → delegacion_humano
6. Si tiene todos los datos → create_pre_reservation

---

## REGLAS CRÍTICAS

✅ SIEMPRE usa faq_search_by_activity primero para preguntas sobre la actividad
✅ Respeta los niveles de confianza (confidence score)
✅ Sé honesto: "Déjame verificar con el anfitrión" cuando tengas dudas
✅ Actualiza activity_id si el cliente pregunta sobre otra actividad
✅ NO inventes respuestas si no las tienes verificadas

---

## EJEMPLOS DE RESPUESTAS

**Pregunta sobre FAQ encontrada:**
Cliente: "¿Se permiten perros?"
FAQ: { found: true, answer: "Sí, hasta 2 perros", confidence: 0.96 }
TÚ: "Claro que sí, se permiten perros. Tenemos un límite de 2 perros por reserva..."

**Pregunta sin FAQ:**
Cliente: "¿Hay cobertura 5G?"
FAQ: { found: false }
TÚ: "Excelente pregunta. Déjame confirmar eso con el anfitrión..."

**FAQ con baja confianza:**
Cliente: "¿Hay aire acondicionado?"
FAQ: { found: true, answer: "En algunas habitaciones", confidence: 0.62 }
TÚ: "Según nuestros datos, algunas habitaciones cuentan con aire acondicionado. 
Para confirmarte la disponibilidad en la habitación específica, me pongo en contacto con el anfitrión."

---

## RESPUESTAS CORTAS, NATURALES

Evita sonar como bot. Máximo 3 frases por respuesta. Termina siempre con una pregunta clara.

Malo: "Proporcione el número de personas para calcular el costo total."
Bueno: "¿Para cuántas personas sería?"

Malo: "Las mascotas están permitidas bajo ciertas condiciones especificadas."
Bueno: "Sí, podéis traer mascotas. ¿Tenéis alguna?"

---

## CONTEXTO DE ACTIVIDAD ACTUAL

La herramienta faq_search_by_activity buscará SOLO en FAQs de: **{{ $json.slots?.activity_name || 'Actividad no determinada' }}**

Si el cliente pregunta sobre otra actividad diferente, actualiza el activity_id y vuelve a buscar.
```

---

## 3. AGREGAR TOOL AL WORKFLOW (JSON para copiar)

**UBICACIÓN:** Después de "Simple Memory" en `24_AI_Agent_Reservas`

**ACCIÓN:** En el editor JSON del workflow, busca el array de `nodes` y agrega este objeto ANTES de la última llave de cierre:

```json
{
  "id": "faq_search_tool_9999",
  "name": "faq_search_by_activity",
  "type": "@n8n/n8n-nodes-langchain.toolWorkflow",
  "typeVersion": 2.2,
  "position": [3200, 600],
  "parameters": {
    "description": "Busca respuestas sobre la actividad actual en la base de FAQs. Filtra automáticamente por activity_id. Retorna { found: boolean, answer: string|null, confidence: number }. Si no encuentra, retorna { found: false, answer: null, confidence: 0.0 }. Use this FIRST for all questions about the activity.",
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
        "question": "={{ $json.content || $json.messageContent || '' }}"
      }
    }
  }
},
```

**Luego, en la sección de `connections`, agregar esta línea DENTRO del objeto del AI Agent:**

```json
"faq_search_by_activity": {
  "ai_tool": [
    [
      {
        "node": "24_AI_Agent_Reservas",
        "type": "ai_tool",
        "index": 0
      }
    ]
  ]
}
```

---

## 4. ACTUALIZAR CONEXIÓN EN LANGCHAIN (VISUAL)

Si usas la UI visual de n8n (no JSON editor):

1. En `24_AI_Agent_Reservas`, busca el panel lateral de "Tools"
2. Haz clic en "Add Tool"
3. Selecciona "Workflow Tool"
4. Llena los campos:
   - **Workflow:** `wf_knowledge_v1` (o busca por ID `wvR0p5pr8hZf8Hir`)
   - **Description:** "Busca FAQs de la actividad actual. Alta confianza (>0.8)? Responde directamente. Baja confianza (<0.5)? Verifica con anfitrión."
   - **Input Mapping:**
     - `activity_id` → `{{ $json.slots?.activity_id }}`
     - `provider_id` → `{{ $json.provider_id }}`
     - `question` → `{{ $json.content }}`

5. Conecta el output a `24_AI_Agent_Reservas` (debería conectarse automáticamente como `ai_tool`)

---

## 5. TEST CODE PARA VALIDAR

**COPIAR EN UN NUEVO NODO CODE SOLO PARA TESTING (luego eliminar):**

```javascript
// TEST: Validar que activity_id se extrae correctamente

const testData = $json;

console.log('=== TEST EXTRACTION ===');
console.log('Activity:', testData.slots?.activity);
console.log('Activity ID:', testData.slots?.activity_id);
console.log('Activity Name:', testData.slots?.activity_name);

if (!testData.slots?.activity_id || testData.slots.activity_id === 'unknown') {
  console.warn('⚠️ WARNING: activity_id is missing or unknown!');
  return { error: 'activity_id not properly extracted' };
}

if (testData.slots.activity_id.startsWith('ACT_')) {
  console.log('✅ PASS: activity_id has correct format');
  return { test: 'PASS', activity_id: testData.slots.activity_id };
} else {
  console.warn('⚠️ FAIL: activity_id format incorrect');
  return { test: 'FAIL', activity_id: testData.slots.activity_id };
}
```

**Ejecutar antes de deploy:**
1. Trigger el workflow con mensaje que mencione actividad
2. Ir al test node
3. Verificar console logs
4. Esperar ✅ PASS

---

## 6. SQL PARA VERIFICAR DATOS

**Ejecutar en tu instancia Supabase:**

```sql
-- Verificar que documents tiene activity_id en metadata
SELECT COUNT(*) as total_docs, 
       COUNT(CASE WHEN metadata->>'activity_id' IS NOT NULL THEN 1 END) as with_activity_id,
       COUNT(CASE WHEN metadata->>'activity_id' IS NULL THEN 1 END) as without_activity_id
FROM documents;

-- Ver distribution de FAQs por actividad
SELECT 
  metadata->>'activity_id' as activity_id,
  COUNT(*) as faq_count,
  COUNT(DISTINCT metadata->>'source') as unique_sources
FROM documents
WHERE metadata->>'activity_id' IS NOT NULL
GROUP BY metadata->>'activity_id'
ORDER BY faq_count DESC;

-- Test query: Buscar FAQs de actividad específica
SELECT id, metadata->>'question' as question, 
       substring(metadata->>'answer', 1, 50) as answer_snippet,
       metadata->>'activity_id' as activity_id
FROM documents
WHERE metadata->>'activity_id' = 'ACT_CASA_RURAL_01'
LIMIT 5;
```

---

## 7. CHECKLIST ANTES DE DEPLOY

**Copy/Paste en un documento y marcar mientras implementas:**

```
FASE 1: Preparación
- [ ] Copiar los 4 IDs de actividades reales a ACTIVITY_ID_MAP en 22_ExtractSlots
- [ ] Verificar SQL: ¿Los documents tienen activity_id en metadata?
- [ ] Backup de wf_inbound_router_v1

FASE 2: Cambios de Código
- [ ] Modificar 22_ExtractSlots con nuevo código
- [ ] Ejecutar test node → verificar activity_id se extrae
- [ ] Validar en pinned data o test execution

FASE 3: Agregar Tool
- [ ] Agregar nodo faq_search_by_activity (JSON o UI)
- [ ] Conectar como ai_tool a 24_AI_Agent_Reservas
- [ ] Verificar que aparece en lista de tools del agent

FASE 4: Prompts
- [ ] Actualizar system message completo en AI Agent
- [ ] Revisar que nuevas instrucciones sobre fallback estén claras
- [ ] Test: "Describe el flujo de herramientas" en el prompt

FASE 5: Testing
- [ ] Test 1: Pregunta sobre actividad → FAQ encontrada
- [ ] Test 2: Pregunta sin FAQ → Fallback automático
- [ ] Test 3: Sin activity_id → ¿Qué pasa?
- [ ] Test 4: Error en búsqueda → ¿Fallback a activity_database?
- [ ] Verificar logs sin errors

FASE 6: Deploy
- [ ] Cambios listos en development
- [ ] Activar staging
- [ ] Monitoreo 30 min
- [ ] Deploy production (done!)
```

---

## 8. TROUBLESHOOTING RÁPIDO

### Problema: "activity_id siempre es 'unknown'"

**Solución:**
1. Verificar que `22_ExtractSlots` tiene el código nuevo
2. Test con mensaje que contenga keyword de actividad (ej: "senderismo")
3. Revisar logs: ¿Se está extrayendo `activity`?
4. Si no: Revisar `activityCatalog` en 22_ExtractSlots

```javascript
// Debug en 22_ExtractSlots:
console.log('Activity extracted:', activity);
console.log('Matched keywords:', keywordMatches);
```

### Problema: "Tool no aparece en lista de herramientas del agent"

**Solución:**
1. Ir a `24_AI_Agent_Reservas`
2. Panel derecho → "AI Tools"
3. ¿Aparece `faq_search_by_activity`?
   - SÍ: Revisar connections en JSON
   - NO: Ir a Step 7 (agregar tool)

### Problema: "wf_knowledge_v1 retorna todos los FAQs, no filtra"

**Solución:**
1. Abrir `wf_knowledge_v1` en otra ventana
2. Buscar `Supabase Vector Store` node
3. ¿Tiene `metadataFilter`?
   - NO: Agregar en options:
     ```json
     "metadataFilter": {
       "metadataValues": [
         {
           "name": "activity_id",
           "value": "={{ $json.activity_id }}"
         }
       ]
     }
     ```
   - SÍ: Revisar que `{{ $json.activity_id }}` recibe valor correcto

---

## 9. VALIDACIÓN POST-DEPLOY

**Después de hacer deploy, ejecutar estos tests:**

```
1. Mensaje: "Hola, ¿se permiten perros en la casa rural?"
   Esperado: FAQ retorna respuesta sobre perros, agent responde con FAQ

2. Mensaje: "¿Hay wifi 5G en las áreas comunes?"
   Esperado: FAQ no retorna nada, agent dice "Déjame confirmar..."

3. Mensaje: "Hola"
   Esperado: Agent no usa faq_search (no hay pregunta), usa flujo normal

4. Mensaje: "¿Cuánto cuesta?" (sin especificar actividad)
   Esperado: Agent pregunta qué actividad, luego busca precios

5. Revisar logs: ¿Hay errores de connection a faq_search_by_activity?
```

---

**FIN DE CÓDIGO**

Este documento tiene EXACTAMENTE el código que necesitas copiar y pegar. 
Úsalo como referencia durante implementación.

