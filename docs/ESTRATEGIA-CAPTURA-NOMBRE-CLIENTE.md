# Estrategia de Captura Orgánica del Nombre del Cliente

## Análisis de la Situación Actual

### Estado Actual del Workflow
- **Nodo 20_normalize_phone**: Extrae datos del webhook Chatwoot
  - Intenta obtener `contact.name` del payload de Chatwoot
  - Retorna `customerName: null` si no está disponible
  - ✅ El campo ya existe en el payload, pero frecuentemente viene vacío

- **Nodo 30_UpsertCustomer**: Persiste el cliente en Supabase
  ```json
  {
    "phone_e164_param": "{{ $json.phoneE164 }}",
    "phone_hash_sha256_param": "{{ $json.phoneHashSha256 }}",
    "name_param": "{{ $json.customerName }}"  // ← Frecuentemente NULL
  }
  ```

### Estado del Schema
```sql
CREATE TABLE customers (
    id text PRIMARY KEY,
    phone_e164 text NOT NULL,
    phone_hash_sha256 text NOT NULL UNIQUE,
    name text,  -- ← Campo NULLABLE, puede estar NULL
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);
```

**Problema**: Muchos clientes quedan registrados sin nombre, reduciendo la personalización del servicio.

---

## 3 Opciones de Implementación

### **OPCIÓN 1: Tool en el AI Agent (RECOMENDADO ✅)**

**Descripción**: 
El agente IA llama a una "tool" que actualiza el nombre del cliente en Supabase cuando detecta:
- Cliente sin nombre registrado + contexto conversacional que incluye un nombre
- O lo pide orgánicamente si hace falta

**Ventajas**:
- ✅ Totalmente orgánico - el agente decide cuándo pedir el nombre
- ✅ Reutiliza arquitectura existente de tools (ya usan `knowledge`, `wf_image_processing`)
- ✅ El agente puede pedir el nombre en contexto natural:
  - "Claro, antes de mostrarte las opciones, ¿cuál es tu nombre?"
  - "Perfecto, voy a anotar tu nombre para personalizar la reserva"
  - "¿A qué nombre hago la reserva?"
- ✅ El agente controla el flujo conversacional
- ✅ Integración limpia sin cambiar estructura de workflow
- ✅ Permite reintento si el nombre viene vacío

**Desventajas**:
- Requiere crear una nueva Tool Workflow (`wf_update_customer_name`)
- Depende de que el agente LLM reconozca cuándo pedir el nombre
- Costo de tokens extra por el agente

**Implementación**:
```
Nodo 24_AI_Agent_Reservas (LLM)
  ↓
  Llama tool: "actualizar_nombre_cliente"
  ↓
Nodo nuevo: wf_update_customer_name_tool
  ↓
  HTTP POST → Supabase RPC function
  ↓
  Actualiza customers.name donde phone_hash = X
```

---

### **OPCIÓN 2: Validación Inteligente en el Nodo 30_UpsertCustomer**

**Descripción**:
Antes de llamar a Supabase en `30_UpsertCustomer`, añadir lógica para:
1. Verificar si `customerName` es null/vacío
2. Extraer nombre de otros campos del payload (Chatwoot message text, contact data, etc.)
3. Si no hay nombre, marcar como "PENDING_NAME" y pasar al agente IA

**Ventajas**:
- ✅ Captura proactiva antes de entrar al agente
- ✅ No requiere tool extra, solo lógica en nodo code existente
- ✅ Menos tokens de LLM (no llama la tool repetidamente)
- ✅ Centraliza la lógica de normalización de nombre

**Desventajas**:
- ❌ Menos orgánico - parece forzado en el flujo
- ❌ El agente IA sigue viendo `customerName = null`
- ❌ Requiere modificar nodo 30_UpsertCustomer

**Implementación**:
```
Nodo 20_normalize_phone (MEJORADO)
  ↓
  Extrae nombre de múltiples fuentes:
  - contact.name (Chatwoot)
  - regex del primer mensaje del cliente
  - custom_attributes.name
  ↓
Nodo 30_UpsertCustomer
  ↓
  Si nombre vacío:
    → Marca context: "customer_needs_name"
    → Lo usa el agente para pedir nombre
```

---

### **OPCIÓN 3: Pregunta Inicial Dedicada (MENOS ORGÁNICO)**

**Descripción**:
Crear un nodo de validación ANTES del agente IA que:
1. Detecta si falta nombre
2. Envía mensaje automático pidiendo nombre
3. Espera respuesta y la actualiza
4. Luego continúa al agente IA

**Ventajas**:
- ✅ Garantiza que el agente siempre tiene nombre
- ✅ Flujo explícito y predecible

**Desventajas**:
- ❌ Rompe la experiencia natural del cliente
- ❌ Cliente recibe 2 mensajes separados (pregunta + respuesta agente)
- ❌ Latencia añadida (espera a que cliente responda)
- ❌ Requiere agregar nodos complejos de espera

**Implementación**:
```
Nodo 30_UpsertCustomer
  ↓
  If: customerName == null?
    → Sí: Nodo nuevo "26_SendNameRequest"
         → Wait for response (timeout)
         → Nodo nuevo "update_customer_name_from_response"
    → No: Continuar al agente IA
```

---

## Recomendación Final: **OPCIÓN 1 + Mejora en Nodo 20**

**Combinación óptima**:

1. **Mejorar Nodo 20_normalize_phone** (Extracción inteligente):
   - Buscar nombre en múltiples fuentes del payload de Chatwoot
   - Usar regex para detectar nombre en primer mensaje: "Hola, soy Juan" → extraer "Juan"
   - Aumentar probabilidad de encontrar nombre antes de llegar al agente

2. **Crear Tool en AI Agent** (Actualización orgánica):
   - Nodo nuevo: `wf_update_customer_name_tool`
   - El agente IA sabe que puede llamar esta tool
   - Se integra naturalmente en la conversación
   - Ejemplo de flujo:
     ```
     Cliente: "Hola, quiero reservar una casa rural"
     Agente IA: "¡Hola! Claro, con gusto. Antes de empezar, 
                 ¿cuál es tu nombre? Así personalizo todo para ti"
     Cliente: "Me llamo Carlos"
     Agente IA: [Llama tool] actualizar_nombre_cliente(carlos, +34xxxxx)
     Agente IA: "Perfecto Carlos, ahora dime..."
     ```

---

## Arquitectura Propuesta

### Nodo 20_normalize_phone (MEJORADO)
```javascript
// Buscar nombre en múltiples fuentes
function extractCustomerName(chatwootData, messageContent) {
  // 1. Intentar desde contact data
  if (chatwootData.sender?.name) {
    return chatwootData.sender.name.trim();
  }
  
  // 2. Buscar en primer mensaje: "Soy Juan", "Me llamo Carlos", etc.
  const namePatterns = [
    /(?:me llamo|soy|nombre es)\s+([A-ZÁÉÍÓÚa-záéíóú]+)/i,
    /^((?:[A-ZÁÉÍÓÚa-záéíóú]+\s*){1,2})\s*[,\.\?]/i
  ];
  
  for (const pattern of namePatterns) {
    const match = messageContent.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  
  // 3. Custom attributes
  if (chatwootData.sender?.custom_attributes?.name) {
    return chatwootData.sender.custom_attributes.name.trim();
  }
  
  return null;
}
```

### Tool Workflow: wf_update_customer_name_tool
```
Inputs:
  - customer_id (o phone_hash_sha256)
  - new_name (string)

Nodo 1: HTTP POST a Supabase RPC
  → UPDATE customers SET name = new_name WHERE id = customer_id

Output:
  - success (boolean)
  - updated_record (customer object)
```

### Nodo 24_AI_Agent_Reservas (CONFIG)
```yaml
Tools disponibles:
  - knowledge (búsqueda en FAQs)
  - wf_image_processing (procesar comprobantes)
  - wf_update_customer_name_tool (NUEVO) ← Registrar aquí
  - fsm_decision (decidir ruteo)
  
System prompt adicional:
"Si customer.name es null y lo necesitas para personalizar,
puedes llamar a actualizar_nombre_cliente() para pedirle y guardar su nombre."
```

---

## Implementación Paso a Paso

Si decides ir con **OPCIÓN 1**:

1. ✅ **Mejorar nodo 20_normalize_phone**
   - Añadir lógica de extracción multi-fuente
   - Actualizar el return para incluir `extracted_name_source`

2. ✅ **Crear RPC function en Supabase** (si no existe)
   ```sql
   CREATE OR REPLACE FUNCTION update_customer_name(
     phone_hash_param TEXT,
     new_name TEXT
   ) RETURNS customers AS ...
   ```

3. ✅ **Crear subworkflow: wf_update_customer_name_tool**
   - Input: `phone_hash_sha256`, `new_name`, `customer_id`
   - Output: `success`, `updated_customer`

4. ✅ **Registrar tool en AI Agent**
   - Añadir el nuevo subworkflow como tool
   - Actualizar system prompt del LLM

5. ✅ **Testing**
   - Cliente sin nombre registrado inicialmente
   - Verificar que agente pide nombre en contexto natural
   - Verificar que DB se actualiza correctamente

---

## Estimación de Esfuerzo

| Opción | Tiempo | Complejidad | Impacto |
|--------|--------|------------|---------|
| 1 (Tool IA) | 2-3h | Media | Alto (UX natural) |
| 2 (Mejora nodo 20) | 1-1.5h | Baja | Medio (proactivo) |
| 3 (Pregunta dedicada) | 1.5-2h | Media-Alta | Bajo (invasivo) |

**Recomendación final**: Implementar **Opción 1** sola o combinada con mejoras en el nodo 20.

