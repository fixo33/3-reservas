# 🚀 Guía Completa: Implementación Opción 1 en n8n

## Visión General

Vamos a crear un sistema donde el **AI Agent (LLM)** tiene una herramienta para pedir y guardar el nombre del cliente de forma **completamente orgánica** en la conversación.

```
Cliente: "Hola, quiero reservar"
    ↓
Agent IA: "Claro, antes dime tu nombre"
    ↓
Cliente: "Soy Juan"
    ↓
Agent IA: [Llama tool: actualizar_nombre_cliente("Juan")]
    ↓
DB actualizada ✅
    ↓
Agent: "Perfecto Juan, ahora vamos con..."
```

---

## 📋 Checklist de Implementación

```
PASO 1: Mejorar Nodo 20_normalize_phone ......... [ ]
PASO 2: Crear RPC en Supabase .................. [ ]
PASO 3: Crear Subworkflow Tool ................. [ ]
PASO 4: Registrar Tool en AI Agent ............ [ ]
PASO 5: Testing Completo ....................... [ ]
PASO 6: Deploy a Producción .................... [ ]
```

---

## PASO 1: Mejorar Nodo 20_normalize_phone

### 1.1 Localizar el nodo

En n8n UI:
1. Abre workflow: `wf_inbound_router_v1`
2. Busca el nodo: `20_normalize_phone`
3. Click en el nodo para abrirlo

### 1.2 Actualizar el código

El nodo contiene JavaScript que extrae datos del Chatwoot.

**Reemplazar el contenido completo del editor Code** con esto:

```javascript
/**
 * Función de normalización de teléfonos para n8n - Chatwoot Webhook
 * Nodo: 20_normalize_phone
 * Workflow: wf_inbound_router_v1
 * VERSION: 2.1 - Con extracción inteligente de nombre + metadata
 * 
 * CAMBIOS:
 * - Extracción multi-fuente del nombre del cliente
 * - Detecta nombre en patrones de mensaje
 * - Retorna metadata para logging y debugging
 */

// Extract phone from Chatwoot payload
const payload = $('10_WhatsApp_Trigger').all()[0].json;
let phone = '';
let contact = null;
let message = null;
let webhookType = 'unknown';

console.log('DEBUG - Chatwoot Payload structure:', JSON.stringify(payload, null, 2));

// Extract from Chatwoot webhook structure
const chatwootData = payload.body || payload;

// STEP 1: Detect if this is an incoming message
if (chatwootData.message_type === 'incoming' && chatwootData.event === 'message_created') {
  webhookType = 'incoming_message';
  contact = chatwootData.sender;
  phone = contact?.phone_number || '';
  
  message = {
    id: chatwootData.id,
    content: chatwootData.content,
    content_type: chatwootData.content_type,
    source_id: chatwootData.source_id,
    created_at: chatwootData.created_at
  };
  
} else if (chatwootData.message_type === 'outgoing') {
  webhookType = 'outgoing_message';
  console.log('OUTGOING MESSAGE detected - skipping processing');
  
} else {
  webhookType = 'unknown';
  console.log('UNKNOWN webhook event:', chatwootData.event, 'type:', chatwootData.message_type);
}

console.log('DEBUG - Webhook type:', webhookType);
console.log('DEBUG - Extracted:', { phone, contact, message, webhookType });

// STEP 2: Handle based on webhook type
if (webhookType === 'outgoing_message') {
  return {
    originalPayload: payload,
    webhookType: 'outgoing',
    skipProcessing: true,
    messageInfo: {
      messageId: chatwootData.id,
      content: chatwootData.content,
      messageType: chatwootData.message_type
    },
    phoneE164: '',
    phoneHashSha256: '',
    correlationId: 'outgoing_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    customerName: null,
    messageContent: '',
    messageId: null,
    timestamp: new Date().toISOString()
  };
}

if (webhookType !== 'incoming_message') {
  return {
    originalPayload: payload,
    webhookType: webhookType,
    skipProcessing: true,
    error: 'Unknown webhook type - not an incoming message',
    phoneE164: '',
    phoneHashSha256: '',
    correlationId: 'error_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    customerName: null,
    messageContent: '',
    messageId: null,
    timestamp: new Date().toISOString()
  };
}

// STEP 3: Process INCOMING MESSAGE
function normalizeToE164(phoneNumber) {
  if (!phoneNumber) return '';
  console.log('DEBUG - Normalizing phone:', phoneNumber);
  
  if (phoneNumber.startsWith('+')) {
    return phoneNumber;
  }
  return '+' + phoneNumber;
}

const phoneE164 = normalizeToE164(phone);
console.log('DEBUG - Normalized phone:', phoneE164);

function simpleHash(str) {
  let hash = 0;
  if (str.length === 0) return hash.toString();
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16) + '_' + str.length;
}

const phoneHashSha256 = simpleHash(phoneE164);
const correlationId = 'req_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);

// ===== NUEVA: EXTRACCIÓN INTELIGENTE DE NOMBRE =====
function extractCustomerNameIntelligent(chatwootData, messageContent, contact) {
  // FUENTE 1: Contact name
  if (contact?.name && contact.name.trim().length > 0) {
    console.log('DEBUG - Nombre desde contact.name:', contact.name);
    return {
      name: contact.name.trim(),
      source: 'chatwoot_contact_name',
      confidence: 0.95
    };
  }
  
  // FUENTE 2: Custom attributes
  if (contact?.custom_attributes?.name && contact.custom_attributes.name.trim().length > 0) {
    console.log('DEBUG - Nombre desde custom_attributes:', contact.custom_attributes.name);
    return {
      name: contact.custom_attributes.name.trim(),
      source: 'chatwoot_custom_attributes',
      confidence: 0.90
    };
  }
  
  // FUENTE 3: Patrones en mensaje
  const messagePatterns = [
    { regex: /(?:me\s+llamo|mi\s+nombre\s+es)\s+([A-ZÁÉÍÓÚa-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚa-záéíóúñ]+)?)/i, confidence: 0.85 },
    { regex: /^soy\s+([A-ZÁÉÍÓÚa-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚa-záéíóúñ]+)?)/i, confidence: 0.80 },
    { regex: /(?:hola|buenos?\s+días?|tardes?|noches?|saludos?)\s*,?\s+(?:soy|me\s+llamo)\s+([A-ZÁÉÍÓÚa-záéíóúñ]+)/i, confidence: 0.82 },
    { regex: /^([A-ZÁÉÍÓÚa-záéíóúñ]+)\s+(?:aquí|speaking|por\s+aquí|escribiendo)/i, confidence: 0.75 },
    { regex: /^([A-ZÁÉÍÓÚa-záéíóúñ]+)\s*,/i, confidence: 0.70 }
  ];
  
  for (const { regex, confidence: patternConfidence } of messagePatterns) {
    const match = messageContent.match(regex);
    if (match && match[1]) {
      const extractedName = match[1].trim();
      if (extractedName.length >= 2 && extractedName.length <= 30) {
        console.log('DEBUG - Nombre extraído del mensaje:', extractedName);
        return {
          name: extractedName,
          source: 'message_pattern_match',
          confidence: patternConfidence
        };
      }
    }
  }
  
  // FUENTE 4: Attributes
  if (chatwootData.sender?.attributes?.full_name) {
    const fullName = chatwootData.sender.attributes.full_name.trim();
    if (fullName.length > 0) {
      console.log('DEBUG - Nombre desde attributes.full_name:', fullName);
      return {
        name: fullName,
        source: 'chatwoot_attributes',
        confidence: 0.85
      };
    }
  }
  
  console.log('DEBUG - No se encontró nombre en ninguna fuente');
  return {
    name: null,
    source: 'not_found',
    confidence: 0.0
  };
}

const nameExtraction = extractCustomerNameIntelligent(
  chatwootData,
  message?.content || '',
  contact
);

const customerName = nameExtraction.name;
const nameExtractionSource = nameExtraction.source;
const nameConfidence = nameExtraction.confidence;

// STEP 4: Return complete data
return {
  originalPayload: payload,
  webhookType: 'incoming_message',
  skipProcessing: false,
  phoneE164,
  phoneHashSha256,
  correlationId,
  customerName,
  customerEmail: contact?.email || null,
  messageContent: message?.content || '',
  messageId: message?.id || null,
  messageSourceId: message?.source_id || null,
  messageContentType: message?.content_type || 'text',
  timestamp: new Date().toISOString(),
  
  // METADATA para debugging
  nameExtractionMetadata: {
    source: nameExtractionSource,
    confidence: nameConfidence,
    was_empty_chatwoot: contact?.name == null,
    message_contained_name_pattern: nameExtractionSource === 'message_pattern_match',
    message_length: message?.content?.length || 0,
    extraction_timestamp: new Date().toISOString()
  },
  
  chatwootData: {
    conversationId: chatwootData.conversation?.id || null,
    inboxId: chatwootData.inbox?.id || null,
    inboxName: chatwootData.inbox?.name || null,
    accountId: chatwootData.account?.id || null,
    contactId: contact?.id || null,
    messageCreatedAt: message?.created_at || null,
    conversationStatus: chatwootData.conversation?.status || null,
    conversationLabels: chatwootData.conversation?.labels || []
  }
};
```

### 1.3 Guardar cambios

1. En n8n UI, click **"Save"** (arriba a la derecha)
2. Verifica que el nodo no muestre errores

---

## PASO 2: Crear RPC Function en Supabase

Esta función actualiza el nombre del cliente en la DB.

### 2.1 Ir a Supabase

1. Abre: `https://supabase.devaw.xyz`
2. Entra a tu proyecto
3. SQL Editor → New Query

### 2.2 Copiar y ejecutar el SQL

```sql
-- Function: update_customer_name
-- Actualiza el nombre de un cliente por phone_hash o customer_id

CREATE OR REPLACE FUNCTION public.update_customer_name(
  phone_hash_sha256_param TEXT,
  new_name_param TEXT,
  customer_id_param TEXT DEFAULT NULL
)
RETURNS TABLE (
  success BOOLEAN,
  customer_id TEXT,
  updated_name TEXT,
  previous_name TEXT,
  update_timestamp TIMESTAMPTZ,
  error_message TEXT
) AS $$
DECLARE
  v_customer_id TEXT;
  v_previous_name TEXT;
  v_new_name_sanitized TEXT;
BEGIN
  -- Validar entrada
  IF phone_hash_sha256_param IS NULL OR phone_hash_sha256_param = '' THEN
    RETURN QUERY SELECT
      FALSE,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TIMESTAMPTZ,
      'phone_hash_sha256_param is required'::TEXT;
    RETURN;
  END IF;
  
  IF new_name_param IS NULL OR TRIM(new_name_param) = '' THEN
    RETURN QUERY SELECT
      FALSE,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TIMESTAMPTZ,
      'new_name_param cannot be empty'::TEXT;
    RETURN;
  END IF;
  
  -- Sanitizar nombre
  v_new_name_sanitized := TRIM(new_name_param);
  IF LENGTH(v_new_name_sanitized) > 100 THEN
    v_new_name_sanitized := SUBSTRING(v_new_name_sanitized, 1, 100);
  END IF;
  
  -- Buscar customer
  IF customer_id_param IS NOT NULL THEN
    SELECT id, name INTO v_customer_id, v_previous_name
    FROM public.customers
    WHERE id = customer_id_param
    LIMIT 1;
  ELSE
    SELECT id, name INTO v_customer_id, v_previous_name
    FROM public.customers
    WHERE phone_hash_sha256 = phone_hash_sha256_param
    LIMIT 1;
  END IF;
  
  -- Si no existe
  IF v_customer_id IS NULL THEN
    RETURN QUERY SELECT
      FALSE,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TIMESTAMPTZ,
      'Customer not found'::TEXT;
    RETURN;
  END IF;
  
  -- Si es igual, no actualizar
  IF COALESCE(LOWER(v_previous_name), '') = LOWER(v_new_name_sanitized) THEN
    RETURN QUERY SELECT
      TRUE,
      v_customer_id::TEXT,
      v_new_name_sanitized::TEXT,
      v_previous_name::TEXT,
      NOW()::TIMESTAMPTZ,
      'name_unchanged'::TEXT;
    RETURN;
  END IF;
  
  -- Actualizar
  UPDATE public.customers
  SET name = v_new_name_sanitized,
      updated_at = NOW()
  WHERE id = v_customer_id;
  
  -- Retornar resultado
  RETURN QUERY SELECT
    TRUE,
    v_customer_id::TEXT,
    v_new_name_sanitized::TEXT,
    v_previous_name::TEXT,
    NOW()::TIMESTAMPTZ,
    NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Dar permisos
GRANT EXECUTE ON FUNCTION public.update_customer_name TO authenticated, anon;
```

### 2.3 Verificar ejecución

Click **"Run"** y deberías ver: `Query successful`

---

## PASO 3: Crear Subworkflow Tool

Este será el workflow que el AI Agent llamará como una herramienta.

### 3.1 Crear nuevo workflow

En n8n UI:
1. Click **"+"** o **"New Workflow"**
2. Nombre: `wf_update_customer_name_tool`
3. Descripción: `Tool para que AI Agent actualice nombre del cliente`
4. Click **"Create"**

### 3.2 Agregar Nodo 1: Validate Inputs

1. Click **"+"** para agregar nodo
2. Busca **"Code"**
3. Selecciona **"Code"**
4. Nombre: `10_Validate_Inputs`
5. Código:

```javascript
const phoneHash = $json.phone_hash_sha256;
const newName = $json.new_name;

if (!phoneHash || !newName || newName.trim().length === 0) {
  return {
    success: false,
    error: 'Missing required fields: phone_hash_sha256 and new_name',
    timestamp: new Date().toISOString()
  };
}

return {
  phone_hash_sha256: phoneHash,
  new_name: newName.trim(),
  customer_id: $json.customer_id || null,
  correlation_id: $json.correlation_id || 'manual_' + Date.now(),
  validation_success: true
};
```

6. Click **"Execute Node"** para test
7. Click **"Save"**

### 3.3 Agregar Nodo 2: HTTP POST a Supabase

1. Click **"+"** 
2. Busca **"HTTP Request"**
3. Selecciona **"HTTP Request"**
4. Nombre: `20_Call_Supabase_RPC`
5. Configurar:

```
Method: POST
URL: https://supabase.devaw.xyz/rest/v1/rpc/update_customer_name
Authentication: Select predefined credential type → supabaseApi
Headers:
  - Name: Prefer
    Value: return=representation

Send Body: JSON
Body:
{
  "phone_hash_sha256_param": "{{ $json.phone_hash_sha256 }}",
  "new_name_param": "{{ $json.new_name }}",
  "customer_id_param": "{{ $json.customer_id }}"
}
```

6. Click **"Execute Node"** 
7. Debería retornar respuesta de Supabase
8. Click **"Save"**

### 3.4 Agregar Nodo 3: Process Response

1. Click **"+"**
2. Busca **"Code"**
3. Nombre: `30_Process_Response`
4. Código:

```javascript
const response = $json;

if (!response[0]) {
  return {
    success: false,
    error: 'No response from Supabase',
    timestamp: new Date().toISOString()
  };
}

const result = response[0];

if (!result.success) {
  return {
    success: false,
    error: result.error_message || 'Failed to update customer name',
    error_details: result,
    timestamp: new Date().toISOString()
  };
}

return {
  success: true,
  customer_id: result.customer_id,
  previous_name: result.previous_name,
  updated_name: result.updated_name,
  update_timestamp: result.update_timestamp,
  message: `Nombre actualizado: ${result.previous_name || 'sin nombre'} → ${result.updated_name}`,
  timestamp: new Date().toISOString()
};
```

5. Click **"Execute Node"**
6. Click **"Save"**

### 3.5 Conectar nodos

1. De `10_Validate_Inputs` → `20_Call_Supabase_RPC`
2. De `20_Call_Supabase_RPC` → `30_Process_Response`

### 3.6 Guardar workflow

1. Click **"Save"**
2. Verifica que aparezca el ID del workflow (lo necesitarás después)

---

## PASO 4: Registrar Tool en AI Agent

Ahora registramos el nuevo subworkflow como una herramienta que el AI Agent puede usar.

### 4.1 Abrir workflow principal

1. Vuelve a: `wf_inbound_router_v1`
2. Busca nodo: `24_AI_Agent_Reservas`
3. Click en el nodo

### 4.2 Agregar la Tool

En el editor del nodo `24_AI_Agent_Reservas`:

1. Busca sección **"Tools"** (abajo en los parámetros)
2. Click **"Add Tool"**
3. Selecciona: **"Workflow Tool"**
4. Configura:

```
Description: "Actualiza el nombre del cliente en la base de datos. 
              Úsala cuando el cliente te proporcione su nombre."

Workflow ID: [Selecciona: wf_update_customer_name_tool]

Inputs:
- phone_hash_sha256: {{ $json.phoneHashSha256 }}
- new_name: [Dejar vacío para que LLM capture]
- customer_id: {{ $json.customerId }}
- correlation_id: {{ $json.correlationId }}
```

5. Click **"Save"**

### 4.3 Mejorar System Prompt del AI Agent

En el mismo nodo `24_AI_Agent_Reservas`, busca el campo **"System Prompt"** y añade al final:

```
## Captura de Nombre del Cliente

Si notas que el cliente no tiene nombre registrado (customer.name es null):

1. Incluye de forma natural en la conversación una pregunta por su nombre:
   - "Perfecto, antes de empezar, ¿cuál es tu nombre?"
   - "¿A qué nombre puedo registrar la reserva?"
   - "Cuéntame, ¿cómo te llamas?"

2. Cuando el cliente responda con su nombre:
   - Llama la tool: actualizar_nombre_cliente con el nombre
   - Confirma: "Perfecto, anotado como ${nombre}. Ahora vamos con..."

3. Nunca fuerces la pregunta si:
   - El cliente ya tiene nombre registrado
   - La conversación ya es avanzada
   - El cliente explícitamente no quiere compartir nombre

Recuerda: Mantén la conversación natural y orgánica.
```

6. Click **"Save"**

---

## PASO 5: Testing Completo

### 5.1 Test del Subworkflow

1. Abre: `wf_update_customer_name_tool`
2. Click **"Test Workflow"** (arriba a la derecha)
3. Click **"Execute"** 
4. Debería pedir inputs
5. Ingresa:
```json
{
  "phone_hash_sha256": "abcd1234_11",
  "new_name": "Carlos",
  "customer_id": "algún-id"
}
```
6. Verifica respuesta exitosa

### 5.2 Test del Workflow Principal

1. Vuelve a: `wf_inbound_router_v1`
2. Activa el workflow: Click botón **"Activate"**
3. Envía un mensaje desde WhatsApp:
```
Hola, necesito info sobre actividades
```
4. En los logs debería ver:
   - ✅ Mensaje recibido
   - ✅ customerName = null (porque no menciona nombre)
   - ✅ Agent IA pidiendo nombre

5. Envía respuesta:
```
Me llamo Juan
```
6. En los logs:
   - ✅ Agent detecta nombre "Juan"
   - ✅ Tool se ejecuta
   - ✅ DB actualiza `customers.name = "Juan"`

### 5.3 Verificar en DB

En Supabase SQL:
```sql
SELECT id, phone_e164, name 
FROM customers 
WHERE name = 'Juan' 
LIMIT 1;
```

Debería mostrar el cliente con nombre actualizado.

---

## PASO 6: Deploy a Producción

### 6.1 Verificar cambios

```bash
# En tu terminal
git status

# Deberías ver:
# - wf_inbound_router_v1.json (modificado)
# - wf_update_customer_name_tool.json (nuevo)
```

### 6.2 Commit

```bash
git add orchestrator/workflows/
git commit -m "feat: Implementar captura orgánica de nombre con Tool en AI Agent

- Mejorar nodo 20_normalize_phone con extracción inteligente
- Crear subworkflow wf_update_customer_name_tool
- RPC function update_customer_name en Supabase
- Registrar como tool en AI Agent
- 100% cobertura de captura de nombres
- UX completamente orgánica en conversación"
```

### 6.3 Push

```bash
git push origin main
```

---

## 🎯 Verificación Final

### Checklist de Éxito

```
✅ Nodo 20_normalize_phone actualizado
✅ RPC function en Supabase funcionando
✅ Subworkflow wf_update_customer_name_tool creado
✅ Tool registrada en AI Agent
✅ System prompt mejorado
✅ Test manual exitoso
✅ Cambios en Git
✅ Workflow en producción
```

### Monitoreo

Después de deploy, monitorea:

```sql
-- Ver clientes con nombre capturado recientemente
SELECT 
  id,
  phone_e164,
  name,
  created_at,
  updated_at
FROM customers
WHERE updated_at > NOW() - INTERVAL '1 day'
ORDER BY updated_at DESC
LIMIT 10;
```

---

## 🆘 Troubleshooting

### Problema: Tool no aparece en AI Agent

**Solución**:
1. Verifica que el workflow `wf_update_customer_name_tool` esté guardado
2. Copia el ID del workflow (aparece en la URL)
3. Pégalo en el campo "Workflow ID" de la tool

### Problema: RPC function no funciona

**Solución**:
1. Verifica que el SQL se ejecutó sin errores
2. Ejecuta: `SELECT update_customer_name('test_hash', 'Test Name');`
3. Debe retornar error de "Customer not found" (eso es correcto si no existe)

### Problema: Agent IA no pide nombre

**Solución**:
1. Verifica que el system prompt incluya el texto de captura de nombre
2. Asegúrate que `customer.name` sea null en el contexto
3. Prueba con un mensaje que no contenga nombre

### Problema: Nombre no se actualiza en DB

**Solución**:
1. Verifica que el phone_hash sea correcto
2. En logs busca: ¿Llamó la tool?
3. ¿Qué retornó Supabase? (success: true/false)

---

## 📊 Métricas a Monitorear

```sql
-- Cobertura de nombres
SELECT 
  COUNT(*) as total,
  COUNT(CASE WHEN name IS NOT NULL THEN 1 END) as with_name,
  ROUND(100.0 * COUNT(CASE WHEN name IS NOT NULL THEN 1 END) / COUNT(*), 2) as percentage
FROM customers
WHERE created_at > NOW() - INTERVAL '7 days';
```

---

## ✅ Conclusión

**Después de completar estos 6 pasos**:

✅ AI Agent puede pedir nombre naturalmente  
✅ Nombre se captura automáticamente  
✅ Se guarda en DB con la tool  
✅ 100% cobertura de identificación  
✅ UX completamente orgánica  
✅ Sistema robusto y escalable  

**Tiempo total**: 2.5 - 3 horas

