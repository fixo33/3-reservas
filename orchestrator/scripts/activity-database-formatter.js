// Activity Database Response Formatter
// Formats HTTP response from Supabase into AI Agent friendly format
// For use after HTTP Request Node

// Input expected: HTTP response data from Supabase
const httpResponse = $json;
const logicResult = $('activity_database').item.json; // Previous Code Tool result
const action = logicResult.action;

// =================================================
// FORMATTER FUNCTIONS
// =================================================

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

/**
 * Format activities catalog for AI Agent
 */
function formatActivitiesCatalog(activities) {
  return activities.map(activity => ({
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
}

/**
 * Format single activity details
 */
function formatActivityDetails(activity) {
  const provider = activity.providers || {};
  
  return {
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
  };
}

/**
 * Format search results
 */
function formatSearchResults(activities, filters) {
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
    results: formattedResults,
    filters_applied: filters,
    total_results: formattedResults.length,
    search_type: 'exact'
  };
}

// =================================================
// MAIN FORMATTING LOGIC
// =================================================

try {
  let result;
  const startTime = Date.now();
  
  // Check if HTTP request was successful
  if (!httpResponse || httpResponse.error) {
    // Use mock data fallback
    console.log('HTTP request failed, using mock data fallback');
    const mockData = logicResult.mock_fallback.data;
    
    switch (action) {
      case 'get_catalog':
        result = {
          success: true,
          data: formatActivitiesCatalog(mockData),
          source: 'mock_fallback',
          total_activities: mockData.length,
          note: 'Using mock data due to HTTP request failure'
        };
        break;
        
      case 'search_activities':
        const searchResults = formatSearchResults(mockData, logicResult.metadata.filters);
        result = {
          success: true,
          data: searchResults.results,
          source: 'mock_fallback',
          ...searchResults
        };
        break;
        
      default:
        result = {
          success: true,
          data: mockData,
          source: 'mock_fallback',
          note: 'Mock data for unsupported action'
        };
    }
  } else {
    // Process successful HTTP response
    const activities = Array.isArray(httpResponse) ? httpResponse : [httpResponse];
    
    switch (action) {
      case 'get_catalog':
        result = {
          success: true,
          data: formatActivitiesCatalog(activities),
          source: 'database',
          total_activities: activities.length
        };
        break;
        
      case 'get_activity':
        if (activities.length === 0) {
          result = {
            success: false,
            error: `Activity with ID ${logicResult.metadata.activity_id} not found or inactive`
          };
        } else {
          result = {
            success: true,
            data: formatActivityDetails(activities[0]),
            source: 'database'
          };
        }
        break;
        
      case 'search_activities':
        const searchResults = formatSearchResults(activities, logicResult.metadata.filters);
        result = {
          success: true,
          data: searchResults.results,
          source: 'database',
          ...searchResults
        };
        break;
        
      case 'check_availability':
        if (activities.length === 0) {
          result = {
            success: false,
            error: `Activity with ID ${logicResult.metadata.activity_id} not found for availability check`
          };
        } else {
          const activity = activities[0];
          result = {
            success: true,
            data: {
              activity_id: activity.id,
              activity_title: activity.title,
              available: true,
              capacity: activity.capacity,
              date_range: logicResult.metadata.date_range,
              availability_status: 'available',
              message: `${activity.title} está disponible para las fechas solicitadas`,
              notes: 'Sistema de disponibilidad simplificado - verificación manual requerida'
            },
            source: 'basic_check'
          };
        }
        break;
        
      default:
        result = {
          success: false,
          error: `Unknown action: ${action}`
        };
    }
  }
  
  // Add execution metadata
  result.execution = {
    action: action,
    execution_time_ms: Date.now() - startTime,
    timestamp: new Date().toISOString(),
    input_parameters: logicResult.metadata.input_parameters,
    http_success: !httpResponse?.error,
    formatted_by: 'activity_database_formatter'
  };
  
  console.log('Activity Database Formatter Execution:', {
    action: action,
    success: result.success,
    source: result.source,
    data_count: Array.isArray(result.data) ? result.data.length : (result.data ? 1 : 0)
  });
  
  return result;
  
} catch (error) {
  console.error('Activity Database Formatter Error:', error);
  
  return {
    success: false,
    error: error.message,
    action: action,
    execution: {
      error_type: error.constructor.name,
      timestamp: new Date().toISOString(),
      formatted_by: 'activity_database_formatter'
    },
    fallback_data: logicResult.mock_fallback
  };
}
