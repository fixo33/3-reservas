# Guía Paso a Paso: wf_provider_reply_handler_v1
## Desde get_last_unanswered_notification hasta guardar en RAG

**Fecha:** 18 de octubre de 2025  
**Historia:** 1.16 - Flujo de Comunicación con Proveedores

---

## 📌 PUNTO DE PARTIDA

**Nodo anterior:** `get_last_unanswered_notification` (HTTP RPC)

**Output esperado:**
```json
[
  {
    "id": "3ca9e8d3-8149-408a-af2c-49f247c283d9",
    "provider_id": "01PROVIDER001",
    "ref_token": "MGWTODIA",
    "action": "consultation",
    "payload": {
      "question": "¿Se permiten mascotas?",
      "activity_name": "Casa Rural Ecológica",
      "customer_name": "Fabian Silva",
      "customer_phone": "593963307960"
    },
    "activity_id": "ACT_CENA_RURAL_01",
    "sent_at": "2025-10-18T23:21:58.098+00:00",
    "status": "sent",
    "conversation_state": "sent",
    "answered_at": null
  }
]
```

---

## 🔄 PASO 1: Obtener Últimos 2 Mensajes de Chatwoot

### Nodo: `get_last_messages` (HTTP Request)

**Tipo:** HTTP Request  
**Método:** GET  
**URL:** `{{ $env.CHATWOOT_URL }}/api/v1/accounts/{{ $env.CHATWOOT_ACCOUNT_ID }}/conversations/{{ $json.payload.conversation_id }}/messages?sort=created_at&limit=2`

**Headers:**
```json
{
  "Authorization": "Token {{ $env.CHATWOOT_API_TOKEN }}",
  "Content-Type": "application/json"
}
```

**Respuesta esperada:**
```json
{
  "data": [
    {
      "id": 208,
      "content": "Si está permitido, no hay cargos adicionales",
      "message_type": 0,
      "created_at": 1729357555,
      "sender": {
        "id": 3,
        "name": "Master",
        "type": "contact"
      }
    },
    {
      "id": 207,
      "content": "...mensaje anterior...",
      "message_type": 1,
      "created_at": 1729357516,
      "sender": {
        "id": 2,
        "name": "Fabian",
        "type": "user"
      }
    }
  ]
}
```

**Problema:** `conversation_id` NO viene en `get_last_unanswered_notification`

**Solución:** Usaremos `linked_client_message_id` o buscar por `ref_token`

---

## 🔄 PASO 2: Formato los Mensajes (Function Node)

### Nodo: `format_messages` (Code Node)

**Entrada:** El HTTP response del paso anterior  
**Salida:** Mensajes formateados

```javascript
// Extract and format messages from Chatwoot
const messages = $input.first().json.data || [];

// Map to consistent format
const lastMessages = messages.map(msg => ({
  id: msg.id,
  content: msg.content,
  created_at: new Date(msg.created_at * 1000).toISOString(),
  message_type: msg.message_type === 0 ? 'customer' : msg.message_type === 1 ? 'agent' : 'system',
  sender_name: msg.sender?.name || 'Unknown',
  inbox_id: msg.inbox_id
}));

// Get notification from previous node
const notification = $input.all()[1].json[0];

return {
  notification,
  last_messages: lastMessages,
  most_recent_message: lastMessages[0],
  provider_response: lastMessages[0]?.content || null
};
```

**Output:**
```json
{
  "notification": { /* del nodo anterior */ },
  "last_messages": [ /* array de mensajes formateados */ ],
  "most_recent_message": { /* mensaje más reciente */ },
  "provider_response": "Si está permitido, no hay cargos adicionales"
}
```

---

## 🔄 PASO 3: Validar Correspondencia (Function Node)

### Nodo: `validate_correspondence` (Code Node)

**Entrada:** Output del nodo anterior  
**Salida:** Validación si la respuesta corresponde a esta consulta

```javascript
const input = $input.first().json;
const notification = input.notification;
const mostRecentMsg = input.most_recent_message;
const providerResponse = input.provider_response;

// Validations
const isFromProvider = mostRecentMsg.message_type === 'customer';
const hasRefToken = providerResponse?.includes(notification.ref_token);
const isAfterSent = new Date(mostRecentMsg.created_at) > new Date(notification.sent_at);
const timeWithinWindow = (new Date(mostRecentMsg.created_at) - new Date(notification.sent_at)) / 1000 / 60 < 1440; // 24 horas

return {
  ...input,
  validation: {
    isFromProvider,
    hasRefToken,
    isAfterSent,
    timeWithinWindow,
    isValidReply: isFromProvider && isAfterSent && timeWithinWindow,
    warnings: [
      !isFromProvider ? "El mensaje no es del proveedor" : null,
      !hasRefToken ? `No contiene REF token esperado: ${notification.ref_token}` : null,
      !isAfterSent ? "El mensaje es anterior a sent_at" : null,
      !timeWithinWindow ? "El mensaje está fuera del rango de tiempo (>24h)" : null
    ].filter(Boolean)
  }
};
```

**Output:**
```json
{
  "notification": { /* ... */ },
  "last_messages": [ /* ... */ ],
  "provider_response": "Si está permitido, no hay cargos adicionales",
  "validation": {
    "isFromProvider": true,
    "hasRefToken": true,
    "isAfterSent": true,
    "timeWithinWindow": true,
    "isValidReply": true,
    "warnings": []
  }
}
```

---

## 🔄 PASO 4: AI Agent Validator

### Nodo: `ai_agent_validator` (@n8n/n8n-nodes-langchain.agent)

**Conexiones:**
- ✅ OpenAI Chat Model (para LLM)
- ✅ Simple Memory (sesión)

**System Prompt:**
```
Eres un analizador experto de respuestas de proveedores para un sistema de reservas de actividades de turismo rural para "Vamos Rural".

## Tu trabajo:

1. **VALIDAR CORRESPONDENCIA:** Verifica si esta respuesta responde a la consulta actual
2. **CLASIFICAR:** Identifica el tipo de respuesta (information, rejection, ambiguous, critical_change, incomplete)
3. **EXTRAER:** Limpia y estructura la información para guardar en base de datos
4. **EVALUAR CONFIANZA:** Asigna un score de confianza (0-1)

## Tipos de Respuesta:

- **information**: Respuesta directa y clara con información útil
  Ejemplo: "Sí está permitido, no hay cargos adicionales"
  
- **rejection**: El proveedor rechaza/niega
  Ejemplo: "No, completamente lleno para esas fechas"
  
- **ambiguous**: Respuesta vaga, condicional, incompleta
  Ejemplo: "Depende de... si son menos de 6 puede ser..."
  
- **critical_change**: Detecta cambio en precio, disponibilidad, política
  Ejemplo: "Ahora el precio es 200€ en temporada alta"
  
- **incomplete**: Proveedor pide más información
  Ejemplo: "Necesito conocer la fecha exacta"

## Output SIEMPRE en JSON válido:

```json
{
  "isValidReply": boolean,
  "responseType": "information|rejection|ambiguous|critical_change|incomplete",
  "confidence": number(0-1),
  "extractedAnswer": "string",
  "extractedPolicy": "string",
  "additionalInfo": "string",
  "warnings": ["string"],
  "metadata": {
    "activity_id": "string",
    "question": "string",
    "answer": "string",
    "source": "provider_response",
    "confidence_score": number(0-1),
    "expires_at": "ISO date string (6 months from now)",
    "is_active": boolean,
    "faq_type": "structured",
    "ref_token": "string"
  },
  "nextAction": "save_to_rag|manual_review|require_confirmation|notify_alternatives|ignore"
}
```

## CONTEXTO ACTUAL:

**Consulta Original:** {{ $json.notification.payload.question }}
**Actividad:** {{ $json.notification.payload.activity_name }}
**REF Token Esperado:** {{ $json.notification.ref_token }}
**Respuesta del Proveedor:** {{ $json.provider_response }}
**Validación Previa:** {{ JSON.stringify($json.validation) }}

## INSTRUCCIONES:

1. Analiza la respuesta del proveedor
2. Verifica que responde a la pregunta original
3. Clasifica el tipo de respuesta
4. Extrae la información clave
5. Calcula confianza
6. Retorna JSON estructurado

NO hagas preguntas, SOLO retorna el JSON.
```

**Input Expression:**
```
{
  "notification": $json.notification,
  "provider_response": $json.provider_response,
  "question": $json.notification.payload.question,
  "validation": $json.validation
}
```

**Output esperado:**
```json
{
  "isValidReply": true,
  "responseType": "information",
  "confidence": 0.95,
  "extractedAnswer": "Sí está permitido, no hay cargos adicionales",
  "extractedPolicy": "Se permiten mascotas sin restricción durante la actividad, sin cargos adicionales",
  "warnings": [],
  "metadata": {
    "activity_id": "ACT_CENA_RURAL_01",
    "question": "¿Se permiten mascotas?",
    "answer": "Sí está permitido, no hay cargos adicionales",
    "source": "provider_response",
    "confidence_score": 0.95,
    "expires_at": "2026-04-18T00:00:00Z",
    "is_active": true,
    "faq_type": "structured",
    "ref_token": "MGWTODIA"
  },
  "nextAction": "save_to_rag"
}
```

---

## 🔄 PASO 4.5: Parse Structured Output (IMPORTANTE)

### Nodo: `parse_ai_output` (Structured Output Parser)

**CRÍTICO:** El LLM devuelve JSON como **string**, no como objeto. Este nodo lo convierte a objeto.

**Tipo:** @n8n/n8n-nodes-langchain.outputParserStructured  
**Versión:** 1.3

**Configuración:**

```json
{
  "schemaType": "fromJson",
  "autoFix": true,
  "jsonSchemaExample": {
    "isValidReply": true,
    "responseType": "information",
    "confidence": 0.95,
    "extractedAnswer": "string",
    "extractedPolicy": "string",
    "additionalInfo": "string",
    "warnings": [],
    "metadata": {
      "activity_id": "string",
      "question": "string",
      "answer": "string",
      "source": "provider_response",
      "confidence_score": 0.95,
      "expires_at": "2026-04-19T00:00:00Z",
      "is_active": true,
      "faq_type": "structured",
      "ref_token": "string"
    },
    "nextAction": "save_to_rag"
  }
}
```

**Input:** Output del AI Agent (string JSON)  
**Output:** Objeto JSON parseado

```json
{
  "isValidReply": true,
  "responseType": "information",
  "confidence": 0.95,
  "extractedAnswer": "Sí está permitido, no hay cargos adicionales",
  "extractedPolicy": "Se permiten mascotas sin restricción durante la actividad, sin cargos adicionales",
  "additionalInfo": "",
  "warnings": [],
  "metadata": {
    "activity_id": "ACT_CASA_RURAL_ECOLOGICA_01",
    "question": "¿Se permiten mascotas?",
    "answer": "Sí está permitido, no hay cargos adicionales",
    "source": "provider_response",
    "confidence_score": 0.95,
    "expires_at": "2026-04-19T00:00:00Z",
    "is_active": true,
    "faq_type": "structured",
    "ref_token": "MGWTODIA"
  },
  "nextAction": "save_to_rag"
}
```

---

## 🔄 PASO 5: Decision Node

### Nodo: `process_ai_output` (Code Node)

**Entrada:** Output del AI Agent  
**Salida:** Decisión y metadata para el siguiente paso

```javascript
const aiOutput = $input.first().json;

if (!aiOutput.isValidReply) {
  return {
    action: "ignore",
    reason: "No es una respuesta válida",
    shouldContinue: false
  };
}

const decision = {
  action: aiOutput.nextAction,
  confidence: aiOutput.confidence,
  responseType: aiOutput.responseType,
  shouldContinue: true,
  metadata: aiOutput.metadata,
  extractedPolicy: aiOutput.extractedPolicy,
  warnings: aiOutput.warnings
};

switch (aiOutput.responseType) {
  case "information":
    decision.nextNode = "save_to_vector_store";
    break;
  
  case "ambiguous":
    decision.nextNode = "escalate_manual_review";
    decision.shouldContinue = false;
    break;
  
  case "critical_change":
    decision.nextNode = "require_provider_confirmation";
    decision.shouldContinue = false;
    break;
  
  case "rejection":
    decision.nextNode = "notify_client_alternatives";
    decision.shouldContinue = false;
    break;
  
  default:
    decision.nextNode = "unknown_type";
    decision.shouldContinue = false;
}

return decision;
```

**Output:**
```json
{
  "action": "save_to_rag",
  "confidence": 0.95,
  "responseType": "information",
  "shouldContinue": true,
  "nextNode": "save_to_vector_store",
  "metadata": { /* ... */ }
}
```

---

## 🔄 PASO 6: Guardar en RAG (Supabase Vector Store)

### Nodo: `save_to_vector_store` (Supabase Vector Store)

**Configuración:**
- **Mode:** Insert
- **Table name:** documents
- **Content field:** `{{ $json.extractedPolicy }}`
- **Metadata field:** 
```json
{
  "activity_id": "{{ $json.metadata.activity_id }}",
  "question": "{{ $json.metadata.question }}",
  "answer": "{{ $json.metadata.answer }}",
  "source": "{{ $json.metadata.source }}",
  "confidence_score": {{ $json.metadata.confidence_score }},
  "expires_at": "{{ $json.metadata.expires_at }}",
  "is_active": {{ $json.metadata.is_active }},
  "faq_type": "{{ $json.metadata.faq_type }}",
  "ref_token": "{{ $json.metadata.ref_token }}",
  "created_at": "{{ now.toISOString() }}"
}
```

**Output esperado:**
```json
{
  "id": "uuid-generado",
  "content": "Se permiten mascotas sin restricción durante la actividad, sin cargos adicionales",
  "metadata": { /* ... */ },
  "embedding": [0.123, -0.456, ...],
  "created_at": "2025-10-18T23:55:55Z"
}
```

---

## 🔄 PASO 7: Actualizar provider_notifications

### Nodo: `update_notification` (Supabase)

**Operación:** Update  
**Tabla:** provider_notifications  
**Filtro:**
```json
{
  "keyName": "ref_token",
  "condition": "eq",
  "keyValue": "{{ $json.metadata.ref_token }}"
}
```

**Campos a actualizar:**
```json
{
  "status": "answered",
  "answered_at": "{{ now.toISOString() }}",
  "conversation_state": "answered",
  "provider_response_raw": {{ raw_provider_message }},
  "provider_response_interpretation": {
    "response_type": "{{ $json.responseType }}",
    "confidence": {{ $json.confidence }},
    "extracted_answer": "{{ $json.extractedAnswer }}",
    "saved_to_rag": true,
    "rag_document_id": "{{ $json.id }}"
  },
  "retry_count": 0
}
```

---

## 🔄 PASO 8: Notificar al Cliente (Opcional)

### Nodo: `notify_client` (Evolution API)

**Método:** POST  
**Endpoint:** Send WhatsApp Message

**Mensaje:**
```
Gracias por tu paciencia. 

Hemos confirmado con la Casa Rural Ecológica la siguiente información:

{{ $json.extractedPolicy }}

¿Hay algo más que necesites saber?
```

---

## 📊 RESUMEN DEL FLUJO

| Paso | Nodo | Tipo | Input | Output |
|------|------|------|-------|--------|
| 1 | get_last_messages | HTTP | provider_id | messages array |
| 2 | format_messages | Code | HTTP response | formatted messages |
| 3 | validate_correspondence | Code | formatted | validation result |
| 4 | ai_agent_validator | Agent | validation | **JSON string** |
| **4.5** | **parse_ai_output** | **Structured Parser** | **JSON string** | **JSON object** ✅ |
| 5 | process_ai_output | Code | AI output | decision + metadata |
| 6 | save_to_vector_store | Vector | metadata | document saved |
| 7 | update_notification | Supabase | ref_token | status updated |
| 8 | notify_client | Evolution | document ID | message sent |

---

## ✅ CHECKLIST IMPLEMENTACIÓN

- [ ] Configurar credentials de Chatwoot (URL, API token, account ID)
- [ ] Crear nodo HTTP para `get_last_messages`
- [ ] Crear nodo Code para `format_messages`
- [ ] Crear nodo Code para `validate_correspondence`
- [ ] Crear nodo Agent para `ai_agent_validator` con OpenAI + Memory
- [ ] **🔴 Crear nodo Structured Output Parser para `parse_ai_output` (CRÍTICO)**
- [ ] Crear nodo Code para `process_ai_output`
- [ ] Configurar nodo Supabase Vector Store
- [ ] Crear nodo Supabase Update para `update_notification`
- [ ] Crear nodo Evolution para `notify_client` (opcional)
- [ ] Conectar todos los nodos en orden
- [ ] Testear con mockup

---

**Siguiente paso:** ¿Necesitas que cree el workflow JSON completo o quieres testear primero con un nodo individual?
