/**
 * Función de métricas para n8n - AI Agent Hybrid Architecture
 * Nodo: 70_update_metrics  
 * Workflow: wf_inbound_router_v1
 * Story: 1.4 AI Agent Hybrid Implementation
 * 
 * Propósito:
 * - Calcula tiempo de procesamiento total del workflow
 * - Genera métricas de AI Agent (tokens, latencia, tool calls)
 * - Monitorea performance de arquitectura híbrida
 * - Log estructurado para observabilidad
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
  phone_hash_partial: $('20_normalize_phone').item.json.phoneHashSha256.substring(0, 8), // Solo primeros 8 chars para debug
  
  // AI Agent metrics (Story 1.4)
  ai_agent_response_time_ms: $('24_AI_Agent_Reservas').item.json.response_time_ms || null,
  ai_agent_tokens_used: $('24_AI_Agent_Reservas').item.json.tokens_used || null,
  ai_agent_model_used: 'gpt-4o-mini',
  fsm_tool_executions: $('24_AI_Agent_Reservas').item.json.tool_calls_count || null,
  memory_context_size: $('24_AI_Agent_Reservas').item.json.memory_tokens || null,
  
  // Message delivery
  whatsapp_send_success: $('26_SendWhatsAppMessage').item.json.success || false,
  response_generated: $('24_AI_Agent_Reservas').item.json.response ? true : false,
  
  // Hybrid architecture validation
  architecture_version: 'ai_agent_hybrid_v1.4',
  fsm_tool_used: true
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