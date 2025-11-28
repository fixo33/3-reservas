# Sub-flujo C: Guía de Validación e Implementación

## Resumen
El Sub-flujo C (`wf_followup_subflow_C.json`) procesa reservas completadas hace 24-48 horas y envía encuestas de satisfacción, generando cupones automáticamente.

## Nodos Implementados

### 1. C_ScheduleTrigger
- **Tipo:** Schedule Trigger
- **Configuración:** Cada 15 minutos
- **Propósito:** Punto de entrada del workflow
- **Output:** Trigger vacío

### 2. C0_CalcWindow_PostEvent
- **Tipo:** Function (JavaScript)
- **Input:** Ninguno (se ejecuta al trigger)
- **Output:**
  ```json
  {
    "minTime24h": "ISO date 48h ago",
    "maxTime24h": "ISO date 24h ago"
  }
  ```
- **Lógica:** Calcula ventana temporal 24-48h después del evento

### 3. C1_HTTP_GetCompletedForSurvey
- **Tipo:** HTTP Request (GET)
- **URL:**
  ```
  {SUPABASE_URL}/rest/v1/reservations?status=eq.completed&event_at=gte.{minTime24h}&event_at=lte.{maxTime24h}&sent_post_survey=eq.false
  ```
- **Headers:**
  - `apikey: {SUPABASE_ANON_KEY}`
  - `Authorization: Bearer {SUPABASE_ANON_KEY}`
- **Output:** Array de reservas completadas sin encuesta enviada
- **Credenciales:** Usa variables de entorno

### 4. C1_SplitBatch_PostEvent
- **Tipo:** Split In Batches
- **Batch Size:** 20 items
- **Propósito:** Evitar throttling de Supabase procesando en lotes
- **Output:** Items individuales de reserva

### 5. C2_GetCustomer_PostEvent
- **Tipo:** Supabase (operación GET)
- **Tabla:** customers
- **Filtro:** customer_id = {$json.customer_id}
- **Output:** Datos completos del cliente

### 6. C3_BuildSurveyPayload
- **Tipo:** Function (JavaScript)
- **Entrada:** reservation + customer data
- **Output:**
  ```json
  {
    "reservation": {...},
    "customer": {...},
    "alreadySent": false,
    "send": true,
    "survey_link": "https://forms.example.com/survey/...",
    "survey_id": "survey_...",
    "text": "¿Qué tal fue tu actividad?...",
    "idempotency_key": "wf_followup:post_survey:..."
  }
  ```
- **Lógica clave:**
  - Verifica si ya se envió encuesta (`sent_post_survey`)
  - Genera link único de encuesta
  - Construye mensaje personalizado
  - Genera idempotency_key para tracking

### 7. C4_SendSurvey
- **Tipo:** Evolution API (WhatsApp)
- **Parámetros:**
  - `resource: messages-api`
  - `instanceName: Reservas`
  - `remoteJid: {customer.phone}`
  - `messageText: {survey text}`
- **Output:** Confirmación de envío
- **Credenciales:** Evolution account (ID: L5nMVi2DIiSZj75z)

### 8. C5_UpdateReservationSurveySent
- **Tipo:** Supabase (operación UPDATE)
- **Tabla:** reservations
- **Actualización:**
  - `sent_post_survey: true`
  - `last_survey_sent: {current timestamp}`
- **Filtro:** id = {reservation.id}
- **Propósito:** Marca encuesta como enviada para evitar duplicados

### 9. C6_InsertReservationLog_SurveySent
- **Tipo:** Supabase (operación INSERT)
- **Tabla:** reservation_logs
- **Registro:**
  ```json
  {
    "reservation_id": "...",
    "type": "post_event_survey_sent",
    "payload": {
      "survey_link": "...",
      "survey_id": "...",
      "idempotency_key": "..."
    },
    "result": { "sent": true },
    "created_at": "auto"
  }
  ```
- **Propósito:** Auditoría y trazabilidad

### 10. C7_GenerateCoupon
- **Tipo:** Function (JavaScript)
- **Output:**
  ```json
  {
    "coupon": {
      "code": "SURVEY_abc123_XXXXX",
      "value": 15,
      "type": "percentage",
      "expiry_date": "ISO date (60 days from now)",
      "usage_count": 0,
      "max_usage": 1,
      "description": "Cupón por completar encuesta..."
    }
  }
  ```
- **Lógica:** Genera cupón único basado en survey_id y timestamp

### 11. C8_UpdateCustomerCoupon
- **Tipo:** Supabase (operación UPDATE)
- **Tabla:** customers
- **Actualización:** Añade cupón al array `coupons`
  ```
  coupons = coupons.concat([new_coupon])
  ```
- **Filtro:** id = {customer.id}
- **Propósito:** Asocia cupón al cliente

### 12. C9_InsertReservationLog_CouponGenerated
- **Tipo:** Supabase (operación INSERT)
- **Tabla:** reservation_logs
- **Registro:**
  ```json
  {
    "reservation_id": "...",
    "type": "coupon_generated",
    "payload": {
      "coupon_code": "SURVEY_...",
      "coupon_value": 15
    },
    "result": { "generated": true },
    "created_at": "auto"
  }
  ```

## Flujo de Datos

```
C_ScheduleTrigger
    ↓
C0_CalcWindow_PostEvent (calcula 24-48h)
    ↓
C1_HTTP_GetCompletedForSurvey (consulta DB)
    ↓
C1_SplitBatch_PostEvent (20 items/lote)
    ↓
C2_GetCustomer_PostEvent (obtiene customer)
    ↓
C3_BuildSurveyPayload (construye mensaje + verifica idempotencia)
    ↓
C4_SendSurvey (envía por WhatsApp)
    ↓
C5_UpdateReservationSurveySent (marca enviado)
    ↓
C6_InsertReservationLog_SurveySent (auditoría)
    ↓
C7_GenerateCoupon (crea cupón)
    ↓
C8_UpdateCustomerCoupon (asocia a cliente)
    ↓
C9_InsertReservationLog_CouponGenerated (auditoría)
```

## Variables de Entorno Requeridas

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key-here
```

## Credenciales Requeridas en n8n

1. **Supabase VPS Anon** (ID: `hbmJKvqzpdcycHZJ`)
   - Usada en: C2_GetCustomer, C5_Update, C6_Insert, C8_Update, C9_Insert
   - Operaciones: GET, UPDATE, INSERT

2. **Evolution account** (ID: `L5nMVi2DIiSZj75z`)
   - Usada en: C4_SendSurvey
   - Propósito: Envío de mensajes WhatsApp

## Campos Requeridos en Base de Datos

### Tabla `reservations`
```sql
- id (uuid)
- status (text) -- debe ser 'completed'
- event_at (timestamptz) -- fecha/hora del evento
- customer_id (uuid)
- activity (text) -- nombre de la actividad
- product_name (text) -- alternativa a activity
- sent_post_survey (boolean) -- flag para idempotencia
- last_survey_sent (timestamptz) -- timestamp último envío
- contact_phone (text) -- teléfono de contacto
- location (text) -- ubicación del evento
- provider_contact (text) -- contacto proveedor
- provider_phone (text) -- teléfono proveedor
- checklist (text) -- checklist personalizado
```

### Tabla `customers`
```sql
- id (uuid)
- phone (text) -- teléfono primario
- phone_customer (text) -- alternativa teléfono
- coupons (jsonb or text[]) -- array de cupones
```

### Tabla `reservation_logs`
```sql
- id (uuid) -- autogenerado
- reservation_id (text)
- type (text) -- 'post_event_survey_sent' o 'coupon_generated'
- payload (jsonb) -- datos adicionales
- result (jsonb) -- resultado de operación
- created_at (timestamptz) -- autogenerado
```

## Guía de Pruebas

### Test 1: Validar cálculo de ventana temporal

1. Ejecutar manualmente el workflow
2. Verificar que `C0_CalcWindow_PostEvent` retorna:
   - `minTime24h`: hace 48 horas
   - `maxTime24h`: hace 24 horas

**Expected Output:**
```json
{
  "minTime24h": "2024-11-26T10:28:00.000Z",
  "maxTime24h": "2024-11-28T10:28:00.000Z"
}
```

### Test 2: Validar consulta de reservas

1. Crear reserva de prueba con:
   - `status: 'completed'`
   - `event_at: now() - 36 hours` (hace 36 horas)
   - `sent_post_survey: false`
2. Ejecutar workflow
3. Verificar que `C1_HTTP_GetCompletedForSurvey` retorna la reserva

**SQL de creación (Supabase):**
```sql
INSERT INTO reservations (
  status, event_at, customer_id, activity,
  sent_post_survey, created_at
) VALUES (
  'completed',
  now() - interval '36 hours',
  'customer-uuid-here',
  'Test Activity',
  false,
  now()
);
```

### Test 3: Validar construcción de encuesta

1. Verificar que `C3_BuildSurveyPayload` contiene:
   - `survey_link` con formato correcto
   - `survey_id` único
   - `text` personalizado con nombre actividad y hora
   - `idempotency_key` con formato `wf_followup:post_survey:{id}:{date}`

**Expected Fields:**
```json
{
  "survey_link": "https://forms.example.com/survey/survey_123...",
  "survey_id": "survey_...",
  "text": "¿Qué tal fue Test Activity (28/11/2024 10:28)...",
  "idempotency_key": "wf_followup:post_survey:...:2024-11-28"
}
```

### Test 4: Validar envío de encuesta

1. Verificar que `C4_SendSurvey` ejecuta correctamente
2. Comprobar en Evolution API logs que el mensaje se envió
3. Validar que el teléfono en `remoteJid` es correcto

### Test 5: Validar actualización de flag

1. Después de Test 4, verificar que en DB:
   - `sent_post_survey = true`
   - `last_survey_sent` se actualizó
2. Ejecutar workflow nuevamente
3. Verificar que NO se envía otra encuesta (idempotencia)

### Test 6: Validar logs de auditoría

1. Consultar `reservation_logs`:
```sql
SELECT * FROM reservation_logs
WHERE type IN ('post_event_survey_sent', 'coupon_generated')
  AND created_at > now() - interval '1 hour'
ORDER BY created_at DESC;
```

2. Verificar registros:
   - Tipo: `post_event_survey_sent`
   - Payload contiene survey_link y survey_id
   - Result: `{"sent": true}`

### Test 7: Validar generación de cupón

1. Verificar que `C7_GenerateCoupon` genera:
   - `code: SURVEY_{id}_{timestamp}`
   - `value: 15` (o configurado)
   - `type: percentage`
   - `expiry_date`: 60 días en el futuro
   - `max_usage: 1`

**Expected Coupon:**
```json
{
  "code": "SURVEY_abc123_XXXXX",
  "value": 15,
  "type": "percentage",
  "expiry_date": "2025-01-27T10:28:00.000Z",
  "usage_count": 0,
  "max_usage": 1,
  "description": "Cupón por completar encuesta - Reserva ..."
}
```

### Test 8: Validar actualización de cliente

1. Consultar tabla `customers` para ID usado en Test 2
2. Verificar que `coupons` array contiene el nuevo cupón:
```sql
SELECT coupons FROM customers WHERE id = 'customer-uuid-here';
```

3. Expected: Array con cupón generado en Test 7

### Test 9: Idempotencia (duplicados)

1. Ejecutar workflow dos veces seguidas
2. Verificar que:
   - Solo se envía 1 encuesta (no 2)
   - Solo se genera 1 cupón (no 2)
   - Logs muestran 1 entrada de each type

## Consideraciones de Diseño

### Idempotencia
- **Mecanismo:** Flag `sent_post_survey` en reservations
- **Ventaja:** Consulta DB filtra automáticamente
- **Fallback:** Si error en envío, flag no se marca, reintento próximo ciclo

### Batch Processing
- **Tamaño:** 20 reservas/batch
- **Razón:** Evitar throttling Supabase REST API
- **Efecto:** Procesa max 100 reservas cada 15 minutos

### Auditoría Completa
- Cada acción (survey_sent, coupon_generated) genera log
- Logs incluyen `idempotency_key` para deduplicación futura
- Timestamps automáticos de Supabase

## Notas de Implementación

1. **Survey Link:** Actualmente apunta a `https://forms.example.com/survey/...`
   - Reemplazar con URL real de tu plataforma de encuestas
   - Opciones: Typeform, Google Forms, Jotform, custom form

2. **Cupón Value:** Configurado a 15% por defecto
   - Ajustar en `C7_GenerateCoupon` según política
   - Puede ser porcentaje o monto fijo

3. **Coupon Expiry:** 60 días por defecto
   - Ajustar en `C7_GenerateCoupon` si es necesario

4. **Teléfono de Contacto:** Prioridad de búsqueda
   ```
   customer.phone
   || customer.phone_customer
   || reservation.contact_phone
   ```
   - Asegurar que al menos uno está poblado

## Checklist de Activación

- [ ] Archivo `wf_followup_subflow_C.json` importado en n8n
- [ ] Credenciales Supabase y Evolution API configuradas
- [ ] Variables de entorno SUPABASE_URL y SUPABASE_ANON_KEY definidas
- [ ] Campos requeridos en tablas Supabase creados
- [ ] Tests 1-9 pasados correctamente
- [ ] Master workflow (`wf_followup.json`) actualizado con nodo Execute Subflow C
- [ ] Workflow Set to Active = true
- [ ] Monitoreo de logs en n8n cada 15 minutos

## Troubleshooting

### Problema: No se envían encuestas
**Posibles causas:**
- No hay reservas `completed` en ventana 24-48h
- `sent_post_survey` ya está true para todas
- Teléfono del cliente inválido
- Credenciales Evolution API inválidas

**Verificación:**
```sql
SELECT COUNT(*) FROM reservations
WHERE status = 'completed'
  AND event_at BETWEEN now() - interval '48 hours' AND now() - interval '24 hours'
  AND sent_post_survey = false;
```

### Problema: Duplicación de encuestas
**Posibles causas:**
- Flag `sent_post_survey` no se actualiza correctamente
- Errores en nodo C5_UpdateReservationSurveySent

**Verificación:**
- Revisar logs de n8n para errores en C5
- Consultar DB manualmente para ver estado del flag

### Problema: Cupones no se crean
**Posibles causas:**
- Error en función C7_GenerateCoupon
- Array `coupons` no existe en tabla customers
- Permisos de actualización en table customers

**Verificación:**
```sql
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'customers' AND column_name = 'coupons';
```

---

**Versión:** 1.0
**Fecha:** 2024-11-28
**Archivo:** orchestrator/workflows/wf_followup_subflow_C.json
