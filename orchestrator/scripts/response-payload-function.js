/**
 * Función de respuesta para webhook
 * Nodo: 80_response_payload
 * Workflow: wf_inbound_router_v1
 * 
 * Propósito:
 * - Prepara respuesta HTTP estándar para WhatsApp
 * - Incluye correlation ID para trazabilidad
 * - Formato JSON consistente
 */

// Prepare webhook response
const response = {
  status: 'success',
  message: 'Webhook processed successfully',
  correlation_id: $('Normalize Phone').item.json.correlationId,
  timestamp: new Date().toISOString()
};

return response;
