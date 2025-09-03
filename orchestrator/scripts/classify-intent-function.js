// Story 1.2: Intent Classification & Slot Extraction
// Node: 21_ClassifyIntent
// Purpose: Classify message intent using deterministic rules + LLM fallback

// Input expected: message object with content, conversation_id, etc.
const messageContent = $json.message?.content || $json.content || '';
const conversationId = $json.conversation?.id || $json.conversation_id || '';

// Intent classification results
let classificationResult = {
  intent: 'other',
  confidence: 0.0,
  method: 'unknown',
  reasoning: '',
  timestamp: new Date().toISOString()
};

// Keywords and patterns for deterministic classification
const intentRules = {
  greeting: {
    keywords: ['hola', 'hi', 'buenos días', 'buenas tardes', 'buenas noches', 'saludos', 'qué tal'],
    patterns: [
      /^(hola|hi|buenos?\s+(días?|tardes?|noches?))/i,
      /^(saludos?|qué\s+tal)/i
    ],
    confidence: 0.95
  },
  
  activity_inquiry: {
    keywords: ['actividades', 'qué hacer', 'opciones', 'turismo', 'servicios', 'ofertas', 'paquetes'],
    patterns: [
      /qué\s+(actividades|opciones|servicios)/i,
      /(actividades|opciones|servicios)\s+(tienen|hay|ofrecen)/i,
      /qué\s+se\s+puede\s+hacer/i,
      /información\s+sobre/i,
      /qué\s+incluye/i
    ],
    confidence: 0.90
  },
  
  booking_request: {
    keywords: ['reservar', 'reserva', 'disponibilidad', 'quiero', 'necesito'],
    patterns: [
      /(quiero|necesito|me\s+gustaría)\s+(reservar|hacer\s+una\s+reserva)/i,
      /(hay|tienen)\s+disponibilidad/i,
      /reservar\s+(casa|camping|senderismo)/i,
      /para\s+\d+\s+personas?/i,
      /del?\s+\d+/i // fechas
    ],
    confidence: 0.92
  },
  
  payment_info: {
    keywords: ['precio', 'costo', 'cuánto', 'pagar', 'pago', 'tarjeta', 'efectivo', 'factura'],
    patterns: [
      /(cuánto|qué)\s+(cuesta|precio)/i,
      /(precios?|costos?)\s+(manejan|tienen)/i,
      /cómo\s+(puedo\s+)?pagar/i,
      /(aceptan|reciben)\s+(tarjeta|efectivo)/i,
      /necesito\s+factura/i
    ],
    confidence: 0.93
  }
};

// Function to classify using deterministic rules
function classifyWithRules(content) {
  const lowerContent = content.toLowerCase().trim();
  
  for (const [intent, rules] of Object.entries(intentRules)) {
    // Check patterns first (higher priority)
    for (const pattern of rules.patterns) {
      if (pattern.test(content)) {
        return {
          intent,
          confidence: rules.confidence,
          method: 'pattern_match',
          reasoning: `Matched pattern: ${pattern.source}`
        };
      }
    }
    
    // Check keywords
    const keywordMatches = rules.keywords.filter(keyword => 
      lowerContent.includes(keyword.toLowerCase())
    );
    
    if (keywordMatches.length > 0) {
      // Calculate confidence based on keyword matches
      const matchRatio = keywordMatches.length / rules.keywords.length;
      const confidence = Math.min(rules.confidence * (0.7 + matchRatio * 0.3), 0.95);
      
      return {
        intent,
        confidence: parseFloat(confidence.toFixed(2)),
        method: 'keyword_match',
        reasoning: `Matched keywords: ${keywordMatches.join(', ')}`
      };
    }
  }
  
  return null; // No rule match
}

// Main classification logic
try {
  if (!messageContent || messageContent.trim().length === 0) {
    classificationResult = {
      intent: 'other',
      confidence: 0.0,
      method: 'empty_message',
      reasoning: 'Empty or invalid message content',
      timestamp: new Date().toISOString()
    };
  } else {
    // Try deterministic classification first
    const ruleResult = classifyWithRules(messageContent);
    
    // Always return the rule result, let IF node decide routing
    if (ruleResult) {
      classificationResult = {
        ...ruleResult,
        timestamp: new Date().toISOString()
      };
    } else {
      // No rule match - set low confidence for IF node
      classificationResult = {
        intent: 'other',
        confidence: 0.0,
        method: 'no_rule_match',
        reasoning: 'No deterministic rule matched',
        timestamp: new Date().toISOString()
      };
    }
  }
  
  // Add metadata for monitoring
  classificationResult.message_length = messageContent.length;
  classificationResult.conversation_id = conversationId;
  classificationResult.processing_time_ms = Date.now() - new Date(classificationResult.timestamp).getTime();
  
} catch (error) {
  classificationResult = {
    intent: 'other',
    confidence: 0.0,
    method: 'error',
    reasoning: `Classification error: ${error.message}`,
    timestamp: new Date().toISOString(),
    error: error.message
  };
}

// Return the classification result
return {
  // Original message data
  ...($json),
  
  // Classification results
  intent_classification: classificationResult,
  
  // For metrics
  intent_confidence_bucket: classificationResult.confidence >= 0.9 ? 'high' : 
                           classificationResult.confidence >= 0.7 ? 'medium' : 'low'
};
