// Activity Database Logic - Pure logic Code Tool (no HTTP)
// Story 1.5: AI Agent Integración con Base de Datos de Actividades
// Tipo: @n8n/n8n-nodes-langchain.toolCode

// NOTA: Este Code Tool solo maneja lógica y parsing, no HTTP requests
// Tool Name: activity_database
// Description: Consulta catálogo de actividades, precios y disponibilidad desde Supabase

// =================================================
// MAIN TOOL CODE - LOGIC ONLY
// =================================================

// Extract input parameters from AI Agent
let inputData = {};
let action = 'get_catalog';
let activity_id = '';
let filters = {};
let date_range = {};

try {
  // Handle different input formats from AI Agent
  if (typeof query === 'string') {
    try {
      inputData = JSON.parse(query);
    } catch (parseError) {
      // If JSON parsing fails, treat as plain text query
      inputData = { action: 'get_catalog', original_query: query, parsed_as_text: true };
    }
  } else if (typeof query === 'object' && query !== null) {
    inputData = query;
  } else {
    inputData = { action: 'get_catalog' };
  }
  
  // Handle incorrect calls
  const invalidActions = ['loadMemoryVariables', 'format_final_json_response', 'saveMemoryVariables'];
  if (invalidActions.includes(inputData.action)) {
    return JSON.stringify({
      success: false,
      error: `Invalid action: ${inputData.action} is not supported by activity_database tool`,
      supported_actions: ['get_catalog', 'get_activity', 'search_activities', 'check_availability'],
      hint: 'This tool is only for querying activities and availability. Check your AI Agent configuration.',
      received_input: inputData,
      tool_type: 'logic_only'
    });
  }
  
  // Handle nested input structure (from AI Agent complex calls)
  if (inputData.values && inputData.values.input) {
    const userMessage = inputData.values.input;
    const queryText = userMessage.toLowerCase();
    
    if (queryText.includes('actividades') || queryText.includes('qué tienen') || queryText.includes('catálogo')) {
      action = 'get_catalog';
      inputData = { action: 'get_catalog', extracted_from: 'nested_input', original_query: userMessage };
    } else if (queryText.includes('senderismo') || queryText.includes('hiking')) {
      action = 'search_activities';
      filters = { activity_type: 'senderismo' };
      inputData = { action: 'search_activities', filters: filters, extracted_from: 'nested_input', original_query: userMessage };
    } else {
      action = 'get_catalog';
      inputData = { action: 'get_catalog', extracted_from: 'nested_input_default', original_query: userMessage };
    }
  } else {
    // Extract parameters from structured input
    action = inputData.action || 'get_catalog';
    activity_id = inputData.activity_id || '';
    filters = inputData.filters || {};
    date_range = inputData.date_range || {};
  }
  
} catch (error) {
  // Text parsing fallback
  const queryText = String(query || '').toLowerCase();
  
  if (queryText.includes('senderismo') || queryText.includes('hiking')) {
    action = 'search_activities';
    filters = { activity_type: 'senderismo' };
  } else if (queryText.includes('kayak')) {
    action = 'search_activities';
    filters = { activity_type: 'kayak' };
  } else if (queryText.includes('casa rural') || queryText.includes('alojamiento')) {
    action = 'search_activities';
    filters = { activity_type: 'alojamiento' };
  } else if (queryText.includes('actividades') || queryText.includes('catálogo') || queryText.includes('disponibles')) {
    action = 'get_catalog';
  } else {
    action = 'get_catalog';
  }
  
  inputData = {
    action: action,
    original_query: query,
    parsed_as_text: true,
    filters: filters
  };
}

// =================================================
// LOGIC FUNCTIONS - NO HTTP REQUESTS
// =================================================

/**
 * Build Supabase query parameters based on action and filters
 */
function buildQueryParams(action, activity_id, filters) {
  let endpoint = '/activities';
  let queryParams = '';
  
  switch (action) {
    case 'get_catalog':
      queryParams = '?select=id,title,description,base_price_cents,capacity,duration_minutes,location,active,provider_id,providers(name,contact_info)&active=eq.true&order=title';
      break;
      
    case 'get_activity':
      if (!activity_id) {
        throw new Error('activity_id is required for get_activity action');
      }
      queryParams = `?select=*,providers(*)&id=eq.${activity_id}&active=eq.true`;
      break;
      
    case 'search_activities':
      queryParams = '?select=id,title,description,base_price_cents,capacity,duration_minutes,location,providers(name)&active=eq.true';
      
      // Apply filters
      if (filters.max_price_eur) {
        const maxPriceCents = filters.max_price_eur * 100;
        queryParams += `&base_price_cents=lte.${maxPriceCents}`;
      }
      
      if (filters.min_capacity) {
        queryParams += `&capacity=gte.${filters.min_capacity}`;
      }
      
      if (filters.location) {
        queryParams += `&location=ilike.*${filters.location}*`;
      }
      
      if (filters.activity_type) {
        // Map activity types to database fields
        if (filters.activity_type === 'senderismo') {
          queryParams += `&title=ilike.*senderismo*`;
        } else if (filters.activity_type === 'kayak') {
          queryParams += `&title=ilike.*kayak*`;
        } else if (filters.activity_type === 'alojamiento') {
          queryParams += `&title=ilike.*casa*rural*`;
        }
      }
      
      queryParams += '&order=base_price_cents';
      break;
      
    case 'check_availability':
      if (!activity_id) {
        throw new Error('activity_id is required for check_availability action');
      }
      queryParams = `?select=*,providers(*)&id=eq.${activity_id}&active=eq.true`;
      break;
      
    default:
      throw new Error(`Unknown action: ${action}`);
  }
  
  return { endpoint, queryParams };
}

/**
 * Build Supabase headers for authentication
 */
function buildHeaders() {
  return {
    'Content-Type': 'application/json',
    'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2Utc2VsZmhvc3RlZCJ9.BRt2JdvaIUDnBEipe2-BPe3RClfYjh4M9cH2YhG-Ea4',
    'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2Vtc2VsZmhvc3RlZCJ9.BRt2JdvaIUDnBEipe2-BPe3RClfYjh4M9cH2YhG-Ea4',
    'Prefer': 'return=representation'
  };
}

// =================================================
// MAIN EXECUTION - BUILD REQUEST FOR HTTP NODE
// =================================================

try {
  const startTime = Date.now();
  
  // Build the query parameters
  const { endpoint, queryParams } = buildQueryParams(action, activity_id, filters);
  const headers = buildHeaders();
  const url = `https://supabase.devaw.xyz/rest/v1${endpoint}${queryParams}`;
  
  // Return configuration for HTTP Request Node
  const result = {
    success: true,
    action: action,
    http_request_config: {
      method: 'GET',
      url: url,
      headers: headers,
      timeout: 10000
    },
    metadata: {
      action: action,
      activity_id: activity_id,
      filters: filters,
      date_range: date_range,
      input_parameters: inputData,
      query_built: queryParams,
      timestamp: new Date().toISOString(),
      execution_time_ms: Date.now() - startTime
    },
    next_step: 'http_request',
    tool_type: 'logic_only'
  };
  
  // Add mock data fallback for testing
  result.mock_fallback = {
    available: true,
    data: [
      {
        id: 'ACT_SENDERISMO_01',
        title: 'Senderismo Guiado - Ruta Montaña',
        description: 'Ruta de senderismo guiada por senderos locales con vistas panorámicas',
        base_price_cents: 2500,
        capacity: 12,
        duration_minutes: 240,
        location: 'Parque Natural Sierra Norte',
        providers: { name: 'Aventuras Montaña' }
      },
      {
        id: 'ACT_CASA_RURAL_01',
        title: 'Casa Rural El Roble - Estancia Completa',
        description: 'Alojamiento rural completo con desayuno incluido',
        base_price_cents: 8000,
        capacity: 6,
        duration_minutes: 1440,
        location: 'Sierra Norte',
        providers: { name: 'Casa Rural El Roble' }
      }
    ]
  };
  
  console.log('Activity Database Logic Execution:', {
    action: action,
    success: true,
    url_built: url,
    next_step: 'http_request'
  });
  
  return JSON.stringify(result);
  
} catch (error) {
  console.error('Activity Database Logic Error:', error);
  
  return JSON.stringify({
    success: false,
    error: error.message,
    action: action,
    tool_type: 'logic_only',
    fallback_available: true,
    metadata: {
      input_parameters: inputData,
      error_type: error.constructor.name,
      timestamp: new Date().toISOString()
    }
  });
}
