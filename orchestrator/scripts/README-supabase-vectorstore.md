# Configuración Supabase Vector Store para n8n

## 🎯 Por qué usar Supabase Vector Store en lugar de implementación personalizada

### ✅ **Ventajas del Supabase Vector Store Nativo**

1. **Integración Directa**: Se conecta automáticamente al AI Agent sin código adicional
2. **Menos Complejidad**: Una sola configuración vs múltiples nodos
3. **Optimización**: n8n maneja automáticamente embeddings y búsquedas
4. **Mantenimiento**: Actualizaciones automáticas por parte de n8n
5. **Performance**: Optimizado para casos de uso de AI

### ❌ **Problemas de Implementación Personalizada**

- Function nodes no pueden conectarse directamente a Supabase
- Requiere subworkflows o HTTP requests adicionales
- Más puntos de falla
- Mantenimiento manual de embeddings
- Código duplicado

## 📋 Configuración de la Tabla `documents`

### 1. Ejecutar Migration

```sql
-- Ejecutar: create-documents-vectorstore-table.sql
-- Crea tabla optimizada para n8n Vector Store
```

### 2. Estructura de la Tabla

```sql
documents (
  id UUID,                    -- Primary key
  content TEXT,               -- Texto completo para búsqueda (question + answer)
  metadata JSONB,             -- Datos estructurados para filtros
  embedding vector(1536),     -- Vector embeddings
  activity_id UUID,           -- Referencia a actividades
  question TEXT,              -- Pregunta original
  answer TEXT,                -- Respuesta correspondiente
  source VARCHAR(50),         -- Origen: 'ai_agent', 'provider_response', 'manual'
  confidence_score DECIMAL,   -- Confianza en la respuesta
  expires_at TIMESTAMP,       -- Cuándo expira esta FAQ
  is_active BOOLEAN,          -- Si está activa
  created_at TIMESTAMP,       -- Auditoría
  updated_at TIMESTAMP        -- Auditoría
)
```

## 🔧 Configuración del Supabase Vector Store en n8n

### 1. Agregar Nodo Supabase Vector Store

1. **Tipo**: `Supabase Vector Store`
2. **Operación**: `Retrieve Documents (As Tool for AI Agent)`
3. **Configuración**:
   - **Name**: `search_faq_semantically`
   - **Description**: `Busca respuestas similares en la base de conocimiento de FAQs antes de contactar proveedores`
   - **Table Name**: `documents`
   - **Limit**: `3`

### 2. Configuración de Credenciales Supabase

1. **Credentials**: Seleccionar credencial Supabase existente
2. **Verificar**: URL del proyecto y API Key

### 3. Configuración del Embeddings Model

1. **Embeddings**: Conectar nodo `OpenAI Embeddings`
2. **Model**: `text-embedding-3-small`
3. **Credentials**: Usar credencial `openAiApi`

## 🔄 Reemplazar Implementación Actual

### Cambios Necesarios en `wf_inbound_router_v1.json`

1. **Remover**:
   - Function node `search_faq_semantically` actual
   - Cualquier HTTP request para Supabase search

2. **Agregar**:
   - Supabase Vector Store node
   - OpenAI Embeddings node
   - Conectar ambos al AI Agent

### Estructura Simplificada

```
[AI Agent] 
    ↓ (ai_tool)
[Supabase Vector Store] ← [OpenAI Embeddings]
```

## 📝 Inserción de Datos

### Opción 1: Via n8n Supabase Vector Store

Para insertar FAQs nuevas:

```json
{
  "operation": "Insert Documents",
  "documents": [
    {
      "pageContent": "¿Cuáles son los precios de camping? Los precios varían según temporada...",
      "metadata": {
        "activity_id": "uuid",
        "question": "¿Cuáles son los precios de camping?",
        "answer": "Los precios varían según temporada...",
        "source": "ai_agent",
        "confidence_score": 0.95
      }
    }
  ]
}
```

### Opción 2: Via Function SQL (Más Control)

```javascript
// En Function node para guardar FAQ
const insertResult = await this.helpers.httpRequest({
  url: `${supabaseUrl}/rest/v1/rpc/insert_document_with_metadata`,
  method: 'POST',
  headers: {
    'apikey': supabaseKey,
    'Authorization': `Bearer ${supabaseKey}`,
    'Content-Type': 'application/json'
  },
  body: {
    p_content: `${question} ${answer}`,
    p_question: question,
    p_answer: answer,
    p_activity_id: activityId,
    p_source: 'ai_agent',
    p_confidence_score: 0.95,
    p_metadata: { tags: ['pricing'], category: 'info' }
  },
  json: true
});
```

## 🧪 Testing del Vector Store

### 1. Verificar Configuración

1. Ejecutar AI Agent con pregunta FAQ
2. Verificar que se ejecute `search_faq_semantically`
3. Comprobar resultados en respuesta del agente

### 2. Poblar Datos de Prueba

```sql
-- Insertar algunos FAQs de prueba
SELECT insert_document_with_metadata(
  '¿Cuáles son los precios del camping? Los precios del camping son 15€ por noche por persona',
  '¿Cuáles son los precios del camping?',
  'Los precios del camping son 15€ por noche por persona',
  (SELECT id FROM activities LIMIT 1),
  'manual',
  1.0,
  NULL,
  '{"category": "pricing", "type": "camping"}'::jsonb
);

SELECT insert_document_with_metadata(
  '¿Qué actividades incluye el paquete? El paquete incluye senderismo, comida y alojamiento',
  '¿Qué actividades incluye el paquete?',
  'El paquete incluye senderismo, comida y alojamiento',
  (SELECT id FROM activities LIMIT 1),
  'manual',
  1.0,
  NULL,
  '{"category": "activities", "type": "package"}'::jsonb
);
```

## 🔍 Ventajas de Esta Implementación

### ✅ **Simplicidad**
- Un solo nodo vs múltiples Function nodes
- Configuración visual en n8n
- Menos puntos de falla

### ✅ **Performance**
- Optimizaciones nativas de n8n
- Cache automático de embeddings
- Índices optimizados

### ✅ **Mantenibilidad**
- n8n maneja actualizaciones
- Menos código personalizado
- Debugging más fácil

### ✅ **Escalabilidad**
- Paginación automática
- Filtros avanzados via metadata
- Soporte para múltiples modelos de embedding

## 🚀 Plan de Migración

1. **Ejecutar** `create-documents-vectorstore-table.sql`
2. **Migrar datos** de `activity_faq` a `documents`
3. **Reemplazar** Function nodes por Supabase Vector Store
4. **Configurar** embeddings model
5. **Probar** integración completa
6. **Cleanup** código anterior

¿Procedemos con esta implementación más simple y robusta?