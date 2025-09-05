// Activity Database Tool - Code Tool para AI Agent
// Story 1.5: AI Agent Integración con Base de Datos de Actividades
// @type {import('@n8n/n8n-nodes-langchain/dist/nodes/tools/code').CodeFunction}

/**
 * Code Tool para consultar catálogo de actividades
 * @param {object} $input - Input parameters from n8n
 * @returns {Promise<string>} JSON string with the result
 */
module.exports = async function($input) {
  "use strict";

  // Input validation schema
  const schema = {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: ["get_catalog", "get_activity", "search_activities", "check_availability"],
        description: "Tipo de consulta a realizar"
      },
      activity_id: {
        type: "string",
        description: "ID específico de actividad (opcional)"
      },
      filters: {
        type: "object",
        description: "Filtros de búsqueda (opcional)",
        properties: {
          max_price_eur: { type: "number" },
          min_capacity: { type: "number" },
          location: { type: "string" },
          activity_type: { type: "string" }
        }
      },
      date_range: {
        type: "object",
        description: "Rango de fechas para verificar disponibilidad (opcional)",
        properties: {
          start_date: { type: "string" },
          end_date: { type: "string" }
        }
      }
    },
    required: ["action"]
  };

  // Supabase configuration
  const SUPABASE_URL = 'https://supabase.devaw.xyz';
  const SUPABASE_REST_API = `${SUPABASE_URL}/rest/v1`;
  const SUPABASE_HEADERS = {
    'Content-Type': 'application/json',
    'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2Utc2VsZmhvc3RlZCJ9.BRt2JdvaIUDnBEipe2-BPe3RClfYjh4M9cH2YhG-Ea4',
    'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2Utc2VsZmhvc3RlZCJ9.BRt2JdvaIUDnBEipe2-BPe3RClfYjh4M9cH2YhG-Ea4',
    'Prefer': 'return=representation'
  };

  // Input processing
  const { action, activity_id, filters = {}, date_range = {} } = $input;
  const startTime = Date.now();
  let queryExecuted = '';

  /**
   * Execute HTTP request to Supabase
   */
  async function supabaseQuery(endpoint, queryParams = '') {
    const url = `${SUPABASE_REST_API}${endpoint}${queryParams}`;
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: SUPABASE_HEADERS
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

  /**
   * Get complete activities catalog
   */
  async function getActivitiesCatalog() {
    queryExecuted = 'activities_catalog_with_providers';
    const queryParams = '?select=id,title,description,base_price_cents,capacity,duration_minutes,location,active,provider_id,providers(name,contact_info)&active=eq.true&order=title';
    const activities = await supabaseQuery('/activities', queryParams);
    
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

    return {
      success: true,
      data: formattedActivities,
      source: 'database',
      total_activities: formattedActivities.length
    };
  }

  /**
   * Get activity details by ID
   */
  async function getActivityDetails(activityId) {
    if (!activityId) {
      return {
        success: false,
        error: 'activity_id is required for get_activity action'
      };
    }

    queryExecuted = 'activity_details_by_id';
    const queryParams = `?select=*,providers(*)&id=eq.${activityId}&active=eq.true`;
    const activities = await supabaseQuery('/activities', queryParams);
    
    if (activities.length === 0) {
      return {
        success: false,
        error: `Activity with ID ${activityId} not found or inactive`
      };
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
    
    queryParams += '&order=base_price_cents';
    const activities = await supabaseQuery('/activities', queryParams);
    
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
   * Check availability (simplified version)
   */
  async function checkAvailability(activityId, dateRange) {
    if (!activityId) {
      return {
        success: false,
        error: 'activity_id is required for check_availability action'
      };
    }

    const activityResult = await getActivityDetails(activityId);
    if (!activityResult.success) {
      return activityResult;
    }

    const activityData = activityResult.data;
    return {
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
    };
  }

  /**
   * Mock data for fallback
   */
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
        }
      ],
      source: 'mock_fallback',
      total_activities: 1
    };
  }

  try {
    // Execute requested action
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
      input_parameters: $input
    };

    return JSON.stringify(result);
  } catch (error) {
    console.error('Activity Database Tool Error:', error);
    
    // Fallback to mock data for critical errors in get_catalog
    if (action === 'get_catalog') {
      const mockResult = getMockData();
      mockResult.fallback_reason = 'Database error - using mock data';
      mockResult.original_error = error.message;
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
      fallback_available: action === 'get_catalog'
    });
  }
};
