// Story 1.3: FSM Decision Engine Tests
// Purpose: Unit tests for FSM decision logic and prompt generation

const test = require('node:test');
const assert = require('node:assert');

// Import the FSM decision logic (simulated)
// In real scenario, this would be the exact code from decide-next-action-function.js

// Test data sets
const testCases = [
  {
    name: 'Empty conversation - should ask for activity',
    input: {
      conversation_id: 'test-001',
      message: 'Hola',
      context: {
        slots: {},
        current_intent: 'greeting'
      }
    },
    expected: {
      action: 'ASK_ACTIVITY',
      next_state: 'collecting_activity',
      missing_slots: ['activity']
    }
  },
  {
    name: 'Activity detected - should ask for dates',
    input: {
      conversation_id: 'test-002', 
      message: 'Quiero una casa rural',
      context: {
        slots: {
          activity: 'casa_rural'
        },
        current_intent: 'booking_request'
      }
    },
    expected: {
      action: 'ASK_DATES',
      next_state: 'collecting_dates',
      missing_slots: ['check_in_date', 'check_out_date', 'guest_count']
    }
  },
  {
    name: 'Casa rural with dates - should ask for guest count',
    input: {
      conversation_id: 'test-003',
      message: 'Para el 15 y 16 de septiembre',
      context: {
        slots: {
          activity: 'casa_rural',
          check_in_date: '2025-09-15',
          check_out_date: '2025-09-16'
        },
        current_intent: 'booking_request'
      }
    },
    expected: {
      action: 'ASK_PARTY_SIZE',
      next_state: 'collecting_party_size',
      missing_slots: ['guest_count']
    }
  },
  {
    name: 'All slots filled - ready for booking',
    input: {
      conversation_id: 'test-004',
      message: 'Para 4 personas',
      context: {
        slots: {
          activity: 'casa_rural',
          check_in_date: '2025-09-15', 
          check_out_date: '2025-09-16',
          guest_count: 4
        },
        current_intent: 'booking_request'
      }
    },
    expected: {
      action: 'PROCEED_BOOKING',
      next_state: 'ready_for_booking',
      missing_slots: []
    }
  },
  {
    name: 'Informational intent - should provide info',
    input: {
      conversation_id: 'test-005',
      message: '¿Cuánto cuesta?',
      context: {
        slots: {
          activity: 'senderismo'
        },
        current_intent: 'price_inquiry'
      }
    },
    expected: {
      action: 'PROVIDE_INFO',
      next_state: 'providing_info',
      priority: 'high'
    }
  },
  {
    name: 'Single day activity - senderismo',
    input: {
      conversation_id: 'test-006',
      message: 'Quiero hacer senderismo el sábado',
      context: {
        slots: {
          activity: 'senderismo',
          activity_date: '2025-09-14'
        },
        current_intent: 'booking_request'
      }
    },
    expected: {
      action: 'ASK_PARTY_SIZE',
      next_state: 'collecting_party_size',
      missing_slots: ['guest_count']
    }
  },
  {
    name: 'Corrupted context handling',
    input: {
      conversation_id: 'test-007',
      message: 'Hola',
      context: [
        "[object Object]",
        "[object Object]", 
        {
          slots: { activity: 'kayak' },
          current_intent: 'booking_request'
        }
      ]
    },
    expected: {
      action: 'ASK_DATES',
      next_state: 'collecting_dates',
      activity_type: 'kayak'
    }
  },
  {
    name: 'Context array with valid data',
    input: {
      conversation_id: 'test-008',
      message: 'Para kayak',
      context: [
        "[object Object]",
        {
          slots: { 
            activity: 'kayak',
            activity_date: '2025-09-15'
          },
          current_intent: 'booking_request'
        }
      ]
    },
    expected: {
      action: 'ASK_PARTY_SIZE',
      next_state: 'collecting_party_size',
      activity_type: 'kayak',
      missing_slots: ['guest_count']
    }
  }
];

// FSM Constants for testing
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

// Activity requirements
const ACTIVITY_SLOT_REQUIREMENTS = {
  casa_rural: {
    required: ['activity', 'check_in_date', 'check_out_date', 'guest_count'],
    optional: ['location_preference', 'special_requests']
  },
  senderismo: {
    required: ['activity', 'activity_date', 'guest_count'],
    optional: ['difficulty_level', 'equipment_needed']
  },
  kayak: {
    required: ['activity', 'activity_date', 'guest_count'],
    optional: ['difficulty_level', 'equipment_needed']
  }
};

// Simulation of FSM decision logic
function simulateFsmDecision(conversationData) {
  const startTime = Date.now();
  
  // Handle context that might be an array (from Supabase response)
  let context = conversationData.context || {};
  if (Array.isArray(context) && context.length > 0) {
    // Find valid context object, skipping corrupted string entries
    context = context.reverse().find(ctx => 
      typeof ctx === 'object' && 
      ctx !== null && 
      typeof ctx !== 'string' && // Skip string entries like "[object Object]"
      (ctx.slots || ctx.current_intent)
    ) || {};
  }

  const slots = context.slots || {};
  const currentIntent = context.current_intent || 'unknown';
  const currentFsmState = context.fsm_state || FSM_STATES.INITIAL;

  // Analyze required slots
  function analyzeRequiredSlots(slots) {
    const activity = slots.activity?.toLowerCase();
    
    if (!activity) {
      return {
        required: ['activity'],
        missing: ['activity'],
        optional: [],
        activity_type: null
      };
    }
    
    const activityConfig = ACTIVITY_SLOT_REQUIREMENTS[activity] || {
      required: ['activity', 'activity_date', 'guest_count'],
      optional: ['location_preference']
    };
    
    const missingSlots = activityConfig.required.filter(slot => {
      const value = slots[slot];
      return !value || value === '' || value === null || value === undefined;
    });
    
    return {
      required: activityConfig.required,
      missing: missingSlots,
      optional: activityConfig.optional || [],
      activity_type: activity
    };
  }

  // Determine next state
  function determineNextState(missingSlots) {
    if (missingSlots.includes('activity')) {
      return FSM_STATES.COLLECTING_ACTIVITY;
    }
    
    const dateSlots = ['check_in_date', 'check_out_date', 'activity_date'];
    const hasMissingDates = missingSlots.some(slot => dateSlots.includes(slot));
    
    if (hasMissingDates) {
      return FSM_STATES.COLLECTING_DATES;
    }
    
    if (missingSlots.includes('guest_count')) {
      return FSM_STATES.COLLECTING_PARTY_SIZE;
    }
    
    if (missingSlots.length === 0) {
      return FSM_STATES.READY_FOR_BOOKING;
    }
    
    return FSM_STATES.COLLECTING_CONTACT;
  }

  // Check if informational intent
  function isInformationalIntent(intent) {
    const infoIntents = ['price_inquiry', 'availability_check', 'general_info', 'activity_info', 'location_info', 'help'];
    return infoIntents.includes(intent);
  }

  // Determine action
  function determineFsmAction(nextState, currentIntent) {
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
      default:
        return FSM_ACTIONS.ASK_ACTIVITY;
    }
  }

  const slotAnalysis = analyzeRequiredSlots(slots);
  const nextState = isInformationalIntent(currentIntent) ? FSM_STATES.PROVIDING_INFO : determineNextState(slotAnalysis.missing);
  const action = determineFsmAction(nextState, currentIntent);

  return {
    next_state: nextState,
    current_state: currentFsmState,
    action: action,
    required_slots: slotAnalysis.required,
    missing_slots: slotAnalysis.missing,
    optional_slots: slotAnalysis.optional,
    activity_type: slotAnalysis.activity_type,
    decision_time_ms: Date.now() - startTime,
    priority: isInformationalIntent(currentIntent) ? 'high' : (slotAnalysis.missing.includes('activity') ? 'critical' : 'normal')
  };
}

// Run tests
test('FSM Decision Engine Tests', async (t) => {
  
  for (const testCase of testCases) {
    await t.test(testCase.name, () => {
      console.log(`\n🧪 Testing: ${testCase.name}`);
      console.log(`📥 Input:`, JSON.stringify(testCase.input, null, 2));
      
      const result = simulateFsmDecision(testCase.input);
      
      console.log(`📤 Result:`, JSON.stringify(result, null, 2));
      console.log(`⏱️  Decision time: ${result.decision_time_ms}ms`);
      
      // Validate expected results
      if (testCase.expected.action) {
        assert.strictEqual(result.action, testCase.expected.action, 
          `Expected action ${testCase.expected.action}, got ${result.action}`);
      }
      
      if (testCase.expected.next_state) {
        assert.strictEqual(result.next_state, testCase.expected.next_state,
          `Expected next_state ${testCase.expected.next_state}, got ${result.next_state}`);
      }
      
      if (testCase.expected.missing_slots) {
        assert.deepStrictEqual(result.missing_slots, testCase.expected.missing_slots,
          `Expected missing_slots ${JSON.stringify(testCase.expected.missing_slots)}, got ${JSON.stringify(result.missing_slots)}`);
      }
      
      if (testCase.expected.activity_type) {
        assert.strictEqual(result.activity_type, testCase.expected.activity_type,
          `Expected activity_type ${testCase.expected.activity_type}, got ${result.activity_type}`);
      }
      
      if (testCase.expected.priority) {
        assert.strictEqual(result.priority, testCase.expected.priority,
          `Expected priority ${testCase.expected.priority}, got ${result.priority}`);
      }
      
      // Validate performance
      assert.ok(result.decision_time_ms < 200, 
        `Decision time ${result.decision_time_ms}ms exceeds 200ms target`);
      
      console.log(`✅ Test passed!`);
    });
  }
  
});

console.log('\n🚀 Running FSM Decision Engine Tests...\n');
