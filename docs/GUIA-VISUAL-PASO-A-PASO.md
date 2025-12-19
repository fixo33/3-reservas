# 🎯 Guía Visual Paso a Paso - Opción 1 en n8n

## Vista General del Sistema

```
┌────────────────────────────────────────────────────────────┐
│         CLIENTE ENVÍA MENSAJE VÍA WHATSAPP                 │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│  wf_inbound_router_v1: Webhook Trigger (10_WhatsApp_Trigger)│
│  • Recibe payload de Chatwoot                               │
│  • Procesa mensaje                                          │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│  Nodo 20_normalize_phone (MEJORADO)                         │
│  • Extrae teléfono                                          │
│  • Busca nombre en múltiples fuentes                        │
│  • customerName puede ser null o un nombre                 │
│  • Retorna nameExtractionMetadata                          │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│  Nodo 30_UpsertCustomer                                     │
│  • Guarda/actualiza cliente en DB                          │
│  • customerName puede ser null                             │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│  Nodo 24_AI_Agent_Reservas (CON NUEVA TOOL)                │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ Tools Disponibles:                                   │  │
│  │ • knowledge (búsqueda en FAQs)                       │  │
│  │ • wf_image_processing (procesar comprobantes)       │  │
│  │ • fsm_decision (decidir ruteo)                       │  │
│  │ • actualizar_nombre_cliente ⭐ (NUEVA)              │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
│  Si customerName == null:                                  │
│  1. Agent pide nombre naturalmente                         │
│  2. Cliente responde: "Me llamo Juan"                      │
│  3. Agent llama tool: actualizar_nombre_cliente("Juan")    │
│  4. Tool guarda en DB                                      │
│  5. Conversación continúa                                  │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│  wf_update_customer_name_tool (NUEVO)                       │
│  • 10_Validate_Inputs: Valida parámetros                  │
│  • 20_Call_Supabase_RPC: Llama función update_customer_name│
│  • 30_Process_Response: Procesa respuesta                  │
│  • Retorna: success, customer_id, updated_name             │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│          SUPABASE RPC: update_customer_name()               │
│          • UPDATE customers.name WHERE phone_hash = X      │
│          • Retorna resultado                               │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│              DATABASE: customers table                      │
│              customers.name = "Juan" ✅                    │
└────────────────────────────────────────────────────────────┘
```

---

## Paso 1: Actualizar Nodo 20_normalize_phone

### Ubicación en n8n

```
wf_inbound_router_v1
  ├─ 10_WhatsApp_Trigger
  ├─ 20_normalize_phone ← ESTÁS AQUÍ
  ├─ 30_UpsertCustomer
  ├─ 24_AI_Agent_Reservas
  └─ ...
```

### Pasos Visuales

```
1. EN N8N UI:
   ┌─────────────────────────────────────────────┐
   │ [Workflows] → wf_inbound_router_v1          │
   │                                              │
   │ ┌──────────────────────────────────────────┐│
   │ │ Nodos del workflow:                      ││
   │ │                                          ││
   │ │ 1. 10_WhatsApp_Trigger                  ││
   │ │ 2. [20_normalize_phone] ← CLICK AQUÍ    ││
   │ │ 3. 30_UpsertCustomer                    ││
   │ │ ...                                      ││
   │ └──────────────────────────────────────────┘│
   └─────────────────────────────────────────────┘

2. SE ABRE EL EDITOR DEL NODO:
   ┌─────────────────────────────────────────────┐
   │ 20_normalize_phone                          │
   │                                              │
   │ ┌──────────────────────────────────────────┐│
   │ │ Mode: JavaScript Code                    ││
   │ │                                          ││
   │ │ [EDITOR DE CÓDIGO]                      ││
   │ │ /**                                      ││
   │ │  * Función...                           ││
   │ │  */                                      ││
   │ │ const payload = $(...).all()[0].json    ││
   │ │ ...                                      ││
   │ └──────────────────────────────────────────┘│
   └─────────────────────────────────────────────┘

3. SELECCIONA TODO Y REEMPLAZA:
   [CTRL+A] → [DELETE] → [PASTE nuevo código]

4. CLICK "Save" (arriba a la derecha)

5. RESULTADO:
   ✅ Nodo guardado sin errores
   ✅ Ahora extrae nombre de múltiples fuentes
```

---

## Paso 2: Crear RPC en Supabase

### Ubicación

```
Supabase Dashboard
  ├─ SQL Editor (sidebar izquierdo)
  └─ New Query ← START HERE
```

### Pasos Visuales

```
1. ABRE SUPABASE:
   https://supabase.devaw.xyz
   │
   ▼
   ┌─────────────────────────────────────┐
   │ Dashboard de tu proyecto             │
   │                                      │
   │ [SQL Editor] ← Click aquí           │
   │ ├─ Queries                          │
   │ ├─ [+ New Query] ← Click aquí       │
   │ └─ All tables                       │
   └─────────────────────────────────────┘

2. SE ABRE EDITOR SQL:
   ┌──────────────────────────────────────┐
   │ [Untitled Query]                     │
   │                                       │
   │ ┌────────────────────────────────────┤
   │ │ SELECT * FROM customers;           │
   │ │ ← BORRA ESTO                       │
   │ └────────────────────────────────────┤
   │                                       │
   │ [Run] [Save]                         │
   └──────────────────────────────────────┘

3. PASTE el código SQL completo:
   [CTRL+A] → [PASTE función update_customer_name]

4. CLICK "Run" (botón azul):
   ┌──────────────────────────────────────┐
   │ ✅ Query successful                  │
   └──────────────────────────────────────┘

5. RESULTADO:
   ✅ Function created: update_customer_name
   ✅ Permisos otorgados a authenticated/anon
```

---

## Paso 3: Crear Subworkflow Tool

### Pasos Visuales

```
1. EN N8N, CREAR NUEVO WORKFLOW:
   ┌──────────────────────────────────┐
   │ [New] → [Workflow]               │
   │                                  │
   │ ┌──────────────────────────────┐│
   │ │ Name: wf_update_customer_name_││
   │ │ Description: Tool para AI...  ││
   │ │                              ││
   │ │ [Create]                     ││
   │ └──────────────────────────────┘│
   └──────────────────────────────────┘

2. WORKFLOW VACÍO (Canvas en blanco):
   ┌─────────────────────────────────────┐
   │                                      │
   │     START NODE (center)              │
   │           │                          │
   │           ▼                          │
   │   [Click para agregar nodo]         │
   │                                      │
   │                                      │
   └─────────────────────────────────────┘

3. AGREGAR PRIMER NODO (Validate Inputs):
   - Click "+" o en el START
   - Buscar: "Code"
   - Seleccionar "Code"
   - Name: "10_Validate_Inputs"
   - Pegar código de validación
   - Click "Execute Node" para test
   - Click "Save"

4. AGREGAR SEGUNDO NODO (HTTP Request):
   - Click "+" después del nodo anterior
   - Buscar: "HTTP Request"
   - Name: "20_Call_Supabase_RPC"
   - Configurar:
     * Method: POST
     * URL: https://supabase.devaw.xyz/rest/v1/rpc/update_customer_name
     * Auth: supabaseApi
     * Body: JSON con los parámetros
   - Click "Save"

5. AGREGAR TERCER NODO (Process Response):
   - Click "+"
   - Buscar: "Code"
   - Name: "30_Process_Response"
   - Pegar código de procesamiento
   - Click "Save"

6. CONECTAR NODOS:
   10_Validate_Inputs →→ 20_Call_Supabase_RPC →→ 30_Process_Response
                    ↓                         ↓
           (hacer click en el círculo a la derecha
            y arrastra hasta siguiente nodo)

7. GUARDAR WORKFLOW:
   Click "Save" arriba a la derecha
   
   RESULTADO:
   ✅ Workflow creado
   ✅ Aparece ID del workflow (guardar para paso 4)
   ✅ 3 nodos conectados
```

### Estructura Visual del Workflow

```
┌─────────────────────────────────────────────────────────┐
│  wf_update_customer_name_tool                           │
│                                                          │
│  ┌────────────────┐                                     │
│  │ START          │                                     │
│  │ (trigger)      │                                     │
│  └────────┬───────┘                                     │
│           │                                             │
│           ▼                                             │
│  ┌────────────────────────────┐                        │
│  │ 10_Validate_Inputs         │                        │
│  │ (Code node)                │                        │
│  │ - Valida phone_hash        │                        │
│  │ - Valida new_name          │                        │
│  │ - Retorna error si falta   │                        │
│  └────────┬───────────────────┘                        │
│           │                                             │
│           ▼                                             │
│  ┌────────────────────────────┐                        │
│  │ 20_Call_Supabase_RPC       │                        │
│  │ (HTTP Request)             │                        │
│  │ POST /rpc/update_customer  │                        │
│  │ _name                      │                        │
│  └────────┬───────────────────┘                        │
│           │                                             │
│           ▼                                             │
│  ┌────────────────────────────┐                        │
│  │ 30_Process_Response        │                        │
│  │ (Code node)                │                        │
│  │ - Parsea respuesta         │                        │
│  │ - Retorna success/error    │                        │
│  │ - Formato uniforme         │                        │
│  └────────────────────────────┘                        │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

---

## Paso 4: Registrar Tool en AI Agent

### Ubicación

```
wf_inbound_router_v1
  ├─ ...
  ├─ 24_AI_Agent_Reservas ← ESTÁS AQUÍ
  └─ ...
```

### Pasos Visuales

```
1. ABRIR NODO 24_AI_Agent_Reservas:
   Click en el nodo en el canvas

2. SE ABRE EDITOR:
   ┌─────────────────────────────────────────┐
   │ 24_AI_Agent_Reservas                    │
   │                                          │
   │ [General] [Options] [Settings]          │
   │                                          │
   │ ┌──────────────────────────────────────┐│
   │ │ Parámetros:                          ││
   │ │                                      ││
   │ │ - Model ID: gpt-4o-mini              ││
   │ │ - Messages: [...]                    ││
   │ │ - Options: {...}                     ││
   │ │ - Tools: [...]  ← SCROLL DOWN AQUÍ  ││
   │ │                                      ││
   │ │ [v] Tools                            ││
   │ │   ├─ knowledge (wf_knowledge_v1)    ││
   │ │   ├─ wf_image_processing            ││
   │ │   ├─ fsm_decision                   ││
   │ │   └─ [+ Add Tool] ← CLICK AQUÍ      ││
   │ └──────────────────────────────────────┘│
   └─────────────────────────────────────────┘

3. CLICK "[+ Add Tool]":
   ┌──────────────────────────────────────┐
   │ Nueva Tool                            │
   │                                       │
   │ [Type:] ▼ Workflow Tool             │
   │                                       │
   │ [Description:]                        │
   │ "Actualiza el nombre del cliente..."│
   │                                       │
   │ [Workflow ID:] ▼                     │
   │ [Select: wf_update_customer_name_tool]│
   │                                       │
   │ [Inputs:]                             │
   │ - phone_hash_sha256                  │
   │ - new_name                            │
   │ - customer_id (opcional)              │
   │                                       │
   │ [Save]                                │
   └──────────────────────────────────────┘

4. MEJORAR SYSTEM PROMPT:
   Busca campo "System Prompt" en el mismo nodo
   
   Scroll hasta el final del texto actual
   Añade la sección "## Captura de Nombre del Cliente"
   
   ┌──────────────────────────────────────┐
   │ System Prompt:                        │
   │                                       │
   │ [Eres un asistente de reservas...]   │
   │ [Hablas español...]                  │
   │ ...                                   │
   │ ...                                   │
   │                                       │
   │ ## Captura de Nombre del Cliente      │
   │                                       │
   │ Si el cliente no tiene nombre...      │
   │ ...                                   │
   │ (todo el texto del documento)         │
   │                                       │
   │ [Save]                                │
   └──────────────────────────────────────┘

5. CLICK "Save" (arriba a la derecha):
   ✅ Cambios guardados
   ✅ Tool registrada
   ✅ System prompt actualizado
```

---

## Paso 5: Testing Completo

### Test 1: Verificar Nodo 20

```
1. Abre: wf_inbound_router_v1
2. Abre nodo: 20_normalize_phone
3. Click "Execute Node"
4. Proporciona input (si pide):
   {
     "body": {
       "message_type": "incoming",
       "event": "message_created",
       "sender": {
         "name": null,
         "phone_number": "+34600000000"
       },
       "content": "Hola, soy Juan"
     }
   }
5. Verifica output:
   ✅ customerName: "Juan"
   ✅ nameExtractionMetadata.source: "message_pattern_match"
   ✅ phoneE164: "+34600000000"
```

### Test 2: Verificar RPC en Supabase

```
1. Abre Supabase SQL Editor
2. Copia y ejecuta:
   
   SELECT update_customer_name(
     'hash_prueba_123',
     'TestName'
   );

3. Resultado esperado:
   ┌─────────────┬──────────────┬─────────────┐
   │ success     │ error_message│ customer_id │
   ├─────────────┼──────────────┼─────────────┤
   │ false       │ "Customer... │ null        │
   └─────────────┴──────────────┴─────────────┘
   
   ✅ Es normal error porque no existe cliente
   ✅ Confirma que la función funciona
```

### Test 3: Verificar Subworkflow Tool

```
1. Abre: wf_update_customer_name_tool
2. Click "Test Workflow" (arriba a la derecha)
3. Click "Execute"
4. Ingresa:
   {
     "phone_hash_sha256": "hash_123",
     "new_name": "Carlos"
   }
5. Verifica output:
   ┌──────────────────────────────┐
   │ success: true/false          │
   │ customer_id: "..."           │
   │ updated_name: "Carlos"       │
   │ message: "Nombre actualizado"│
   └──────────────────────────────┘
   
   ✅ Si success=true, actualización exitosa
   ✅ Si success=false, revisar error_message
```

### Test 4: Test Completo del Workflow

```
1. Abre: wf_inbound_router_v1
2. Click "Activate" (si no está activo)
3. Envía mensaje desde WhatsApp:
   "Hola, necesito una casa"

4. En n8n, ve a "Executions"
5. Abre última ejecución
6. Busca:
   ✅ Nodo 20: customerName = null
   ✅ Nodo 30: customer creado
   ✅ Nodo 24 (AI Agent): Pidiendo nombre
   
7. Envía respuesta:
   "Me llamo Carolina"

8. En logs busca:
   ✅ Agent IA detectó: "Carolina"
   ✅ Tool llamada: actualizar_nombre_cliente
   ✅ Respuesta: success = true
   
9. En Supabase verifica:
   SELECT * FROM customers 
   WHERE name = 'Carolina' LIMIT 1;
   
   ✅ Registro actualizado
```

---

## Checklist Visual Final

```
PASO 1: Nodo 20 ✅
  ☐ Código reemplazado
  ☐ Sin errores de sintaxis
  ☐ Guardado en n8n

PASO 2: RPC Supabase ✅
  ☐ SQL ejecutado sin errores
  ☐ Función creada
  ☐ Permisos otorgados

PASO 3: Subworkflow ✅
  ☐ wf_update_customer_name_tool creado
  ☐ 3 nodos conectados
  ☐ Test individual exitoso
  ☐ ID guardado

PASO 4: Tool en Agent ✅
  ☐ Tool registrada en AI Agent
  ☐ System prompt mejorado
  ☐ Configuración guardada

PASO 5: Testing ✅
  ☐ Nodo 20 extrae nombre
  ☐ RPC funciona en Supabase
  ☐ Subworkflow procesa correctamente
  ☐ Test completo en producción exitoso

PASO 6: Deploy ✅
  ☐ Git commit
  ☐ Push a main
  ☐ Workflow activo en producción
```

---

## 📊 Diagrama de Flujo Completo

```
CLIENTE ENVÍA WHATSAPP
│
├─ "Hola, soy Juan"
│  │
│  ▼
│  20_normalize_phone
│  • Detecta "Juan" en mensaje
│  • customerName = "Juan"
│  • Guarda en Supabase directamente
│  └─> ✅ Cliente identificado
│
└─ "Hola, necesito casa"
   │
   ▼
   20_normalize_phone
   • No hay nombre en mensaje
   • customerName = null
   │
   ▼
   30_UpsertCustomer
   • Guarda cliente sin nombre
   │
   ▼
   24_AI_Agent_Reservas
   • Detecta: customerName == null
   • Responde: "¿Cuál es tu nombre?"
   │
   ▼
   CLIENTE: "Me llamo Pedro"
   │
   ▼
   24_AI_Agent_Reservas
   • Detecta: "Pedro" en respuesta
   • Llama tool: actualizar_nombre_cliente
   │
   ▼
   wf_update_customer_name_tool
   • 10_Validate_Inputs: ✅ OK
   • 20_Call_Supabase_RPC: Llamar función
   • 30_Process_Response: Procesar
   │
   ▼
   Supabase: update_customer_name()
   • UPDATE customers SET name="Pedro"
   │
   ▼
   Tool retorna: success=true
   │
   ▼
   24_AI_Agent_Reservas
   • Continúa conversación personalizada
   • Responde: "Perfecto Pedro, ahora..."
   │
   └─> ✅ Cliente identificado y guardado
```

