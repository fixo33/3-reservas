// Story 1.3: FSM Decision Engine & Next Prompt
// Node: 24_DecideNextAction
// Purpose: Analyze conversation context and decide next FSM action based on missing slots

// Input expected: conversation data with context including slots and intent
const conversationData = $json;

// Handle context that might be an array (from Supabase response)
let context = conversationData.context || {};
if (Array.isArray(context) && context.length > 0) {
  // Find the most recent valid context object with slots, skipping "[object Object]" strings
  context = context.reverse().find(ctx => 
    typeof ctx === 'object' && 
    ctx !== null && 
    typeof ctx !== 'string' && 
    ctx.toString() !== '[object Object]' &&
    (ctx.slots || ctx.current_intent)
  ) || {};
}

const slots = context.slots || {};
const currentIntent = context.current_intent || 'unknown';
const conversationId = conversationData.conversation_id || conversationData.id || '';

// FSM State Constants
const FSM_STATES = {
  INITIAL: 'initial',
  COLLECTING_ACTIVITY: 'collecting_activity', 
  COLLECTING_DATES: 'collecting_dates',
  COLLECTING_PARTY_SIZE: 'collecting_party_size',
  COLLECTING_CONTACT: 'collecting_contact',
  READY_FOR_BOOKING: 'ready_for_booking',
  PROVIDING_INFO: 'providing_info',
  AWAITING_CONFIRMATION: 'awaiting_confirmation',
  COMPLETED: 'completed'
};

// FSM Actions
const FSM_ACTIONS = {
  ASK_ACTIVITY: 'ASK_ACTIVITY',
  ASK_DATES: 'ASK_DATES', 
  ASK_PARTY_SIZE: 'ASK_PARTY_SIZE',
  ASK_CONTACT: 'ASK_CONTACT',
  PROVIDE_INFO: 'PROVIDE_INFO',
  PROCEED_BOOKING: 'PROCEED_BOOKING',
  CONFIRM_BOOKING: 'CONFIRM_BOOKING',
  ERROR: 'ERROR'
};

// Required slots by activity type (based on business rules)
const ACTIVITY_SLOT_REQUIREMENTS = {
  casa_rural: {
    required: ['activity', 'check_in_date', 'check_out_date', 'guest_count'],
    optional: ['location_preference', 'special_requests']
  },
  senderismo: {
    required: ['activity', 'activity_date', 'guest_count'],
    optional: ['difficulty_level', 'equipment_needed']
  },
  camping: {
    required: ['activity', 'check_in_date', 'check_out_date', 'guest_count'],
    optional: ['equipment_needed', 'location_preference']
  },
  experiencia_gastronomica: {
    required: ['activity', 'activity_date', 'guest_count'],
    optional: ['dietary_restrictions', 'special_requests']
  },
  kayak: {
    required: ['activity', 'activity_date', 'guest_count'],
    optional: ['difficulty_level', 'equipment_needed']
  },
  rafting: {
    required: ['activity', 'activity_date', 'guest_count'],
    optional: ['difficulty_level', 'age_restrictions']
  }
};

// Default requirements for unknown activities
const DEFAULT_REQUIREMENTS = {
  required: ['activity', 'activity_date', 'guest_count'],
  optional: ['location_preference']
};

/**
 * Analyze required slots based on detected activity type
 * @param {Object} slots - Current conversation slots
 * @returns {Object} Analysis with required, missing slots and activity type
 */
function analyzeRequiredSlots(slots) {
  const activity = slots.activity?.toLowerCase();
  
  // If no activity detected, activity is the first priority
  if (!activity) {
    return {
      required: ['activity'],
      missing: ['activity'],
      optional: [],
      next_state: FSM_STATES.COLLECTING_ACTIVITY,
      activity_type: null
    };
  }
  
  // Get activity requirements (with fallback to default)
  const activityConfig = ACTIVITY_SLOT_REQUIREMENTS[activity] || DEFAULT_REQUIREMENTS;
  const requiredSlots = activityConfig.required;
  const optionalSlots = activityConfig.optional || [];
  
  // Find missing required slots
  const missingSlots = requiredSlots.filter(slot => {
    const value = slots[slot];
    return !value || value === '' || value === null || value === undefined;
  });
  
  return {
    required: requiredSlots,
    missing: missingSlots,
    optional: optionalSlots,
    activity_type: activity,
    activity_config: activityConfig
  };
}

/**
 * Determine next FSM state based on missing slots and current context
 * @param {Array} missingSlots - List of missing required slots
 * @param {string} currentState - Current FSM state
 * @param {string} activityType - Type of activity
 * @returns {string} Next FSM state
 */
function determineNextState(missingSlots, currentState, activityType) {
  // Priority order: activity → dates → party_size → contact → booking
  
  if (missingSlots.includes('activity')) {
    return FSM_STATES.COLLECTING_ACTIVITY;
  }
  
  // Check for date-related slots (different patterns for different activities)
  const dateSlots = ['check_in_date', 'check_out_date', 'activity_date'];
  const hasMissingDates = missingSlots.some(slot => dateSlots.includes(slot));
  
  if (hasMissingDates) {
    return FSM_STATES.COLLECTING_DATES;
  }
  
  if (missingSlots.includes('guest_count')) {
    return FSM_STATES.COLLECTING_PARTY_SIZE;
  }
  
  // If all required slots are filled, ready for booking
  if (missingSlots.length === 0) {
    return FSM_STATES.READY_FOR_BOOKING;
  }
  
  // Default: collect contact info for remaining slots
  return FSM_STATES.COLLECTING_CONTACT;
}

/**
 * Determine FSM action based on next state and missing slots
 * @param {string} nextState - Determined next state
 * @param {Array} missingSlots - Missing required slots
 * @param {string} currentIntent - Current conversation intent
 * @returns {string} FSM action to take
 */
function determineFsmAction(nextState, missingSlots, currentIntent) {
  // Handle informational intents
  if (isInformationalIntent(currentIntent)) {
    return FSM_ACTIONS.PROVIDE_INFO;
  }
  
  switch (nextState) {
    case FSM_STATES.COLLECTING_ACTIVITY:
      return FSM_ACTIONS.ASK_ACTIVITY;
      
    case FSM_STATES.COLLECTING_DATES:
      return FSM_ACTIONS.ASK_DATES;
      
    case FSM_STATES.COLLECTING_PARTY_SIZE:
      return FSM_ACTIONS.ASK_PARTY_SIZE;
      
    case FSM_STATES.COLLECTING_CONTACT:
      return FSM_ACTIONS.ASK_CONTACT;
      
    case FSM_STATES.READY_FOR_BOOKING:
      return FSM_ACTIONS.PROCEED_BOOKING;
      
    case FSM_STATES.AWAITING_CONFIRMATION:
      return FSM_ACTIONS.CONFIRM_BOOKING;
      
    case FSM_STATES.PROVIDING_INFO:
      return FSM_ACTIONS.PROVIDE_INFO;
      
    default:
      return FSM_ACTIONS.ASK_ACTIVITY; // Safe fallback
  }
}

/**
 * Check if current intent is informational (requires different flow)
 * @param {string} intent - Current conversation intent
 * @returns {boolean} True if informational intent
 */
function isInformationalIntent(intent) {
  const infoIntents = [
    'price_inquiry', 
    'availability_check', 
    'general_info',
    'activity_info',
    'location_info',
    'help'
  ];
  return infoIntents.includes(intent);
}

/**
 * Build state transition history entry
 * @param {string} fromState - Previous state
 * @param {string} toState - New state  
 * @param {string} reason - Transition reason
 * @returns {Object} State history entry
 */
function buildStateHistoryEntry(fromState, toState, reason) {
  return {
    from_state: fromState,
    to_state: toState,
    transitioned_at: new Date().toISOString(),
    reason: reason,
    conversation_id: conversationId
  };
}

/**
 * Detect potential slot ambiguities that need clarification
 * @param {Object} slots - Current slots
 * @returns {Array} List of detected ambiguities
 */
function detectSlotAmbiguities(slots) {
  const ambiguities = [];
  
  // Check for relative dates that need clarification
  if (slots.activity_date && typeof slots.activity_date === 'string') {
    const dateStr = slots.activity_date.toLowerCase();
    if (dateStr.includes('mañana') || dateStr.includes('próximo') || dateStr.includes('siguiente')) {
      ambiguities.push({
        slot: 'activity_date',
        type: 'relative_date',
        value: slots.activity_date,
        needs_clarification: true
      });
    }
  }
  
  // Check for multiple activities mentioned
  if (slots.activity && typeof slots.activity === 'string') {
    const activityStr = slots.activity.toLowerCase();
    const mentionedActivities = Object.keys(ACTIVITY_SLOT_REQUIREMENTS).filter(act => 
      activityStr.includes(act.replace('_', ' '))
    );
    
    if (mentionedActivities.length > 1) {
      ambiguities.push({
        slot: 'activity',
        type: 'multiple_activities',
        detected_activities: mentionedActivities,
        needs_clarification: true
      });
    }
  }
  
  return ambiguities;
}

// Main FSM Decision Logic
const startTime = Date.now();
let fsmDecision;

try {
  // Get current FSM state (default to initial if not set)
  const currentFsmState = context.fsm_state || FSM_STATES.INITIAL;
  
  // Analyze current slots to determine requirements
  const slotAnalysis = analyzeRequiredSlots(slots);
  
  // Detect any slot ambiguities
  const ambiguities = detectSlotAmbiguities(slots);
  
  // Special handling for informational intents
  if (isInformationalIntent(currentIntent)) {
    fsmDecision = {
      next_state: FSM_STATES.PROVIDING_INFO,
      current_state: currentFsmState,
      action: FSM_ACTIONS.PROVIDE_INFO,
      required_slots: slotAnalysis.required,
      missing_slots: slotAnalysis.missing,
      optional_slots: slotAnalysis.optional,
      activity_type: slotAnalysis.activity_type,
      ambiguities: ambiguities,
      decision_time_ms: Date.now() - startTime,
      reasoning: `Informational intent detected: ${currentIntent}`,
      priority: 'high', // Info requests get immediate attention
      state_history: buildStateHistoryEntry(currentFsmState, FSM_STATES.PROVIDING_INFO, 'info_request')
    };
  } else {
    // Determine next state based on missing slots
    const nextState = determineNextState(slotAnalysis.missing, currentFsmState, slotAnalysis.activity_type);
    
    // Determine appropriate action
    const action = determineFsmAction(nextState, slotAnalysis.missing, currentIntent);
    
    // Build comprehensive FSM decision
    fsmDecision = {
      next_state: nextState,
      current_state: currentFsmState,
      action: action,
      required_slots: slotAnalysis.required,
      missing_slots: slotAnalysis.missing,
      optional_slots: slotAnalysis.optional,
      activity_type: slotAnalysis.activity_type,
      activity_config: slotAnalysis.activity_config,
      ambiguities: ambiguities,
      decision_time_ms: Date.now() - startTime,
      reasoning: generateReasoningText(slotAnalysis, nextState, action),
      priority: determinePriority(slotAnalysis.missing, ambiguities),
      state_history: buildStateHistoryEntry(currentFsmState, nextState, `missing_slots: ${slotAnalysis.missing.join(', ')}`)
    };
  }
  
  // Performance warning if decision took too long
  if (fsmDecision.decision_time_ms > 100) {
    fsmDecision.performance_warning = `Decision took ${fsmDecision.decision_time_ms}ms (target <200ms)`;
  }
  
} catch (error) {
  // Error handling - always provide a safe fallback
  fsmDecision = {
    next_state: FSM_STATES.INITIAL,
    current_state: context.fsm_state || FSM_STATES.INITIAL,
    action: FSM_ACTIONS.ERROR,
    error: error.message,
    error_stack: error.stack,
    decision_time_ms: Date.now() - startTime,
    reasoning: `Error in FSM decision: ${error.message}`,
    fallback_applied: true
  };
}

/**
 * Generate human-readable reasoning for the decision
 * @param {Object} slotAnalysis - Slot analysis results
 * @param {string} nextState - Determined next state
 * @param {string} action - Determined action
 * @returns {string} Reasoning text
 */
function generateReasoningText(slotAnalysis, nextState, action) {
  if (slotAnalysis.missing.length === 0) {
    return `All required slots filled for ${slotAnalysis.activity_type} → Ready for booking`;
  }
  
  const missingCount = slotAnalysis.missing.length;
  const nextSlot = slotAnalysis.missing[0]; // Next slot to collect based on priority
  
  return `Missing ${missingCount} slots for ${slotAnalysis.activity_type}: [${slotAnalysis.missing.join(', ')}] → Ask for ${nextSlot}`;
}

/**
 * Determine priority level for this decision
 * @param {Array} missingSlots - Missing slots
 * @param {Array} ambiguities - Detected ambiguities
 * @returns {string} Priority level
 */
function determinePriority(missingSlots, ambiguities) {
  if (ambiguities.length > 0) return 'high';
  if (missingSlots.includes('activity')) return 'critical';
  if (missingSlots.length > 3) return 'medium';
  return 'normal';
}

// Return enhanced conversation data with FSM decision
return {
  ...conversationData,
  fsm_decision: fsmDecision,
  // Keep original data for downstream nodes
  conversation_id: conversationId,
  message: conversationData.message,
  context: context,
  // Add processing metadata
  processing_metadata: {
    node: '24_DecideNextAction',
    story: '1.3',
    processed_at: new Date().toISOString(),
    performance_target_ms: 200,
    actual_time_ms: fsmDecision.decision_time_ms
  }
};
