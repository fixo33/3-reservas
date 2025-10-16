# Guía de Refactorización: wf_provider_reply_handler_v1

## 📋 Objetivo
Transformar el workflow copiado de `wf_inbound_router_v1` en un manejador especializado de respuestas de proveedores según Historia 1.16.

---

## ❌ NODOS A ELIMINAR

### 1. **Clasificación de Intent y Slots** (No necesarios para proveedores)
- ❌ `21_Classify_Intent` - Los proveedores responden a solicitudes específicas, no necesitan clasificación
- ❌ `If` (nodo de decisión de confianza) - No aplica para flujo de proveedores
- ❌ `21b_LLM_Fallback` - No necesitamos fallback de clasificación
- ❌ `21c_MergeLLMResult` - No hay merge de resultados de clasificación
- ❌ `22_ExtractSlots` - Los proveedores no usan slots de reserva

### 2. **Manejo de Contexto de Conversación** (Simplificado para proveedores)
- ❌ `23a_PrepareContextUpdate` - Los proveedores no tienen contexto FSM complejo
- ❌ `23_UpdateConversationContext` - No necesitamos actualizar contexto conversacional
- ❌ `Simple Memory` - Los proveedores no necesitan memoria conversacional extendida

### 3. **Agente IA de Reservas** (Reemplazar por Intérprete de Respuestas)
- ❌ `24_AI_Agent_Reservas` - Este es para clientes, no para interpretar respuestas de proveedores
- ❌ `OpenAI Chat Model` - Será reemplazado por uno específico para interpretación
- ❌ `fsm_decision` (tool) - No aplica para proveedores
- ❌ `activity_database` (tool) - No necesitamos consultar actividades aquí

### 4. **Nodos de Media/Contenido No Usados**
- ❌ `22_Switch_MediaType` - Los proveedores solo envían texto (por ahora)
- ❌ `23_Get_Audio` - No procesamos audio de proveedores
- ❌ `24_Transcribe_Audio` - No procesamos audio de proveedores
- ❌ `25_Audio_Content` - No procesamos audio de proveedores
- ❌ `23_Get_Image` - No procesamos imágenes de proveedores (salvo comprobantes, pero eso va por otro flujo)
- ❌ `Analyze image` - No aplica
- ❌ `Parse & Normalize OpenAI` - No aplica
- ❌ `is_receipt` - Los recibos vienen de clientes, no de proveedores
- ❌ `upload_image` - No aplica
- ❌ `23_Get_Image1` - No aplica
- ❌ `25_Image_Content2` - No aplica
- ❌ `25_Image_Content_Invalid` - No aplica
- ❌ `25_Image_Content_Revision` - No aplica

### 5. **Nodos de Lógica de Reservas** (No aplica aquí)
- ❌ `create_pre_reservation` - No creamos reservas en este flujo
- ❌ `24a_GetPendingReservation` - No aplica
- ❌ `If - exist reservation` - No aplica
- ❌ `Create_PaymentProof` - No aplica
- ❌ `Function - GenTokens` - No generamos tokens de confirmación/rechazo aquí
- ❌ `InsertTokenConfirm` - No aplica
- ❌ `InsertTokenReject` - No aplica
- ❌ `Function - BuildLinks` - No aplica
- ❌ `Enviar texto` (si existe) - No aplica

### 6. **Nodos de Delegación Humana** (Opcional - Revisar)
- ⚠️ `delegacion_humano` - **MANTENER PERO RENOMBRAR** a `delegacion_humano_provider` (para casos ambiguos)
- ⚠️ `validated` (switch) - **MANTENER PERO ADAPTAR** para validar si la respuesta del proveedor requiere revisión humana

### 7. **Nodos de Vector Store** (No necesarios)
- ❌ `Supabase Vector Store` - No necesitamos búsqueda semántica de actividades
- ❌ `Embeddings OpenAI` - No aplica

### 8. **Nodos de Clientes** (No aplica)
- ❌ `30_UpsertCustomer` - Los proveedores ya existen, no los creamos aquí
- ❌ `Unified` - Nodo de unificación de contenido, no necesario

---

## ✅ NODOS A MANTENER (Adaptados)

### 1. **Trigger y Normalización** ✅
- ✅ `10_WhatsApp_Trigger` - **MANTENER** (entrada del webhook)
- ✅ `20_normalize_phone` - **ADAPTAR** para extraer teléfono del proveedor

### 2. **Búsqueda de Proveedor** ✅
- ✅ `GetProiderByPhone` (typo: debería ser `GetProviderByPhone`) - **MANTENER Y MEJORAR**
  - Actualmente solo consulta, necesitamos validar que existe

### 3. **Persistencia** ✅
- ✅ `50_Persist_Webhook_Event` - **MANTENER** (trazabilidad)
- ✅ `60_PersistMessage` - **ADAPTAR** para guardar mensaje del proveedor
- ✅ `40_FindOrCreateConversation` - **ADAPTAR** para conversación con proveedor

### 4. **Envío de Mensajes** ✅
- ✅ `26_SendWhatsAppMessage` - **MANTENER** para responder al proveedor o notificar al cliente
- ✅ `25_Text_Content` - **MANTENER** si lo usamos para formatear respuestas

### 5. **Métricas** ✅
- ✅ `70_Update_Metrics` - **ADAPTAR** para métricas de workflow de proveedores

---

## ➕ NODOS NUEVOS A AGREGAR

### 1. **Extracción de REF Token** ⭐ (Tarea 4 - Subtarea 2)
```
Nombre: 30_extract_ref_token
Tipo: Function (Code)
Posición: Después de 20_normalize_phone
Propósito: Extraer el REF token del contenido del mensaje del proveedor

Código sugerido:
/**
 * Extract REF token from provider message
 * Pattern: REF:XXXXXXXX (8 alphanumeric chars)
 */

const messageContent = $json.messageContent || '';
const refTokenPattern = /REF:([A-Z0-9]{6,8})/i;
const match = messageContent.match(refTokenPattern);

return {
  ...$json,
  ref_token: match ? match[1].toUpperCase() : null,
  has_ref_token: !!match,
  extraction_method: match ? 'regex_match' : 'not_found',
  timestamp: new Date().toISOString()
};
```

### 2. **Búsqueda de Notificación por REF Token** ⭐ (Tarea 4 - Subtarea 3)
```
Nombre: 31_lookup_notification_by_ref
Tipo: Supabase (GET)
Posición: Después de 30_extract_ref_token
Configuración:
  - Table: provider_notifications
  - Operation: Get
  - Filters:
    - ref_token = {{ $json.ref_token }}
    - status IN ('pending', 'sent', 'awaiting_confirmation')
```

### 3. **Switch: REF Token Found?** ⭐ (Tarea 4 - Subtarea 3)
```
Nombre: 32_switch_ref_token_found
Tipo: Switch
Posición: Después de 31_lookup_notification_by_ref
Salidas:
  - Output 1: "REF Token Found" (cuando $json.ref_token existe y hay resultado)
  - Output 2: "No REF Token - Apply Heuristics" (cuando no hay token)
  - Output 3: "REF Token Invalid" (token existe pero no hay registro)
```

### 4. **Búsqueda Heurística (Fallback)** ⭐ (Tarea 4 - Subtarea 3 - CA: 6)
```
Nombre: 33_heuristic_notification_lookup
Tipo: Supabase (GET)
Posición: Rama "No REF Token" del switch
Configuración:
  - Table: provider_notifications
  - Operation: Get
  - Filters:
    - provider_phone = {{ $('20_normalize_phone').json.phoneE164 }}
    - status IN ('pending', 'sent', 'awaiting_confirmation')
  - Order by: created_at DESC
  - Limit: 5 (últimas 5 notificaciones pendientes)
```

### 5. **AI Agent: Heuristic Matcher** ⭐ (CA: 6 - Opcional avanzado)
```
Nombre: 34_ai_heuristic_matcher
Tipo: AI Agent (LangChain)
Posición: Después de 33_heuristic_notification_lookup
Propósito: Usar IA para encontrar la notificación más probable

System Prompt:
"Eres un asistente que correlaciona respuestas de proveedores con solicitudes previas.
Recibirás:
- El mensaje actual del proveedor
- Una lista de las últimas solicitudes pendientes a ese proveedor

Tu tarea:
1. Analizar el contenido del mensaje
2. Compararlo con el contexto de cada solicitud pendiente
3. Devolver JSON:
{
  \"matched_notification_id\": \"uuid o null\",
  \"confidence\": 0.0-1.0,
  \"reasoning\": \"explicación\"
}"
```

### 6. **AI Agent: Provider Response Interpreter** ⭐⭐ (Tarea 5 - CA: 7)
```
Nombre: 40_interpret_provider_response
Tipo: AI Agent (LangChain)
Posición: Después de encontrar la notificación (ambas ramas del switch)
Propósito: Interpretar la intención de la respuesta del proveedor

System Prompt (según Notas de Desarrollo):
"Eres un asistente que interpreta respuestas de proveedores. 
Recibirás el mensaje del proveedor y el contexto de la solicitud original. 

Debes devolver un objeto JSON con:
- intent: 'confirm' | 'reject' | 'modify' | 'question' | 'ambiguous'
- proposed_db_update: {...} (cambios a aplicar en BD)
- client_message_draft: string (borrador de mensaje para el cliente)
- confidence: 0.0-1.0
- needs_ok_confirmation: boolean (true si es acción crítica)"

Input:
{
  "provider_message": "{{ $('20_normalize_phone').json.messageContent }}",
  "original_request": {{ JSON.stringify($('31_lookup_notification_by_ref').json) }},
  "action": "{{ $('31_lookup_notification_by_ref').json.action }}",
  "payload": {{ JSON.stringify($('31_lookup_notification_by_ref').json.payload) }}
}
```

### 7. **Switch: Intent Router** ⭐ (Tarea 5 - Subtarea 3)
```
Nombre: 41_switch_intent
Tipo: Switch
Posición: Después de 40_interpret_provider_response
Salidas:
  - "Confirm" → Aplicar cambios
  - "Reject" → Notificar rechazo al cliente
  - "Modify" → Verificar si es crítico
  - "Question" → Requiere intervención humana
  - "Ambiguous" → Delegación humana
```

### 8. **Check: Needs OK Confirmation?** ⭐ (Tarea 5 - Subtarea 4 - CA: 8)
```
Nombre: 42_check_needs_confirmation
Tipo: IF
Posición: En rama "Modify" del switch anterior
Condición:
  - {{ $json.needs_ok_confirmation }} === true
  - O {{ $('31_lookup_notification_by_ref').json.action }} IN ('price_change', 'availability_change')

Salidas:
  - True → Enviar solicitud de confirmación "OK"
  - False → Proceder con cambios
```

### 9. **Enviar Solicitud de Confirmación OK** ⭐ (CA: 8)
```
Nombre: 43_send_ok_confirmation_request
Tipo: Evolution API (Send Message)
Posición: Rama "True" de 42_check_needs_confirmation
Configuración:
  - Instance: Agente_Whatsapp
  - Phone: {{ $('20_normalize_phone').json.phoneE164 }}
  - Message: "Para confirmar el cambio de {{ $json.proposed_db_update }}, responde OK. REF:{{ $json.ref_token }}"
```

### 10. **Update: Provider Notification Status** ⭐ (CA: 10)
```
Nombre: 44_update_notification_status
Tipo: Supabase (UPDATE)
Posición: Después de interpretación exitosa
Configuración:
  - Table: provider_notifications
  - Operation: Update
  - Filters: id = {{ $('31_lookup_notification_by_ref').json.id }}
  - Fields:
    - provider_response_raw: {{ JSON.stringify($('20_normalize_phone').json) }}
    - provider_response_interpretation: {{ JSON.stringify($('40_interpret_provider_response').json) }}
    - status: "{{ $('40_interpret_provider_response').json.intent }}" (confirm/reject/awaiting_confirmation)
    - updated_at: {{ new Date().toISOString() }}
```

### 11. **Apply DB Changes** ⭐ (Tarea 6 - Subtarea 1 - CA: 9)
```
Nombre: 50_apply_db_changes
Tipo: Function → Supabase (UPDATE)
Posición: Rama "Confirm" del intent router

Lógica:
1. Extraer proposed_db_update del AI Agent
2. Aplicar cambios en la tabla correspondiente (reservations, activities, etc.)
3. Registrar en audit log
```

### 12. **Notify Client** ⭐ (Tarea 6 - Subtarea 2 - CA: 9)
```
Nombre: 51_notify_client
Tipo: Execute Workflow Trigger
Posición: Después de 50_apply_db_changes
Configuración:
  - Workflow: wf_notify_client_whatsapp_v1 (o similar)
  - Inputs:
    - customer_id: {{ $('31_lookup_notification_by_ref').json.linked_client_message_id }}
    - message: {{ $('40_interpret_provider_response').json.client_message_draft }}
```

### 13. **Update Final Status** ⭐ (Tarea 6 - Subtarea 3 - CA: 10)
```
Nombre: 52_update_final_status
Tipo: Supabase (UPDATE)
Posición: Final del flujo exitoso
Configuración:
  - Table: provider_notifications
  - Filters: id = {{ $('31_lookup_notification_by_ref').json.id }}
  - Fields:
    - status: "confirmed" | "rejected"
    - updated_at: NOW()
```

---

## 🔄 DIAGRAMA DE FLUJO SIMPLIFICADO

```
10_WhatsApp_Trigger (mensaje entrante de proveedor)
    ↓
20_normalize_phone (extraer teléfono + contenido)
    ↓
GetProviderByPhone (validar que es un proveedor conocido)
    ↓
30_extract_ref_token (buscar REF:XXXXXXXX en el mensaje)
    ↓
32_switch_ref_token_found
    ├─ [REF Found] → 31_lookup_notification_by_ref
    ├─ [No REF] → 33_heuristic_notification_lookup → 34_ai_heuristic_matcher
    └─ [Invalid REF] → delegacion_humano_provider
    ↓
40_interpret_provider_response (AI Agent interpreta intent)
    ↓
44_update_notification_status (registrar respuesta)
    ↓
41_switch_intent
    ├─ [Confirm] → 50_apply_db_changes → 51_notify_client → 52_update_final_status
    ├─ [Reject] → 51_notify_client → 52_update_final_status
    ├─ [Modify] → 42_check_needs_confirmation
    │               ├─ [Needs OK] → 43_send_ok_confirmation_request
    │               └─ [No needs OK] → 50_apply_db_changes → 51_notify_client
    ├─ [Question] → delegacion_humano_provider
    └─ [Ambiguous] → delegacion_humano_provider
    ↓
70_Update_Metrics (métricas finales)
```

---

## 📝 ESTRATEGIA DE IMPLEMENTACIÓN INCREMENTAL POR ESCENARIOS

### 🎯 ORDEN RECOMENDADO

1. **Escenario 1** - Info específica → RAG (`documents` table) ⭐ CRÍTICO BASE
2. **Escenario 8** - Rechazo simple → Notificación cliente ⭐ MÁS SIMPLE
3. **Escenario 7** - Pregunta proveedor → Consulta BD ⭐ BIDIRECCIONAL
4. **Escenario 2** - Disponibilidad → Sin persistencia RAG
5. **Escenario 3** - Notificación reserva → Solo envío
6. **Escenario 4** - Cambio precio → Confirmación OK + BD ⭐ CRÍTICO
7. **Escenario 5** - Cambio capacidad → Confirmación OK + BD ⭐ CRÍTICO
8. **Escenario 6** - Ambiguos → Delegación humana

**Justificación:** Empezamos por el caso más común (info específica) que establece la base de RAG, luego los simples (rechazo, notificaciones), después los que requieren confirmación crítica.

---

## � GESTIÓN DE MÚLTIPLES MENSAJES Y CORRELACIÓN

### **Problemática: ¿Cómo saber a qué mensaje responde el proveedor?**

#### **Sistema de Correlación por REF Token + Estado de Conversación**

**Estrategia implementada:**
1. **REF Token obligatorio** en todas las notificaciones enviadas
2. **Estado de conversación** (`conversation_state`) en `provider_notifications`
3. **Envío secuencial**: Solo 1 notificación a la vez en estado `sent`
4. **Fallback inteligente**: Si no hay REF pero solo 1 pendiente → inferir
5. **Aclaración automática**: Si 2+ pendientes sin REF → pedir aclaración

#### **Migración SQL Requerida:**
```sql
-- Añadir columnas de estado conversacional
ALTER TABLE provider_notifications 
ADD COLUMN conversation_state TEXT DEFAULT 'pending' 
  CHECK (conversation_state IN ('pending', 'sent', 'awaiting_confirmation', 
                                 'answered', 'confirmed', 'timed_out', 'cancelled')),
ADD COLUMN sent_at TIMESTAMPTZ,
ADD COLUMN answered_at TIMESTAMPTZ,
ADD COLUMN retry_count INTEGER DEFAULT 0,
ADD COLUMN priority INTEGER DEFAULT 0;

-- Índice para búsquedas eficientes
CREATE INDEX idx_provider_notifications_state 
ON provider_notifications(provider_id, conversation_state, sent_at);
```

#### **Modificaciones en `wf_notify_provider_whatsapp_v1`:**

**Nuevo Nodo: `check_pending_before_send`** (después de `get_provider`)
```javascript
const providerId = $('get_provider').item.json.id;
const supabaseUrl = 'https://supabase.devaw.xyz';
const supabaseKey = '<anon-key>';

// Buscar notificaciones en estado 'sent' (esperando respuesta)
const response = await fetch(
  `${supabaseUrl}/rest/v1/provider_notifications?provider_id=eq.${providerId}&conversation_state=eq.sent&select=*`,
  { headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` } }
);

const pendingNotifications = await response.json();

if (pendingNotifications.length > 0) {
  // HAY NOTIFICACIÓN ESPERANDO RESPUESTA
  return {
    should_send: false,
    action: 'enqueue',
    reason: 'waiting_for_provider_response',
    blocking_notification: pendingNotifications[0],
    message: `Esperando respuesta a REF:${pendingNotifications[0].ref_token}`
  };
}

// OK para enviar
return {
  should_send: true,
  pending_count: 0
};
```

**Nuevo Switch después:** `should_send?`
- **TRUE** → Continuar flujo normal
- **FALSE** → Nodo `enqueue_notification` (guardar con priority incrementado)

**Modificar `update_notification_sent`:**
```javascript
// ANTES: solo guardaba message_id
// AHORA: también actualizar conversation_state
{
  "message_id": "={{ $json.message.key.id }}",
  "sent_at": "={{ new Date().toISOString() }}",
  "conversation_state": "sent", // ← NUEVO
  "status": "sent"
}
```

#### **Modificaciones en `wf_provider_reply_handler_v1`:**

**Mejorar `30_extract_ref_token` con fallback:**
```javascript
const messageContent = $json.messageContent || '';
const refTokenPattern = /REF:([A-Z0-9]{6,8})/i;
const match = messageContent.match(refTokenPattern);

let refToken = null;
let hasRefToken = false;
let extractionMethod = 'none';

if (match) {
  // CASO 1: REF explícito en el mensaje
  refToken = match[1];
  hasRefToken = true;
  extractionMethod = 'explicit';
  
} else {
  // CASO 2: No hay REF - Buscar pendientes
  const providerId = $('GetProviderByPhone').item.json.id;
  
  const response = await fetch(
    `https://supabase.devaw.xyz/rest/v1/provider_notifications?provider_id=eq.${providerId}&conversation_state=eq.sent&order=sent_at.desc&limit=5`,
    { headers: { 'apikey': '<anon-key>' } }
  );
  
  const pendingNotifs = await response.json();
  
  if (pendingNotifs.length === 1) {
    // SOLO 1 PENDIENTE - Inferir que es esa
    refToken = pendingNotifs[0].ref_token;
    hasRefToken = true;
    extractionMethod = 'inferred_single_pending';
    
    console.log('⚠️ No REF explícito, inferido:', refToken);
    
  } else if (pendingNotifs.length > 1) {
    // MÚLTIPLES PENDIENTES - Ambiguo
    extractionMethod = 'ambiguous_multiple_pending';
    
    console.log('❌ Ambiguo:', pendingNotifs.length, 'pendientes');
    
    return {
      ...$json,
      ref_token: null,
      has_ref_token: false,
      extraction_method: extractionMethod,
      requires_clarification: true,
      pending_notifications: pendingNotifs
    };
  }
}

return {
  ...$json,
  ref_token: refToken,
  has_ref_token: hasRefToken,
  extraction_method: extractionMethod,
  requires_clarification: false
};
```

**Nuevo Switch después de `30_extract_ref_token`: `requires_clarification?`**
- **TRUE** → Rama `send_clarification_request`
- **FALSE** → Continuar a `31_lookup_notification_by_ref`

**Nuevo Nodo: `send_clarification_request`**
```javascript
const pendingNotifs = $json.pending_notifications || [];
const providerPhone = $('20_normalize_phone').item.json.phoneE164;

// Generar mensaje de aclaración
const clarificationText = `
⚠️ No pude identificar a qué consulta respondes.

Tienes ${pendingNotifs.length} consultas pendientes:

${pendingNotifs.map((n, i) => 
  `${i+1}. ${n.payload.question || n.action} - *REF:${n.ref_token}*`
).join('\n')}

Por favor incluye el código REF en tu respuesta.

Ejemplo:
"Sí, disponible REF:${pendingNotifs[0].ref_token}"
`.trim();

// Enviar por Evolution API
return {
  phone: providerPhone,
  message: clarificationText,
  action: 'clarification_requested'
};
```

#### **Workflow de Timeout (Opcional - FASE 5)**

**Nuevo workflow: `wf_provider_notification_timeout_checker`**

**Trigger:** Schedule (cada 30 minutos)

**Nodo 1:** `get_timed_out_notifications`
```sql
SELECT * FROM provider_notifications
WHERE conversation_state = 'sent'
AND sent_at < NOW() - INTERVAL '4 hours'
AND retry_count < 2
ORDER BY priority DESC, sent_at ASC
LIMIT 10;
```

**Nodo 2:** Loop sobre cada notificación
- Incrementar `retry_count`
- Reenviar con recordatorio: "⏰ Recordatorio: Esperamos tu respuesta sobre [X]. REF:{token}"
- Si `retry_count >= 2` → `conversation_state = 'timed_out'` + delegación humana

---

## �📦 FASE 0: PREPARACIÓN Y LIMPIEZA INICIAL (20-30 min)

**Objetivo:** Tener un workflow limpio base para trabajar incrementalmente

### Paso 0.1: Backup y limpieza
```bash
# 1. Hacer backup del workflow
cp orchestrator/workflows/wf_provider_reply_handler_v1.json \
   orchestrator/workflows/wf_provider_reply_handler_v1.backup.json

# 2. Abrir workflow en n8n
```

### Paso 0.2: Eliminar nodos NO necesarios
**Eliminar todos los nodos de la lista "NODOS A ELIMINAR"** (ver sección superior)

### Paso 0.3: Renombrar y adaptar nodos base
- ✅ Renombrar `GetProiderByPhone` → `GetProviderByPhone`
- ✅ Adaptar `20_normalize_phone` (comentarios + lógica para proveedores)
- ✅ Adaptar `60_PersistMessage` (role: "provider", direction: "inbound_provider")
- ✅ Adaptar `70_Update_Metrics` (workflow_name: 'wf_provider_reply_handler_v1')

### Paso 0.4: Agregar nodos CORE (usados por todos los escenarios)
```
30_extract_ref_token (Function)
    ↓
31_lookup_notification_by_ref (Supabase GET)
    ↓
32_switch_ref_token_found (Switch)
    ├─ Output 1: REF Found
    ├─ Output 2: No REF (heuristic)
    └─ Output 3: Invalid REF
```

**Código `30_extract_ref_token`:**
```javascript
const messageContent = $json.messageContent || '';
const refTokenPattern = /REF:([A-Z0-9]{6,8})/i;
const match = messageContent.match(refTokenPattern);

return {
  ...$json,
  ref_token: match ? match[1].toUpperCase() : null,
  has_ref_token: !!match,
  extraction_method: match ? 'regex_match' : 'not_found',
  timestamp: new Date().toISOString()
};
```

**Configuración `31_lookup_notification_by_ref`:**
- Table: `provider_notifications`
- Operation: Get
- Filters: `ref_token = {{ $json.ref_token }}`
- Additional conditions: `status IN ('pending', 'sent', 'awaiting_confirmation')`

### Paso 0.5: Testing básico
- ✅ Ejecutar con mensaje de prueba que incluya REF token
- ✅ Verificar que extrae REF correctamente
- ✅ Verificar que busca en `provider_notifications`

**Criterio de éxito Fase 0:**
- ✅ Workflow ejecuta sin errores hasta el switch de REF token
- ✅ Extracción de REF funciona correctamente
- ✅ Lookup en BD devuelve notificación (si existe)

---

## 📦 FASE 1: ESCENARIO 1 - INFORMACIÓN ESPECÍFICA → RAG (60-90 min)

**Objetivo:** Implementar respuesta de proveedor sobre info específica (ej: mascotas, neopreno) que se guarda en `documents` table para RAG

### Paso 1.1: Agregar AI Agent Intérprete
```
Nodo: 40_interpret_provider_response_E1 (AI Agent)
Posición: Después de 31_lookup_notification_by_ref (rama REF Found)
```

**System Prompt Específico Escenario 1:**
```
Eres un asistente que interpreta respuestas de proveedores sobre información específica de actividades.

Contexto:
- Pregunta original: {{ $('31_lookup_notification_by_ref').json.payload.question }}
- Actividad: {{ $('31_lookup_notification_by_ref').json.payload.activity_name }}

Mensaje del proveedor: {{ $('20_normalize_phone').json.messageContent }}

Debes devolver JSON:
{
  "intent": "info_response",
  "answer_clean": "respuesta procesada y limpia",
  "should_save_to_rag": true,
  "confidence": 0.0-1.0,
  "needs_clarification": false
}

REGLAS:
- Si respuesta es clara → should_save_to_rag: true
- Si respuesta es ambigua → needs_clarification: true
- Limpia el texto: elimina saludos, refs, info redundante
```

### Paso 1.2: Agregar Switch de Clarificación
```
Nodo: 41_switch_needs_clarification_E1 (Switch)
Salidas:
  - "Clear Answer" → Guardar en RAG
  - "Needs Clarification" → Delegación humana
```

### Paso 1.3: Agregar inserción en `documents` (RAG)
```
Nodo: 50_save_to_rag_E1 (Function + Supabase)
Posición: Rama "Clear Answer"
```

**Código Function:**
```javascript
const notification = $('31_lookup_notification_by_ref').json;
const interpretation = $('40_interpret_provider_response_E1').json;

// Generar embedding para la pregunta (se hace después con OpenAI)
return {
  activity_id: notification.payload.activity_id,
  question: notification.payload.question,
  answer: interpretation.answer_clean,
  source: 'provider_response',
  confidence_score: interpretation.confidence,
  expires_at: new Date(Date.now() + 6 * 30 * 24 * 60 * 60 * 1000).toISOString(), // 6 meses
  is_active: true,
  faq_type: 'structured',
  notification_id: notification.id
};
```

**Siguiente nodo:** Embeddings OpenAI (generar vector)
```
Nodo: 51_generate_embedding_E1 (OpenAI Embeddings)
Input: {{ $json.question + ' ' + $json.answer }}
Output: embedding vector (1536 dims)
```

**Siguiente nodo:** Insert en Supabase
```
Nodo: 52_insert_documents_E1 (Supabase INSERT)
Table: documents
Fields:
  - content: "{{ $json.question }} {{ $json.answer }}"
  - embedding: {{ $('51_generate_embedding_E1').json.data[0].embedding }}
  - metadata: {
      "activity_id": "{{ $json.activity_id }}",
      "question": "{{ $json.question }}",
      "answer": "{{ $json.answer }}",
      "source": "provider_response",
      "confidence_score": {{ $json.confidence_score }},
      "expires_at": "{{ $json.expires_at }}",
      "is_active": true,
      "faq_type": "structured"
    }
```

### Paso 1.4: Actualizar estado de notificación
```
Nodo: 53_update_notification_status_E1 (Supabase UPDATE)
Table: provider_notifications
Filter: id = {{ $('31_lookup_notification_by_ref').json.id }}
Fields:
  - status: 'confirmed'
  - provider_response_raw: {{ JSON.stringify($('20_normalize_phone').json) }}
  - provider_response_interpretation: {{ JSON.stringify($('40_interpret_provider_response_E1').json) }}
  - updated_at: NOW()
```

### Paso 1.5: Notificar al cliente
```
Nodo: 54_notify_client_E1 (Evolution API Send Message)
Phone: {{ obtener phone del cliente desde notification.linked_client_message_id }}
Message: "{{ $('40_interpret_provider_response_E1').json.answer_clean }}"
```

### Paso 1.6: Testing Escenario 1
**Casos de prueba:**
1. Proveedor responde "Sí, se permiten mascotas pequeñas con cargo de 10€/día"
2. Proveedor responde "No incluye neopreno, debe traer el suyo"
3. Proveedor responde ambiguamente "Depende del día..."

**Verificaciones:**
- ✅ Se guarda en tabla `documents` con metadata correcta
- ✅ Se genera embedding vectorial
- ✅ Se actualiza `provider_notifications.status = 'confirmed'`
- ✅ Se notifica al cliente con respuesta limpia
- ✅ Respuestas ambiguas van a delegación humana

**Criterio de éxito Fase 1:**
- ✅ Escenario 1 completo y funcional
- ✅ RAG operativo con tabla `documents`
- ✅ Cliente recibe respuesta procesada

---

## 📦 FASE 2: ESCENARIO 8 - RECHAZO SIMPLE (30-45 min)

**Objetivo:** Implementar manejo de rechazos (ej: "No hay disponibilidad", "No hacemos eso")

### Paso 2.1: Extender AI Agent Intérprete
**Modificar `40_interpret_provider_response_E1` → `40_interpret_provider_response`**

Agregar al System Prompt:
```
Si el proveedor RECHAZA la solicitud:
{
  "intent": "reject",
  "rejection_reason": "explicación del rechazo",
  "suggest_alternatives": true/false
}
```

### Paso 2.2: Agregar rama en Switch de Intent
**Modificar `41_switch_needs_clarification_E1` → `41_switch_intent`**

Agregar salida:
- "Reject" → Notificar cliente con mensaje de rechazo

### Paso 2.3: Nodo de notificación de rechazo
```
Nodo: 55_notify_client_rejection_E8 (Function + Evolution API)
```

**Código Function:**
```javascript
const interpretation = $('40_interpret_provider_response').json;
const notification = $('31_lookup_notification_by_ref').json;

const message = `Lo siento, ${notification.payload.activity_name} no está disponible. ${interpretation.rejection_reason}`;

return {
  phone: notification.linked_client_phone,
  message: message,
  suggest_alternatives: interpretation.suggest_alternatives
};
```

### Paso 2.4: Testing Escenario 8
**Casos de prueba:**
1. "No, completamente lleno ese día"
2. "No hacemos actividades para menores de 12 años"

**Criterio de éxito Fase 2:**
- ✅ Rechazos se detectan correctamente
- ✅ Cliente recibe mensaje de rechazo claro
- ✅ Se actualiza status a 'rejected'

---

## 📦 FASE 3: ESCENARIO 7 - PREGUNTA DEL PROVEEDOR (45-60 min)

**Objetivo:** Proveedor inicia conversación preguntando algo al sistema

### Paso 3.1: Modificar lookup heurístico
**Agregar nodo para detectar si es pregunta del proveedor:**
```
Nodo: 35_detect_provider_query (Function)
Posición: En rama "No REF Token"
```

**Código:**
```javascript
const message = $('20_normalize_phone').json.messageContent.toLowerCase();
const queryPatterns = [
  /cuántas reservas/,
  /tengo pendiente/,
  /pagos/,
  /disponibilidad/,
  /estado de/
];

const isQuery = queryPatterns.some(pattern => pattern.test(message));

return {
  ...$json,
  is_provider_query: isQuery,
  query_type: isQuery ? 'reservations_status' : null
};
```

### Paso 3.2: AI Agent para responder queries
```
Nodo: 60_answer_provider_query_E7 (AI Agent con tools)
Tools:
  - get_provider_reservations (Supabase query)
  - get_pending_payments (Supabase query)
```

### Paso 3.3: Testing Escenario 7
**Casos de prueba:**
1. "¿Cuántas reservas tengo confirmadas para diciembre?"
2. "¿Hay pagos pendientes de verificar?"

**Criterio de éxito Fase 3:**
- ✅ Proveedor recibe respuesta con datos del sistema
- ✅ Se registra en `provider_notifications` como 'provider_query'

---

## 📦 FASE 4: ESCENARIO 4 - CAMBIO DE PRECIO (CRÍTICO) (60-90 min)

**Objetivo:** Implementar confirmación explícita OK para cambios de precio

### Paso 4.1: Detectar cambio de precio en AI Agent
**Extender prompt de `40_interpret_provider_response`:**
```
Si el proveedor menciona un CAMBIO DE PRECIO:
{
  "intent": "price_change",
  "old_price": 80,
  "new_price": 120,
  "reason": "temporada navidad",
  "needs_ok_confirmation": true,
  "proposed_db_update": {
    "table": "activities",
    "field": "base_price_cents",
    "value": 12000
  }
}
```

### Paso 4.2: Agregar verificación de confirmación
```
Nodo: 42_check_needs_confirmation (IF)
Condición: {{ $json.needs_ok_confirmation === true }}
```

### Paso 4.3: Solicitar confirmación OK
```
Nodo: 43_send_ok_confirmation_request (Evolution API)
Message: "Para confirmar el cambio de precio de {{ $json.old_price }}€ a {{ $json.new_price }}€, responde OK. REF:{{ $json.ref_token }}"
```

### Paso 4.4: Esperar respuesta OK
**NOTA:** Esto requiere que el proveedor responda de nuevo, el workflow se ejecutará otra vez

En la nueva ejecución:
- Detectar "OK" en el mensaje
- Verificar `provider_notifications.status = 'awaiting_confirmation'`
- Aplicar cambio en BD

### Paso 4.5: Aplicar cambio en BD
```
Nodo: 70_apply_price_change_E4 (Function + Supabase UPDATE)
```

**Código:**
```javascript
const interpretation = $('40_interpret_provider_response').json;
const update = interpretation.proposed_db_update;

return {
  table: update.table,
  activity_id: $('31_lookup_notification_by_ref').json.payload.activity_id,
  field: update.field,
  new_value: update.value,
  old_value: $('31_lookup_notification_by_ref').json.payload.current_price_cents
};
```

### Paso 4.6: Registrar en audit_log
```
Nodo: 71_audit_log_E4 (Supabase INSERT)
Table: audit_log
Fields:
  - table_name: 'activities'
  - record_id: {{ $json.activity_id }}
  - action: 'price_change'
  - old_value: {{ $json.old_value }}
  - new_value: {{ $json.new_value }}
  - changed_by: 'provider_notification_system'
  - reason: {{ $('40_interpret_provider_response').json.reason }}
```

### Paso 4.7: Testing Escenario 4
**Casos de prueba:**
1. Proveedor dice "Precio navidad es 120€" → Sistema pide OK
2. Proveedor responde "OK" → Sistema aplica cambio + audit log
3. Verificar que cliente recibe notificación de confirmación

**Criterio de éxito Fase 4:**
- ✅ Cambios críticos requieren confirmación OK
- ✅ Se registra en audit_log
- ✅ Cliente es notificado tras confirmación

---

## 📦 FASE 5-8: RESTO DE ESCENARIOS (Similares)

**Escenario 2 (Disponibilidad):** Similar a Escenario 1 pero SIN guardar en RAG  
**Escenario 3 (Notificación reserva):** Solo envío, sin respuesta esperada  
**Escenario 5 (Cambio capacidad):** Igual que Escenario 4 pero campo diferente  
**Escenario 6 (Ambiguos):** Ya implementado con delegación humana

---

## ✅ CHECKLIST FINAL POR ESCENARIO

### Escenario 1: Info Específica → RAG
- [ ] AI Agent interpreta respuesta
- [ ] Genera embedding OpenAI
- [ ] Inserta en tabla `documents` con metadata
- [ ] Actualiza `provider_notifications.status`
- [ ] Notifica cliente con respuesta limpia
- [ ] Testing: 3 casos (clara, ambigua, rechazada)

### Escenario 8: Rechazo
- [ ] AI Agent detecta intent: 'reject'
- [ ] Notifica cliente con mensaje de rechazo
- [ ] Actualiza status a 'rejected'
- [ ] Testing: 2 casos

### Escenario 7: Pregunta Proveedor
- [ ] Detecta es pregunta del proveedor
- [ ] AI Agent con tools consulta BD
- [ ] Responde al proveedor
- [ ] Registra como 'provider_query'
- [ ] Testing: 2 casos

### Escenario 4: Cambio Precio (CRÍTICO)
- [ ] AI Agent detecta cambio crítico
- [ ] Solicita confirmación OK
- [ ] Espera segunda ejecución con "OK"
- [ ] Aplica cambio en `activities` table
- [ ] Registra en `audit_log`
- [ ] Notifica cliente
- [ ] Testing: flujo completo con confirmación

### Escenario 2,3,5,6: (Implementar después de validar los anteriores)

---

## 🎯 CRITERIOS DE ACEPTACIÓN - CHECKLIST

- [ ] CA1: Tabla `provider_notifications` existe ✅ (ya hecho)
- [ ] CA2: Workflow emisor mejorado ✅ (ya hecho)
- [ ] CA3: Workflow manejador creado ✅ (en progreso)
- [ ] CA4: Inbound router identifica y enruta mensajes de proveedores
- [ ] CA5: Manejador correlaciona respuesta con `ref_token`
- [ ] CA6: Heurística IA cuando falta `ref_token`
- [ ] CA7: AI Agent interpreta respuesta del proveedor
- [ ] CA8: Sistema solicita confirmación explícita para acciones críticas
- [ ] CA9: Sistema actualiza BD y notifica cliente tras confirmación
- [ ] CA10: Todas las interacciones se registran en `provider_notifications`

---

## 🚨 NOTAS IMPORTANTES

1. **Credenciales**: Asegúrate de que todos los nodos Supabase usen las credenciales correctas
2. **Evolution API**: Verifica que la instancia `Agente_Whatsapp` esté configurada
3. **Timeouts**: Los workflows con AI Agents pueden tomar más tiempo, ajusta timeouts si es necesario
4. **Manejo de Errores**: Agrega nodos de error handling para casos donde el proveedor envíe mensajes inesperados
5. **Testing**: Prueba con diferentes escenarios:
   - Mensaje con REF token válido
   - Mensaje sin REF token
   - Mensaje de confirmación "OK"
   - Mensaje de rechazo
   - Mensaje ambiguo

---

## 📚 REFERENCIAS

- Historia: `docs/stories/1.16.provider-communication-workflow.md`
- Workflow emisor: `orchestrator/workflows/wf_notify_provider_whatsapp_v1.json`
- Migración SQL: `sql/migrations/add-provider-notifications-table.sql`

---

**Última actualización**: 11 de octubre de 2025
**Autor**: James (Dev Agent)
**Historia relacionada**: 1.16 - Flujo de Comunicación con Proveedores
