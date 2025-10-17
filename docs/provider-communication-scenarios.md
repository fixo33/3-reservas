# Escenarios de Comunicación con Proveedores - Resumen Completo

**Fecha:** 11 de octubre de 2025  
**Última actualización:** 11 de octubre de 2025 (migración `activity_faq` → `documents`)  
**Basado en:** reunion-1.txt, PRDs, arquitectura, Historia 1.16

---

## 📋 RESUMEN EJECUTIVO

El sistema debe consultar proveedores cuando la información **NO está disponible** en la base de datos o base vectorial (RAG). Los escenarios identificados son:

**NOTA TÉCNICA:** El sistema utiliza la tabla `documents` (esquema estándar LangChain) en lugar de una tabla custom `activity_faq`. Esto garantiza compatibilidad nativa con n8n Supabase Vector Store y máxima interoperabilidad.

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
    2. Base vectorial RAG (tabla documents) - búsqueda semántica
       ↓
       Usa nodo "Supabase Vector Store" con filtros:
       - metadata.faq_type = 'structured'
       - metadata.is_active = true
       - metadata.expires_at > now()
    ↓
SI encuentra respuesta → Responde directamente
SI NO encuentra → Consulta al proveedor
```

**Ejemplo de la reunión:**
> "Por ejemplo, el surf me pregunta si incluye neopreno. Entonces, si tú en la ficha no ves bien que incluye neopreno o no, tiene o sea, la idea tiene que preguntar al proveedor."

**Características:**
- ✅ Respuesta del proveedor se **guarda en tabla `documents`** (RAG compatible con n8n Vector Store)
- ✅ Con **embedding vectorial** en campo `embedding` (vector 1536 dims - OpenAI)
- ✅ Con **metadata JSONB** incluyendo `expires_at`, `activity_id`, `question`, `answer`
- ✅ Búsqueda semántica nativa con función `search_faq_documents()`
- ✅ Esquema estándar **LangChain** para máxima compatibilidad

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
| Información específica (mascotas, material) | ✅ SÍ | ❌ NO | ❌ NO | `documents` (RAG) |
| Disponibilidad por fechas | ❌ NO | ⚠️ Opcional | ❌ NO | `provider_notifications` |
| Notificación reserva | ❌ NO | ❌ NO | ❌ NO | `provider_notifications` |
| Cambio de precio | ❌ NO | ✅ SÍ | ✅ SÍ | `activities`, `audit_log` |
| Cambio capacidad/disponibilidad | ❌ NO | ✅ SÍ | ✅ SÍ | `activities`, `activity_availability` |
| Respuesta ambigua | ❌ NO | ❌ NO | ⚠️ Manual | `provider_notifications` |
| Pregunta del proveedor | ❌ NO | ❌ NO | ❌ NO | `provider_notifications` |
| Rechazo | ❌ NO | ❌ NO | ❌ NO | `provider_notifications` |

---

## 🔧 IMPLEMENTACIÓN TÉCNICA RAG

### Tabla `documents` - Compatible con n8n Supabase Vector Store

**Esquema LangChain estándar:**
```sql
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Campos estándar LangChain/n8n (NO modificar)
  content TEXT,              -- Full text: question + answer combinados
  metadata JSONB,            -- Structured data (activity_id, question, answer, etc.)
  embedding VECTOR(1536)     -- OpenAI text-embedding-3-small
);
```

**Estructura de Metadata para FAQs:**
```json
{
  "activity_id": "uuid-de-actividad",
  "question": "¿Se permiten mascotas?",
  "answer": "Sí, se permiten mascotas pequeñas con cargo adicional de 10€/día",
  "source": "provider_response",
  "confidence_score": 1.0,
  "expires_at": "2025-06-11T00:00:00Z",
  "is_active": true,
  "faq_type": "structured",
  "created_at": "2025-10-11T10:00:00Z"
}
```

**Funciones SQL Helper Disponibles:**

1. **`insert_faq_document()`** - Inserta FAQ con metadata estructurada
   ```sql
   SELECT insert_faq_document(
     '¿Incluye neopreno?',
     'Sí, incluimos neopreno completo en el precio',
     'activity-uuid-here',
     'provider_response',
     1.0,
     now() + interval '6 months'
   );
   ```

2. **`search_faq_documents()`** - Búsqueda semántica con filtros
   ```sql
   SELECT * FROM search_faq_documents(
     embedding_vector,
     activity_id := 'uuid',
     similarity_threshold := 0.8,
     max_results := 5
   );
   ```

3. **`match_documents()`** - Función estándar LangChain
   ```sql
   SELECT * FROM match_documents(
     query_embedding := embedding_vector,
     filter := '{"activity_id": "uuid", "is_active": true}'::jsonb
   );
   ```

**Índices para Performance:**
```sql
-- Vector similarity (HNSW)
CREATE INDEX idx_documents_embedding 
ON documents USING hnsw (embedding vector_cosine_ops);

-- Metadata filtering
CREATE INDEX idx_documents_activity_id 
ON documents USING btree ((metadata->>'activity_id'));

CREATE INDEX idx_documents_expires_at 
ON documents USING btree ((metadata->>'expires_at'));

-- General JSONB queries
CREATE INDEX idx_documents_metadata_gin 
ON documents USING gin (metadata);
```

**Integración n8n:**
- **Nodo:** "Supabase Vector Store" (modo `retrieve-as-tool`)
- **Configuración:**
  - Table name: `documents`
  - Embedding dimensions: 1536
  - Query name: `search_knowledge_base`
  - Top K: 5
  - Similarity threshold: 0.8
- **Filtros automáticos en metadata:**
  ```json
  {
    "faq_type": "structured",
    "is_active": true
  }
  ```
- **Compatible nativo** sin código custom
- **Búsqueda híbrida:** Vector similarity + metadata filters

**Ventajas vs tabla custom `activity_faq`:**
- ✅ Estándar LangChain - máxima interoperabilidad
- ✅ Compatible con todos los nodos n8n Vector Store
- ✅ Menos código custom en workflows
- ✅ Indexación HNSW optimizada out-of-the-box
- ✅ Migración fácil a otros sistemas RAG si es necesario

**Ejemplo de uso en workflow:**
```
Cliente pregunta: "¿Se permiten mascotas en la casa rural?"
    ↓
Nodo: Supabase Vector Store (retrieve-as-tool)
    ↓
Genera embedding de la pregunta
    ↓
Busca en documents con:
    - similarity_threshold: 0.8
    - filters: { faq_type: 'structured', is_active: true }
    ↓
SI similarity >= 0.8 → Devuelve metadata.answer
SI similarity < 0.8 → Continúa a consulta proveedor
```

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
       ├─ Información → Guarda en documents (RAG)
       ├─ Cambio crítico → Solicita confirmación OK
       ├─ Cambio no crítico → Actualiza BD directamente
       ├─ Ambiguo → Delegación humana
       └─ Rechazo → Notifica cliente + ofrece alternativas

5. ACTUALIZACIÓN Y NOTIFICACIÓN
   ├─ Actualiza provider_notifications.status
   ├─ Si aplica: actualiza BD (activities, etc.)
   ├─ Si aplica: guarda en RAG (tabla documents)
   └─ Notifica al cliente con respuesta procesada
```

---

## 📝 NOTAS IMPORTANTES DE LA REUNIÓN

### Sobre redundancia y contexto:
> "Por ejemplo, sobre una actividad, ¿no? Por ejemplo, actividad del surf. Oye, se puede llevar más cotas. Pues al proveedor le llegara un mensaje. Hola, un cliente me está preguntando por esta actividad. Se pueden llevar más cotas. Si se podrían llevar más cotas, tienen que modular un poco el mensaje. ¿Qué pasa? Si el cliente pregunta otra vez, al proveedor no le puede llegar otra vez el mismo mensaje."

**Implementación:**
- ✅ Primero buscar en tabla `documents` (RAG) antes de preguntar al proveedor
- ✅ Usar embeddings para búsqueda semántica de preguntas similares
- ✅ Solo consultar proveedor si NO hay respuesta en caché
- ✅ Integración nativa con nodo "Supabase Vector Store" de n8n

### Sobre caducidad de respuestas:
> "Incluso como tenemos bases de datos, puede haber por cada actividad. Se pueden guardar las preguntas frecuentes que ya se han hecho para usarlas con otros clientes directamente. Es decir, una vez una persona pregunta si se pueden llevar más cotas, el proveedor dice que no. Pues la siguiente vez también va a ser que no. Entonces, ya puede usar directamente la respuesta que ya recibió en su momento. Ahora que ver cuando caducan. ¿Sabes? Para que no sea después de un año, que igual cambia la actividad."

**Implementación:**
- ✅ Campo `expires_at` en metadata JSONB de tabla `documents`
- ✅ Política de caducidad: 6 meses por defecto
- ✅ Admin puede actualizar manualmente si cambian políticas
- ✅ Filtro automático en búsqueda: `expires_at > now()` o `expires_at IS NULL`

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

## 🔍 DETECCIÓN DE RESPUESTAS CITADAS

### **Problema Identificado:**
El endpoint `/chat/findMessages` de Evolution API **NO incluye información de mensajes citados (quoted messages)**. Los datos devueltos no contienen campos como `contextInfo.quotedMessage` que permitan identificar a qué mensaje específico está respondiendo el proveedor.

### **Solución Recomendada: Webhooks de Evolution API**

**✅ Los webhooks SÍ incluyen información completa de mensajes citados:**

```json
{
  "event": "MESSAGES_UPSERT",
  "data": {
    "key": {
      "remoteJid": "593963307960@s.whatsapp.net",
      "fromMe": false,
      "id": "mensaje-id"
    },
    "message": {
      "extendedTextMessage": {
        "text": "Asesor",
        "contextInfo": {
          "quotedMessage": {
            "key": {
              "id": "mensaje-nordico-id"
            },
            "conversation": "Nordico"
          }
        }
      }
    }
  }
}
```

### **Configuración del Webhook:**

```bash
# Configurar webhook en Evolution API
curl -X POST {{baseUrl}}/webhook/set/{{instance}} \
  -H "Content-Type: application/json" \
  -H "apikey: {{apiKey}}" \
  -d '{
    "enabled": true,
    "url": "{{n8nWebhookUrl}}/webhook/evolution-messages",
    "webhook_by_events": false,
    "events": ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "SEND_MESSAGE"]
  }'
```

### **Detección en n8n:**

```javascript
// Code Node en n8n para detectar respuestas citadas
const message = $json.data;
const messageContent = message.message;

let isQuotedReply = false;
let quotedMessageText = null;
let currentResponse = null;

// Verificar si es respuesta citada
if (messageContent.extendedTextMessage?.contextInfo?.quotedMessage) {
  isQuotedReply = true;
  quotedMessageText = messageContent.extendedTextMessage.contextInfo.quotedMessage.conversation;
  currentResponse = messageContent.extendedTextMessage.text;
}

return {
  isQuotedReply,
  originalQuestion: quotedMessageText,
  providerAnswer: currentResponse,
  providerPhone: message.key.remoteJid.replace('@s.whatsapp.net', '')
};
```

### **Alternativas Evaluadas:**

| Método | ✅ Ventajas | ❌ Desventajas | Recomendación |
|--------|-------------|----------------|---------------|
| **Evolution API Webhook** | • Info completa de quoted messages<br>• Tiempo real<br>• Integración directa | • Configuración inicial | 🏆 **RECOMENDADA** |
| Evolution API `/chat/findMessages` | • Fácil implementación | • **NO incluye quoted messages**<br>• Polling | ❌ **No sirve** |
| Chatwoot API | • UI visual disponible | • Configuración adicional<br>• Complejidad | 🔧 **Solo como complemento** |

---

## ✅ RESUMEN DE ACCIONES POR ESCENARIO

| Escenario | AI Agent Prompt Template | Requiere OK | Destino BD | Destino RAG |
|-----------|-------------------------|-------------|------------|-------------|
| Info específica | "Hola {provider}, cliente pregunta sobre {activity}: {question}" | ❌ | - | `documents` |
| Disponibilidad | "Hola {provider}, ¿disponibilidad {activity} para {dates}?" | ❌ | - | - |
| Reserva confirmada | "Nueva reserva {activity}: {details}" | ❌ | - | - |
| Cambio precio | "Confirma cambio precio {activity} a {new_price}. Responde OK. REF:{token}" | ✅ | `activities` | - |
| Cambio capacidad | "Confirma cambio capacidad {activity} a {new_cap}. Responde OK. REF:{token}" | ✅ | `activities` | - |
| Ambiguo | (Delegación humana) | ⚠️ | - | - |
| Pregunta proveedor | (AI responde con datos del sistema) | ❌ | - | - |
| Rechazo | (AI notifica cliente + alternativas) | ❌ | - | - |

---

**Última actualización:** 17 de octubre de 2025  
**Autor:** James (Dev Agent)  
**Basado en:** reunion-1.txt, PRDs, entities-mvp.md, Historia 1.16  
**Changelog:**
- 2025-10-17: **CRÍTICO:** Identificado que `/chat/findMessages` NO incluye info de quoted messages
- 2025-10-17: Agregada solución con webhooks de Evolution API para detectar respuestas citadas
- 2025-10-17: Documentada configuración de webhook y detección en n8n
- 2025-10-11: Migración de `activity_faq` a tabla `documents` (LangChain compatible)
- 2025-10-11: Agregada sección de Implementación Técnica RAG
- 2025-10-11: Documentadas funciones SQL helper y configuración n8n Vector Store
