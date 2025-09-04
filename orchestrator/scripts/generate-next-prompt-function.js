// Story 1.3: FSM Decision Engine & Next Prompt
// Node: 25_GenerateNextPrompt
// Purpose: Generate dynamic prompts based on FSM decision and conversation context

// Input expected: conversation data with fsm_decision from 24_DecideNextAction
const conversationData = $json;
const fsmDecision = conversationData.fsm_decision || {};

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
const conversationId = conversationData.conversation_id || '';

// Template categories based on FSM states and actions
const PROMPT_TEMPLATES = {
  // Activity collection prompts
  ASK_ACTIVITY: {
    basic: "¡Hola! 👋 ¿Qué tipo de experiencia rural te interesa? Tenemos varias opciones:\n\n🏠 Casa rural\n🥾 Senderismo\n🏕️ Camping\n🍽️ Experiencias gastronómicas\n🚣 Kayak y rafting\n\n¿Cuál te llama más la atención?",
    
    with_context: "Veo que preguntas por {detected_activity}. ¿Te interesa información sobre nuestras opciones de {activity_category}? También tenemos casa rural, senderismo, camping y experiencias gastronómicas disponibles.",
    
    multiple_options: "Mencionaste varias actividades interesantes. Para darte la mejor información, ¿podrías decirme cuál es tu primera opción?\n\n{detected_activities}\n\n¿Con cuál empezamos?",
    
    clarification: "No estoy seguro de entender qué actividad buscas. ¿Podrías elegir una de estas opciones?\n\n🏠 Casa rural - Alojamiento completo\n🥾 Senderismo - Rutas guiadas\n🏕️ Camping - Experiencia al aire libre\n🍽️ Gastronomía - Cenas y talleres\n🚣 Deportes acuáticos - Kayak y rafting"
  },

  // Date collection prompts  
  ASK_DATES: {
    casa_rural: "Perfecto, {activity} suena genial! 🏠\n\n¿Para qué fechas quieres hacer la reserva? Necesito saber:\n📅 Fecha de entrada (check-in)\n📅 Fecha de salida (check-out)\n\nPor ejemplo: 'del 15 al 17 de septiembre'",
    
    single_day: "¡Excelente elección! 🥾\n\n¿Para qué fecha quieres hacer {activity}? Por ejemplo: 'el sábado 16 de septiembre' o 'el próximo fin de semana'",
    
    with_context: "Genial, {activity} es una experiencia increíble! 🎯\n\n¿Para qué {date_type} lo quieres reservar? Puedes decirme una fecha específica o algo como 'la próxima semana'.",
    
    clarification: "Para completar tu reserva de {activity}, necesito saber las fechas exactas. ¿Podrías decirme:\n\n📅 {required_dates}\n\nPor ejemplo: {example_format}"
  },

  // Party size collection prompts
  ASK_PARTY_SIZE: {
    basic: "¡Perfecto! Ya tenemos {activity} para {dates}. 👥\n\n¿Para cuántas personas sería la reserva?",
    
    with_capacity: "Excelente elección de {activity} para {dates}! 🎯\n\nNuestra {activity} tiene capacidad para hasta {max_capacity} personas. ¿Cuántos serían en total?",
    
    group_pricing: "¡Genial! {activity} el {dates} 📅\n\n¿Para cuántas personas? (tenemos descuentos para grupos de {group_threshold}+ personas) 👥",
    
    clarification: "Para calcular el precio exacto de {activity}, ¿podrías decirme el número total de personas? Incluye adultos y niños."
  },

  // Contact information prompts
  ASK_CONTACT: {
    basic: "¡Casi terminamos! Para completar tu reserva de {activity} necesito algunos datos de contacto.\n\n¿Podrías darme tu nombre y email? 📝",
    
    booking_summary: "¡Perfecto! Aquí tienes el resumen:\n\n🎯 {activity}\n📅 {dates}\n👥 {guest_count} personas\n💰 Precio estimado: {estimated_price}\n\n¿Podrías darme tu nombre completo y email para confirmar?",
    
    final_details: "Solo necesito un par de datos más para confirmar tu reserva:\n\n📝 Nombre completo\n📧 Email de contacto\n\n¿Podrías proporcionármelos?"
  },

  // Information provision prompts
  PROVIDE_INFO: {
    price_inquiry: "¡Claro! Te doy información de precios:\n\n💰 {activity_prices}\n\n¿Te interesa hacer una reserva o necesitas más información?",
    
    availability_check: "Déjame verificar la disponibilidad para {activity} en {requested_dates}...\n\n✅ {availability_info}\n\n¿Te gustaría proceder con la reserva?",
    
    general_info: "¡Por supuesto! Te cuento sobre {activity}:\n\n{activity_description}\n\n📍 Ubicación: {location}\n⏰ Duración: {duration}\n👥 Capacidad: {capacity}\n💰 Precio: {price_range}\n\n¿Te interesa reservar?",
    
    fallback: "¡Claro! Estoy aquí para ayudarte con cualquier información sobre nuestras experiencias rurales. ¿Qué te gustaría saber específicamente?"
  },

  // Booking progression prompts
  PROCEED_BOOKING: {
    summary: "¡Excelente! Aquí tienes el resumen de tu reserva:\n\n🎯 **{activity}**\n📅 **{dates}**\n👥 **{guest_count} personas**\n💰 **Total: {total_price}**\n\n¿Confirmas estos datos para proceder con el pago?",
    
    payment_ready: "¡Perfecto! Tu reserva está lista:\n\n{booking_summary}\n\n💳 **Siguiente paso**: Te enviaré las instrucciones de pago.\n\n¿Procedemos?",
    
    confirmation: "🎉 ¡Tu reserva de {activity} está confirmada!\n\n📱 Te llegará un WhatsApp con:\n• Instrucciones de pago\n• Detalles del proveedor\n• Información de contacto\n\n¿Tienes alguna pregunta?"
  },

  // Error and fallback prompts
  ERROR: {
    generic: "¡Ups! Parece que algo no funcionó bien. 🤔\n\nNo te preocupes, puedes empezar de nuevo diciéndome qué tipo de experiencia rural te interesa.",
    
    understanding: "Disculpa, no estoy seguro de entender. ¿Podrías decirme qué tipo de actividad buscas?\n\n🏠 Casa rural\n🥾 Senderismo\n🏕️ Camping\n🍽️ Gastronomía\n🚣 Deportes acuáticos",
    
    timeout: "Ha pasado un tiempo desde tu último mensaje. ¿Sigues interesado en hacer una reserva? Puedo ayudarte a retomar donde lo dejamos."
  }
};

// Activity-specific information for dynamic content
const ACTIVITY_INFO = {
  casa_rural: {
    category: "alojamiento rural",
    date_type: "fechas de estancia",
    required_dates: "Fecha de entrada y salida",
    example_format: "'del 20 al 22 de septiembre'",
    price_range: "desde 80€/noche",
    duration: "estancias flexibles",
    capacity: "2-8 personas",
    description: "Casas rurales auténticas en entornos naturales únicos, equipadas con todas las comodidades."
  },
  senderismo: {
    category: "turismo activo",
    date_type: "fecha de la ruta",
    required_dates: "Fecha de la actividad",
    example_format: "'el sábado 23 de septiembre'",
    price_range: "desde 25€/persona",
    duration: "4-8 horas",
    capacity: "2-12 personas",
    description: "Rutas de senderismo guiadas por paisajes espectaculares con guías locales expertos."
  },
  camping: {
    category: "experiencia al aire libre",
    date_type: "fechas de camping",
    required_dates: "Fecha de entrada y salida",
    example_format: "'del 16 al 18 de septiembre'",
    price_range: "desde 15€/persona/noche",
    duration: "estancias flexibles",
    capacity: "2-6 personas",
    description: "Camping en espacios naturales privilegiados con servicios básicos y actividades incluidas."
  },
  experiencia_gastronomica: {
    category: "gastronomía local",
    date_type: "fecha de la experiencia",
    required_dates: "Fecha del evento",
    example_format: "'el viernes 22 de septiembre'",
    price_range: "desde 45€/persona",
    duration: "3-5 horas",
    capacity: "4-16 personas",
    description: "Talleres culinarios y cenas temáticas con productos locales y chefs especializados."
  },
  kayak: {
    category: "deportes acuáticos",
    date_type: "fecha de la actividad",
    required_dates: "Fecha de la actividad",
    example_format: "'el domingo 24 de septiembre'",
    price_range: "desde 35€/persona",
    duration: "3-4 horas",
    capacity: "2-10 personas",
    description: "Experiencias en kayak por ríos y embalses con material incluido y guía especializado."
  },
  rafting: {
    category: "deportes acuáticos",
    date_type: "fecha de la actividad", 
    required_dates: "Fecha de la actividad",
    example_format: "'el sábado 30 de septiembre'",
    price_range: "desde 40€/persona",
    duration: "3-5 horas",
    capacity: "4-12 personas",
    description: "Descensos en rafting por aguas bravas con equipamiento completo y instructores certificados."
  }
};

/**
 * Format dates for user-friendly display
 * @param {Object} slots - Current conversation slots
 * @returns {string} Formatted date string
 */
function formatDates(slots) {
  if (slots.check_in_date && slots.check_out_date) {
    return `${formatDate(slots.check_in_date)} al ${formatDate(slots.check_out_date)}`;
  }
  
  if (slots.activity_date) {
    return formatDate(slots.activity_date);
  }
  
  return 'fechas a confirmar';
}

/**
 * Format individual date
 * @param {string} dateStr - Date string
 * @returns {string} Formatted date
 */
function formatDate(dateStr) {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-ES', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  } catch {
    return dateStr; // Return original if parsing fails
  }
}

/**
 * Calculate estimated price based on activity and guest count
 * @param {string} activityType - Type of activity
 * @param {number} guestCount - Number of guests
 * @param {number} nights - Number of nights (for accommodations)
 * @returns {string} Formatted price estimate
 */
function calculateEstimatedPrice(activityType, guestCount = 1, nights = 1) {
  const basePrices = {
    casa_rural: 80 * nights, // per night
    senderismo: 25, // per person
    camping: 15 * nights, // per person per night
    experiencia_gastronomica: 45, // per person
    kayak: 35, // per person
    rafting: 40 // per person
  };
  
  const basePrice = basePrices[activityType] || 30;
  const total = activityType === 'casa_rural' ? basePrice : basePrice * guestCount;
  
  return `${total}€ ${activityType === 'casa_rural' ? 'total' : ''}`;
}

/**
 * Select appropriate template based on FSM decision and context
 * @param {string} action - FSM action
 * @param {Object} slots - Current slots
 * @param {Object} fsmDecision - FSM decision object
 * @returns {Object} Template selection with variant
 */
function selectTemplate(action, slots, fsmDecision) {
  const templates = PROMPT_TEMPLATES[action];
  
  if (!templates) {
    return {
      template: PROMPT_TEMPLATES.ERROR.generic,
      variant: 'generic',
      fallback_applied: true
    };
  }
  
  // Select variant based on context
  switch (action) {
    case 'ASK_ACTIVITY':
      if (fsmDecision.ambiguities?.length > 0) {
        const ambiguity = fsmDecision.ambiguities.find(a => a.type === 'multiple_activities');
        if (ambiguity) {
          return { template: templates.multiple_options, variant: 'multiple_options' };
        }
      }
      if (slots.activity && !ACTIVITY_INFO[slots.activity]) {
        return { template: templates.clarification, variant: 'clarification' };
      }
      if (context.previous_messages?.length > 1) {
        return { template: templates.with_context, variant: 'with_context' };
      }
      return { template: templates.basic, variant: 'basic' };
      
    case 'ASK_DATES':
      const activityType = slots.activity?.toLowerCase();
      if (activityType === 'casa_rural' || activityType === 'camping') {
        return { template: templates.casa_rural, variant: 'casa_rural' };
      }
      if (slots.activity) {
        return { template: templates.with_context, variant: 'with_context' };
      }
      return { template: templates.single_day, variant: 'single_day' };
      
    case 'ASK_PARTY_SIZE':
      if (slots.activity && ACTIVITY_INFO[slots.activity]) {
        return { template: templates.with_capacity, variant: 'with_capacity' };
      }
      return { template: templates.basic, variant: 'basic' };
      
    case 'PROVIDE_INFO':
      if (context.current_intent === 'price_inquiry') {
        return { template: templates.price_inquiry, variant: 'price_inquiry' };
      }
      if (context.current_intent === 'availability_check') {
        return { template: templates.availability_check, variant: 'availability_check' };
      }
      if (slots.activity) {
        return { template: templates.general_info, variant: 'general_info' };
      }
      return { template: templates.fallback, variant: 'fallback' };
      
    case 'PROCEED_BOOKING':
      if (fsmDecision.missing_slots?.length === 0) {
        return { template: templates.payment_ready, variant: 'payment_ready' };
      }
      return { template: templates.summary, variant: 'summary' };
      
    default:
      return { template: templates.basic || templates, variant: 'basic' };
  }
}

/**
 * Replace template variables with actual data
 * @param {string} template - Template string with variables
 * @param {Object} slots - Current conversation slots
 * @param {Object} fsmDecision - FSM decision data
 * @returns {string} Processed template with variables replaced
 */
function processTemplate(template, slots, fsmDecision) {
  let processed = template;
  
  // Activity information
  const activityType = slots.activity?.toLowerCase();
  const activityInfo = ACTIVITY_INFO[activityType] || {};
  
  // Replace common variables
  const replacements = {
    '{activity}': slots.activity || 'la actividad seleccionada',
    '{activity_category}': activityInfo.category || 'experiencias rurales',
    '{dates}': formatDates(slots),
    '{date_type}': activityInfo.date_type || 'fechas',
    '{required_dates}': activityInfo.required_dates || 'Fechas de la actividad',
    '{example_format}': activityInfo.example_format || "'el día que prefieras'",
    '{guest_count}': slots.guest_count || 'el número indicado',
    '{max_capacity}': activityInfo.capacity || '8',
    '{group_threshold}': '6',
    '{estimated_price}': calculateEstimatedPrice(activityType, slots.guest_count),
    '{total_price}': calculateEstimatedPrice(activityType, slots.guest_count),
    '{price_range}': activityInfo.price_range || 'consultar',
    '{duration}': activityInfo.duration || 'duración variable',
    '{capacity}': activityInfo.capacity || '2-8 personas',
    '{activity_description}': activityInfo.description || 'Experiencia rural única',
    '{location}': slots.location_preference || 'ubicaciones disponibles',
    '{detected_activity}': slots.activity || 'la actividad mencionada'
  };
  
  // Handle special cases
  if (fsmDecision.ambiguities?.length > 0) {
    const multipleActivities = fsmDecision.ambiguities.find(a => a.type === 'multiple_activities');
    if (multipleActivities) {
      replacements['{detected_activities}'] = multipleActivities.detected_activities
        .map(act => `• ${act.replace('_', ' ')}`)
        .join('\n');
    }
  }
  
  // Apply replacements
  Object.entries(replacements).forEach(([placeholder, value]) => {
    processed = processed.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value);
  });
  
  return processed;
}

/**
 * Add contextual enhancements to the prompt
 * @param {string} prompt - Base prompt
 * @param {Object} fsmDecision - FSM decision data
 * @param {Object} slots - Current slots
 * @returns {string} Enhanced prompt
 */
function addContextualEnhancements(prompt, fsmDecision, slots) {
  let enhanced = prompt;
  
  // Add urgency for time-sensitive cases
  if (fsmDecision.priority === 'high' || fsmDecision.priority === 'critical') {
    // Already handled in template selection
  }
  
  // Add helpful hints for complex cases
  if (fsmDecision.ambiguities?.length > 0) {
    enhanced += "\n\n💡 *Consejo: Cuanto más específico seas, mejor te podré ayudar.*";
  }
  
  // Add progress indicator for multi-step flows
  const totalSteps = fsmDecision.required_slots?.length || 1;
  const completedSteps = totalSteps - (fsmDecision.missing_slots?.length || 0);
  
  if (totalSteps > 1 && completedSteps > 0) {
    enhanced += `\n\n📊 Progreso: ${completedSteps}/${totalSteps} completado`;
  }
  
  return enhanced;
}

// Main prompt generation logic
const startTime = Date.now();
let promptResult;

try {
  // Validate FSM decision exists
  if (!fsmDecision.action) {
    throw new Error('No FSM action provided from previous node');
  }
  
  // Select appropriate template
  const templateSelection = selectTemplate(fsmDecision.action, slots, fsmDecision);
  
  // Process template with current data
  const processedPrompt = processTemplate(templateSelection.template, slots, fsmDecision);
  
  // Add contextual enhancements
  const enhancedPrompt = addContextualEnhancements(processedPrompt, fsmDecision, slots);
  
  // Build result
  promptResult = {
    generated_prompt: enhancedPrompt,
    template_used: templateSelection.variant,
    action: fsmDecision.action,
    next_state: fsmDecision.next_state,
    generation_time_ms: Date.now() - startTime,
    context_applied: {
      activity_type: slots.activity,
      has_dates: !!(slots.activity_date || slots.check_in_date),
      has_party_size: !!slots.guest_count,
      ambiguities_count: fsmDecision.ambiguities?.length || 0
    },
    personalization: {
      user_name: slots.contact_name || null,
      previous_interactions: context.message_count || 0,
      preferred_activity: slots.activity || null
    },
    fallback_applied: templateSelection.fallback_applied || false
  };
  
} catch (error) {
  // Error handling with safe fallback
  promptResult = {
    generated_prompt: "¡Hola! Estoy aquí para ayudarte con tu reserva rural. ¿Qué tipo de experiencia te interesa? 🏞️",
    template_used: 'error_fallback',
    action: 'ERROR',
    error: error.message,
    generation_time_ms: Date.now() - startTime,
    fallback_applied: true
  };
}

// Return enhanced conversation data with generated prompt
return {
  ...conversationData,
  prompt_result: promptResult,
  // Ready for WhatsApp API call
  whatsapp_message: {
    text: promptResult.generated_prompt,
    phone_number: conversationData.customer?.phone_number || conversationData.phone_number,
    conversation_id: conversationId
  },
  // Processing metadata
  processing_metadata: {
    ...conversationData.processing_metadata,
    prompt_generation: {
      node: '25_GenerateNextPrompt', 
      story: '1.3',
      processed_at: new Date().toISOString(),
      generation_time_ms: promptResult.generation_time_ms,
      template_variant: promptResult.template_used
    }
  }
};
