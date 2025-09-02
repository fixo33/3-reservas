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

// Simple metrics tracking
const metrics = {
  timestamp: new Date().toISOString(),
  workflow: 'wf_inbound_router_v1',
  status: 'success',
  processing_time_ms: Date.now() - new Date($('Normalize Phone').item.json.timestamp).getTime(),
  correlation_id: $('Normalize Phone').item.json.correlationId
};

// Log metrics (future: send to monitoring system)
console.log('WORKFLOW_METRICS:', JSON.stringify(metrics));

return metrics;
