# 🧪 Scripts de Prueba para n8n HTTP Requests

## 📋 Descripción

Estos scripts están diseñados para probar y validar las diferentes formas de hacer peticiones HTTP en n8n Function nodes, desde APIs públicas hasta APIs que requieren autenticación.

## 📁 Scripts Incluidos

### 1. `simple-http-test.js` - Prueba Básica ☕
**API**: https://api.sampleapis.com/coffee/hot (Pública, sin autenticación)

**Qué prueba**:
- ✅ `this.helpers.httpRequest()` básico
- ✅ Manejo de respuestas JSON
- ✅ Headers personalizados
- ✅ Procesamiento de arrays de datos

**Uso**:
1. Crear nuevo workflow en n8n
2. Agregar nodo "Manual Trigger"  
3. Agregar nodo "Function"
4. Copiar el código de `simple-http-test.js`
5. Ejecutar y verificar resultado

**Resultado esperado**:
```json
{
  "success": true,
  "total_coffees": 20,
  "first_coffee": {
    "title": "Black Coffee",
    "description": "...",
    "ingredients": [...]
  }
}
```

### 2. `test-http-request-n8n.js` - Suite Completa de Pruebas 🔧
**APIs**: Coffee API + pruebas internas

**Qué prueba**:
- ✅ HTTP request básico
- ✅ Full response (headers, status)
- ✅ Query parameters
- ✅ Análisis del entorno n8n
- ✅ Validación de limitaciones

**Uso**:
1. Mismo proceso que el anterior
2. Ejecutar y revisar el objeto `tests` en la respuesta
3. Verificar que `summary.all_passed` sea `true`

**Resultado esperado**:
```json
{
  "summary": {
    "total_tests": 4,
    "successful_tests": 4,
    "success_rate": "4/4",
    "all_passed": true
  }
}
```

### 3. `test-openai-embedding.js` - Prueba OpenAI 🧠
**API**: OpenAI Embeddings (Requiere autenticación)

**Pre-requisitos**:
1. **CRÍTICO**: Crear credencial OpenAI en n8n:
   - Nombre: `openAiApi` (exacto)
   - Tipo: "OpenAI API"
   - API Key: Tu clave de OpenAI

**Qué prueba**:
- ✅ `this.helpers.httpRequestWithAuthentication()`
- ✅ Autenticación con credenciales de n8n
- ✅ Generación de embeddings
- ✅ Validación de respuesta (1536 dimensiones)
- ✅ Análisis de errores detallado

**Uso**:
1. **PRIMERO**: Configurar credencial OpenAI
2. Crear Function node con el código
3. Ejecutar y verificar embedding

**Resultado esperado**:
```json
{
  "success": true,
  "embedding_info": {
    "dimensions": 1536,
    "model": "text-embedding-3-small"
  },
  "validation": {
    "length_correct": true,
    "all_numbers": true
  }
}
```

## 🚀 Orden de Ejecución Recomendado

### Paso 1: Prueba Básica
```bash
# Ejecutar: simple-http-test.js
# Objetivo: Verificar que HTTP requests funcionan
# Si falla: Problema con n8n o conectividad
```

### Paso 2: Suite Completa  
```bash
# Ejecutar: test-http-request-n8n.js
# Objetivo: Validar todos los métodos HTTP
# Si falla: Revisar logs específicos de cada test
```

### Paso 3: OpenAI (Opcional)
```bash
# Ejecutar: test-openai-embedding.js
# Objetivo: Probar autenticación y API real
# Si falla: Verificar credenciales OpenAI
```

## 🔍 Interpretación de Resultados

### ✅ Todo Funciona
- `success: true` en todos los tests
- API Coffee devuelve ~20 elementos
- OpenAI genera embedding de 1536 dimensiones

### ❌ Errores Comunes

#### Error: "httpRequest is not a function"
```javascript
// MALO - En Code node
fetch('https://api.example.com')

// BUENO - En Function node  
this.helpers.httpRequest(options)
```

#### Error: "Credential 'openAiApi' not found"
1. Ir a Credentials en n8n
2. Crear "OpenAI API" credential
3. Nombrar exactamente: `openAiApi`

#### Error: "Network timeout"
- Verificar conectividad internet
- Probar con API más simple primero

## 📊 Comparación: ¿Qué SÍ y NO funciona?

### ✅ SÍ Funciona en n8n Function Nodes
```javascript
// HTTP Requests
await this.helpers.httpRequest(options)
await this.helpers.httpRequestWithAuthentication.call(this, 'credential', options)

// Console logging
console.log('Debug message')

// Datos de entrada
$input.all()[0].json

// JavaScript estándar
JSON.parse(), JSON.stringify(), Array methods, etc.
```

### ❌ NO Funciona en n8n Function Nodes
```javascript
// Browser APIs
fetch()           // ❌ No disponible
XMLHttpRequest    // ❌ No disponible  
window, document  // ❌ No disponible

// Node.js específico
process.env       // ❌ No disponible
require()         // ❌ No disponible
fs, path, etc.    // ❌ No disponible
```

## 🎯 Próximos Pasos

Una vez que los tests pasen:

1. **✅ HTTP Básico funciona** → Integrar con Supabase
2. **✅ OpenAI funciona** → Integrar sistema de embeddings  
3. **✅ Credenciales funcionan** → Implementar workflow completo

## 🚨 Troubleshooting

### Problema: Tests fallan completamente
- Verificar que estás usando **Function node**, no Code node
- Verificar sintaxis JavaScript
- Revisar logs de n8n

### Problema: OpenAI falla
- Verificar API key válida
- Verificar límites de uso/billing
- Verificar nombre exacto de credencial: `openAiApi`

### Problema: Coffee API falla  
- API podría estar caída temporalmente
- Probar con otra API pública
- Verificar conectividad de red del servidor n8n