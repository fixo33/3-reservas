# Comparativa: Sub-flujos A, B y C 📊

## Resumen Ejecutivo

| Aspecto | Sub-flujo A | Sub-flujo B | Sub-flujo C |
|---------|-----------|-----------|-----------|
| **Propósito** | Recordatorio pago (6h) + Expiración (24h) | Recordatorios pre-evento (72h/24h/2h) | Encuesta post-evento + Cupón |
| **Status Reserva** | awaiting_payment | confirmed | completed |
| **Ventana Temporal** | 6h / 24h | 72h / 24h / 2h (±30min) | 24h-48h |
| **Nodos** | 10 | 13 (repetidos para 3 ventanas) | 11 |
| **Archivo** | 13 KB | 25 KB | 13 KB |
| **Patrón** | Secuencial | 3x Paralelo (72h/24h/2h) | Secuencial |
| **Acción Principal** | WhatsApp + Update | WhatsApp + Tag | WhatsApp + Coupon |
| **Idempotencia** | `reminder_count` | `reminder_tags` array | `sent_post_survey` flag |
| **Auditoría** | ✅ Logs (type: payment_reminder_sent) | ✅ Logs (type: reminder_72h_sent, etc) | ✅ Logs (type: post_event_survey_sent, coupon_generated) |
| **Version n8n** | 1.2 | 1.2 | 1.2 |

---

## Estructura Nodo-por-Nodo

### Sub-flujo A: Pago Pendiente

```
├─ Trigger: A_ScheduleTrigger (cada 15 min)
│
├─ RAMA 1 (6h + Envío):
│  ├─ A0_CalcCutoff_6h (Function: calcula hace 6h)
│  ├─ A1_HTTP_GetAwaitingPayments (HTTP: query awaiting_payment)
│  ├─ A2_SplitBatch_AwaitingPayments (Split: 20/batch)
│  ├─ A3_GetCustomer_AwaitingPayment (Supabase GET)
│  ├─ A4_CheckIdempotency_AwaitingPayment (Function: payment reminder logic)
│  ├─ A5_SendPaymentReminder (evolutionApi: WhatsApp)
│  ├─ A6_UpdateReservationReminder (Supabase UPDATE: reminder_count++)
│  └─ A7_InsertReservationLog_AwaitingPayment (Supabase INSERT: log)
│
└─ RAMA 2 (24h + Expiración):
   ├─ A0_CalcCutoff_24h (Function: calcula hace 24h)
   ├─ A8_HTTP_GetAwaitingPayments_24h (HTTP: query)
   ├─ A9_ExpireReservation_Update (Supabase UPDATE: status=expired)
   └─ A7_InsertReservationLog_Expired (Supabase INSERT: log)
```

**Total Nodos:** 10
**Parallelismo:** 2 ramas (6h y 24h) en paralelo desde trigger

---

### Sub-flujo B: Pre-Evento (72h/24h/2h)

```
├─ Trigger: B_ScheduleTrigger (cada 15 min)
│
├─ RAMA 72H:
│  ├─ B0_CalcWindow_72h (Function: ±30min around +72h)
│  ├─ B1_HTTP_Get72h (HTTP: query confirmed events)
│  ├─ B1_SplitBatch_72h (Split: 20/batch)
│  ├─ B1_GetCustomer_72h (Supabase GET)
│  ├─ B1_CheckReminderTags_72h (Function: idempotency + payload)
│  ├─ B1_SendReminder_72h (evolutionApi: WhatsApp)
│  ├─ B1_UpdateReservationTags_72h (Supabase UPDATE: push 'r72')
│  └─ B1_InsertReservationLog_72h (Supabase INSERT: log)
│
├─ RAMA 24H: (idéntica a 72h, cambia ventana y tag 'r24')
│
└─ RAMA 2H: (idéntica a 72h, cambia ventana y tag 'r2')
```

**Total Nodos:** 13 (3 ramas × 4 nodos cada una + 1 trigger)
**Parallelismo:** 3 ramas (72h, 24h, 2h) en paralelo desde trigger

---

### Sub-flujo C: Post-Evento (Encuesta + Cupón) ✅ NUEVO

```
├─ Trigger: C_ScheduleTrigger (cada 15 min)
│
└─ RAMA Única (Secuencial):
   ├─ C0_CalcWindow_PostEvent (Function: ventana 24-48h)
   ├─ C1_HTTP_GetCompletedForSurvey (HTTP: query completed)
   ├─ C1_SplitBatch_PostEvent (Split: 20/batch)
   ├─ C2_GetCustomer_PostEvent (Supabase GET)
   ├─ C3_BuildSurveyPayload (Function: survey + idempotency)
   ├─ C4_SendSurvey (evolutionApi: WhatsApp)
   ├─ C5_UpdateReservationSurveySent (Supabase UPDATE: flag)
   ├─ C6_InsertReservationLog_SurveySent (Supabase INSERT: log)
   ├─ C7_GenerateCoupon (Function: coupon generation)
   ├─ C8_UpdateCustomerCoupon (Supabase UPDATE: add coupon)
   └─ C9_InsertReservationLog_CouponGenerated (Supabase INSERT: log)
```

**Total Nodos:** 11
**Parallelismo:** Secuencial (1 rama)

---

## Patrón Común (n8n Standard)

Todos los sub-flujos siguen este patrón de 8 pasos:

```
1. Function: Calcular ventana temporal
2. HTTP GET: Consultar Supabase (filtros temporales/status)
3. SplitInBatches: Iterar en lotes de 20
4. Supabase GET: Obtener customer data (join)
5. Function: Verificar idempotencia + construir payload
6. evolutionApi: Enviar mensaje WhatsApp
7. Supabase UPDATE: Actualizar estado/tags/flags
8. Supabase INSERT: Auditoría en reservation_logs
```

**Variaciones:**
- A: Tiene rama extra para expiración (Supabase UPDATE + INSERT log)
- B: Repite patrón 3 veces (72h, 24h, 2h)
- C: Patrón + generación de cupón (2 nodos extra: Function + UPDATE + INSERT)

---

## Comparativa Técnica

### Tabla de Tipos de Nodo

| Tipo de Nodo | A | B | C | Propósito |
|--------------|---|---|---|-----------|
| scheduleTrigger | 1 | 1 | 1 | Dispara cada 15 min |
| function | 2 | 6 | 3 | Lógica custom (JS) |
| httpRequest | 2 | 3 | 1 | Consulta Supabase REST |
| splitInBatches | 2 | 3 | 1 | Procesa en lotes |
| supabase (GET) | 2 | 3 | 1 | Obtiene customer |
| evolutionApi | 2 | 3 | 1 | Envía WhatsApp |
| supabase (UPDATE) | 2 | 3 | 2 | Actualiza reserva/customer |
| supabase (INSERT) | 2 | 3 | 2 | Registra audit log |

---

## Flujo de Datos Comparado

### A: Pago Pendiente (Rama 6h)

```
Input: awaiting_payment + created_at <= 6h ago
Process:
  - Consulta customers
  - Verifica reminder_count (idempotencia)
  - Construye mensaje (IBAN/Bizum)
Output:
  - Envía WhatsApp
  - reminder_count++
  - Log: payment_reminder_sent
```

### B: Pre-Evento 72h (Ejemplo de rama)

```
Input: confirmed + event_at ≈ +72h (±30min)
Process:
  - Consulta customers
  - Verifica 'r72' en reminder_tags (idempotencia)
  - Construye mensaje (hora, ubicación, checklist)
Output:
  - Envía WhatsApp
  - Añade 'r72' a reminder_tags
  - Log: reminder_72h_sent
```

### C: Post-Evento Encuesta

```
Input: completed + event_at between -48h y -24h + sent_post_survey=false
Process:
  - Consulta customers
  - Verifica sent_post_survey (idempotencia)
  - Construye mensaje (link encuesta)
  - Genera cupón único
Output:
  - Envía WhatsApp con encuesta
  - Marca sent_post_survey=true
  - Añade cupón a customer.coupons
  - Log: post_event_survey_sent + coupon_generated
```

---

## Idempotencia: Estrategias Diferentes

### Estrategia A: Contador (`reminder_count`)

```sql
-- Verificación
IF reminder_count == 0 THEN SEND

-- Actualización
UPDATE reminder_count = reminder_count + 1
```

**Ventajas:** Simple, permite múltiples envíos
**Desventajas:** Requiere lógica extra para "no reenviar"

---

### Estrategia B: Array de Tags (`reminder_tags`)

```sql
-- Verificación
IF 'r72' NOT IN reminder_tags THEN SEND

-- Actualización
UPDATE reminder_tags = array_append(reminder_tags, 'r72')
```

**Ventajas:** Escala a múltiples recordatorios sin duplicar
**Desventajas:** Requiere tipo jsonb/text[]

---

### Estrategia C: Flag Booleano (`sent_post_survey`)

```sql
-- Verificación
IF sent_post_survey != true THEN SEND

-- Actualización
UPDATE sent_post_survey = true
```

**Ventajas:** Más eficiente, simple
**Desventajas:** Solo 1 encuesta por reserva (suficiente)

---

## Base de Datos: Campos Requeridos

### Tabla `reservations`

| Campo | A | B | C |
|-------|---|---|---|
| id | ✅ | ✅ | ✅ |
| status | ✅ (awaiting_payment) | ✅ (confirmed) | ✅ (completed) |
| customer_id | ✅ | ✅ | ✅ |
| created_at | ✅ | — | — |
| event_at | — | ✅ | ✅ |
| reminder_count | ✅ | — | — |
| last_reminder_sent | ✅ | ✅ | ✅ |
| reminder_tags | — | ✅ | — |
| sent_post_survey | — | — | ✅ |
| contact_phone | ✅ | ✅ | ✅ |
| activity | ✅ | ✅ | ✅ |
| location | — | ✅ | ✅ |
| provider_contact | — | ✅ | — |
| provider_phone | — | ✅ | — |
| checklist | — | ✅ | — |

### Tabla `customers`

| Campo | A | B | C |
|-------|---|---|---|
| id | ✅ | ✅ | ✅ |
| phone | ✅ | ✅ | ✅ |
| phone_customer | ✅ | ✅ | ✅ |
| name | ✅ | ✅ | — |
| coupons | — | — | ✅ |

### Tabla `reservation_logs`

Idéntica para todos (audit trail):

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | UUID | Auto |
| reservation_id | TEXT | Ref a reserva |
| type | TEXT | payment_reminder_sent, reminder_72h_sent, etc |
| payload | JSONB | Datos de entrada |
| result | JSONB | Resultado de acción |
| created_at | TIMESTAMPTZ | Auto |

---

## Credenciales Necesarias

### Supabase VPS Anon (ID: `hbmJKvqzpdcycHZJ`)

| Sub-flujo | Nodos Usados | Operaciones |
|-----------|--------------|-------------|
| A | A3, A6, A7 | GET, UPDATE, INSERT |
| B | B1_Get*_72h/24h/2h, etc | GET, UPDATE, INSERT |
| C | C2, C5, C6, C8, C9 | GET, UPDATE, INSERT |

**Total de operaciones Supabase:** ~100/15min en producción

### Evolution API (ID: `L5nMVi2DIiSZj75z`)

| Sub-flujo | Nodo | Propósito |
|-----------|------|----------|
| A | A5_SendPaymentReminder | Recordatorio pago |
| B | B1_SendReminder_72h/24h/2h | Recordatorio evento |
| C | C4_SendSurvey | Encuesta |

**Total de mensajes WhatsApp:** ~50-100/15min en producción

---

## Timing de Ejecución (Paralelo)

```
T+0 min: Schedule Trigger dispara
T+0-5 min: A ejecuta (8 nodos, 1-2 ramas)
T+0-5 min: B ejecuta (13 nodos, 3 ramas paralelo)
T+0-5 min: C ejecuta (11 nodos, 1 rama)
           ↑ Todos en PARALELO desde Schedule Trigger
T+5 min: Todos completan, esperar 10 min hasta T+15
T+15 min: Vuelve a disparar Schedule Trigger
```

**Tiempo total recomendado:** < 5 minutos (3 workflows × 20 reservas/lote = 100 total)

---

## Extensibilidad Futura

### Sub-flujo D: Reconciliación (Planeado)

Patrón igual a A/B/C pero con queries más complejas:
- Comparar comprobantes en S3 vs reservations
- Identificar discrepancias
- Generar tareas internas

### Sub-flujo E: Mantenimiento (Planeado)

Patrón similar pero con operaciones de limpieza:
- Archivar reservas antiguas
- Generar reportes
- Limpiar datos temporales

---

## Resumen de Cambios (v1.0 → Futuro)

| Componente | Estado | Próximo |
|-----------|--------|--------|
| Sub-flujo A | ✅ Completo | D (Reconciliación) |
| Sub-flujo B | ✅ Completo | B2 (Recordatorios adicionales) |
| Sub-flujo C | ✅ **Nuevo** | C (Survey response handler) |
| Master Workflow | ✅ Actualizado | Agregar D, E |
| DB Schema | ✅ Completo | Agregar reports table |
| Docs | ✅ Completo | Agregar troubleshooting |

---

## Checklist de Compatibilidad

- [x] Todos usan mismo Supabase credential
- [x] Todos usan mismo Evolution API credential
- [x] Todos siguen patrón n8n estándar
- [x] Todos generan logs en `reservation_logs`
- [x] Todos tienen idempotencia
- [x] Todos procesan en lotes de 20
- [x] Todos usan SplitInBatches
- [x] Todos ejecutan cada 15 minutos
- [x] Todos usan variables de entorno SUPABASE_*
- [x] Todos referencian correctamente nodos previos

---

## Performance Esperado

### Sub-flujo A
- **Tiempo:** 2-3 min / 50 reservas
- **Tasa:** ~1000/hora
- **Operaciones DB:** 100-150 SELECT/UPDATE/INSERT

### Sub-flujo B
- **Tiempo:** 3-4 min / 50 reservas × 3 ventanas
- **Tasa:** ~900/hora (paralelo)
- **Operaciones DB:** 150-200 SELECT/UPDATE/INSERT

### Sub-flujo C
- **Tiempo:** 2-3 min / 50 reservas
- **Tasa:** ~1000/hora
- **Operaciones DB:** 100-150 SELECT/UPDATE/INSERT × 2 (survey + coupon)

---

## Referencias Cruzadas

Archivos relacionados:
- `1.17.followup-workflow-guideline.md` — Especificación completa
- `subflow-C-validation-guide.md` — Tests nodo-por-nodo
- `SUBFLOW-C-README.md` — Quick start C
- `wf_followup_subflow_A.json` — Implementación A
- `wf_followup_subflow_B.json` — Implementación B
- `wf_followup_subflow_C.json` — Implementación C ✅ **NUEVO**
- `wf_followup.json` — Master workflow

---

**Versión:** 1.0
**Fecha:** 28 de Noviembre de 2024
**Status:** ✅ Todos Sub-flujos A, B, C Implementados
