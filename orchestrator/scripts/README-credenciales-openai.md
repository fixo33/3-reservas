# Configuración de Credenciales OpenAI para n8n

## 📋 Configuración Requerida

Para que las funciones de embeddings funcionen correctamente, necesitas configurar las credenciales de OpenAI en n8n.

## 🔐 Pasos para Configurar Credenciales

### 1. Crear Credencial OpenAI en n8n

1. **Ir a Credenciales**: En n8n, ve a la sección "Credentials"
2. **Crear Nueva Credencial**: Click en "Add Credential"
3. **Seleccionar Tipo**: Busca y selecciona "OpenAI API"
4. **Configurar**:
   - **Name**: `openAiApi` (IMPORTANTE: usar este nombre exacto)
   - **API Key**: Tu API key de OpenAI (sk-...)
5. **Guardar**: Click en "Save"

### 2. Verificar Nombre de Credencial

⚠️ **CRÍTICO**: El nombre de la credencial DEBE ser exactamente `openAiApi` porque así está referenciado en el código:

```javascript
const response = await context.helpers.httpRequestWithAuthentication.call(
  context,
  'openAiApi', // Este nombre debe coincidir exactamente
  options
);
```

## 🔧 Archivos Actualizados

Los siguientes archivos han sido corregidos para usar los métodos nativos de n8n:

### ✅ `search-semantic-faq-function.js`
- ❌ ~~`fetch()`~~ → ✅ `this.helpers.httpRequestWithAuthentication()`
- ❌ ~~`process.env.OPENAI_API_KEY`~~ → ✅ Credencial `openAiApi`
- ✅ Modelo actualizado a `text-embedding-3-small`

### ✅ `save-faq-with-embedding-function.js`
- ❌ ~~`fetch()`~~ → ✅ `this.helpers.httpRequestWithAuthentication()`
- ❌ ~~`process.env.OPENAI_API_KEY`~~ → ✅ Credencial `openAiApi`
- ✅ Modelo actualizado a `text-embedding-3-small`

## 🚀 Implementación en Workflow

### Estructura del Workflow

```
[AI Agent] → [Function: search-semantic-faq] → [Supabase: search_similar_faqs] → [Decision]
    ↓
[HTTP Request: notify provider] → [Function: save-faq] → [Supabase: insert FAQ]
```

### Configuración Function Nodes

1. **Search FAQ Function**:
   - Tipo: `Function`
   - Código: Copiar contenido de `search-semantic-faq-function.js`
   - Credenciales: Automáticamente usa `openAiApi`

2. **Save FAQ Function**:
   - Tipo: `Function`  
   - Código: Copiar contenido de `save-faq-with-embedding-function.js`
   - Credenciales: Automáticamente usa `openAiApi`

## 🔍 Testing

### Verificar Credencial

Para probar que la credencial funciona:

1. Crear un workflow simple con Function node
2. Usar este código de prueba:

```javascript
const testEmbedding = await this.helpers.httpRequestWithAuthentication.call(
  this,
  'openAiApi',
  {
    url: 'https://api.openai.com/v1/embeddings',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { input: 'test', model: 'text-embedding-3-small' },
    json: true
  }
);

return { success: true, embedding_length: testEmbedding.data[0].embedding.length };
```

3. Ejecutar y verificar que retorna `{ success: true, embedding_length: 1536 }`

## ⚡ Ventajas de esta Implementación

✅ **Compatibilidad Total**: Usa métodos nativos de n8n
✅ **Seguridad**: Credenciales encriptadas en n8n
✅ **Mantenibilidad**: No depende de variables de entorno
✅ **Escalabilidad**: Fácil de replicar en diferentes instancias
✅ **Error Handling**: Mejor manejo de errores con helpers de n8n

## 🚨 Troubleshooting

### Error: "Credential type not found"
- Verificar que el nombre sea exactamente `openAiApi`
- Verificar que la credencial esté guardada

### Error: "Invalid API key"
- Verificar la API key de OpenAI
- Verificar que la API key tenga permisos para embeddings

### Error: "httpRequestWithAuthentication is not a function"
- Verificar que estés en un Function node, no Code node
- Verificar la sintaxis del helper