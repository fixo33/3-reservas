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

// Preparar respuesta final para WhatsApp
const response = {
  status: 'success',
  correlation_id: $('70_Update_Metrics').item.json.metrics.correlation_id,
  processing_time_ms: $('70_Update_Metrics').item.json.metrics.processing_time_ms,
  entities: {
    customer_id: $('70_Update_Metrics').item.json.summary.entities_created.customer,
    conversation_id: $('70_Update_Metrics').item.json.summary.entities_created.conversation,
    message_id: $('70_Update_Metrics').item.json.summary.entities_created.message
  },
  timestamp: new Date().toISOString()
};

console.log('FINAL_RESPONSE:', JSON.stringify(response));

return response;
