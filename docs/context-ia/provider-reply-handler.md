fixo33: Estoy trabajando en el escenario 1 de la guia, tengo estos workflows referente a los escenarios del provider

#file:wf_inbound_router_v1.json 
#file:wf_notify_provider_whatsapp_v1.json 
#file:wf_provider_reply_handler_v1.json 

hay un subworkflow conectado al flujo principal, que se supone que el agente lo usará si debe enviar un mensaje al proveedor

Ahora he estado haciendo la parte en que el proveedor responde, por el momento cubriendo el escenario de las preguntas faq que se cargaran al RAG

quiero saber si esto cubre el hecho de que pasaría cuando le llegan muchos mensajes al proveedor, o será de enviar un mensaje a la vez y esperar respuesta. quizá manejar algún menú

Por cierto en el #file:wf_provider_reply_handler_v1.json como el workflow sabrá a que mensaje responde, el mensaje que envió el subworkflow



GitHub Copilot: Excelente pregunta. Estás tocando varios puntos críticos del diseño del sistema de comunicación con proveedores. Déjame analizar la situación actual y proponer soluciones:

## 🔍 Análisis del Flujo Actual 

Leer [](file:///c%3A/Users/USER/Desktop/DEV/FREELANCE/workflows-n8n/3-reservas/orchestrator/workflows/wf_notify_provider_whatsapp_v1.json#1-1), líneas 1 a 50

Leer [](file:///c%3A/Users/USER/Desktop/DEV/FREELANCE/workflows-n8n/3-reservas/orchestrator/workflows/wf_provider_reply_handler_v1.json#1-1), líneas 1 a 100

Ahora veo el panorama completo. Déjame explicarte las problemáticas y soluciones:

---

## 🎯 **Problemáticas Identificadas**

### **1. Correlación de Respuestas (Tu pregunta principal)**

**Problema actual:** El `wf_provider_reply_handler_v1` usa el **REF token** del mensaje entrante para correlacionar con `provider_notifications`, PERO:

```javascript
// En 30_extract_ref_token busca:
const refTokenPattern = /REF:([A-Z0-9]{6,8})/i;
```

**¿Qué pasa si el proveedor NO incluye el REF?**
- La guía menciona búsqueda heurística (fallback), pero eso es complejo
- Si llegan **múltiples mensajes seguidos**, no hay forma de saber a cuál notificación corresponde cada uno

---

### **2. Múltiples Mensajes del Proveedor**

**Escenarios problemáticos:**

**Caso A:** Proveedor responde varios mensajes seguidos sin REF
```
Proveedor: "Las mascotas se permiten"
Proveedor: "Pero tienen cargo extra"
Proveedor: "Son 10€ por día"
```
→ Sin REF, ¿a qué notificación corresponde cada mensaje?

**Caso B:** Sistema envía múltiples notificaciones al proveedor
```
Notif 1: REF:ABC123 "¿Permites mascotas?"
Notif 2: REF:XYZ789 "¿Disponibilidad 15-18 Mayo?"
Proveedor responde: "Sí, sin problema REF:ABC123"
```
→ OK, este tiene REF

**Caso C:** Proveedor confunde REFs
```
Notif 1: REF:ABC123 "¿Permites mascotas?"
Notif 2: REF:XYZ789 "¿Disponibilidad Mayo?"
Proveedor: "Sí REF:XYZ789" (pero estaba respondiendo sobre mascotas)
```

---

## ✅ **Soluciones Recomendadas**

### **Solución 1: Sistema de Menú + Estado de Conversación (RECOMENDADO)**

**Concepto:** Enviar mensajes **de uno en uno** y mantener estado de "esperando respuesta"

#### **Modificar `provider_notifications` table:**
```sql
ALTER TABLE provider_notifications 
ADD COLUMN conversation_state TEXT CHECK (conversation_state IN (
  'pending',      -- Creada, no enviada
  'sent',         -- Enviada, esperando respuesta
  'awaiting_confirmation', -- Esperando OK
  'answered',     -- Proveedor respondió
  'confirmed',    -- Procesada con éxito
  'timed_out',    -- No respondió en tiempo
  'cancelled'
));

ADD COLUMN priority INTEGER DEFAULT 0; -- Mayor = más urgente
ADD COLUMN sent_at TIMESTAMPTZ;
ADD COLUMN answered_at TIMESTAMPTZ;
```

#### **Modificar `wf_notify_provider_whatsapp_v1`:**

**Agregar nodo ANTES de enviar:**
```javascript
// Nodo: check_pending_notifications
const providerId = $('get_provider').json.id;

// Buscar notificaciones en estado 'sent' (esperando respuesta)
const response = await fetch(`${supabaseUrl}/rest/v1/provider_notifications?provider_id=eq.${providerId}&conversation_state=eq.sent`, {
  headers: { 'apikey': supabaseKey }
});

const pendingNotifications = await response.json();

if (pendingNotifications.length > 0) {
  // HAY NOTIFICACIÓN PENDIENTE - No enviar nueva todavía
  return {
    should_send: false,
    reason: 'waiting_for_response',
    pending_notification: pendingNotifications[0],
    message: 'Esperando respuesta del proveedor a notificación anterior'
  };
}

// No hay pendientes - OK enviar
return {
  should_send: true,
  pending_count: 0
};
```

**Agregar Switch:**
```
Switch: should_send?
├─ True → Continuar con envío normal
└─ False → Agregar a cola (INSERT con priority + 1)
```

---

### **Solución 2: Sistema de Menú Numerado (Cuando hay múltiples pendientes)**

**Cuando el proveedor tiene 3+ notificaciones pendientes:**

**Modificar el mensaje del AI Agent:**
```javascript
// En 'prepare_message_context' de wf_notify_provider_whatsapp_v1

// Buscar notificaciones pendientes del mismo proveedor
const pendingNotifs = await fetchPendingNotifications(providerId);

if (pendingNotifs.length >= 3) {
  // Enviar menú en lugar de mensaje individual
  const menuText = `
Tienes ${pendingNotifs.length} consultas pendientes:

${pendingNotifs.map((n, i) => `${i+1}. ${n.action} - ${n.payload.question || n.payload.details} (REF:${n.ref_token})`).join('\n')}

Para responder, envía:
*Número. Tu respuesta*

Ejemplo:
1. Sí, permitimos mascotas con cargo de 10€
  `.trim();
  
  return {
    use_menu: true,
    message_text: menuText,
    pending_notifications: pendingNotifs
  };
}
```

---

### **Solución 3: Timeout Automático + Reenvío**

**Agregar workflow auxiliar: `wf_provider_notification_timeout_checker`**

```javascript
// Ejecutar cada 30 minutos (cron)
// Busca notificaciones en estado 'sent' con sent_at > 4 horas

SELECT * FROM provider_notifications
WHERE conversation_state = 'sent'
AND sent_at < NOW() - INTERVAL '4 hours'
AND retry_count < 2;

// Para cada una:
// 1. Incrementar retry_count
// 2. Reenviar con recordatorio:
//    "Recordatorio: Esperamos tu respuesta sobre [X]. REF:{token}"
// 3. Si retry_count >= 2 → marcar como 'timed_out' + delegación humana
```

---

### **Solución 4: Mejora de Extracción de REF (Caso sin REF)**

**Modificar `30_extract_ref_token` para aceptar respuestas sin REF cuando hay solo 1 pendiente:**

```javascript
// En wf_provider_reply_handler_v1

const messageContent = $json.messageContent || '';
const refTokenPattern = /REF:([A-Z0-9]{6,8})/i;
const match = messageContent.match(refTokenPattern);

let refToken = null;
let hasRefToken = false;
let extractionMethod = 'none';

if (match) {
  refToken = match[1];
  hasRefToken = true;
  extractionMethod = 'explicit';
} else {
  // FALLBACK: Buscar si hay SOLO 1 notificación pendiente de este proveedor
  const providerId = $('GetProviderByPhone').json.id;
  
  const response = await fetch(`${supabaseUrl}/rest/v1/provider_notifications?provider_id=eq.${providerId}&conversation_state=eq.sent&order=sent_at.desc&limit=5`, {
    headers: { 'apikey': supabaseKey }
  });
  
  const pendingNotifs = await response.json();
  
  if (pendingNotifs.length === 1) {
    // SOLO HAY 1 PENDIENTE - Asumir que es esa
    refToken = pendingNotifs[0].ref_token;
    hasRefToken = true;
    extractionMethod = 'inferred_single_pending';
    
    console.log('⚠️ No REF explícito, pero solo hay 1 notificación pendiente. Asumiendo:', refToken);
  } else if (pendingNotifs.length > 1) {
    // MÚLTIPLES PENDIENTES - No se puede inferir
    extractionMethod = 'ambiguous_multiple_pending';
    
    console.log('❌ No REF explícito y hay', pendingNotifs.length, 'notificaciones pendientes');
  }
}

return {
  ...$json,
  ref_token: refToken,
  has_ref_token: hasRefToken,
  extraction_method: extractionMethod,
  requires_clarification: extractionMethod === 'ambiguous_multiple_pending',
  timestamp: new Date().toISOString()
};
```

---

### **Solución 5: Respuesta Automática Pidiendo Aclaración**

**Si no hay REF y hay múltiples pendientes:**

```javascript
// Nodo después de 30_extract_ref_token

if ($json.extraction_method === 'ambiguous_multiple_pending') {
  // Buscar las notificaciones pendientes
  const pendingNotifs = await fetchPendingNotifications(providerId);
  
  // Generar mensaje de aclaración
  const clarificationText = `
No pude identificar a qué consulta respondes. Por favor incluye el código REF:

${pendingNotifs.map((n, i) => `${i+1}. ${n.payload.question || 'Consulta'} - REF:${n.ref_token}`).join('\n')}

Ejemplo de respuesta:
"Sí, permitimos mascotas REF:${pendingNotifs[0].ref_token}"
  `.trim();
  
  // Enviar mensaje automático
  await sendWhatsAppMessage(providerPhone, clarificationText);
  
  // Marcar mensaje como 'requires_clarification'
  return {
    status: 'requires_clarification',
    message_sent: true
  };
}
```

---

## 🎯 **Recomendación Final: Estrategia Híbrida**

**Implementar en este orden:**

### **FASE 1: Base (Ya tienes casi listo)**
✅ REF token obligatorio en notificaciones
✅ Extracción de REF en respuestas
✅ Lookup por REF en `provider_notifications`

### **FASE 2: Estado de Conversación (CRÍTICO)**
```sql
-- Migración SQL
ALTER TABLE provider_notifications 
ADD COLUMN conversation_state TEXT DEFAULT 'pending',
ADD COLUMN sent_at TIMESTAMPTZ,
ADD COLUMN answered_at TIMESTAMPTZ,
ADD COLUMN retry_count INTEGER DEFAULT 0;
```

**Modificar `wf_notify_provider_whatsapp_v1`:**
- Antes de enviar → Verificar si hay notificación en estado `sent`
- Si hay → No enviar (o encolar)
- Después de enviar → UPDATE conversation_state = 'sent'

### **FASE 3: Fallback sin REF (Si solo 1 pendiente)**
- Implementar lógica de inferencia en `30_extract_ref_token`
- Si no hay REF pero solo 1 pendiente → Asumir que es esa

### **FASE 4: Aclaración Automática**
- Si no hay REF y hay 2+ pendientes → Enviar mensaje pidiendo aclaración

### **FASE 5: Timeout y Reintentos** (Opcional avanzado)
- Workflow separado que revisa notificaciones sin responder > 4h
- Reenvía con recordatorio

---

## 📝 **Documentación para Agregar a la Guía**

Voy a crear una nueva sección en el archivo de guía: 

Usando "Reemplazar cadena en archivo"


```

```
Perfecto. Ahora te resumo la respuesta a tus preguntas:

---

## 📌 **Respuestas Directas**

### **1. ¿Cómo sabe el workflow a qué mensaje responde el proveedor?**

**Respuesta:** Por el **REF token** que incluimos en el mensaje enviado:

```
Ejemplo mensaje enviado:
"¿Permiten mascotas en la actividad Kayak en río Sella? REF:A3F8G9"

Proveedor responde:
"Sí, permitimos mascotas pequeñas REF:A3F8G9"

El workflow extrae "A3F8G9" y busca en provider_notifications.ref_token
```

**Pero hay problemas si:**
- El proveedor NO incluye el REF
- Hay múltiples mensajes seguidos
- El proveedor confunde los REFs

---

### **2. ¿Qué pasa si llegan muchos mensajes al proveedor?**

**3 Estrategias complementarias:**

#### **A) Envío Secuencial (RECOMENDADO para MVP)**
- Solo enviar 1 mensaje a la vez
- Esperar respuesta antes de enviar el siguiente
- Estado `conversation_state = 'sent'` bloquea nuevos envíos

#### **B) Sistema de Menú (Si 3+ pendientes)**
```
Tienes 3 consultas pendientes:

1. ¿Permiten mascotas? - REF:ABC123
2. ¿Disponibilidad Mayo? - REF:XYZ789  
3. ¿Precio grupo 15 personas? - REF:QWE456

Responde: "Número. Tu respuesta"
Ejemplo: "1. Sí, mascotas 10€/día"
```

#### **C) Fallback Inteligente (Si no hay REF)**
```javascript
// Si el proveedor responde sin REF:
// 1. Buscar cuántas notificaciones tiene en estado 'sent'
// 2. Si solo 1 → Asumir que es esa
// 3. Si 2+ → Enviar mensaje pidiendo aclaración
```

---

### **3. ¿Qué implementar AHORA para el Escenario 1?**

**MÍNIMO VIABLE:**

1. **Migración SQL** (agregar `conversation_state`)
   ```sql
   ALTER TABLE provider_notifications 
   ADD COLUMN conversation_state TEXT DEFAULT 'pending';
   ```

2. **En `wf_notify_provider_whatsapp_v1`:**
   - Antes de enviar → Verificar si hay `conversation_state = 'sent'`
   - Después de enviar → UPDATE `conversation_state = 'sent'`

3. **En `wf_provider_reply_handler_v1`:**
   - `30_extract_ref_token` ya lo tienes
   - Después de procesar → UPDATE `conversation_state = 'answered'`

4. **Fallback básico en `30_extract_ref_token`:**
   - Si no hay REF → Buscar si solo hay 1 notificación `sent`
   - Si solo 1 → Usar ese REF
   - Si 2+ → Flag `requires_clarification = true`

---

### **Prioridad de Implementación:**

```
✅ AHORA (Escenario 1):
1. Migration SQL (conversation_state)
2. Modificar update_notification_sent (state = 'sent')
3. Fallback básico en extract_ref_token
4. UPDATE state = 'answered' después de procesar

⏳ DESPUÉS (Escenario 4/5 - Críticos):
5. Check pending before send
6. Envío secuencial
7. Mensaje de aclaración automático

🔮 FUTURO (Optimización):
8. Sistema de menú
9. Timeout checker
10. Prioridades
```

---

¿Quieres que te ayude a implementar primero la migración SQL y las modificaciones básicas en los workflows para que funcione el Escenario 1?

Se realizaron cambios.