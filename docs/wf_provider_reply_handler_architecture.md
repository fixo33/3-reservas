# Arquitectura: wf_provider_reply_handler_v1
## Flujo de Procesamiento de Respuestas del Proveedor

**Fecha:** 18 de octubre de 2025  
**Basado en:** provider-communication-scenarios.md, Historia 1.16

---

## 📊 FLUJO PROPUESTO

```
1. GetMessages (Chatwoot) → Últimos 2 mensajes
            ↓
2. get_last_unanswered_notification (HTTP RPC) → Notificación pendiente
            ↓
3. AI_Agent_Validator
   ├─ INPUT: últimos mensajes + notificación pendiente
   ├─ TAREAS:
   │  ├─ ✅ Verificar si la respuesta corresponde a la consulta actual
   │  ├─ ✅ Extraer la política/respuesta del proveedor
   │  ├─ ✅ Clasificar el tipo de respuesta (información, rechazo, ambigua, etc.)
   │  └─ ✅ Generar metadata para RAG
   └─ OUTPUT: structured_response
            ↓
4. Decision Node
   ├─ IF respuesta válida y completa → Guardar en RAG
   ├─ IF respuesta ambigua → Delegación humana
   ├─ IF cambio crítico detectado → Requiere confirmación
   └─ IF no corresponde → Ignorar
            ↓
5. Supabase Vector Store (insertar en documents tabla)
            ↓
6. Update provider_notifications (status + metadata)
            ↓
7. Notify client (con respuesta procesada)
```

---

## 🤖 AI AGENT VALIDATOR - Responsabilidades

### **INPUT:**
```json
{
  "current_notification": {
    "ref_token": "MGWTODIA",
    "action": "consultation",
    "question": "¿Se permiten mascotas?",
    "activity_id": "ACT_CENA_RURAL_01",
    "activity_name": "Casa Rural Ecológica"
  },
  "last_messages": [
    {
      "id": 208,
      "content": "Si está permitido, no hay cargos adicionales",
      "message_type": "customer"
    },
    {
      "id": 207,
      "content": "...mensaje del agente con REF:MGWTODIA...",
      "message_type": "agent"
    }
  ]
}
```

### **TAREAS:**

#### 1️⃣ **Validar Correspondencia**
```javascript
// Verificar que la respuesta es para ESTA consulta:
- ¿El mensaje más reciente es del proveedor (message_type: customer)?
- ¿Menciona el REF token?
- ¿Es posterior a sent_at de la notificación?
→ OUTPUT: isValidReply: true/false
```

#### 2️⃣ **Extraer Política**
```javascript
// Extraer la información relevante de la respuesta
- Limpiar texto del mensaje
- Identificar piezas de información clave
- Formatear para guardar en RAG
→ OUTPUT: extractedPolicy (texto limpio)
```

#### 3️⃣ **Clasificar Respuesta**
```javascript
// Determinar el tipo de respuesta:
- information: "Sí está permitido..."
- rejection: "No, completamente lleno"
- ambiguous: "Depende de..."
- critical_change: "Ahora cuesta 200€"
- incomplete: "Dame más tiempo"
→ OUTPUT: responseType, confidence
```

#### 4️⃣ **Generar Metadata RAG**
```json
{
  "activity_id": "ACT_CENA_RURAL_01",
  "question": "¿Se permiten mascotas?",
  "answer": "Sí está permitido, no hay cargos adicionales",
  "source": "provider_response",
  "confidence_score": 0.95,
  "ref_token": "MGWTODIA",
  "expires_at": "2025-04-18T00:00:00Z",
  "is_active": true,
  "faq_type": "structured",
  "created_at": "2025-10-18T23:55:55Z"
}
```

---

## 🛠️ PROMPT PARA EL AI AGENT

```
Eres un analizador de respuestas de proveedores para un sistema de reservas de actividades.

## TAREAS:

1. **VALIDAR CORRESPONDENCIA:**
   - Verifica si el último mensaje del cliente (proveedor) responde a la consulta actual
   - Compara el REF token en el mensaje con el token esperado: {{ $json.current_notification.ref_token }}
   - Extrae la marca de tiempo del mensaje

2. **CLASIFICAR TIPO DE RESPUESTA:**
   - information: Respuesta directa con información útil
   - rejection: Proveedor rechaza la solicitud
   - ambiguous: Respuesta vaga o condicional
   - critical_change: Detecta cambio de precio, disponibilidad, capacidad
   - incomplete: Pide más información

3. **EXTRAER INFORMACIÓN:**
   - Limpia el texto del mensaje
   - Identifica la respuesta principal
   - Señala restricciones, cargos adicionales, condiciones

4. **GENERAR SALIDA ESTRUCTURADA:**
   ```json
   {
     "isValidReply": true,
     "responseType": "information",
     "confidence": 0.95,
     "extractedAnswer": "Sí está permitido, no hay cargos adicionales",
     "extractedPolicy": "Se permiten mascotas sin restricción, sin cargos adicionales",
     "metadata": {
       "activity_id": "...",
       "question": "...",
       "answer": "...",
       "source": "provider_response",
       "confidence_score": 0.95,
       "expires_at": "2026-04-18T00:00:00Z",
       "is_active": true,
       "faq_type": "structured"
     },
     "warnings": [],
     "nextAction": "save_to_rag"
   }
   ```

## CONTEXTO:

**Consulta Original:**
{{ $json.current_notification.question }}

**Actividad:**
{{ $json.current_notification.activity_name }}

**Último Mensaje del Proveedor:**
{{ $json.last_messages[0].content }}

**REF Token Esperado:**
{{ $json.current_notification.ref_token }}

## IMPORTANTE:
- Si NO es una respuesta válida, retorna `isValidReply: false`
- Si hay ambigüedad, aumenta el análisis en `warnings`
- Siempre incluye `nextAction` para el flujo siguiente
```

---

## 📋 DECISION NODE (Function Node después del AI Agent)

```javascript
// Procesar output del AI Agent
const aiOutput = $input.first().json;

if (!aiOutput.isValidReply) {
  return {
    action: "ignore",
    reason: "No es una respuesta válida a la consulta actual"
  };
}

switch (aiOutput.responseType) {
  case "information":
    return {
      action: "save_to_rag",
      metadata: aiOutput.metadata,
      message: "Guardando política en RAG"
    };
  
  case "ambiguous":
    return {
      action: "manual_review",
      confidence: aiOutput.confidence,
      warnings: aiOutput.warnings,
      message: "Requiere revisión humana"
    };
  
  case "critical_change":
    return {
      action: "require_confirmation",
      changeType: aiOutput.warnings[0],
      message: "Cambio crítico detectado - requiere confirmación"
    };
  
  case "rejection":
    return {
      action: "notify_client_alternatives",
      reason: aiOutput.extractedAnswer
    };
  
  default:
    return {
      action: "unknown",
      message: "Tipo de respuesta no reconocido"
    };
}
```

---

## 🗄️ NODO SUPABASE VECTOR STORE

**Configuración:**
```
Mode: "Insert"
Table: "documents"
Content: {{ $json.metadata.extractedPolicy }}
Metadata: {{ $json.metadata }}
Embeddings: Auto-generated (OpenAI)
```

---

## ✅ VENTAJAS DE ESTA ARQUITECTURA

| Aspecto | Beneficio |
|--------|-----------|
| **Separación de responsabilidades** | AI Agent solo valida/clasifica, Logic Node decide acciones |
| **Flexible** | Fácil agregar nuevos tipos de respuestas |
| **Auditable** | Cada paso genera logs claros |
| **Reutilizable** | AI Agent puede usarse en otros workflows |
| **Escalable** | Manejo de múltiples consultores/APIs |

---

## 🔄 FLUJO ALTERNATIVO: Sin AI Agent (Simple)

Si prefieres algo más simple sin AI Agent:

```
1. Function Node: Validar correspondencia (manual)
2. Function Node: Extraer política (regex/parsing)
3. IF valid → Insert en documents
4. Update provider_notifications
```

**Ventajas:** Más rápido, menos costo (sin OpenAI)  
**Desventajas:** Menos flexible, difícil manejar respuestas complejas

---

**Recomendación:** Usa AI Agent si esperas respuestas variadas/complejas. Usa Logic Node simple si son FAQ predecibles.

