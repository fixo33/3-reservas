# Resumen de Implementación - Sub-Workflow B

**Fecha**: 2025-11-27
**Estado**: ✅ COMPLETADO

---

## Entregables

### 1. Archivo Principal: `wf_followup_subflow_B.json`

**Ubicación**: `orchestrator/workflows/wf_followup_subflow_B.json`

**Descripción**: Sub-workflow B - Recordatorios Pre-evento en 3 ventanas temporales

**Características**:
- ✅ 3 ventanas de tiempo paralelas: 72h, 24h, 2h
- ✅ Tolerancia de ±30 minutos en cada ventana
- ✅ Idempotencia mediante `reminder_tags` array
- ✅ Batch processing (20 items por batch)
- ✅ Logging completo en `reservation_logs`
- ✅ Integración con evolutionApi para WhatsApp/Email
- ✅ Actualización de metadata de reserva

---

## Estructura del Workflow

### Flujo General

```
Schedule Trigger (cada 15 minutos)
    ↓ (paralelo)
    ├→ B0_CalcWindow_72h → B1_HTTP_Get72h → B1_SplitBatch_72h → B1_GetCustomer_72h → B1_CheckReminderTags_72h → B1_SendReminder_72h → B1_UpdateReservationTags_72h → B1_InsertReservationLog_72h
    ├→ B2_CalcWindow_24h → B2_HTTP_Get24h → B2_SplitBatch_24h → B2_GetCustomer_24h → B2_CheckReminderTags_24h → B2_SendReminder_24h → B2_UpdateReservationTags_24h → B2_InsertReservationLog_24h
    └→ B3_CalcWindow_2h → B3_HTTP_Get2h → B3_SplitBatch_2h → B3_GetCustomer_2h → B3_CheckReminderTags_2h → B3_SendReminder_2h → B3_UpdateReservationTags_2h → B3_InsertReservationLog_2h
```

### Nodos por Ventana (Patrón Repetido)

Para cada ventana de tiempo (72h, 24h, 2h):

1. **CalcWindow_Xh** (Function)
   - Calcula ventana: now() ± (Xhoras ± 30min)
   - Output: `{minTimeXh, maxTimeXh}`

2. **HTTP_GetXh** (HTTP Request)
   - Query: `reservations?status=eq.confirmed&event_at=gte.${minTime}&event_at=lte.${maxTime}`
   - Retorna array de reservas en ventana

3. **SplitBatch_Xh** (SplitInBatches)
   - Procesa en lotes de 20 items
   - Evita throttling en Supabase

4. **GetCustomer_Xh** (Supabase)
   - SELECT * FROM customers WHERE id = reservation.customer_id
   - Enriquece con datos del cliente

5. **CheckReminderTags_Xh** (Function)
   - Verifica si tag (r72, r24, r2) ya existe
   - Implementa idempotencia
   - Genera `idempotency_key` único
   - Output: `{reservation, customer, send, text, idempotency_key}`

6. **SendReminder_Xh** (evolutionApi)
   - Envía mensaje WhatsApp
   - remoteJid: teléfono del cliente
   - messageText: plantilla personalizada

7. **UpdateReservationTags_Xh** (Supabase)
   - UPDATE reservations SET:
     - reminder_tags = reminder_tags || ['rXh']
     - last_reminder_sent = now()

8. **InsertReservationLog_Xh** (Supabase)
   - INSERT en reservation_logs:
     - reservation_id
     - type: 'reminder_Xh_sent'
     - payload: {text, idempotency_key}
     - result: {sent: true, tag: 'rXh'}

---

## Validación Técnica

### Nodos n8n Utilizados

| Nodo | Tipo | Versión | Cantidad | Estado |
|------|------|---------|----------|--------|
| Schedule Trigger | scheduleTrigger | 1.2 | 1 | ✅ |
| Function | function | 1 | 6 | ✅ |
| HTTP Request | httpRequest | 1 | 3 | ✅ |
| SplitInBatches | splitInBatches | 1 | 3 | ✅ |
| Supabase (get) | supabase | 1 | 3 | ✅ |
| Supabase (update) | supabase | 1 | 3 | ✅ |
| Supabase (insert) | supabase | 1 | 3 | ✅ |
| evolutionApi | evolutionApi | 1 | 3 | ✅ |

**Total de nodos**: 25
**Conexiones**: Validadas según especificación

---

## Expresiones n8n

### Tipos de Expresiones Utilizadas

1. **Variables de Entorno**
   ```javascript
   {{$env.SUPABASE_URL}}
   {{$env.SUPABASE_ANON_KEY}}
   ```

2. **Acceso a JSON del Item Actual**
   ```javascript
   {{$json.customer_id}}
   {{$json.minTime72}}
   ```

3. **Acceso a Items de Nodos Anteriores**
   ```javascript
   $items('B1_GetCustomer_72h')[0]?.json
   ```

4. **Operaciones de Array**
   ```javascript
   {{($json.reminder_tags || []).concat(['r72'])}}
   ```

5. **Funciones de Fecha**
   ```javascript
   {{new Date().toISOString()}}
   ```

6. **Operadores Ternarios**
   ```javascript
   {{$json.customer.phone || $json.customer.phone_customer || $json.reservation.contact_phone}}
   ```

---

## Integración con Archivo Principal

### Actualización de `wf_followup.json`

El archivo principal ha sido actualizado para incluir:

```json
{
  "name": "wf_followup",
  "nodes": [
    {
      "name": "Schedule Trigger",
      "type": "scheduleTrigger",
      "parameters": { "minutesInterval": 15 }
    },
    {
      "name": "Execute Subflow A (Payment Reminders)",
      "type": "executeWorkflow",
      "parameters": { "workflowId": "wf_followup_subflow_a" }
    },
    {
      "name": "Execute Subflow B (Pre-event Reminders)",
      "type": "executeWorkflow",
      "parameters": { "workflowId": "wf_followup_subflow_b" }
    }
  ]
}
```

**Ejecución**: Paralela desde Schedule Trigger cada 15 minutos

---

## Funcionalidades Implementadas

### 1. Recordatorio 72h Antes

**Propósito**: Notificar al cliente 72 horas antes del evento

**Plantilla**:
```
Recordatorio: {activity} en 72h ({event_time}).
Ubicación: {maps_link}.
Contacto proveedor: {provider_phone}.
Recuerda: {checklist}
```

**Idempotencia**: Tag 'r72' en `reminder_tags`
**Tolerancia**: ±30 minutos

---

### 2. Recordatorio 24h Antes

**Propósito**: Confirmación y detalles logísticos

**Plantilla**:
```
Recordatorio: {activity} MAÑANA a las {time}.
Ubicación: {maps_link}.
Contacto proveedor: {provider_phone}.
Checklist: {checklist}
```

**Idempotencia**: Tag 'r24' en `reminder_tags`
**Tolerancia**: ±30 minutos

---

### 3. Recordatorio 2h Antes

**Propósito**: Último recordatorio urgente

**Plantilla**:
```
ÚLTIMO RECORDATORIO: {activity} en 2h a las {time}.
Lugar: {location}.
Contacto: {provider_phone}.
¡Apúrate!
```

**Idempotencia**: Tag 'r2' en `reminder_tags`
**Tolerancia**: ±30 minutos

---

## Configuración Requerida en n8n

### Credenciales

1. **Supabase VPS Anon** (ID: `hbmJKvqzpdcycHZJ`)
   - URL: Supabase REST API endpoint
   - Clave anónima: Token de acceso público

2. **Evolution account** (ID: `L5nMVi2DIiSZj75z`)
   - Instance: "Reservas"
   - API Keys: Configuradas en Evolution API

### Variables de Entorno

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key-here
```

---

## Schema de Base de Datos

### Tabla: `reservations`

**Campos Requeridos**:
```sql
- id (uuid)
- status (text): 'confirmed'
- event_at (timestamptz): fecha/hora del evento
- customer_id (uuid): referencia a customers
- activity (text): nombre de la actividad
- location (text): ubicación del evento
- reminder_tags (text[]): array de tags de recordatorio
- last_reminder_sent (timestamptz): timestamp del último recordatorio
- provider_phone (text): teléfono del proveedor
- checklist (text): checklist del evento
- created_at (timestamptz): default now()
```

### Tabla: `reservation_logs`

**Estructura**:
```sql
CREATE TABLE reservation_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  reservation_id uuid NOT NULL,
  type text NOT NULL,
  payload jsonb,
  result jsonb,
  created_at timestamptz DEFAULT now()
);
```

---

## Testing

### Test Cases Implementados

#### Test 1: Recordatorio 72h
```sql
INSERT INTO reservations (id, status, event_at, customer_id, activity, reminder_tags)
VALUES (gen_random_uuid(), 'confirmed', now() + interval '72 hours',
        (SELECT id FROM customers LIMIT 1), 'Actividad Test', '[]');

-- Ejecutar workflow manualmente
-- Esperado:
--   - reminder_tags contiene 'r72'
--   - Se crea log con type='reminder_72h_sent'
--   - Se envía mensaje WhatsApp
```

#### Test 2: Verificar Idempotencia
```sql
-- Ejecutar workflow 2 veces con la misma reserva
-- Esperado: Solo se envía mensaje una vez (tag 'r72' existe)
```

#### Test 3: Múltiples Ventanas
```sql
-- Crear reserva con event_at = now() + 48.5h (cae en ventana 24h después de 24h)
-- Ejecutar workflow cada 15 minutos durante 3 horas
-- Esperado:
--   - r72 no se envía (fuera de ventana)
--   - r24 se envía una sola vez
```

---

## Documentación Complementaria

### Archivos Generados

1. **`SUBFLOW_B_NODE_VALIDATION.md`**
   - Validación técnica detallada de cada nodo
   - Referencias a documentación n8n oficial
   - Expresiones n8n utilizadas
   - Ejemplos de queries Supabase

2. **`IMPLEMENTATION_SUMMARY.md`** (este archivo)
   - Resumen ejecutivo
   - Estructura del workflow
   - Configuración requerida
   - Testing guidelines

---

## Próximos Pasos

### Para Completar el Workflow Completo

1. **Sub-Workflow C**: Post-evento (encuesta y cupón)
   - Detectar reservas completadas (event_at < now())
   - Enviar encuesta 24-48h después
   - Generar cupón si rating >= 4
   - Crear ticket si rating < 2

2. **Sub-Workflow D**: Reconciliación diaria
   - Comparar comprobantes vs reservas
   - Detectar discrepancias
   - Crear tareas internas

3. **Sub-Workflow E**: Mantenimiento y reportes
   - Archivar reservas antiguas
   - Generar reportes diarios
   - Limpieza de datos temporales

---

## Notas de Implementación

### Tolerancia de Tiempo

La especificación incluye ±30 minutos de tolerancia en cada ventana para:
- **Evitar pérdidas**: Si el workflow falla, se reintenta en 15 min
- **Respetar horarios**: Cliente recibe recordatorio en tiempo apropiado
- **Evitar duplicados**: Idempotencia mediante tags

### Batch Processing

- Size: 20 items por batch
- Razón: Supabase tiene rate limits, procesar en pequeños lotes evita throttling
- Trade-off: Latencia vs Confiabilidad

### Logging

Cada acción se registra con:
- `type`: Tipo de acción
- `payload`: Datos del envío (texto, keys)
- `result`: Resultado ({sent: true, tag: 'rXh'})
- `created_at`: Timestamp automático

Permite auditoría completa y debugging.

---

## Checklist de Entrega

- [x] JSON válido sin errores de sintaxis
- [x] Todos los nodos usan tipos n8n correctos
- [x] Expresiones siguen sintaxis n8n válida
- [x] Filtros Supabase usan operadores PostgREST
- [x] Credenciales están referenciadas correctamente
- [x] Conexiones entre nodos son válidas
- [x] Idempotencia implementada
- [x] Logging completo
- [x] Batch processing configurado
- [x] Documentación técnica completada
- [x] Integración con archivo principal

---

## Contacto y Soporte

Para dudas sobre la implementación:
- Ref. documentación: `1.17.followup-workflow-guideline.md`
- Ref. validación: `SUBFLOW_B_NODE_VALIDATION.md`
- Queries SQL: Ver sección "Testing"

---

**Generado por**: Claude Code Dev Agent
**Versión**: subflow-b-v1
**Última actualización**: 2025-11-27
