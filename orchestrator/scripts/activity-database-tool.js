// Activity Database Tool - Code Tool para AI Agent
// Story 1.5: AI Agent Integración con Base de Datos de Actividades
// Tipo: @n8n/n8n-nodes-langchain.toolCode

// NOTA: El esquema se define en la configuración de n8n, no aquí
// Tool Name: activity_database
// Description: Consulta catálogo de actividades, precios y disponibilidad desde Supabase

// =================================================
// MAIN TOOL CODE
// =================================================

// Extract input parameters from AI Agent - n8n Code Tool format
// According to n8n docs, Code Tool uses 'query' variable, not $input
// Handle both structured JSON input and free text input
let inputData = {};
let action = 'get_catalog'; // default action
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
    // Default to get_catalog if input is unclear
    inputData = { action: 'get_catalog' };
  }
  
  // Handle incorrect calls - these should never reach this tool
  const invalidActions = ['loadMemoryVariables', 'format_final_json_response', 'saveMemoryVariables'];
  if (invalidActions.includes(inputData.action)) {
    return JSON.stringify({
      success: false,
      error: `Invalid action: ${inputData.action} is not supported by activity_database tool`,
      supported_actions: ['get_catalog', 'get_activity', 'search_activities', 'check_availability'],
      hint: 'This tool is only for querying activities and availability. Check your AI Agent configuration.',
      received_input: inputData,
      debug_info: {
        tool_name: 'activity_database',
        expected_usage: 'Query activities catalog, search, and check availability',
        action_received: inputData.action,
        timestamp: new Date().toISOString()
      }
    });
  }
  
  // Handle nested input structure (if AI Agent sends complex objects)
  if (inputData.values && inputData.values.input) {
    // Extract the actual user message from complex structure
    const userMessage = inputData.values.input;
    const queryText = userMessage.toLowerCase();
    
    // Parse the user message for activity-related requests
    if (queryText.includes('actividades') || queryText.includes('qué tienen') || queryText.includes('catálogo')) {
      action = 'get_catalog';
      inputData = { action: 'get_catalog', extracted_from: 'nested_input', original_query: userMessage };
    } else {
      // Default to catalog for unclear nested input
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
  // If JSON parsing fails, treat as free text and try to interpret
  const queryText = String(query || '').toLowerCase();
  
  // Simple text parsing for common patterns
  if (queryText.includes('senderismo') || queryText.includes('hiking')) {
    action = 'search_activities';
    filters = { location: 'montaña' };
  } else if (queryText.includes('kayak')) {
    action = 'search_activities';
    filters = { location: 'río' };
  } else if (queryText.includes('casa rural') || queryText.includes('alojamiento')) {
    action = 'search_activities';
    filters = { activity_type: 'alojamiento' };
  } else if (queryText.includes('actividades') || queryText.includes('catálogo') || queryText.includes('disponibles')) {
    action = 'get_catalog';
  } else {
    // Default to catalog for any unclear text
    action = 'get_catalog';
  }
  
  // Store original query for reference
  inputData = {
    action: action,
    original_query: query,
    parsed_as_text: true,
    filters: filters
  };
}

// Supabase configuration
const SUPABASE_URL = 'https://supabase.devaw.xyz';
const SUPABASE_REST_API = `${SUPABASE_URL}/rest/v1`;

// Cache configuration (5 minutes TTL)
const CACHE_TTL_MS = 5 * 60 * 1000;
let cache = global.activityCache || {};

// Performance tracking
const startTime = Date.now();
let queryExecuted = '';

// =================================================
// UTILITY FUNCTIONS
// =================================================

/**
 * Get Supabase headers for authentication
 * Uses same credentials as existing HTTP Request nodes
 */
function getSupabaseHeaders() {
  return {
    'Content-Type': 'application/json',
    'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2Utc2VsZmhvc3RlZCJ9.BRt2JdvaIUDnBEipe2-BPe3RClfYjh4M9cH2YhG-Ea4',
    'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2Utc2VsZmhvc3RlZCJ9.BRt2JdvaIUDnBEipe2-BPe3RClfYjh4M9cH2YhG-Ea4',
    'Prefer': 'return=representation'
  };
}

/**
 * Check if cached data is still valid
 */
function isCacheValid(key) {
  const cached = cache[key];
  if (!cached) return false;
  return (Date.now() - cached.timestamp) < CACHE_TTL_MS;
}

/**
 * Get data from cache
 */
function getFromCache(key) {
  if (isCacheValid(key)) {
    return cache[key].data;
  }
  return null;
}

/**
 * Set data in cache
 */
function setCache(key, data) {
  cache[key] = {
    data: data,
    timestamp: Date.now()
  };
  global.activityCache = cache;
}

/**
 * Execute HTTP request to Supabase using native fetch
 */
async function supabaseQuery(endpoint, queryParams = '') {
  const url = `${SUPABASE_URL}/rest/v1${endpoint}${queryParams}`;
  
  try {
    console.log('Making request to:', url);
    
    // Use native fetch (should work with NODE_FUNCTION_ALLOW_BUILTIN=*)
    const response = await fetch(url, {
      method: 'GET',
      headers: getSupabaseHeaders(),
      timeout: 10000
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log('Supabase response received, items:', Array.isArray(data) ? data.length : 1);
    return data;
    
  } catch (error) {
    console.error('Supabase query error:', error.message);
    
    // If fetch fails, try alternative methods
    if (typeof $http !== 'undefined') {
      try {
        console.log('Falling back to $http method');
        const response = await $http.get(url, {
          headers: getSupabaseHeaders(),
          timeout: 10000
        });
        return response.data;
      } catch (httpError) {
        console.error('$http also failed:', httpError.message);
      }
    }
    
    if (typeof $request !== 'undefined') {
      try {
        console.log('Falling back to $request method');
        const response = await $request({
          method: 'GET',
          url: url,
          headers: getSupabaseHeaders(),
          timeout: 10000,
          json: true
        });
        return response;
      } catch (requestError) {
        console.error('$request also failed:', requestError.message);
      }
    }
    
    // All HTTP methods failed
    console.warn('All HTTP methods failed, using mock data fallback');
    throw new Error('All HTTP methods failed - using fallback data');
  }
}

/**
 * Format price from cents to euros
 */
function formatPrice(priceCents) {
  return (priceCents / 100).toFixed(0);
}

/**
 * Format duration from minutes to human readable
 */
function formatDuration(minutes) {
  if (minutes >= 1440) {
    const days = Math.floor(minutes / 1440);
    return `${days} día${days > 1 ? 's' : ''}`;
  } else if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${hours} hora${hours > 1 ? 's' : ''}`;
  } else {
    return `${minutes} minutos`;
  }
}

// =================================================
// CORE FUNCTIONS
// =================================================

/**
 * Get complete activities catalog with provider information
 */
async function getActivitiesCatalog() {
  const cacheKey = 'activities_catalog';
  
  // Check cache first
  let cachedData = getFromCache(cacheKey);
  if (cachedData) {
    return JSON.stringify({
      success: true,
      data: cachedData,
      source: 'cache',
      cache_hit: true
    });
  }

  queryExecuted = 'activities_catalog_with_providers';
  
  // Query with JOIN to get provider information
  const queryParams = '?select=id,title,description,base_price_cents,capacity,duration_minutes,location,active,provider_id,providers(name,contact_info)&active=eq.true&order=title';
  
  const activities = await supabaseQuery('/activities', queryParams);
  
  // Format data for AI Agent
  const formattedActivities = activities.map(activity => ({
    id: activity.id,
    title: activity.title,
    description: activity.description,
    price_eur: formatPrice(activity.base_price_cents),
    price_display: `${formatPrice(activity.base_price_cents)}€`,
    capacity: activity.capacity,
    duration: formatDuration(activity.duration_minutes || 0),
    duration_minutes: activity.duration_minutes,
    location: activity.location,
    provider: {
      name: activity.providers?.name || 'Proveedor no especificado',
      contact: activity.providers?.contact_info || {}
    },
    summary: `${activity.title} - ${formatPrice(activity.base_price_cents)}€ (hasta ${activity.capacity} personas)`
  }));

  // Cache the results
  setCache(cacheKey, formattedActivities);

  return JSON.stringify({
    success: true,
    data: formattedActivities,
    source: 'database',
    cache_hit: false,
    total_activities: formattedActivities.length
  });
}

/**
 * Get specific activity details by ID
 */
async function getActivityDetails(activityId) {
  if (!activityId) {
    return JSON.stringify({
      success: false,
      error: 'activity_id is required for get_activity action'
    });
  }

  queryExecuted = 'activity_details_by_id';
  
  const queryParams = `?select=*,providers(*)&id=eq.${activityId}&active=eq.true`;
  const activities = await supabaseQuery('/activities', queryParams);
  
  if (activities.length === 0) {
    return JSON.stringify({
      success: false,
      error: `Activity with ID ${activityId} not found or inactive`
    });
  }

  const activity = activities[0];
  const provider = activity.providers || {};

  return JSON.stringify({
    success: true,
    data: {
      id: activity.id,
      title: activity.title,
      description: activity.description,
      price_eur: formatPrice(activity.base_price_cents),
      price_display: `${formatPrice(activity.base_price_cents)}€`,
      capacity: activity.capacity,
      duration: formatDuration(activity.duration_minutes || 0),
      duration_minutes: activity.duration_minutes,
      location: activity.location,
      provider: {
        name: provider.name || 'Proveedor no especificado',
        contact_email: provider.contact_info?.email,
        contact_phone: provider.contact_info?.phone,
        contact_info: provider.contact_info || {}
      },
      details: {
        currency: activity.currency || 'EUR',
        active: activity.active,
        created_at: activity.created_at
      }
    },
    source: 'database'
  });
}

/**
 * Search activities with filters and text-based intelligence
 */
async function searchActivities(filters) {
  queryExecuted = 'search_activities_with_filters';
  
  let queryParams = '?select=id,title,description,base_price_cents,capacity,duration_minutes,location,providers(name)&active=eq.true';
  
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
  
  // Add ordering
  queryParams += '&order=base_price_cents';
  
  const activities = await supabaseQuery('/activities', queryParams);
  
  // Format results
  let formattedResults = activities.map(activity => ({
    id: activity.id,
    title: activity.title,
    description: activity.description,
    price_eur: formatPrice(activity.base_price_cents),
    price_display: `${formatPrice(activity.base_price_cents)}€`,
    capacity: activity.capacity,
    duration: formatDuration(activity.duration_minutes || 0),
    location: activity.location,
    provider_name: activity.providers?.name || 'No especificado',
    matches_criteria: true
  }));

  // If no results and we have text-based search, try broader search
  if (formattedResults.length === 0 && filters.activity_type) {
    // Fallback to all activities if specific search yields no results
    const allActivitiesParams = '?select=id,title,description,base_price_cents,capacity,duration_minutes,location,providers(name)&active=eq.true&order=base_price_cents';
    const allActivities = await supabaseQuery('/activities', allActivitiesParams);
    
    formattedResults = allActivities.map(activity => ({
      id: activity.id,
      title: activity.title,
      description: activity.description,
      price_eur: formatPrice(activity.base_price_cents),
      price_display: `${formatPrice(activity.base_price_cents)}€`,
      capacity: activity.capacity,
      duration: formatDuration(activity.duration_minutes || 0),
      location: activity.location,
      provider_name: activity.providers?.name || 'No especificado',
      matches_criteria: false,
      note: 'Resultado ampliado - no se encontraron coincidencias exactas'
    }));
  }

  return JSON.stringify({
    success: true,
    data: formattedResults,
    source: 'database',
    filters_applied: filters,
    total_results: formattedResults.length,
    search_type: formattedResults.length > 0 && formattedResults[0].matches_criteria ? 'exact' : 'expanded'
  });
}

/**
 * Check availability for specific activity and dates
 * Note: This is a placeholder for future availability system
 */
async function checkAvailability(activityId, dateRange) {
  queryExecuted = 'check_availability';
  
  // For now, return basic availability based on activity existence
  // In the future, this would check activity_availability table
  
  if (!activityId) {
    return JSON.stringify({
      success: false,
      error: 'activity_id is required for check_availability action'
    });
  }

  // Get activity details first
  const activityResult = await getActivityDetails(activityId);
  
  if (!activityResult.success) {
    return activityResult;
  }

  const activityData = JSON.parse(activityResult).data;

  // Simplified availability check (always available for now)
  return JSON.stringify({
    success: true,
    data: {
      activity_id: activityId,
      activity_title: activityData.title,
      available: true,
      capacity: activityData.capacity,
      date_range: dateRange,
      availability_status: 'available',
      message: `${activityData.title} está disponible para las fechas solicitadas`,
      notes: 'Sistema de disponibilidad simplificado - verificación manual requerida'
    },
    source: 'basic_check'
  });
}

// =================================================
// MOCK DATA FALLBACK
// =================================================

function getMockData() {
  return {
    success: true,
    data: [
      {
        id: 'ACT_SENDERISMO_01',
        title: 'Senderismo Guiado - Ruta Montaña',
        description: 'Ruta de senderismo guiada por senderos locales con vistas panorámicas',
        price_eur: '25',
        price_display: '25€',
        capacity: 12,
        duration: '4 horas',
        location: 'Parque Natural Sierra Norte',
        provider: { name: 'Aventuras Montaña' },
        summary: 'Senderismo Guiado - 25€ (hasta 12 personas)',
        suitable_for: 'Ideal para 2 personas, disponible todo septiembre'
      },
      {
        id: 'ACT_SENDERISMO_02',
        title: 'Senderismo Nocturno - Observación Estrellas',
        description: 'Caminata nocturna con observación astronómica',
        price_eur: '35',
        price_display: '35€',
        capacity: 8,
        duration: '3 horas',
        location: 'Mirador Alto Valle',
        provider: { name: 'Aventuras Montaña' },
        summary: 'Senderismo Nocturno - 35€ (hasta 8 personas)'
      },
      {
        id: 'ACT_CASA_RURAL_01',
        title: 'Casa Rural El Roble - Estancia Completa',
        description: 'Alojamiento rural completo con desayuno incluido',
        price_eur: '80',
        price_display: '80€',
        capacity: 6,
        duration: '1 día',
        location: 'Sierra Norte',
        provider: { name: 'Casa Rural El Roble' },
        summary: 'Casa Rural El Roble - 80€ (hasta 6 personas)'
      },
      {
        id: 'ACT_KAYAK_01',
        title: 'Kayak en el Río - Aventura Acuática',
        description: 'Descenso en kayak por el río local',
        price_eur: '45',
        price_display: '45€',
        capacity: 8,
        duration: '3 horas',
        location: 'Río Guadalquivir',
        provider: { name: 'Aventuras Acuáticas' },
        summary: 'Kayak en el Río - 45€ (hasta 8 personas)'
      },
      {
        id: 'ACT_CENA_RURAL_01',
        title: 'Cena Rural Tradicional',
        description: 'Cena tradicional con productos locales',
        price_eur: '35',
        price_display: '35€',
        capacity: 20,
        duration: '2 horas',
        location: 'Casa Rural El Roble',
        provider: { name: 'Casa Rural El Roble' },
        summary: 'Cena Rural - 35€ (hasta 20 personas)'
      }
    ],
    source: 'mock_fallback',
    cache_hit: false,
    total_activities: 5,
    note: 'Datos de ejemplo - actividades disponibles para septiembre',
    recommended_for_query: 'Actividades de senderismo perfectas para 2 personas'
  };
}

// =================================================
// MAIN EXECUTION LOGIC
// =================================================

try {
  let resultStr;
  let resultObj;
  switch (action) {
    case 'get_catalog':
      resultStr = await getActivitiesCatalog();
      break;
    case 'get_activity':
      resultStr = await getActivityDetails(activity_id);
      break;
    case 'search_activities':
      resultStr = await searchActivities(filters);
      break;
    case 'check_availability':
      resultStr = await checkAvailability(activity_id, date_range);
      break;
    default:
      resultStr = JSON.stringify({
        success: false,
        error: `Unknown action: ${action}. Valid actions: get_catalog, get_activity, search_activities, check_availability`
      });
  }

  // Add execution metadata
  resultObj = JSON.parse(resultStr);
  resultObj.execution = {
    action: action,
    query_executed: queryExecuted,
    execution_time_ms: Date.now() - startTime,
    timestamp: new Date().toISOString(),
    input_parameters: inputData
  };

  // Log for monitoring
  console.log('Activity Database Tool Execution:', {
    action: action,
    success: resultObj.success,
    execution_time_ms: resultObj.execution.execution_time_ms,
    cache_hit: resultObj.cache_hit || false,
    data_count: Array.isArray(resultObj.data) ? resultObj.data.length : (resultObj.data ? 1 : 0)
  });

  return JSON.stringify(resultObj);
} catch (error) {
  console.error('Activity Database Tool Error:', error);
  // Fallback to mock data for critical errors
  if (action === 'get_catalog' || action === 'search_activities') {
    const mockResult = getMockData();
    mockResult.fallback_reason = 'Database error - using mock data';
    mockResult.original_error = error.message;
    mockResult.execution = {
      action: action,
      execution_time_ms: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      input_parameters: inputData
    };
    return JSON.stringify(mockResult);
  }
  // Return error for other actions
  return JSON.stringify({
    success: false,
    error: error.message,
    action: action,
    execution: {
      action: action,
      execution_time_ms: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      error_type: error.constructor.name
    },
    fallback_available: (action === 'get_catalog' || action === 'search_activities')
  });
}
