// Story 1.2: Intent Classification & Slot Extraction
// Node: 21c_MergeLLMResult
// Purpose: Merge LLM classification results with original message data

// Input expected: Original message data + LLM response
const originalData = $('21_Classify_Intent').all()[0].json;
const llmResponse = $json;

// Extract LLM classification from response
let llmClassification = {};

try {
  // Handle OpenAI Message a Model response format
  if (llmResponse.message && llmResponse.message.content) {
    llmClassification = llmResponse.message.content;
  } 
  // Fallback for other response formats
  else if (llmResponse.choices && llmResponse.choices[0]) {
    const content = llmResponse.choices[0].message.content;
    llmClassification = typeof content === 'string' ? JSON.parse(content) : content;
  }
  else {
    throw new Error('Unexpected LLM response format');
  }

  // Validate required fields
  if (!llmClassification.intent || typeof llmClassification.confidence !== 'number') {
    throw new Error('Invalid LLM classification structure');
  }

} catch (error) {
  // Fallback classification on error
  llmClassification = {
    intent: 'other',
    confidence: 0.0,
    reasoning: `LLM parsing error: ${error.message}`,
    error: true
  };
}

// Create merged classification result
const mergedClassification = {
  intent: llmClassification.intent,
  confidence: parseFloat(llmClassification.confidence.toFixed(2)),
  method: llmClassification.error ? 'llm_error' : 'llm_fallback',
  reasoning: llmClassification.reasoning || 'LLM classification',
  timestamp: new Date().toISOString(),
  
  // Metadata
  message_length: originalData.intent_classification?.message_length || 0,
  conversation_id: originalData.intent_classification?.conversation_id || '',
  processing_time_ms: Date.now() - new Date(originalData.intent_classification?.timestamp || new Date()).getTime(),
  
  // LLM specific metadata
  llm_used: true,
  original_rule_confidence: originalData.intent_classification?.confidence || 0.0,
  llm_improvement: llmClassification.confidence - (originalData.intent_classification?.confidence || 0.0)
};

// Calculate confidence bucket for metrics
const confidenceBucket = mergedClassification.confidence >= 0.9 ? 'high' : 
                        mergedClassification.confidence >= 0.7 ? 'medium' : 'low';

// Return merged result
return {
  // Original message data (without old classification)
  ...originalData,
  
  // Updated classification with LLM results
  intent_classification: mergedClassification,
  
  // Update confidence bucket
  intent_confidence_bucket: confidenceBucket,
  
  // Flags for next steps
  classification_complete: true,
  llm_processing_complete: true,
  
  // Debug info
  llm_debug: {
    original_response: llmResponse,
    parsed_classification: llmClassification,
    merge_timestamp: new Date().toISOString()
  }
};
