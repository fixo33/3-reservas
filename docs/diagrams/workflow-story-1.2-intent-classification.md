# Workflow Diagram: Story 1.2 - Intent Classification & Slot Extraction

## 📊 Diagrama de Flujo Completo

```mermaid
graph TD
    A[📥 60_PersistMessage<br/>✅ COMPLETADO] -->|message data| B[🧠 21_ClassifyIntent<br/>Function Node]
    
    B --> C{confidence ≥ 0.7?}
    
    C -->|❌ NO<br/>llm_fallback_needed=true| D[🤖 21b_LLM_Fallback<br/>HTTP Request to OpenAI]
    C -->|✅ YES<br/>classification_complete=true| E[🔍 22_ExtractSlots<br/>Function Node]
    
    D -->|LLM response| F[📝 21c_MergeLLMResult<br/>Function Node]
    F --> E
    
    E -->|slots extracted| G[💾 23_UpdateConversationContext<br/>HTTP Request to Supabase]
    
    G --> H[📊 70_UpdateMetrics<br/>✅ EXISTING]
    
    subgraph "🔄 Intent Classification Engine"
        B
        C
        D
        F
    end
    
    subgraph "📋 Slot Extraction Logic"
        E
    end
    
    subgraph "💾 Database Updates"
        G
    end
    
    subgraph "📈 Monitoring"
        H
    end
```

## 🎯 Detalles de Implementación por Nodo

### **21_ClassifyIntent (Function)**
```javascript
Input: message.content, conversation_id
Output: {
  intent_classification: {
    intent: "booking_request|activity_inquiry|greeting|payment_info|other",
    confidence: 0.0-1.0,
    method: "pattern_match|keyword_match|needs_llm_fallback"
  },
  llm_fallback_needed: boolean,
  classification_complete: boolean
}
```

### **21b_LLM_Fallback (HTTP Request)**
```json
Endpoint: https://api.openai.com/v1/chat/completions
Model: gpt-4o-mini
Input: message content
Output: {
  "intent": "intent_name",
  "confidence": 0.85,
  "reasoning": "explanation"
}
```

### **21c_MergeLLMResult (Function)**
```javascript
Input: Original data + LLM response
Output: Merged classification with LLM results
Logic: Update intent_classification with LLM data
```

### **22_ExtractSlots (Function)**
```javascript
Input: message content + intent classification
Output: {
  slot_extraction: {
    slots: {
      activity: "casa_rural|camping|senderismo",
      check_in_date: "YYYY-MM-DD",
      check_out_date: "YYYY-MM-DD", 
      guest_count: number,
      location_preference: string
    },
    extraction_confidence: 0.0-1.0
  },
  context_update: {...}
}
```

### **23_UpdateConversationContext (HTTP Request)**
```json
Endpoint: Supabase Function
Function: update_conversation_context(conversation_id, context_data)
Input: conversation_id + extracted context
Output: Success/error response
```

## 🔄 Flujos de Datos

### **Flujo Principal (Reglas Deterministas)**
```
60_PersistMessage → 21_ClassifyIntent → 22_ExtractSlots → 23_UpdateContext → 70_UpdateMetrics
```

### **Flujo Fallback (LLM)**
```
60_PersistMessage → 21_ClassifyIntent → 21b_LLM_Fallback → 21c_MergeLLMResult → 22_ExtractSlots → 23_UpdateContext → 70_UpdateMetrics
```

## 📋 Ejemplo de Datos en cada Etapa

### **Input (desde 60_PersistMessage)**
```json
{
  "id": "msg_123",
  "conversation_id": "conv_456", 
  "content": "Hola! Quiero reservar casa rural para 4 personas el próximo fin de semana",
  "role": "user",
  "direction": "inbound"
}
```

### **Después de 21_ClassifyIntent**
```json
{
  // ... datos originales
  "intent_classification": {
    "intent": "booking_request",
    "confidence": 0.92,
    "method": "pattern_match",
    "reasoning": "Matched pattern: quiero.*reservar"
  },
  "llm_fallback_needed": false,
  "classification_complete": true
}
```

### **Después de 22_ExtractSlots**
```json
{
  // ... datos anteriores
  "slot_extraction": {
    "slots": {
      "activity": "casa_rural",
      "guest_count": 4,
      "date_preference": "next_weekend"
    },
    "extraction_confidence": 0.75
  },
  "context_update": {
    "current_intent": "booking_request",
    "slots": {...},
    "classification_history": [...]
  }
}
```

### **Después de 23_UpdateConversationContext**
```json
{
  // ... datos anteriores
  "context_update_result": {
    "success": true,
    "conversation_id": "conv_456",
    "context": {...},
    "updated_at": "2025-09-03T02:41:40.918Z"
  }
}
```

## ⚡ Performance & Monitoring

### **Métricas Capturadas**
- `intent_confidence_buckets`: high/medium/low
- `intent_classified_total`: counter por intent
- `slot_extraction_success_rate`: percentage
- `llm_fallback_usage_rate`: percentage
- `processing_time_ms`: latency tracking

### **Targets de Performance**
- **Total processing time**: <500ms p95
- **Deterministic classification**: <50ms
- **LLM fallback**: <400ms
- **Database update**: <100ms

### **Error Handling**
- LLM API downtime → Graceful degradation to "other" intent
- Database unavailable → Log error, continue workflow
- Invalid slot data → Validation & sanitization
- Network timeouts → Retry logic with exponential backoff

## 🎯 Estados de Completitud

### **✅ Implementado**
- 60_PersistMessage (Story 1.1)
- 21_ClassifyIntent script
- 22_ExtractSlots script  
- SQL function update_conversation_context
- Intent examples dataset
- Prompt templates

### **🔄 En Progreso**
- 21b_LLM_Fallback configuration
- 21c_MergeLLMResult script
- 23_UpdateConversationContext HTTP setup

### **⏳ Pendiente**
- Testing & validation
- Performance optimization
- Monitoring setup
- Error handling refinement
