# Sub-flujo C: Post-Evento (Encuesta y Cupón) 📋

## Estado: ✅ Implementado y Listo para Importar

**Fecha:** 28 de Noviembre de 2024
**Versión:** 1.0
**Archivo Principal:** `orchestrator/workflows/wf_followup_subflow_C.json`

---

## 📋 Descripción Rápida

El Sub-flujo C envía encuestas de satisfacción a clientes 24-48 horas después de completar su reserva, genera cupones automáticamente basados en respuestas, y registra toda la actividad para auditoría.

**Ciclo de Ejecución:** Cada 15 minutos (configurable)
**Patrón:** Idéntico a Sub-flujos A y B
**Nodos:** 11 nodos completamente funcionales
**Dependencias:** Supabase + Evolution API

---

## 🚀 Pasos para Importar en n8n

### Paso 1: Importar el Workflow

1. Abre n8n en tu instancia
2. Clic en **"Create new"** → **"Workflow"**
3. Clic en el icono **"⋮"** (tres puntos) → **"Import from file"**
4. Selecciona el archivo:
   ```
   orchestrator/workflows/wf_followup_subflow_C.json
   ```
5. Clic en **"Import"**

### Paso 2: Verificar Credenciales

El workflow usa 2 credenciales. Verifica que estén configuradas en n8n:

**Opción A: Si ya existen (reutilización)**
- ✅ Si usaste Sub-flujos A y B, ya tienes estas credenciales
- El workflow las referenciará automáticamente por ID
- **IDs esperados:**
  - Supabase: `hbmJKvqzpdcycHZJ` (Supabase VPS Anon)
  - Evolution: `L5nMVi2DIiSZj75z` (Evolution account)

**Opción B: Si necesitas crearlas**

1. **Crear Credential: Supabase**
   - Nombre: "Supabase VPS Anon"
   - API Key: Tu `SUPABASE_ANON_KEY`
   - URL: Tu `SUPABASE_URL`
   - Guarda el ID que n8n asigna

2. **Crear Credential: Evolution API**
   - Nombre: "Evolution account"
   - API Key: Tu token de Evolution
   - Base URL: Configurado según tu instancia

### Paso 3: Editar Nodos si es Necesario

**Solo si usaste IDs diferentes en Paso 2:**

1. Abre cada nodo que referencia credenciales:
   - `C2_GetCustomer_PostEvent`
   - `C5_UpdateReservationSurveySent`
   - `C6_InsertReservationLog_SurveySent`
   - `C8_UpdateCustomerCoupon`
   - `C9_InsertReservationLog_CouponGenerated`
   - `C4_SendSurvey`

2. En cada nodo, selecciona la credencial correcta de tu dropdown

### Paso 4: Actualizar Master Workflow

**Ya está hecho en el archivo `wf_followup.json`**, pero verifica:

1. Abre `orchestrator/workflows/wf_followup.json` en n8n
2. Debería tener 3 nodos ExecuteWorkflow:
   - ✅ Execute Subflow A (Payment Reminders)
   - ✅ Execute Subflow B (Pre-event Reminders)
   - ✅ Execute Subflow C (Post-event Surveys & Coupons) ← NUEVO
3. Todos conectados en paralelo desde Schedule Trigger

### Paso 5: Verificar Variables de Entorno

El workflow usa variables de entorno. Configuradas en tu n8n:

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key-here
```

**Verificación:** En n8n, Settings → Environment Variables, confirma que existen.

### Paso 6: Cambios en Base de Datos (Una sola vez)

**Añade campos a tabla `reservations` si no existen:**

```sql
ALTER TABLE public.reservations
ADD COLUMN IF NOT EXISTS sent_post_survey BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS last_survey_sent TIMESTAMP WITH TIME ZONE;
```

**Verifica que tabla `customers` tiene campo `coupons`:**

```sql
-- Si no existe:
ALTER TABLE public.customers
ADD COLUMN IF NOT EXISTS coupons JSONB DEFAULT '[]';

-- O si prefieres array text:
-- ADD COLUMN IF NOT EXISTS coupons TEXT[] DEFAULT '{}';
```

**Verifica que tabla `reservation_logs` existe:**

```sql
-- Si no existe, créala:
CREATE TABLE IF NOT EXISTS public.reservation_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reservation_id TEXT NOT NULL,
  type TEXT NOT NULL,
  payload JSONB,
  result JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### Paso 7: Test Manual Rápido

1. **Crear reserva de prueba** (en Supabase SQL Editor):
```sql
INSERT INTO reservations (
  status, event_at, customer_id, activity,
  sent_post_survey, created_at, amount_total
) VALUES (
  'completed',
  now() - interval '36 hours',  -- Hace 36h (dentro ventana 24-48h)
  (SELECT id FROM customers LIMIT 1),  -- O el ID de cliente real
  'Test Activity for Survey',
  false,
  now(),
  50.00
);
```

2. **Ejecutar Workflow manualmente** en n8n:
   - Abre el Sub-flujo C
   - Clic en **"Execute Workflow"** (play button arriba a la derecha)
   - Espera completarse (debe tomar ~3-5 segundos)

3. **Verificar resultados:**
   - ✅ Si ve 1+ nodos verdes → Éxito
   - ❌ Si ve nodos rojos → Revisar logs (clic en el nodo rojo)

### Paso 8: Activar en Producción

1. Abre el Sub-flujo C en n8n
2. Clic en **"Active"** toggle (arriba derecha) → **Activar**
3. Haz lo mismo con master workflow `wf_followup.json`
4. Verifica que elige **"Trigger Webhook, polling, intervals"** mode

---

## 🔍 Estructura del Workflow

```
C_ScheduleTrigger (cada 15 min)
    ↓
C0_CalcWindow_PostEvent (calcula 24-48h)
    ↓
C1_HTTP_GetCompletedForSurvey (consulta Supabase)
    ↓
C1_SplitBatch_PostEvent (procesa en lotes de 20)
    ├─→ C2_GetCustomer_PostEvent
    ├─→ C3_BuildSurveyPayload (con idempotencia)
    ├─→ C4_SendSurvey (WhatsApp)
    ├─→ C5_UpdateReservationSurveySent
    ├─→ C6_InsertReservationLog_SurveySent
    ├─→ C7_GenerateCoupon
    ├─→ C8_UpdateCustomerCoupon
    └─→ C9_InsertReservationLog_CouponGenerated
```

**Flujo:** Lineal/secuencial dentro del loop de SplitInBatches

---

## 🔑 Configuraciones Clave

### Survey Link (IMPORTANTE)

En nodo `C3_BuildSurveyPayload`, línea:
```javascript
const survey_link = `https://forms.example.com/survey/${survey_id}...`;
```

**Cambiar `https://forms.example.com/survey/` por tu URL real:**

Opciones populares:
- Google Forms: `https://docs.google.com/forms/d/e/{FORM_ID}/viewform`
- Typeform: `https://your-form.typeform.com`
- Jotform: `https://form.jotform.com/{FORM_ID}`
- Custom: Tu endpoint

### Valor del Cupón

En nodo `C7_GenerateCoupon`:
```javascript
const coupon_value = 15;  // 15% de descuento
```

Cambiar según tu política (15% = recomendado).

### Teléfono del Cliente

El workflow busca en este orden:
1. `customer.phone`
2. `customer.phone_customer`
3. `reservation.contact_phone`

**Asegurar que al menos uno está poblado en tu DB.**

---

## 📊 Ejemplo de Datos en Base de Datos

### Antes (Reserva lista para encuesta)
```sql
SELECT id, status, event_at, sent_post_survey, customer_id
FROM reservations
WHERE id = 'res-123';

-- Output:
-- id            | status    | event_at           | sent_post_survey | customer_id
-- res-123       | completed | 2024-11-27 10:28   | false            | cust-456
```

### Después (Post ejecución)
```sql
SELECT id, status, sent_post_survey, last_survey_sent
FROM reservations WHERE id = 'res-123';

-- Output:
-- id      | status    | sent_post_survey | last_survey_sent
-- res-123 | completed | true             | 2024-11-28 10:28:35.123+00

SELECT * FROM reservation_logs
WHERE reservation_id = 'res-123' AND type IN ('post_event_survey_sent', 'coupon_generated');

-- Output:
-- id          | reservation_id | type                    | created_at
-- log-001     | res-123        | post_event_survey_sent  | 2024-11-28 10:28:35
-- log-002     | res-123        | coupon_generated        | 2024-11-28 10:28:36

SELECT coupons FROM customers WHERE id = 'cust-456';

-- Output:
-- coupons
-- [{"code": "SURVEY_123456_ABC", "value": 15, "type": "percentage", ...}]
```

---

## 🧪 Tests Recomendados

Consulta el archivo **`subflow-C-validation-guide.md`** para:
- Test 1: Validar cálculo de ventana
- Test 2: Validar consulta de reservas
- Test 3: Validar construcción de encuesta
- Test 4: Validar envío
- Test 5: Validar idempotencia
- Test 6-9: Validar logs y cupones

---

## ⚠️ Puntos Críticos

### 1. Idempotencia
- **Mecanismo:** Flag `sent_post_survey` en DB
- **Efecto:** Si falla el envío, la encuesta se reintenta próximo ciclo
- **Seguridad:** Imposible enviar 2 veces si flow completa correctamente

### 2. Batch Processing
- **Tamaño:** 20 reservas/batch
- **Razón:** Evitar throttling de Supabase
- **Velocidad:** ~100 reservas/15 minutos máximo

### 3. Auditoría
- **Registros:** Cada acción genera log en `reservation_logs`
- **Trazabilidad:** Incluye `idempotency_key` para debugging
- **Retención:** Guardados en BD permanentemente

---

## 🔧 Troubleshooting

| Problema | Causa | Solución |
|----------|-------|----------|
| No se envían encuestas | No hay reservas en ventana 24-48h | Crear reserva de prueba con event_at hace 36h |
| Encuestas duplicadas | Flag `sent_post_survey` no actualiza | Revisar permisos en tabla reservations |
| Teléfono incorrecto | Campo vacío en DB | Verificar que al menos customer.phone está poblado |
| Cupón no se crea | Error en C7 function | Revisar logs de n8n (botón Execute Workflow) |
| URL survey inválida | forms.example.com hardcodeado | Cambiar en C3_BuildSurveyPayload |

---

## 📝 Checklist Final

- [ ] Archivo JSON importado en n8n
- [ ] Credenciales Supabase verificadas
- [ ] Credenciales Evolution API verificadas
- [ ] Variables de entorno SUPABASE_* definidas
- [ ] Columnas en Supabase creadas (sent_post_survey, coupons, etc)
- [ ] Survey URL actualizada en C3_BuildSurveyPayload
- [ ] Test manual ejecutado correctamente
- [ ] Master workflow (wf_followup.json) tiene nodo Execute Subflow C
- [ ] Ambos workflows activados (Active = true)
- [ ] Monitoreando logs en n8n

---

## 📚 Documentación Completa

Para detalles técnicos profundos, consulta:
- **`subflow-C-validation-guide.md`** — Guía de validación nodo por nodo
- **`1.17.followup-workflow-guideline.md`** — Especificación completa de diseño

---

## ✉️ Soporte

Si encuentras problemas:

1. Revisa los logs de n8n (clic en nodo rojo → "Show node error")
2. Verifica que las columnas en DB existen
3. Consulta `subflow-C-validation-guide.md` sección "Troubleshooting"
4. Verifica credenciales en n8n Settings

---

**Status:** Ready for Production ✅
