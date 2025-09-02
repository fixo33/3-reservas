# Workflow: wf_inbound_router_v1 - Diagrama de Flujo

## Flujo Principal con Supabase Directo

```mermaid
flowchart TD
    %% Inicio del workflow
    A[📱 WhatsApp Trigger<br/>- Recibe mensaje webhook<br/>- Valida firma Meta<br/>- Extrae payload] --> B{🔍 Validar Payload<br/>¿Es mensaje válido?}
    
    %% Validación inicial
    B -->|❌ Inválido| Z1[⚠️ Error Response<br/>- HTTP 400<br/>- Log error<br/>- Terminar]
    B -->|✅ Válido| C[🔧 Function: Normalize Phone<br/>- Extraer número WhatsApp<br/>- Normalizar a E.164<br/>- Generar SHA-256 hash<br/>- Crear correlation_id<br/>- Timestamp]
    
    %% Procesamiento principal
    C --> D["💾 Supabase: Upsert Customer<br/>ON CONFLICT phone_hash_sha256<br/>DO UPDATE SET updated_at = NOW()"]
    
    D --> E{🔍 Customer creado/actualizado?}
    E -->|❌ Error DB| Z2["⚠️ DB Error Handler<br/>- Log error details<br/>- Retry 2x<br/>- Return HTTP 500"]
    E -->|✅ Success| F["💬 Supabase: Find/Create Conversation<br/>SELECT * FROM conversations<br/>WHERE customer_id = dollar1 AND open = true<br/>LIMIT 1"]
    
    F --> G{🔍 ¿Conversación existente?}
    G -->|✅ Existe| H["📝 Supabase: Update Conversation<br/>UPDATE last_message_at = NOW()"]
    G -->|❌ No existe| I["📝 Supabase: Insert New Conversation<br/>INSERT conversation<br/>open = true, created_at = NOW()"]
    
    %% Convergencia después de conversación
    H --> J["🗃️ Supabase: Insert Webhook Event<br/>ON CONFLICT external_event_id<br/>DO NOTHING"]
    I --> J
    
    J --> K{🔍 ¿Evento duplicado?}
    K -->|✅ Duplicado| L[📊 Log: Duplicate Event<br/>- Log warning<br/>- Continue workflow<br/>- No error]
    K -->|❌ Nuevo| M[📊 Log: New Event<br/>- Log success<br/>- Continue]
    
    %% Convergencia de eventos
    L --> N[💬 Supabase: Insert Message<br/>- Generate ULID<br/>- role = 'user'<br/>- direction = 'inbound'<br/>- content from WhatsApp]
    M --> N
    
    N --> O{🔍 ¿Mensaje guardado?}
    O -->|❌ Error| Z3[⚠️ Message Error<br/>- Log critical error<br/>- Notify admin<br/>- Continue anyway]
    O -->|✅ Success| P[📊 Function: Update Metrics<br/>- Calculate processing_time<br/>- Log structured metrics< br/>- Update counters]
    
    %% Finalización
    P --> Q[✅ Function: Success Response<br/>- Prepare HTTP 200<br/>- Include correlation_id<br/>- Timestamp response]
    
    Q --> R[📤 WhatsApp Response<br/>- HTTP 200 OK<br/>- JSON response<br/>- End workflow]
    
    %% Rutas de error que terminan workflow
    Z1 --> END[🔚 Workflow End]
    Z2 --> END
    Z3 --> R
    R --> END
    
    %% Estilos
    classDef trigger fill:#e1f5fe
    classDef function fill:#f3e5f5
    classDef database fill:#e8f5e8
    classDef condition fill:#fff3e0
    classDef error fill:#ffebee
    classDef success fill:#e8f5e8
    
    class A trigger
    class C,P,Q function
    class D,F,H,I,J,N database
    class B,E,G,K,O condition
    class Z1,Z2,Z3 error
    class R success
```

## Configuración Detallada de Nodos

### 1. WhatsApp Trigger
```yaml
Nodo: WhatsApp Business Cloud Trigger
Configuración:
  - URL: Auto-generada por n8n
  - Verification Token: [configurar en Meta]
  - App Secret: [para validar firma]
  - Event Types: ["messages"]
  - Filters: Solo mensajes de texto
Error Handling: Continue on verification errors
```

### 2. Function: Normalize Phone
```javascript
// Validar estructura del webhook
if (!$json.entry?.[0]?.changes?.[0]?.value?.messages?.[0]) {
  return { error: 'Invalid webhook structure' };
}

const message = $json.entry[0].changes[0].value.messages[0];
const contact = $json.entry[0].changes[0].value.contacts?.[0];

// Normalización robusta
let phone = message.from;
const phoneE164 = phone.startsWith('+') ? phone : `+${phone}`;

// Validar formato E.164
const e164Regex = /^\+[1-9]\d{1,14}$/;
if (!e164Regex.test(phoneE164)) {
  return { error: 'Invalid phone format' };
}

// Hash determinista
const crypto = require('crypto');
const phoneHash = crypto.createHash('sha256').update(phoneE164).digest('hex');

// ULID para correlation
const { ulid } = require('ulid');
const correlationId = `req_${ulid()}`;

return {
  phone_e164: phoneE164,
  phone_hash_sha256: phoneHash,
  customer_name: contact?.profile?.name || null,
  message_content: message.text?.body || '',
  message_id: message.id,
  message_type: message.type,
  correlation_id: correlationId,
  timestamp: new Date().toISOString(),
  raw_webhook: $json
};
```

### 3. Supabase: Upsert Customer
```sql
INSERT INTO customers (id, phone_e164, phone_hash_sha256, name)
VALUES (
  generate_ulid(),
  '{{ $json.phone_e164 }}',
  '{{ $json.phone_hash_sha256 }}',
  '{{ $json.customer_name }}'
)
ON CONFLICT (phone_hash_sha256)
DO UPDATE SET
  name = COALESCE(EXCLUDED.name, customers.name),
  updated_at = NOW()
RETURNING *;
```

### 4. Supabase: Find/Create Conversation
```yaml
Operación: Custom Query
Query: |
  WITH existing_conv AS (
    SELECT * FROM conversations
    WHERE customer_id = '{{ $("Supabase Customer").json.id }}'
      AND open = true
    ORDER BY created_at DESC
    LIMIT 1
  ),
  new_conv AS (
    INSERT INTO conversations (id, customer_id, open, last_message_at)
    SELECT 
      generate_ulid(),
      '{{ $("Supabase Customer").json.id }}',
      true,
      NOW()
    WHERE NOT EXISTS (SELECT 1 FROM existing_conv)
    RETURNING *
  )
  SELECT * FROM existing_conv
  UNION ALL
  SELECT * FROM new_conv;
```

### 5. Supabase: Insert Webhook Event
```yaml
Operación: Insert
Tabla: webhook_events
Conflict Resolution: DO NOTHING
Datos:
  external_event_id: "{{ $json.message_id }}"
  source: "whatsapp"
  payload: "{{ JSON.stringify($json.raw_webhook) }}"
  processed: true
Error Handling: Continue on duplicate key
```

### 6. Supabase: Insert Message
```yaml
Operación: Insert
Tabla: messages
Datos:
  id: "{{ generate_ulid() }}"
  conversation_id: "{{ $("Conversation").json.id }}"
  role: "user"
  direction: "inbound"
  content: "{{ $json.message_content }}"
  raw_payload: "{{ JSON.stringify($json.raw_webhook) }}"
Error Handling: Retry 3x, log critical on final failure
```

### 7. Function: Metrics
```javascript
const startTime = new Date($json.timestamp);
const endTime = new Date();
const processingTime = endTime - startTime;

const metrics = {
  workflow_name: 'wf_inbound_router_v1',
  correlation_id: $json.correlation_id,
  customer_id: $("Supabase Customer").json.id,
  conversation_id: $("Conversation").json.id,
  message_id: $json.message_id,
  processing_time_ms: processingTime,
  status: 'success',
  timestamp: endTime.toISOString(),
  phone_hash: $json.phone_hash_sha256.substring(0, 8) // Primeros 8 chars para debug
};

// Log estructurado para monitoring
console.log('WORKFLOW_METRICS:', JSON.stringify(metrics));

// Enviar a sistema de métricas (futuro)
// await fetch('http://metrics-service/ingest', { ... });

return metrics;
```

## Casos Edge y Condicionales

### Condicionales Principales:
1. **Validación Payload**: ¿Estructura WhatsApp válida?
2. **Customer DB**: ¿Operación exitosa?
3. **Conversación**: ¿Existe conversación abierta?
4. **Evento Duplicado**: ¿Ya procesado este message_id?
5. **Message Guardado**: ¿Inserción exitosa?

### Escenarios de Error:
- **Webhook inválido** → HTTP 400 + terminar
- **Error DB crítico** → HTTP 500 + retry
- **Evento duplicado** → Log warning + continuar
- **Error no crítico** → Log + continuar workflow

### Performance Optimizations:
- **Upsert Customer**: Single query con ON CONFLICT
- **Conversation Reuse**: CTE para atomic find/create
- **Parallel Operations**: Webhook event + Message insert pueden ser paralelos
- **Early Returns**: Fallar rápido en validaciones

¿Te parece bien esta estructura? ¿Quieres que detalle algún condicional específico o caso edge?
