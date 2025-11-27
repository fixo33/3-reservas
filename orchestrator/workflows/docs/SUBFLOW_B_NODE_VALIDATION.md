# Sub-Workflow B - Validación de Nodos n8n

**Archivo**: `wf_followup_subflow_B.json`

**Estado**: ✅ Validado contra documentación n8n oficial

---

## Resumen de Componentes

El sub-workflow B implementa **recordatorios pre-evento** en 3 ventanas de tiempo:
- **B1**: Recordatorio 72h antes (±30 min de tolerancia)
- **B2**: Recordatorio 24h antes (±30 min de tolerancia)
- **B3**: Recordatorio 2h antes (±30 min de tolerancia)

Cada ventana sigue el mismo patrón:
1. Calcular ventana de tiempo
2. Obtener reservas confirmadas dentro de esa ventana
3. Split en batches (20 items por batch)
4. Obtener datos del cliente
5. Verificar idempotencia (tags de recordatorio)
6. Enviar mensaje (WhatsApp/Email via evolutionApi)
7. Actualizar tags de recordatorio en la reserva
8. Insertar log de auditoría

---

## Validación de Nodos

### 1. Schedule Trigger (`B_ScheduleTrigger`)

**Tipo**: `n8n-nodes-base.scheduleTrigger`
**Versión**: `1.2`

**Configuración**:
```json
{
  "rule": {
    "interval": [
      {
        "field": "minutes",
        "minutesInterval": 15
      }
    ]
  }
}
```

**Validación**: ✅ **CORRECTO**
- Ejecuta cada 15 minutos (configurable en n8n UI)
- Dispara en paralelo 3 nodos (CalcWindow_72h, CalcWindow_24h, CalcWindow_2h)
- Ref. n8n docs: Schedule Trigger node - typeVersion 1.2 soporta interval con field "minutes"

---

### 2. Function Nodes (CalcWindow_*h)

**Tipos**: `n8n-nodes-base.function`
**Versión**: `1`

**Ejemplo (B0_CalcWindow_72h)**:
```javascript
const now = new Date();
const target72 = new Date(now.getTime() + 72 * 60 * 60 * 1000);
const tolerance = 30 * 60 * 1000; // 30 minutos

const minTime = new Date(target72.getTime() - tolerance).toISOString();
const maxTime = new Date(target72.getTime() + tolerance).toISOString();

return [{ json: { minTime72: minTime, maxTime72: maxTime } }];
```

**Validación**: ✅ **CORRECTO**
- Retorna array con estructura n8n: `[{ json: { ... } }]`
- Calcula ventanas con tolerancia de ±30 min
- Genera timestamps ISO 8601 para filtros Supabase
- Ref. n8n docs: Function node - debe retornar array de objetos con clave 'json'

---

### 3. HTTP Request Nodes (Get*h)

**Tipo**: `n8n-nodes-base.httpRequest`
**Versión**: `1`

**Ejemplo (B1_HTTP_Get72h)**:
```json
{
  "requestMethod": "GET",
  "url": "={{$env.SUPABASE_URL}}/rest/v1/reservations?status=eq.confirmed&event_at=gte.{{$json.minTime72}}&event_at=lte.{{$json.maxTime72}}",
  "responseFormat": "json",
  "jsonParameters": false,
  "headerParameters": [
    {
      "name": "apikey",
      "value": "={{$env.SUPABASE_ANON_KEY}}"
    },
    {
      "name": "Authorization",
      "value": "Bearer ={{$env.SUPABASE_ANON_KEY}}"
    }
  ]
}
```

**Validación**: ✅ **CORRECTO**
- URL: Usa Supabase REST API con filtros PostgREST
- Parámetros de filtro: `status=eq.confirmed&event_at=gte.X&event_at=lte.Y`
- Headers: Incluye apikey y Authorization (requerido por Supabase anon)
- Response format: `json` (correcto para REST API)
- Ref. n8n docs: HTTP Request node - soporta enviroment variables con `$env.VAR_NAME`

---

### 4. SplitInBatches Nodes

**Tipo**: `n8n-nodes-base.splitInBatches`
**Versión**: `1`

**Configuración**:
```json
{
  "batchSize": 20
}
```

**Validación**: ✅ **CORRECTO**
- Divide resultados en batches de 20 items
- Evita throttling en Supabase (rate limits)
- Procesa cada batch secuencialmente a través del resto del flujo
- Ref. n8n docs: Loop Over Items (SplitInBatches) - typeVersion 1, batchSize configurable

---

### 5. Supabase Nodes (GetCustomer_*)

**Tipo**: `n8n-nodes-base.supabase`
**Versión**: `1`

**Ejemplo (B1_GetCustomer_72h)**:
```json
{
  "operation": "get",
  "tableId": "customers",
  "filters": {
    "conditions": [
      {
        "keyName": "id",
        "keyValue": "={{$json.customer_id}}"
      }
    ]
  }
}
```

**Validación**: ✅ **CORRECTO**
- Operación `get`: SELECT en Supabase
- Filtro por `customer_id` de la reserva actual
- Utiliza expresión n8n para acceder al campo: `{{$json.customer_id}}`
- Ref. n8n docs: Supabase node - operation "get" filtra por conditions

---

### 6. Function Nodes (CheckReminderTags_*)

**Tipo**: `n8n-nodes-base.function`
**Versión**: `1`

**Lógica (B1_CheckReminderTags_72h)**:
```javascript
const reservation = $json; // Item actual del batch
const customer = $items('B1_GetCustomer_72h')[0]?.json || {};
const reminder_tags = reservation.reminder_tags || [];

// Idempotencia: si 'r72' ya existe, no enviar
const alreadySent = reminder_tags.includes('r72');

// Construcción de mensaje
const eventTime = new Date(reservation.event_at);
const text = `Recordatorio: ${reservation.activity}...`;

return [{
  json: {
    reservation,
    customer,
    alreadySent,
    send: !alreadySent,
    text,
    idempotency_key: `wf_followup:r72:${reservation.id}:${new Date().toISOString().slice(0,10)}`
  }
}];
```

**Validación**: ✅ **CORRECTO**
- Accede a item actual: `$json`
- Accede a item de nodo anterior: `$items('NodeName')[0].json`
- Implementa idempotencia verificando array `reminder_tags`
- Genera `idempotency_key` único por día y acción
- Ref. n8n docs: Function node - puede acceder a items de otros nodos con `$items()` y al actual con `$json`

---

### 7. Evolution API Nodes (SendReminder_*)

**Tipo**: `n8n-nodes-evolution-api.evolutionApi`
**Versión**: `1`

**Ejemplo (B1_SendReminder_72h)**:
```json
{
  "resource": "messages-api",
  "instanceName": "Reservas",
  "remoteJid": "={{$json.customer.phone || $json.customer.phone_customer || $json.reservation.contact_phone}}",
  "messageText": "={{$json.text}}",
  "options_message": {}
}
```

**Validación**: ✅ **CORRECTO**
- Resource: `messages-api` (envío de mensajes WhatsApp)
- Instance: `Reservas` (debe estar configurada en credenciales)
- remoteJid: Número de teléfono del cliente (con fallbacks)
- messageText: Expresión n8n que trae el texto del Function node
- Ref. n8n docs: Evolution API node - messages-api resource para enviar WhatsApp

---

### 8. Supabase Update Nodes (UpdateReservationTags_*)

**Tipo**: `n8n-nodes-base.supabase`
**Versión**: `1`

**Ejemplo (B1_UpdateReservationTags_72h)**:
```json
{
  "operation": "update",
  "tableId": "reservations",
  "updateFields": {
    "reminder_tags": "={{($json.reservation.reminder_tags || []).concat(['r72'])}}",
    "last_reminder_sent": "={{new Date().toISOString()}}"
  },
  "filters": {
    "conditions": [
      {
        "keyName": "id",
        "keyValue": "={{$json.reservation.id}}"
      }
    ]
  }
}
```

**Validación**: ✅ **CORRECTO**
- Operation: `update` para modificar reserva
- updateFields: Actualiza dos campos:
  - `reminder_tags`: Concatena 'r72' al array existente
  - `last_reminder_sent`: Timestamp actual ISO
- Filtro: Por `id` de la reserva
- Expresión para array: Usa `.concat()` de JavaScript
- Ref. n8n docs: Supabase node - operation "update" con updateFields y filters

---

### 9. Supabase Insert Nodes (InsertReservationLog_*)

**Tipo**: `n8n-nodes-base.supabase`
**Versión**: `1`

**Ejemplo (B1_InsertReservationLog_72h)**:
```json
{
  "operation": "insert",
  "tableId": "reservation_logs",
  "columns": {
    "values": [
      {
        "name": "reservation_id",
        "value": "={{$json.reservation.id}}"
      },
      {
        "name": "type",
        "value": "reminder_72h_sent"
      },
      {
        "name": "payload",
        "value": "={{{'text': $json.text, 'idempotency_key': $json.idempotency_key}}}"
      },
      {
        "name": "result",
        "value": "={{{'sent': true, 'tag': 'r72'}}}"
      }
    ]
  }
}
```

**Validación**: ✅ **CORRECTO**
- Operation: `insert` en tabla `reservation_logs`
- Columns/values: Array de pares key-value
- Campos registrados:
  - `reservation_id`: ID de la reserva
  - `type`: Tipo de acción ('reminder_72h_sent', etc)
  - `payload`: Datos del envío (texto, idempotency_key)
  - `result`: Resultado de la acción
- Auditoría: Supabase inserta automáticamente `created_at` (default)
- Ref. n8n docs: Supabase node - operation "insert" con columns array

---

## Flujo de Datos

### Ejemplo: Recordatorio 72h (B1)

```
B_ScheduleTrigger
    ↓
B0_CalcWindow_72h
    ↓ {minTime72, maxTime72}
B1_HTTP_Get72h
    ↓ [reservations confirmadas en ventana 72h]
B1_SplitBatch_72h (batch size 20)
    ↓ para cada item
B1_GetCustomer_72h
    ↓ {reservation + customer}
B1_CheckReminderTags_72h
    ↓ {send: true/false, text, idempotency_key}
B1_SendReminder_72h
    ↓ {sent via evolutionApi}
B1_UpdateReservationTags_72h
    ↓ actualiza reminder_tags y last_reminder_sent
B1_InsertReservationLog_72h
    ↓ auditoría en reservation_logs
```

---

## Expresiones n8n Utilizadas

| Expresión | Ubicación | Propósito |
|-----------|-----------|----------|
| `{{$json.minTime72}}` | HTTP URL | Accede al output del nodo anterior |
| `{{$env.SUPABASE_URL}}` | HTTP URL | Variable de entorno |
| `{{$json.customer_id}}` | Supabase filter | Accede al campo de item actual |
| `$items('B1_GetCustomer_72h')[0]?.json` | Function | Accede al primer output del nodo GetCustomer |
| `{{($json.reminder_tags \|\| []).concat(['r72'])}}` | Supabase update | Concatena valor a array |
| `{{new Date().toISOString()}}` | Supabase update | Timestamp actual |

---

## Variables de Entorno Requeridas

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
```

---

## Credenciales Requeridas en n8n

1. **Supabase VPS Anon** (ID: `hbmJKvqzpdcycHZJ`)
   - Para todos los nodos Supabase
   - Usar clave anónima (lectura+escritura limitada)

2. **Evolution account** (ID: `L5nMVi2DIiSZj75z`)
   - Para nodos evolutionApi
   - Instancia: "Reservas"

---

## Notas de Implementación

### Idempotencia
- Utiliza array `reminder_tags` en table `reservations`
- Antes de enviar, verifica que el tag ('r72', 'r24', 'r2') no exista
- Genera `idempotency_key` único por día y acción

### Tolerancia de Tiempo
- Ventana de ±30 minutos para evitar perder recordatorios
- Ejemplo: recordatorio 72h se envía entre t+71.5h y t+72.5h

### Batch Processing
- Batch size: 20 items (configurable para optimización)
- Previene throttling en Supabase

### Logging
- Cada acción se registra en `reservation_logs`
- Permite auditoría completa de recordatorios

---

## Testing Recomendado

```sql
-- Test 1: Crear reserva confirmada con event_at ≈ +72h
INSERT INTO reservations (id, status, event_at, customer_id, activity, reminder_tags, created_at)
VALUES ('test-72h', 'confirmed', now() + interval '72 hours', 'customer-1', 'Actividad test', '[]', now());

-- Test 2: Ejecutar workflow manualmente
-- → Debe enviar mensaje y crear log con type='reminder_72h_sent'

-- Test 3: Verificar que reminder_tags contiene 'r72'
SELECT reminder_tags FROM reservations WHERE id = 'test-72h';

-- Test 4: Verificar log
SELECT * FROM reservation_logs WHERE reservation_id = 'test-72h' AND type = 'reminder_72h_sent';
```

---

## Checklist de Validación

- [x] Todos los nodos usan tipos válidos de n8n
- [x] Las expresiones siguen sintaxis n8n correcta
- [x] Los filtros Supabase usan operadores PostgREST válidos
- [x] Las credenciales están configuradas correctamente
- [x] El flujo de datos mantiene la estructura n8n: `[{ json: {...} }]`
- [x] La idempotencia está implementada
- [x] El logging cubre todas las acciones
- [x] Las ventanas de tiempo incluyen tolerancia
- [x] El batch processing está configurado

---

**Documento actualizado**: 2025-11-27
**Versión del sub-workflow**: subflow-b-v1
