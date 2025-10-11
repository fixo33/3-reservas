Historial de conversaciones resumidasExcelente pregunta. Déjame revisar la documentación de LangChain Supabase Vector Store y analizar cómo funciona el filtrado de metadata para asegurar aislamiento entre proveedores. 

Se ejecutó Get Library Docs 
Completed with input: {
  "context7CompatibleLibraryID": "/websites/python_langchain_com-docs-integrations-vectorstores-supabase",
  "topic": "metadata filtering query filter providers isolation",
  "tokens": 4000
}

Se ejecutó Resolve Context7 Library ID 
Completed with input: {
  "libraryName": "langchain supabase vector store"
}

Se ejecutó Get Library Docs 
Completed with input: {
  "context7CompatibleLibraryID": "/websites/supabase",
  "tokens": 5000,
  "topic": "vector store pgvector metadata filtering query filter isolation match_documents"
}

Perfecto, encontré exactamente lo que necesitas. Ahora déjame revisar tu schema actual para ver si ya implementaste el filtrado de metadata: 

Leer [](file:///c%3A/Users/USER/Desktop/DEV/FREELANCE/workflows-n8n/3-reservas/sql/migrations/create-documents-vectorstore-table.sql)

Ahora déjame verificar el esquema que corregimos (el fixed): 

Se buscaron archivos que coinciden con `**/create-documents-vectorstore-table-fixed.sql`, 2 coincidencias

Leer [](file:///c%3A/Users/USER/Desktop/DEV/FREELANCE/workflows-n8n/3-reservas/sql/migrations/create-documents-vectorstore-table-fixed.sql)

Perfecto. Ahora déjame ver el workflow actual para verificar cómo está configurado el Supabase Vector Store: 

Texto buscado para `"Supabase Vector Store"|"activity_database"|metadata.*filter` (`**/orchestrator/workflows/wf_inbound_router_v1.json`), resultados 10

Leer [](file:///c%3A/Users/USER/Desktop/DEV/FREELANCE/workflows-n8n/3-reservas/orchestrator/workflows/wf_inbound_router_v1.json#1290-1290), líneas 1290 a 1320

Leer [](file:///c%3A/Users/USER/Desktop/DEV/FREELANCE/workflows-n8n/3-reservas/orchestrator/workflows/wf_inbound_router_v1.json#1270-1270), líneas 1270 a 1295

Perfecto. Ahora tengo toda la información necesaria. Déjame explicarte la situación:

## 📊 **Análisis: Aislamiento de Proveedores en el RAG**

### ✅ **BUENA NOTICIA: Ya está contemplado en tu diseño**

Tu preocupación es **totalmente válida y correcta**, pero la buena noticia es que **el sistema YA tiene la infraestructura para manejar esto**. Déjame explicarte:

---

## 🎯 **Cómo funciona el filtrado de metadata**

Según la documentación de Supabase Vector Store que acabo de consultar, **n8n puede usar filtros de metadata usando el operador `@>` de PostgreSQL** (JSONB containment):

### **Ejemplo de la documentación oficial:**
```javascript
// LangChain con Supabase Vector Store
const result = await vectorStore.similaritySearch('Hello world', 1, {
  user_id: 3,  // ← FILTRA SOLO user_id=3
})
```

La función `match_documents` en tu schema ya soporta esto:

```sql
CREATE OR REPLACE FUNCTION match_documents (
  query_embedding VECTOR(1536),
  filter JSONB DEFAULT '{}'  -- ← Acepta filtros!
)
-- ...
WHERE metadata @> filter  -- ← Operador de containment
```

---

## 🚨 **PROBLEMA: El AI Agent NO está usando el filtro**

Revisando tu workflow actual:

```json
{
  "mode": "retrieve-as-tool",
  "toolDescription": "Busca respuestas similares en la base de conocimiento...",
  "tableName": "documents",
  "topK": 10,
  "options": {}  // ← NO hay filtro de metadata configurado
}
```

**Esto significa:**
- ✅ El AI Agent SÍ puede llamar a la tool `search_faq_semantically`
- ❌ PERO buscará en TODAS las FAQs sin filtrar por `activity_id`
- ⚠️ **Riesgo:** Puede devolver FAQs de otros proveedores

---

## 🛠️ **Soluciones Propuestas**

### **Opción 1: Filtro Estático en n8n (Menos flexible)**

Configurar un filtro fijo en el nodo Supabase Vector Store:

```json
{
  "options": {
    "filter": {
      "activity_id": "{{ $json.activity_id }}"
    }
  }
}
```

**Pros:** Simple, declarativo
**Contras:** Necesitas conocer el `activity_id` en el contexto del AI Agent

---

### **Opción 2: Filtro Dinámico desde el AI Agent (Recomendado)**

Modificar el `toolDescription` para que el AI Agent **entienda que debe filtrar por actividad**:

```json
{
  "toolDescription": "Busca respuestas similares en la base de conocimiento de FAQs filtradas por activity_id. IMPORTANTE: Siempre incluye el activity_id del contexto actual de la conversación para asegurar que solo busques FAQs del proveedor correspondiente. Utiliza búsqueda semántica para encontrar preguntas y respuestas relacionadas que ya han sido respondidas previamente para esta actividad específica."
}
```

**¿Pero el AI Agent puede pasar filtros?** 🤔

Según Context7, **sí**, LangChain soporta filtros en `similaritySearch()`:

```javascript
vectorStore.similaritySearch('query', k, {
  activity_id: 'uuid-here'  // ← Filtro de metadata
})
```

**PERO** necesito verificar si n8n expone esto al AI Agent...

---

### **Opción 3: Función SQL Custom con Filtro (Más control)**

Usar la función `search_faq_documents()` que YA creaste:

```sql
CREATE OR REPLACE FUNCTION search_faq_documents(
  query_embedding VECTOR(1536),
  p_activity_id UUID DEFAULT NULL,  -- ← Filtro explícito!
  similarity_threshold FLOAT DEFAULT 0.8,
  max_results INT DEFAULT 5
)
```

Configurar n8n para usar esta función en lugar de `match_documents`:

```json
{
  "queryName": "search_faq_documents",
  "options": {
    "filter": {
      "p_activity_id": "{{ $json.activity_id }}"
    }
  }
}
```

---

## 🔍 **Verificación Necesaria**

Para elegir la mejor solución, necesito verificar:

1. **¿El AI Agent tiene acceso al `activity_id` en su contexto?**
2. **¿n8n permite pasar filtros dinámicos desde el AI Agent a la tool?**
3. **¿El nodo Supabase Vector Store soporta `filter` en `options`?**

Déjame revisar el código del workflow para ver qué información tiene disponible el AI Agent: 

Leer [](file:///c%3A/Users/USER/Desktop/DEV/FREELANCE/workflows-n8n/3-reservas/orchestrator/workflows/wf_inbound_router_v1.json#274-274), líneas 274 a 340

Perfecto. Ahora veo el problema y la solución:

## 📋 **Respuesta Final**

### ❌ **PROBLEMA ACTUAL: No hay aislamiento de proveedores**

**Estado actual:**
- El AI Agent **NO tiene `activity_id` en su contexto inicial**
- El nodo Supabase Vector Store **NO tiene filtro configurado**
- Resultado: **Buscará en TODAS las FAQs sin discriminar por proveedor** ⚠️

---

### ✅ **SOLUCIÓN: Multi-capa de protección**

Te propongo implementar **3 capas de seguridad** para asegurar el aislamiento:

---

## 🛡️ **Capa 1: Modificar el System Prompt del AI Agent**

Actualizar el prompt para que el AI Agent **entienda que debe identificar la actividad antes de buscar FAQs**:

```javascript
"systemMessage": "# System Prompt: Asistente de Reservas \"Vamos Rural\"

// ... (contenido existente)

## HERRAMIENTAS DISPONIBLES

0.  **`search_faq_semantically`**: Para buscar respuestas en FAQs SOLO de la actividad actual.
    *   **CRÍTICO**: SOLO úsala DESPUÉS de haber identificado y confirmado la actividad con `activity_database`.
    *   **Contexto requerido**: Debes tener el `activity_id` en el contexto de la conversación antes de usar esta tool.
    *   **Uso**: Antes de contactar proveedores, consulta si ya existe una respuesta similar en FAQs.

1.  **`activity_database`**: Para consultar información sobre las actividades.
    // ... (resto del contenido)
```

**Ventaja:** El AI Agent **sabrá que no debe usar FAQs sin confirmar la actividad primero**

---

## 🛡️ **Capa 2: Almacenar `activity_id` en metadata al guardar FAQs**

Cuando el proveedor responda, asegurar que el `activity_id` se guarde en metadata:

Tu función `insert_faq_document` YA lo hace:

```sql
faq_metadata := jsonb_build_object(
    'activity_id', p_activity_id::TEXT,  -- ← Ya está aquí!
    'question', p_question,
    'answer', p_answer,
    // ...
)
```

✅ **Esto ya está correcto**

---

## 🛡️ **Capa 3: Filtro en la función SQL (Más seguro)**

Usar la función `search_faq_documents()` que **requiere `activity_id`**:

```sql
CREATE OR REPLACE FUNCTION search_faq_documents(
  query_embedding VECTOR(1536),
  p_activity_id UUID DEFAULT NULL,  -- ← Obligatorio para filtrar
  similarity_threshold FLOAT DEFAULT 0.8,
  max_results INT DEFAULT 5
)
```

Pero aquí está el **problema técnico**:

🚨 **n8n Supabase Vector Store node NO soporta pasar parámetros extra a funciones SQL custom**

Según la documentación, solo soporta:
- `match_documents(query_embedding, filter)` - Standard LangChain
- Filtros vía `metadata @> filter` (JSONB containment)

---

## ✅ **SOLUCIÓN IMPLEMENTABLE INMEDIATA**

### **Paso 1: Modificar `match_documents` para auto-filtrar por contexto**

```sql
CREATE OR REPLACE FUNCTION match_documents (
  query_embedding VECTOR(1536),
  filter JSONB DEFAULT '{}'
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  SELECT
    documents.id,
    documents.content,
    documents.metadata,
    (1 - (documents.embedding <=> query_embedding))::FLOAT AS similarity
  FROM documents
  WHERE 
    -- CRITICAL: Solo FAQs activas
    (metadata->>'is_active')::BOOLEAN = true
    AND (metadata->>'faq_type') = 'structured'
    -- CRITICAL: No expiradas
    AND (
      metadata->>'expires_at' IS NULL 
      OR (metadata->>'expires_at')::TIMESTAMP WITH TIME ZONE > now()
    )
    -- CRITICAL: Aplicar filtro de metadata (incluye activity_id)
    AND metadata @> filter
  ORDER BY documents.embedding <=> query_embedding;
END;
$$;
```

### **Paso 2: Configurar filtro dinámico en n8n**

Modificar el nodo Supabase Vector Store para incluir filtro:

```json
{
  "mode": "retrieve-as-tool",
  "toolDescription": "⚠️ IMPORTANTE: Solo usa esta herramienta DESPUÉS de confirmar la actividad con activity_database. Busca respuestas en FAQs de la actividad actual. Si no sabes el activity_id, primero identifica la actividad.",
  "tableName": "documents",
  "queryName": "match_documents",
  "topK": 5,
  "options": {
    "filter": {
      "activity_id": "={{ $('23a_PrepareContextUpdate').item.json.activity_id }}"
    }
  }
}
```

**Problema:** ¿De dónde sale `activity_id` en el contexto del AI Agent? 🤔

---

## 💡 **MEJOR SOLUCIÓN: Cargar activity_id desde conversación**

### **Paso 3: Modificar el prompt input del AI Agent**

```javascript
"text": `MENSAJE DEL USUARIO: "{{ $json.content }}"

CONTEXTO PARA HERRAMIENTAS:
- chatwoot_conversation_id: {{ $json.raw_payload.original_payload.body.conversation.id }}
- customer_id: {{ $json.customer_id }}
- conversation_id: {{ $json.conversation_id }}
- **activity_id: {{ $json.conversation.context.activity_id || 'none' }}**  ← AÑADIR ESTO

// ... resto del contexto
`
```

### **Paso 4: Modificar el nodo que prepara el contexto del AI Agent**

Necesitas un nodo antes del AI Agent que:

1. Consulte la conversación actual: `SELECT context FROM conversations WHERE id = '...'`
2. Extraiga el `activity_id` del context JSON
3. Lo pase al AI Agent en el input

---

## 🎯 **RECOMENDACIÓN FINAL**

Como el `activity_id` **no está disponible en el inicio de la conversación**, te recomiendo:

### **✅ Implementar ahora:**

1. **Modificar `match_documents`** con validaciones de FAQ (Capa 3)
2. **Actualizar System Prompt** para que el AI Agent entienda que debe confirmar actividad primero (Capa 1)
3. **Deshabilitar temporalmente** la tool `search_faq_semantically` hasta tener el `activity_id` en contexto

### **📅 Implementar después (cuando tengas FSM):**

Cuando tengas el FSM (`fsm_decision` tool) funcionando:
- El state incluirá `current_activity_id`
- Podrás configurar el filtro dinámico: `{ "activity_id": "{{ $json.fsm_state.current_activity_id }}" }`
- La tool FAQ será segura de usar

---

## 📝 **¿Quieres que implemente alguna de estas soluciones ahora?**

Puedo:
1. ✏️ Modificar la función `match_documents` con las validaciones
2. ✏️ Actualizar el System Prompt del AI Agent
3. 📄 Crear documentación de cómo configurar el filtro cuando tengas `activity_id`
4. 🧪 Crear tests SQL para verificar el aislamiento de proveedores

**¿Qué prefieres que hagamos primero?**