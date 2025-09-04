// FSM Decision Tool for AI Agent
// Tool Name: fsm_decision
// Purpose: Provides FSM business logic as a tool for AI Agent

// Tool expects input from AI Agent with this structure:
// {
//   context: "Current conversation context",
//   slots: "Extracted slots object", 
//   current_intent: "Classified intent",
//   conversation_id: "Conversation identifier"
// }

// Extract input from AI Agent tool call
const toolInput = $input.all()[0].json;

// Parse input parameters (AI Agent passes structured data)
let context = toolInput.context || {};
let slots = toolInput.slots || {};
let currentIntent = toolInput.current_intent || toolInput.intent || 'unknown';
let conversationId = toolInput.conversation_id || '';

console.log('FSM Tool Input:', { context, slots, currentIntent, conversationId });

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

// Required slots by activity type
const ACTIVITY_SLOT_REQUIREMENTS = {
  'casa_rural': ['activity', 'check_in_date', 'check_out_date', 'guest_count'],
  'senderismo': ['activity', 'date', 'guest_count'],
  'gastronomia': ['activity', 'date', 'guest_count'],
  'camping': ['activity', 'check_in_date', 'check_out_date', 'guest_count'],
  'default': ['activity', 'dates', 'guest_count']
};

// Helper function to determine current FSM state based on filled slots
function determineCurrentState(slots, currentIntent) {
  const hasActivity = slots.activity && slots.activity !== 'unknown';
  const hasDates = slots.check_in_date || slots.date || slots.dates;
  const hasGuestCount = slots.guest_count && slots.guest_count > 0;
  const hasContact = slots.contact_name || slots.phone_number;

  // Intent-based state determination
  if (currentIntent === 'activity_inquiry') {
    return FSM_STATES.PROVIDING_INFO;
  }
  
  if (currentIntent === 'payment_info') {
    return FSM_STATES.PROVIDING_INFO;
  }

  // Slot-based progression
  if (!hasActivity) {
    return FSM_STATES.COLLECTING_ACTIVITY;
  }
  
  if (!hasDates) {
    return FSM_STATES.COLLECTING_DATES;
  }
  
  if (!hasGuestCount) {
    return FSM_STATES.COLLECTING_PARTY_SIZE;
  }
  
  if (!hasContact) {
    return FSM_STATES.COLLECTING_CONTACT;
  }
  
  return FSM_STATES.READY_FOR_BOOKING;
}

// Helper function to get required slots for activity
function getRequiredSlots(activity) {
  const activityType = activity ? activity.toLowerCase() : 'default';
  return ACTIVITY_SLOT_REQUIREMENTS[activityType] || ACTIVITY_SLOT_REQUIREMENTS.default;
}

// Helper function to find missing slots
function findMissingSlots(slots, activity) {
  const required = getRequiredSlots(activity);
  const missing = [];
  
  for (const slotName of required) {
    const slotValue = slots[slotName];
    
    // Check if slot is missing or invalid
    if (!slotValue || 
        slotValue === 'unknown' || 
        slotValue === '' ||
        (slotName === 'guest_count' && (slotValue <= 0 || isNaN(slotValue)))) {
      missing.push(slotName);
    }
  }
  
  return missing;
}

// Main FSM Decision Logic
function makeDecision(slots, currentIntent, conversationId) {
  const startTime = Date.now();
  
  try {
    // Determine current state
    const currentState = determineCurrentState(slots, currentIntent);
    const activity = slots.activity;
    const missingSlots = findMissingSlots(slots, activity);
    
    let nextAction;
    let reasoning;
    let nextState = currentState;
    
    // Decision logic based on current state and missing slots
    switch (currentState) {
      case FSM_STATES.COLLECTING_ACTIVITY:
        nextAction = FSM_ACTIONS.ASK_ACTIVITY;
        reasoning = "Usuario necesita especificar qué actividad desea";
        break;
        
      case FSM_STATES.COLLECTING_DATES:
        nextAction = FSM_ACTIONS.ASK_DATES;
        reasoning = "Usuario necesita especificar fechas para la actividad";
        break;
        
      case FSM_STATES.COLLECTING_PARTY_SIZE:
        nextAction = FSM_ACTIONS.ASK_PARTY_SIZE;
        reasoning = "Usuario necesita especificar número de personas";
        break;
        
      case FSM_STATES.COLLECTING_CONTACT:
        nextAction = FSM_ACTIONS.ASK_CONTACT;
        reasoning = "Usuario necesita proporcionar información de contacto";
        break;
        
      case FSM_STATES.PROVIDING_INFO:
        nextAction = FSM_ACTIONS.PROVIDE_INFO;
        reasoning = "Usuario solicita información sobre actividades o precios";
        break;
        
      case FSM_STATES.READY_FOR_BOOKING:
        nextAction = FSM_ACTIONS.PROCEED_BOOKING;
        reasoning = "Todos los slots requeridos están completos, proceder con reserva";
        nextState = FSM_STATES.AWAITING_CONFIRMATION;
        break;
        
      default:
        nextAction = FSM_ACTIONS.ASK_ACTIVITY;
        reasoning = "Estado no reconocido, comenzar desde el inicio";
        nextState = FSM_STATES.COLLECTING_ACTIVITY;
    }
    
    // Calculate processing time
    const processingTime = Date.now() - startTime;
    
    // Return structured decision for AI Agent
    return {
      success: true,
      next_action: nextAction,
      next_state: nextState,
      current_state: currentState,
      missing_slots: missingSlots,
      required_slots: getRequiredSlots(activity),
      reasoning: reasoning,
      confidence: 0.95, // High confidence in rule-based decisions
      metadata: {
        conversation_id: conversationId,
        processing_time_ms: processingTime,
        slots_analyzed: Object.keys(slots).length,
        decision_timestamp: new Date().toISOString()
      }
    };
    
  } catch (error) {
    return {
      success: false,
      next_action: FSM_ACTIONS.ERROR,
      next_state: FSM_STATES.INITIAL,
      current_state: 'error',
      missing_slots: [],
      required_slots: [],
      reasoning: `Error en decisión FSM: ${error.message}`,
      confidence: 0.0,
      error: error.message,
      metadata: {
        conversation_id: conversationId,
        processing_time_ms: Date.now() - startTime,
        error_timestamp: new Date().toISOString()
      }
    };
  }
}

// Execute FSM decision
const decision = makeDecision(slots, currentIntent, conversationId);

console.log('FSM Decision Result:', decision);

// Return the decision for AI Agent as STRING (required by n8n Code Tool)
return JSON.stringify({
  fsm_decision: decision,
  tool_name: 'fsm_decision',
  tool_execution_time: new Date().toISOString()
});
