/**
 * Función de métricas para n8n
 * Nodo: 70_update_metrics
 * Workflow: wf_inbound_router_v1
 * 
 * Propósito:
 * - Calcula tiempo de procesamiento
 * - Genera métricas estructuradas
 * - Log para monitoreo
 */

// Calcular métricas del workflow
const startTime = new Date($('20_normalize_phone').item.json.timestamp);
const endTime = new Date();
const processingTimeMs = endTime - startTime;

const metrics = {
  workflow_name: 'wf_inbound_router_v1',
  correlation_id: $('20_normalize_phone').item.json.correlationId,
  customer_id: $('30_UpsertCustomer').item.json.id,
  conversation_id: $('40_FindOrCreateConversation').item.json.id,
  message_id: $('60_PersistMessage').item.json.id,
  processing_time_ms: processingTimeMs,
  status: 'success',
  timestamp: endTime.toISOString(),
  phone_hash_partial: $('20_normalize_phone').item.json.phoneHashSha256.substring(0, 8) // Solo primeros 8 chars para debug
};

// Log estructurado para monitoring
console.log('WORKFLOW_METRICS:', JSON.stringify(metrics));

// Retornar métricas para el siguiente nodo
return {
  metrics: metrics,
  summary: {
    processed_successfully: true,
    processing_time_ms: processingTimeMs,
    entities_created: {
      customer: $('30_UpsertCustomer').item.json.id,
      conversation: $('40_FindOrCreateConversation').item.json.id,
      message: $('60_PersistMessage').item.json.id
    }
  }
};