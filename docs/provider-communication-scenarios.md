# Escenarios de Comunicación con Proveedores - Resumen Completo

**Fecha:** 11 de octubre de 2025  
**Basado en:** reunion-1.txt, PRDs, arquitectura, Historia 1.16

---

## 📋 RESUMEN EJECUTIVO

El sistema debe consultar proveedores cuando la información **NO está disponible** en la base de datos o base vectorial (RAG). Los escenarios identificados son:

---

## 🔍 ESCENARIOS IDENTIFICADOS

### **Escenario 1: Consulta de Información Específica de Actividad**
**Trigger:** Cliente pregunta algo que **NO está en la ficha de actividad ni en RAG**

**Flujo:**
```
Customer → "¿Se permiten mascotas?"
    ↓
AI Agent consulta:
    1. Base de datos activities (campo: description, metadata)
    2. Base vectorial RAG (activity_faq) - búsqueda semántica
    ↓
SI encuentra respuesta → Responde directamente
SI NO encuentra → Consulta al proveedor
```

**Ejemplo de la reunión:**
> "Por ejemplo, el surf me pregunta si incluye neopreno. Entonces, si tú en la ficha no ves bien que incluye neopreno o no, tiene o sea, la idea tiene que preguntar al proveedor."

**Características:**
- ✅ Respuesta del proveedor se **guarda en `activity_faq`** (RAG)
- ✅ Con **embedding vectorial** para búsquedas futuras
- ✅ Con **fecha de expiración** (`expires_at`) para caducidad
- ✅ Campos: `question`, `answer`, `question_embedding`, `source`, `confidence_score`, `expires_at`

**Ejemplos de preguntas típicas:**
- "¿Se permiten mascotas?"
- "¿Incluye neopreno/material?"
- "¿Hay restricciones de edad?"
- "¿Se puede llevar comida?"
- "¿Hay parking disponible?"

---

### **Escenario 2: Consulta de Disponibilidad**
**Trigger:** Cliente pregunta por **fechas específicas** y no hay sistema automático de disponibilidad

**Flujo:**
```
Customer → "¿Hay disponibilidad para el 15 de diciembre?"
    ↓
AI Agent verifica:
    1. Base de datos: activity_availability (si existe)
    2. SI NO hay sistema automático → Consulta al proveedor
    ↓
Proveedor responde: "Sí, disponible" o "No, ocupado"
    ↓
Sistema registra en provider_notifications + actualiza estado
```

**Características:**
- ⚠️ **NO se guarda en RAG** (la disponibilidad cambia constantemente)
- ✅ Se registra en `provider_notifications` para trazabilidad
- ✅ Posible futuro: tabla `activity_availability` para gestión automática

**Nota de la reunión:**
> "Consulta de disponibilidad (proveedor / BDD / manual)"

---

### **Escenario 3: Confirmación/Notificación de Reserva**
**Trigger:** Reserva confirmada (pago verificado)

**Flujo:**
```
Sistema confirma reserva (reservation.status = 'confirmed')
    ↓
Notifica automáticamente al proveedor:
    - WhatsApp: "Nueva reserva confirmada..."
    - Email: Template con detalles completos
    ↓
Registra en provider_notifications (action='reservation_confirmed')
```

**Características:**
- ✅ **Notificación automática** (no pregunta, solo informa)
- ✅ Incluye: actividad, fechas, número de personas, contacto cliente
- ✅ Se envía por **WhatsApp + Email**
- ✅ Se registra en `provider_notifications` para auditoría

**Cita del PRD:**
> "Post-confirmación → Notificación proveedor + email cliente"

---

### **Escenario 4: Actualización de Precios (Crítico)**
**Trigger:** Proveedor informa cambio de precio durante consulta

**Flujo:**
```
AI Agent consulta proveedor: "¿Precio para 4 personas el 20/12?"
    ↓
Proveedor responde: "80€/noche pero en Navidad es 120€"
    ↓
Sistema detecta CAMBIO DE PRECIO (action_critical=true)
    ↓
Sistema solicita confirmación explícita:
    "Para confirmar el cambio de precio a 120€, responde OK. REF:ABC123XY"
    ↓
Proveedor responde "OK"
    ↓
Sistema actualiza activities.base_price_cents o pricing_rule
    ↓
Registra en audit_log + provider_notifications
```

**Características:**
- ⚠️ **ACCIÓN CRÍTICA** - Requiere confirmación explícita "OK"
- ⚠️ **NO se guarda en RAG** - Se actualiza en tabla `activities` o `pricing_rules`
- ✅ Se incluye **REF token** para correlación
- ✅ Se registra cambio en `audit_log` (before/after)
- ✅ Se actualiza `provider_notifications.status = 'confirmed'`

**Nota importante:**
> "Para acciones críticas (p.ej., cambio de precio), el sistema solicita al proveedor una confirmación explícita (p.ej., 'Responde OK para proceder')"

---

### **Escenario 5: Modificación de Capacidad/Disponibilidad**
**Trigger:** Proveedor informa cambio en capacidad o cierre temporal

**Flujo:**
```
Proveedor (inicia o responde): "La casa rural está cerrada del 1-15 enero"
    ↓
Sistema interpreta con AI Agent:
    - intent: 'modify'
    - proposed_db_update: { available: false, date_range: [...] }
    ↓
SI es cambio crítico → Solicita confirmación "OK"
    ↓
Actualiza tabla activities o activity_availability
    ↓
Notifica al cliente si hay reservas afectadas
```

**Características:**
- ⚠️ **ACCIÓN CRÍTICA** - Requiere confirmación
- ⚠️ **NO se guarda en RAG** - Se actualiza en BD
- ✅ Puede afectar reservas existentes
- ✅ Trigger de notificación a clientes afectados

---

### **Escenario 6: Consultas Ambiguas o Complejas**
**Trigger:** Mensaje del proveedor que el AI Agent no puede interpretar con confianza

**Flujo:**
```
Proveedor responde: "Bueno, depende... si son menos de 6 puede ser..."
    ↓
AI Agent interpreta:
    - intent: 'ambiguous'
    - confidence: 0.4
    ↓
Sistema activa: delegacion_humano_provider
    ↓
Operador humano revisa y resuelve manualmente
```

**Características:**
- ⚠️ **Requiere intervención humana**
- ✅ Se registra en `provider_notifications.status = 'requires_manual_review'`
- ✅ Dashboard muestra alerta para operador

---

### **Escenario 7: Pregunta del Proveedor al Sistema**
**Trigger:** Proveedor inicia conversación con pregunta

**Flujo:**
```
Proveedor → "¿Cuántas reservas tengo confirmadas para diciembre?"
    ↓
Sistema identifica como proveedor (por phone_number en tabla providers)
    ↓
AI Agent interpreta intent: 'provider_query'
    ↓
Consulta reservations WHERE provider_id = X AND status = 'confirmed'
    ↓
Responde: "Tienes 8 reservas confirmadas para diciembre"
```

**Características:**
- ✅ **Proveedor como usuario activo** (no solo receptor)
- ✅ Consultas permitidas: reservas, disponibilidad, pagos pendientes
- ✅ Se registra en `provider_notifications` con `action = 'provider_query'`

---

### **Escenario 8: Rechazo de Solicitud**
**Trigger:** Proveedor rechaza una consulta o solicitud

**Flujo:**
```
Sistema pregunta: "¿Disponibilidad para 12 personas el 25/12?"
    ↓
Proveedor responde: "No, completamente lleno"
    ↓
AI Agent interpreta:
    - intent: 'reject'
    - reasoning: "Fully booked"
    ↓
Sistema notifica al cliente: "Lo siento, no hay disponibilidad..."
    ↓
Sistema ofrece alternativas (otras actividades similares)
```

**Características:**
- ✅ **NO es crítico** (no requiere confirmación OK)
- ✅ Trigger de búsqueda de alternativas
- ✅ Se registra en `provider_notifications.status = 'rejected'`

---

## 📊 MATRIZ DE DECISIÓN: ¿DÓNDE SE GUARDA LA RESPUESTA?

| Escenario | ¿Se guarda en RAG? | ¿Se actualiza BD? | ¿Requiere confirmación? | Tabla destino |
|-----------|-------------------|-------------------|-------------------------|---------------|
| Información específica (mascotas, material) | ✅ SÍ | ❌ NO | ❌ NO | `activity_faq` |
| Disponibilidad por fechas | ❌ NO | ⚠️ Opcional | ❌ NO | `provider_notifications` |
| Notificación reserva | ❌ NO | ❌ NO | ❌ NO | `provider_notifications` |
| Cambio de precio | ❌ NO | ✅ SÍ | ✅ SÍ | `activities`, `audit_log` |
| Cambio capacidad/disponibilidad | ❌ NO | ✅ SÍ | ✅ SÍ | `activities`, `activity_availability` |
| Respuesta ambigua | ❌ NO | ❌ NO | ⚠️ Manual | `provider_notifications` |
| Pregunta del proveedor | ❌ NO | ❌ NO | ❌ NO | `provider_notifications` |
| Rechazo | ❌ NO | ❌ NO | ❌ NO | `provider_notifications` |

---

## 🎯 CAMPOS CLAVE EN `provider_notifications`

```sql
CREATE TABLE public.provider_notifications (
    id uuid PRIMARY KEY,
    reservation_id text,                  -- Si aplica
    provider_id text,                     -- Siempre
    provider_phone text NOT NULL,
    action text NOT NULL,                 -- Tipo de acción
    payload jsonb,                        -- Contexto de la solicitud
    ref_token varchar(8) NOT NULL UNIQUE, -- Para correlación
    message_id text,                      -- WhatsApp message ID
    sent_at timestamptz,
    status text DEFAULT 'pending',        -- pending/sent/confirmed/rejected
    provider_response_raw jsonb,          -- Respuesta cruda del proveedor
    provider_response_interpretation jsonb, -- Interpretación del AI Agent
    linked_client_message_id text,        -- Para notificar al cliente
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);
```

---

## 🔄 FLUJO GENERAL SIMPLIFICADO

```
1. TRIGGER
   └─ Cliente pregunta o sistema necesita consultar

2. VERIFICACIÓN EN BD/RAG
   ├─ ✅ SI encuentra → Responde directamente
   └─ ❌ NO encuentra → Consulta proveedor

3. CONSULTA AL PROVEEDOR
   ├─ Genera mensaje con AI Agent
   ├─ Incluye REF token único
   ├─ Envía por WhatsApp
   └─ Registra en provider_notifications

4. RESPUESTA DEL PROVEEDOR
   ├─ Sistema correlaciona con REF token
   ├─ AI Agent interpreta intent
   └─ Decide acción:
       ├─ Información → Guarda en activity_faq (RAG)
       ├─ Cambio crítico → Solicita confirmación OK
       ├─ Cambio no crítico → Actualiza BD directamente
       ├─ Ambiguo → Delegación humana
       └─ Rechazo → Notifica cliente + ofrece alternativas

5. ACTUALIZACIÓN Y NOTIFICACIÓN
   ├─ Actualiza provider_notifications.status
   ├─ Si aplica: actualiza BD (activities, etc.)
   ├─ Si aplica: guarda en RAG (activity_faq)
   └─ Notifica al cliente con respuesta procesada
```

---

## 📝 NOTAS IMPORTANTES DE LA REUNIÓN

### Sobre redundancia y contexto:
> "Por ejemplo, sobre una actividad, ¿no? Por ejemplo, actividad del surf. Oye, se puede llevar más cotas. Pues al proveedor le llegara un mensaje. Hola, un cliente me está preguntando por esta actividad. Se pueden llevar más cotas. Si se podrían llevar más cotas, tienen que modular un poco el mensaje. ¿Qué pasa? Si el cliente pregunta otra vez, al proveedor no le puede llegar otra vez el mismo mensaje."

**Implementación:**
- ✅ Primero buscar en `activity_faq` (RAG) antes de preguntar al proveedor
- ✅ Usar embeddings para búsqueda semántica de preguntas similares
- ✅ Solo consultar proveedor si NO hay respuesta en caché

### Sobre caducidad de respuestas:
> "Incluso como tenemos bases de datos, puede haber por cada actividad. Se pueden guardar las preguntas frecuentes que ya se han hecho para usarlas con otros clientes directamente. Es decir, una vez una persona pregunta si se pueden llevar más cotas, el proveedor dice que no. Pues la siguiente vez también va a ser que no. Entonces, ya puede usar directamente la respuesta que ya recibió en su momento. Ahora que ver cuando caducan. ¿Sabes? Para que no sea después de un año, que igual cambia la actividad."

**Implementación:**
- ✅ Campo `expires_at` en `activity_faq`
- ✅ Política de caducidad: 6 meses por defecto
- ✅ Admin puede actualizar manualmente si cambian políticas

### Sobre lenguaje natural:
> "Ahora mismo, a todo lo que necesitamos es que este es un lenguaje muy natural. Entonces, por ejemplo, la respuesta puede ser ahora mismo no tengo esa información, pero lo que voy a hacer es que lo comprebo con el anfitrión local y te digo algo."

**Implementación:**
- ✅ AI Agent genera mensajes naturales
- ✅ Evita decir "consultando base de datos"
- ✅ Usa: "anfitrión local", "proveedor", "verifico con el equipo"

---

## 🚀 WORKFLOWS INVOLUCRADOS

1. **wf_inbound_router_v1** - Detecta necesidad de consultar proveedor
2. **wf_notify_provider_whatsapp_v1** ✅ (Ya implementado) - Envía consulta
3. **wf_provider_reply_handler_v1** 🔄 (En desarrollo - Historia 1.16) - Procesa respuesta

---

## ✅ RESUMEN DE ACCIONES POR ESCENARIO

| Escenario | AI Agent Prompt Template | Requiere OK | Destino BD | Destino RAG |
|-----------|-------------------------|-------------|------------|-------------|
| Info específica | "Hola {provider}, cliente pregunta sobre {activity}: {question}" | ❌ | - | `activity_faq` |
| Disponibilidad | "Hola {provider}, ¿disponibilidad {activity} para {dates}?" | ❌ | - | - |
| Reserva confirmada | "Nueva reserva {activity}: {details}" | ❌ | - | - |
| Cambio precio | "Confirma cambio precio {activity} a {new_price}. Responde OK. REF:{token}" | ✅ | `activities` | - |
| Cambio capacidad | "Confirma cambio capacidad {activity} a {new_cap}. Responde OK. REF:{token}" | ✅ | `activities` | - |
| Ambiguo | (Delegación humana) | ⚠️ | - | - |
| Pregunta proveedor | (AI responde con datos del sistema) | ❌ | - | - |
| Rechazo | (AI notifica cliente + alternativas) | ❌ | - | - |

---

**Última actualización:** 11 de octubre de 2025  
**Autor:** James (Dev Agent)  
**Basado en:** reunion-1.txt, PRDs, entities-mvp.md, Historia 1.16
