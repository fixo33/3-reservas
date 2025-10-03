// Provider Message Generator Function
// Purpose: Prepare structured data for AI agent to generate provider notification message
// Usage: Add as Function node before AI Agent in provider notification workflow

// Get input data from previous nodes
const inputData = $input.all()[0].json;

/**
 * Prepare context for AI agent to generate provider message
 * @param {Object} data - Input data containing activity, provider, and notification details
 * @returns {Object} - Structured data for AI agent
 */
function prepareProviderMessageContext(data) {
  const {
    activity_id,
    provider_id,
    action = 'consultation',
    payload = {},
    ref_token,
    activity = {},
    provider = {}
  } = data;

  // Determine if action is critical (requires explicit confirmation)
  const criticalActions = ['price_change', 'availability_change', 'booking_modification', 'cancellation'];
  const isCritical = criticalActions.includes(action);

  // Build context for AI agent
  const context = {
    action,
    activity_name: activity.name || 'Actividad no especificada',
    activity_description: activity.description || '',
    provider_name: provider.name || 'Proveedor',
    provider_business_name: provider.business_name || provider.name || 'Proveedor',
    payload,
    ref_token,
    is_critical: isCritical,
    requires_confirmation: isCritical
  };

  // Build the prompt for AI agent based on action type
  let actionDescription = '';
  switch (action) {
    case 'availability_check':
      actionDescription = 'Consulta sobre disponibilidad para fechas específicas';
      break;
    case 'price_inquiry':
      actionDescription = 'Consulta sobre precios o tarifas';
      break;
    case 'booking_confirmation':
      actionDescription = 'Confirmación requerida para una reserva';
      break;
    case 'modification_request':
      actionDescription = 'Solicitud de modificación de reserva existente';
      break;
    case 'general_inquiry':
      actionDescription = 'Consulta general sobre la actividad';
      break;
    default:
      actionDescription = 'Consulta al proveedor';
  }

  return {
    ...inputData,
    message_context: context,
    action_description: actionDescription,
    ai_prompt_data: {
      action,
      provider_name: context.provider_business_name,
      activity_name: context.activity_name,
      details: payload,
      ref_token,
      is_critical: isCritical,
      action_description: actionDescription
    }
  };
}

// Process the input data
const result = prepareProviderMessageContext(inputData);

// Return structured data for AI agent
return result;