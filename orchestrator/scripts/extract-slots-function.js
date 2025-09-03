// Story 1.2: Intent Classification & Slot Extraction
// Node: 22_ExtractSlots
// Purpose: Extract structured slots (entities) from message content

// Input expected: message data with intent classification results
const messageContent = $json.message?.content || $json.content || '';
const conversationId = $json.conversation?.id || $json.conversation_id || '';
const intentClassification = $json.intent_classification || {};

// Slot extraction results
let extractionResult = {
  slots: {},
  extraction_method: 'regex_ner',
  extraction_confidence: 0.0,
  timestamp: new Date().toISOString(),
  message_analyzed: messageContent
};

// Activity keywords mapping
const activityCatalog = {
  'casa_rural': ['casa rural', 'casas rurales', 'alojamiento rural', 'hospedaje rural'],
  'camping': ['camping', 'acampar', 'tienda', 'caravana', 'campamento'],
  'senderismo': ['senderismo', 'caminar', 'hiking', 'trekking', 'rutas', 'senderos'],
  'turismo_activo': ['turismo activo', 'aventura', 'deporte', 'actividades deportivas'],
  'naturaleza': ['naturaleza', 'observación', 'flora', 'fauna', 'paisajes'],
  'gastronomia': ['gastronomía', 'comida típica', 'restaurante', 'cocina local']
};

// Location keywords (Spanish geography focused)
const locationPatterns = {
  'comunidades': ['andalucía', 'catalunya', 'valencia', 'galicia', 'castilla', 'aragón', 'asturias', 'cantabria', 'euskadi', 'navarra', 'murcia', 'extremadura', 'madrid', 'rioja'],
  'provincias': ['sevilla', 'barcelona', 'valencia', 'madrid', 'bilbao', 'zaragoza', 'málaga', 'granada', 'córdoba'],
  'rurales': ['sierra', 'montaña', 'costa', 'valle', 'aldea', 'pueblo', 'rural']
};

// Date patterns and extraction
function extractDates(content) {
  const dates = {};
  const lowerContent = content.toLowerCase();
  
  // Relative dates
  const relativeDates = {
    'hoy': { offset: 0, type: 'relative' },
    'mañana': { offset: 1, type: 'relative' },
    'pasado mañana': { offset: 2, type: 'relative' },
    'fin de semana': { type: 'weekend' },
    'próximo fin de semana': { type: 'next_weekend' },
    'este fin de semana': { type: 'this_weekend' },
    'próxima semana': { type: 'next_week' },
    'semana que viene': { type: 'next_week' }
  };
  
  for (const [phrase, dateInfo] of Object.entries(relativeDates)) {
    if (lowerContent.includes(phrase)) {
      if (dateInfo.offset !== undefined) {
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() + dateInfo.offset);
        dates.check_in_date = targetDate.toISOString().split('T')[0];
      } else {
        dates.date_preference = dateInfo.type;
      }
      break;
    }
  }
  
  // Specific date patterns
  const datePatterns = [
    // DD/MM/YYYY or DD-MM-YYYY
    /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/g,
    // DD de MONTH or DD/MM
    /(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/gi,
    // del DD al DD
    /del\s+(\d{1,2})\s+al\s+(\d{1,2})/gi
  ];
  
  for (const pattern of datePatterns) {
    const matches = [...content.matchAll(pattern)];
    if (matches.length > 0) {
      const match = matches[0];
      if (pattern.source.includes('del.*al')) {
        dates.check_in_date = `2025-09-${match[1].padStart(2, '0')}`;
        dates.check_out_date = `2025-09-${match[2].padStart(2, '0')}`;
      } else if (match[3]) {
        // Full date DD/MM/YYYY
        dates.check_in_date = `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
      }
      break;
    }
  }
  
  return dates;
}

// Extract guest count
function extractGuestCount(content) {
  const guestPatterns = [
    /(\d+)\s+personas?/gi,
    /para\s+(\d+)/gi,
    /somos\s+(\d+)/gi,
    /(\d+)\s+adultos?/gi,
    /grupo\s+de\s+(\d+)/gi
  ];
  
  for (const pattern of guestPatterns) {
    const match = content.match(pattern);
    if (match) {
      const count = parseInt(match[1]);
      if (count > 0 && count <= 20) { // Reasonable range
        return count;
      }
    }
  }
  
  return null;
}

// Extract activity type
function extractActivity(content) {
  const lowerContent = content.toLowerCase();
  
  for (const [activity, keywords] of Object.entries(activityCatalog)) {
    for (const keyword of keywords) {
      if (lowerContent.includes(keyword.toLowerCase())) {
        return activity;
      }
    }
  }
  
  return null;
}

// Extract location preference
function extractLocation(content) {
  const lowerContent = content.toLowerCase();
  
  // Check all location types
  for (const [type, locations] of Object.entries(locationPatterns)) {
    for (const location of locations) {
      if (lowerContent.includes(location.toLowerCase())) {
        return {
          type: type,
          value: location,
          mentioned: location
        };
      }
    }
  }
  
  return null;
}

// Extract duration/nights
function extractDuration(content) {
  const durationPatterns = [
    /(\d+)\s+noches?/gi,
    /(\d+)\s+días?/gi,
    /(\d+)\s+día\s+y\s+(\d+)\s+noche/gi
  ];
  
  for (const pattern of durationPatterns) {
    const match = content.match(pattern);
    if (match) {
      if (pattern.source.includes('noches')) {
        return { nights: parseInt(match[1]) };
      } else if (pattern.source.includes('días')) {
        return { days: parseInt(match[1]) };
      }
    }
  }
  
  return null;
}

// Main slot extraction logic
try {
  if (!messageContent || messageContent.trim().length === 0) {
    extractionResult = {
      slots: {},
      extraction_method: 'empty_message',
      extraction_confidence: 0.0,
      timestamp: new Date().toISOString(),
      error: 'Empty message content'
    };
  } else {
    const extractedSlots = {};
    
    // Extract different slot types
    const dates = extractDates(messageContent);
    const guestCount = extractGuestCount(messageContent);
    const activity = extractActivity(messageContent);
    const location = extractLocation(messageContent);
    const duration = extractDuration(messageContent);
    
    // Populate slots if found
    if (Object.keys(dates).length > 0) {
      Object.assign(extractedSlots, dates);
    }
    
    if (guestCount) {
      extractedSlots.guest_count = guestCount;
    }
    
    if (activity) {
      extractedSlots.activity = activity;
    }
    
    if (location) {
      extractedSlots.location_preference = location.value;
      extractedSlots.location_type = location.type;
    }
    
    if (duration) {
      Object.assign(extractedSlots, duration);
    }
    
    // Calculate extraction confidence based on slots found
    const slotsFound = Object.keys(extractedSlots).length;
    const maxPossibleSlots = 6; // activity, dates, guest_count, location, duration
    const extractionConfidence = Math.min(slotsFound / maxPossibleSlots, 1.0);
    
    extractionResult = {
      slots: extractedSlots,
      extraction_method: 'regex_ner',
      extraction_confidence: parseFloat(extractionConfidence.toFixed(2)),
      slots_found: slotsFound,
      timestamp: new Date().toISOString(),
      message_analyzed: messageContent
    };
  }
  
} catch (error) {
  extractionResult = {
    slots: {},
    extraction_method: 'error',
    extraction_confidence: 0.0,
    timestamp: new Date().toISOString(),
    error: error.message
  };
}

// Return enriched data
return {
  // Original data
  ...($json),
  
  // Slot extraction results
  slot_extraction: extractionResult,
  
  // Combined context for database update
  context_update: {
    current_intent: intentClassification.intent || 'other',
    intent_confidence: intentClassification.confidence || 0.0,
    slots: extractionResult.slots,
    classification_history: [{
      intent: intentClassification.intent || 'other',
      confidence: intentClassification.confidence || 0.0,
      method: intentClassification.method || 'unknown',
      timestamp: intentClassification.timestamp || new Date().toISOString()
    }],
    extraction_metadata: {
      extraction_confidence: extractionResult.extraction_confidence,
      slots_found: Object.keys(extractionResult.slots).length,
      extraction_method: extractionResult.extraction_method
    }
  },
  
  // Flags for workflow routing
  has_slots: Object.keys(extractionResult.slots).length > 0,
  extraction_complete: true
};
