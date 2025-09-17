# Migraci√≥n normalize-phone: WhatsApp Cloud API ‚Üí Chatwoot

## Ì≥ã Resumen de Cambios

### ‚úÖ COMPLETADO: Refactorizaci√≥n funci√≥n normalize-phone

**Archivos modificados:**
- `normalize-phone-function.js` - Funci√≥n principal refactorizada
- `normalize-phone-chatwoot-final.js` - Copia de respaldo
- `test-normalize-phone-chatwoot.js` - Script de prueba incoming
- `test-outgoing-message.js` - Script de prueba outgoing

### Ì¥Ñ Cambios Principales

#### 1. Estructura de Datos
**ANTES (WhatsApp Cloud API):**
```javascript
// Extra√≠a de payload.messages[0].from
phone = message.from;
customerName = contact?.profile?.name;
```

**AHORA (Chatwoot):**
```javascript
// Extrae de payload.body.sender.phone_number
phone = contact?.phone_number;
customerName = contact?.name;
```

#### 2. Filtrado de Mensajes
**NUEVO:** Filtra autom√°ticamente mensajes outgoing vs incoming
```javascript
if (chatwootData.message_type === 'incoming' && chatwootData.event === 'message_created') {
  // Procesar solo mensajes del cliente
} else if (chatwootData.message_type === 'outgoing') {
  // Saltar mensajes del bot/agente
}
```

#### 3. Datos Adicionales Extra√≠dos
**NUEVO:** Informaci√≥n espec√≠fica de Chatwoot
```javascript
chatwootData: {
  conversationId: 1,
  inboxId: 1, 
  inboxName: "DevAW",
  accountId: 2,
  contactId: 1,
  conversationStatus: "open",
  conversationLabels: ["humano"]
}
```

### Ì∑™ Validaci√≥n Realizada

#### ‚úÖ Prueba Mensaje Incoming
```bash
node test-normalize-phone-chatwoot.js
```
**Resultado:**
- ‚úì Tel√©fono normalizado: +593963307963
- ‚úì Hash generado: 49b613ae_13  
- ‚úì Nombre del cliente: Fabian Silva
- ‚úì Contenido del mensaje: l
- ‚úì Tipo de webhook: incoming_message
- ‚úì Skip processing: false

#### ‚úÖ Prueba Mensaje Outgoing  
```bash
node test-outgoing-message.js
```
**Resultado:**
- ‚úì Tipo de webhook: outgoing
- ‚úì Skip processing: true (CORRECTO - filtrado exitoso)

### Ì∫Ä Datos de Salida Actualizados

**Campos mantenidos (compatibilidad):**
- `phoneE164` - Tel√©fono normalizado E.164
- `phoneHashSha256` - Hash determinista para privacidad  
- `correlationId` - ID de correlaci√≥n para trazabilidad
- `customerName` - Nombre del cliente
- `messageContent` - Contenido del mensaje
- `messageId` - ID del mensaje

**Campos NUEVOS:**
- `webhookType` - "incoming_message" | "outgoing" | "unknown"
- `skipProcessing` - true/false para control de flujo
- `customerEmail` - Email del cliente (si disponible)
- `messageSourceId` - ID fuente WhatsApp
- `messageContentType` - Tipo de contenido (text, image, etc.)
- `chatwootData` - Objeto con datos espec√≠ficos de Chatwoot

### Ì≥ã Pr√≥ximos Pasos Requeridos

1. **Actualizar Workflow n8n** ‚úÖ (archivo adjunto)
   - Cambiar el c√≥digo JavaScript en el nodo "20_normalize_phone"
   - Verificar que los nodos siguientes usen los nuevos campos

2. **Actualizar nodos downstream** Ì¥Ñ PENDIENTE
   - Verificar `30_UpsertCustomer` usa `customerName` (OK)
   - Verificar `40_FindOrCreateConversation` usa nuevos `chatwootData.*`
   - Verificar `60_PersistMessage` usa `messageSourceId` y `messageContentType`

3. **Configurar filtrado temprano** Ì¥Ñ RECOMENDADO
   - A√±adir nodo IF despu√©s de normalize-phone para saltar outgoing messages
   - Condition: `{{ $json.skipProcessing === false }}`

### Ì¥ç Campos de Debugging Disponibles

Para troubleshooting, la funci√≥n registra:
```javascript
console.log('DEBUG - Chatwoot Payload structure:', JSON.stringify(payload, null, 2));
console.log('DEBUG - Webhook type:', webhookType);
console.log('DEBUG - Extracted:', { phone, contact, message, webhookType });
console.log('DEBUG - Normalizing phone:', phoneNumber);
console.log('DEBUG - Normalized phone:', phoneE164);
```
