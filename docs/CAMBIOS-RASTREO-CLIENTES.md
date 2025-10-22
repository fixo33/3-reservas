# Cambios Implementados: Rastreo de Clientes en Provider Notifications

**Fecha:** 21 de octubre de 2025  
**Historia:** 1.16 - Flujo de Comunicación con Proveedores  
**Objetivo:** Permitir que `wf_provider_reply_handler_v1` identifique y responda al cliente correcto

---

## 📋 Resumen de Cambios

### 1. **SQL Migrations**

#### Archivo: `add-customer-fields-to-provider-notifications.sql` ✅ NUEVO
- Agrega 4 columnas a `provider_notifications`:
  - `customer_id TEXT` - Identificador único del cliente
  - `customer_phone TEXT` - Teléfono del cliente (formato E.164)
  - `customer_name TEXT` - Nombre del cliente
  - `reservation_id TEXT` - ID de la reserva asociada
- Crea 3 índices para búsquedas rápidas
- Usa `DO $$ ... END $$` para idempotencia

#### Archivo: `add-get-last-unanswered-notification-function.sql` ✅ ACTUALIZADO
- Agrega 4 campos al RETURNS TABLE de la función RPC
- Actualiza SELECT para devolver los nuevos campos
- Actualiza comentario de documentación

---

## 🔄 Flujo de Datos Actualizado

### **Workflow 1: `wf_notify_provider_whatsapp_v1` (Envío)**

**Entrada esperada del trigger:**
```json
{
  "activity_id": "ACT_CENA_RURAL_01",
  "provider_id": "01PROVIDER001",
  "action": "consultation",
  "reservation_id": "RES_20251018_001",
  "payload": {
    "question": "¿Se permiten mascotas?",
    "activity_name": "Casa Rural Ecológica",
    "customer_name": "Fabian Silva",
    "customer_phone": "+593963307960",
    "customer_id": "CUST_FABIAN_001"
  }
}
```

**Cambios necesarios en nodos:**

1. **`prepare_message_context`** → Extraer campos de cliente
   ```javascript
   return {
     ...inputData,
     customer_phone: payload.customer_phone || null,
     customer_name: payload.customer_name || null,
     customer_id: payload.customer_id || null,
     reservation_id: inputData.reservation_id || null,
     // ... resto
   };
   ```

2. **`insert_provider_notification`** → Guardar campos de cliente
   ```json
   {
     "fieldId": "customer_id",
     "fieldValue": "={{ $json.customer_id }}"
   },
   {
     "fieldId": "customer_phone",
     "fieldValue": "={{ $json.customer_phone }}"
   },
   {
     "fieldId": "customer_name",
     "fieldValue": "={{ $json.customer_name }}"
   },
   {
     "fieldId": "reservation_id",
     "fieldValue": "={{ $json.reservation_id }}"
   }
   ```

---

### **Workflow 2: `wf_provider_reply_handler_v1` (Respuesta)**

**Nuevo output del RPC:**
```json
{
  "id": "3ca9e8d3-8149-408a-af2c-49f247c283d9",
  "provider_id": "01PROVIDER001",
  "ref_token": "MGWTODIA",
  "activity_id": "ACT_CENA_RURAL_01",
  "customer_id": "CUST_FABIAN_001",
  "customer_phone": "+593963307960",
  "customer_name": "Fabian Silva",
  "reservation_id": "RES_20251018_001",
  // ... resto de campos
}
```

**Cambios en nodos:**

1. **`notify_client` (Evolution API)** → Usar customer_phone
   ```
   remoteJid: "={{ $json.notification.customer_phone }}"
   messageText: "={{ $json.clientMessage }}"
   ```

2. **`update_notification`** → Incluir customer_phone en respuesta
   ```
   provider_response_customer_phone: "={{ $json.notification.customer_phone }}"
   ```

---

## 🎯 Flujo Completo de Usuario

```
┌─────────────────────────────────────┐
│ Cliente: +593963307960              │
│ Hace pregunta sobre actividad       │
└─────────────┬───────────────────────┘
              │
              ↓
┌─────────────────────────────────────┐
│ wf_notify_provider_whatsapp_v1      │
│ - Extrae customer_phone             │
│ - Guarda en provider_notifications  │
│ - Envía a proveedor (WhatsApp)     │
└─────────────┬───────────────────────┘
              │
    REF:MGWTODIA (en mensaje)
              │
              ↓
┌─────────────────────────────────────┐
│ Proveedor responde:                 │
│ "Sí, se permiten mascotas"         │
│ REF:MGWTODIA                        │
└─────────────┬───────────────────────┘
              │
    Webhook Chatwoot recibe
              │
              ↓
┌─────────────────────────────────────┐
│ wf_provider_reply_handler_v1        │
│ - Busca por REF token               │
│ - Obtiene customer_phone            │
│ - Genera clientMessage              │
│ - Guarda en RAG                     │
└─────────────┬───────────────────────┘
              │
              ↓
┌─────────────────────────────────────┐
│ Envía respuesta a cliente:          │
│ To: +593963307960 ✅                │
│ Mensaje: "¡Perfecto! Se permiten..."│
└─────────────────────────────────────┘
```

---

## ✅ Checklist de Implementación

- [ ] Ejecutar migración SQL: `add-customer-fields-to-provider-notifications.sql`
- [ ] Ejecutar migración SQL: `add-get-last-unanswered-notification-function.sql`
- [ ] Actualizar nodo `prepare_message_context` en `wf_notify_provider_whatsapp_v1`
- [ ] Actualizar nodo `insert_provider_notification` en `wf_notify_provider_whatsapp_v1`
- [ ] Actualizar nodo `notify_client` en `wf_provider_reply_handler_v1`
- [ ] Actualizar nodo `update_notification` en `wf_provider_reply_handler_v1`
- [ ] Testear con mockup completo (cliente → proveedor → cliente)
- [ ] Verificar que customer_phone se propaga correctamente

---

## 🔍 Validación

**Query para verificar que los datos se guardaron correctamente:**
```sql
SELECT 
  ref_token,
  customer_phone,
  customer_name,
  customer_id,
  reservation_id,
  provider_response_raw,
  created_at
FROM provider_notifications
WHERE provider_id = '01PROVIDER001'
ORDER BY created_at DESC
LIMIT 1;
```

---

## 📝 Notas Importantes

1. **Formato de teléfono:** Usar siempre `customer_phone` en formato E.164 (`+5939...`) para Evolution API
2. **Reservation_id:** Opcional pero recomendado para auditoría
3. **Customer_id:** Debe ser único para cada cliente (ej: `CUST_<UUID>` o `USR_<ID>`)
4. **Backwards Compatibility:** Las columnas son nullable, no rompe workflows existentes
