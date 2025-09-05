// Activity Database Tool - Code Tool para AI Agent
// Story 1.5: AI Agent Integración con Base de Datos de Actividades
// Tipo: @n8n/n8n-nodes-langchain.toolCode

// =================================================
// CONFIGURACIÓN DE LA TOOL
// =================================================
// Tool Name: activity_database
// Description: Consulta catálogo de actividades, precios y disponibilidad desde Supabase
// Parameters Schema:
// {
//   "type": "object",
//   "properties": {
//     "action": {
//       "type": "string",
//       "enum": ["get_catalog", "get_activity", "search_activities", "check_availability"],
//       "description": "Tipo de consulta a realizar"
//     },
//     "activity_id": {
//       "type": "string",
//       "description": "ID específico de actividad (opcional)"
//     },
//     "filters": {
//       "type": "object",
//       "description": "Filtros de búsqueda (opcional)",
//       "properties": {
//         "max_price_eur": {"type": "number"},
//         "min_capacity": {"type": "number"},
//         "location": {"type": "string"},
//         "activity_type": {"type": "string"}
//       }
//     },
//     "date_range": {
//       "type": "object",
//       "description": "Rango de fechas para verificar disponibilidad (opcional)",
//       "properties": {
//         "start_date": {"type": "string"},
//         "end_date": {"type": "string"}
//       }
//     }
//   },
//   "required": ["action"]
// }

// =================================================
// MAIN TOOL CODE
// =================================================

// Extract input parameters from AI Agent
const input = $input.all()[0]?.json || {};
const { action, activity_id, filters = {}, date_range = {} } = input;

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
 * Execute HTTP request to Supabase
 */
async function supabaseQuery(endpoint, queryParams = '') {
  const url = `${SUPABASE_REST_API}${endpoint}${queryParams}`;
  
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: getSupabaseHeaders()
    });

    if (!response.ok) {
      throw new Error(`Supabase query failed: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Supabase query error:', error);
    throw error;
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

  return {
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
  };
}

/**
 * Search activities with filters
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
  const formattedResults = activities.map(activity => ({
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

  return {
    success: true,
    data: formattedResults,
    source: 'database',
    filters_applied: filters,
    total_results: formattedResults.length
  };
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
    return {
      success: false,
      error: 'activity_id is required for check_availability action'
    };
  }

  // Get activity details first
  const activityResult = await getActivityDetails(activityId);
  
  if (!activityResult.success) {
    return activityResult;
  }

  // Simplified availability check (always available for now)
  return {
    success: true,
    data: {
      activity_id: activityId,
      activity_title: activityResult.data.title,
      available: true,
      capacity: activityResult.data.capacity,
      date_range: dateRange,
      availability_status: 'available',
      message: `${activityResult.data.title} está disponible para las fechas solicitadas`,
      notes: 'Sistema de disponibilidad simplificado - verificación manual requerida'
    },
    source: 'basic_check'
  };
}

// =================================================
// MOCK DATA FALLBACK
// =================================================

function getMockData() {
  return {
    success: true,
    data: [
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
        id: 'ACT_SENDERISMO_01',
        title: 'Senderismo Guiado - Ruta Montaña',
        description: 'Ruta de senderismo guiada por senderos locales',
        price_eur: '25',
        price_display: '25€',
        capacity: 12,
        duration: '4 horas',
        location: 'Parque Natural',
        provider: { name: 'Ruta Senderismo Montaña' },
        summary: 'Senderismo Guiado - 25€ (hasta 12 personas)'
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
    total_activities: 4
  };
}

// =================================================
// MAIN EXECUTION LOGIC
// =================================================

try {
  let result;

  switch (action) {
    case 'get_catalog':
      result = await getActivitiesCatalog();
      break;
      
    case 'get_activity':
      result = await getActivityDetails(activity_id);
      break;
      
    case 'search_activities':
      result = await searchActivities(filters);
      break;
      
    case 'check_availability':
      result = await checkAvailability(activity_id, date_range);
      break;
      
    default:
      result = {
        success: false,
        error: `Unknown action: ${action}. Valid actions: get_catalog, get_activity, search_activities, check_availability`
      };
  }

  // Add execution metadata
  result.execution = {
    action: action,
    query_executed: queryExecuted,
    execution_time_ms: Date.now() - startTime,
    timestamp: new Date().toISOString(),
    input_parameters: input
  };

  // Log for monitoring
  console.log('Activity Database Tool Execution:', {
    action: action,
    success: result.success,
    execution_time_ms: result.execution.execution_time_ms,
    cache_hit: result.cache_hit || false,
    data_count: Array.isArray(result.data) ? result.data.length : (result.data ? 1 : 0)
  });

  return result;

} catch (error) {
  console.error('Activity Database Tool Error:', error);
  
  // Fallback to mock data for critical errors
  if (action === 'get_catalog') {
    const mockResult = getMockData();
    mockResult.fallback_reason = 'Database error - using mock data';
    mockResult.original_error = error.message;
    return mockResult;
  }
  
  // Return error for other actions
  return {
    success: false,
    error: error.message,
    action: action,
    execution: {
      action: action,
      execution_time_ms: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      error_type: error.constructor.name
    },
    fallback_available: action === 'get_catalog'
  };
}
