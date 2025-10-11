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

## 📝 PASOS DE IMPLEMENTACIÓN MANUAL

### Fase 1: Limpieza (15-20 min)
1. Abrir `wf_provider_reply_handler_v1.json` en n8n
2. Eliminar todos los nodos marcados con ❌ en la sección "NODOS A ELIMINAR"
3. Guardar y verificar que no hay errores de conexiones rotas

### Fase 2: Adaptación de Nodos Existentes (20-30 min)
4. Renombrar `GetProiderByPhone` → `GetProviderByPhone`
5. Adaptar `20_normalize_phone`:
   - Cambiar comentarios para indicar que es para proveedores
   - Asegurar que extrae `phoneE164` correctamente
6. Adaptar `60_PersistMessage`:
   - Cambiar `role: "provider"` en lugar de `"user"`
   - Ajustar `direction: "inbound_provider"`
7. Adaptar `70_Update_Metrics`:
   - Cambiar `workflow_name: 'wf_provider_reply_handler_v1'`
   - Ajustar métricas específicas de proveedores

### Fase 3: Agregar Nodos Nuevos - Core (45-60 min)
8. Agregar `30_extract_ref_token` (Function)
9. Agregar `31_lookup_notification_by_ref` (Supabase GET)
10. Agregar `32_switch_ref_token_found` (Switch)
11. Agregar `33_heuristic_notification_lookup` (Supabase GET)
12. Conectar nodos según diagrama de flujo

### Fase 4: AI Agent de Interpretación (30-45 min)
13. Agregar `40_interpret_provider_response` (AI Agent)
14. Configurar OpenAI Chat Model con prompt del sistema
15. Agregar `44_update_notification_status` (Supabase UPDATE)
16. Agregar `41_switch_intent` (Switch con 5 salidas)

### Fase 5: Lógica de Confirmación y Acciones (30-40 min)
17. Agregar `42_check_needs_confirmation` (IF)
18. Agregar `43_send_ok_confirmation_request` (Evolution API)
19. Agregar `50_apply_db_changes` (Function + Supabase)
20. Agregar `51_notify_client` (Execute Workflow)
21. Agregar `52_update_final_status` (Supabase UPDATE)

### Fase 6: Testing y Validación (30-45 min)
22. Configurar pinData con mensaje de prueba que incluya REF token
23. Ejecutar workflow en modo test
24. Verificar cada rama del flujo
25. Validar que se actualiza `provider_notifications` correctamente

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
