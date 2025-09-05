// Activity Database Tool - n8n Code Tool
// Story 1.5: AI Agent Database Integration
// CRITICAL: Returns JSON strings (not objects) for n8n compatibility

// Mock data fallback
const getMockData = () => {
  return JSON.stringify({
    success: true,
    data: [
      {
        id: 'casa-rural-roble',
        title: 'Casa Rural El Roble',
        description: 'Casa rural tradicional en Sierra Norte',
        price_eur: 80,
        price_display: '80€/noche',
        capacity: 6,
        duration: 'Estancia completa',
        location: 'Sierra Norte',
        provider: { name: 'Vamos Rural', contact: {} },
        summary: 'Casa Rural El Roble - 80€/noche (hasta 6 personas)'
      },
      {
        id: 'senderismo-guiado',
        title: 'Senderismo Guiado',
        description: 'Ruta de montaña con guía experto',
        price_eur: 25,
        price_display: '25€/persona',
        capacity: 12,
        duration: '4 horas',
        location: 'Parque Natural',
        provider: { name: 'Guías Rurales', contact: {} },
        summary: 'Senderismo Guiado - 25€/persona (hasta 12 personas)'
      },
      {
        id: 'kayak-rio',
        title: 'Kayak en el Río',
        description: 'Descenso en kayak por río Guadalquivir',
        price_eur: 45,
        price_display: '45€/persona',
        capacity: 8,
        duration: '3 horas',
        location: 'Río Guadalquivir',
        provider: { name: 'Aventuras Agua', contact: {} },
        summary: 'Kayak en el Río - 45€/persona (hasta 8 personas)'
      },
      {
        id: 'cena-rural',
        title: 'Cena Rural Tradicional',
        description: 'Cena con productos locales y ambientación rural',
        price_eur: 35,
        price_display: '35€/persona',
        capacity: 20,
        duration: '2 horas',
        location: 'Casa Rural El Roble',
        provider: { name: 'Vamos Rural', contact: {} },
        summary: 'Cena Rural Tradicional - 35€/persona (hasta 20 personas)'
      }
    ],
    count: 4,
    action: 'get_catalog',
    fallback_reason: 'Using mock data',
    execution: {
      timestamp: new Date().toISOString(),
      cache_used: false,
      query_type: 'mock'
    }
  });
};

// Cache management
const cache = {};
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const getCache = (key) => {
  const item = cache[key];
  if (item && Date.now() - item.timestamp < CACHE_TTL) {
    return item.data;
  }
  return null;
};

const setCache = (key, data) => {
  cache[key] = {
    data: data,
    timestamp: Date.now()
  };
};

// Supabase configuration
const SUPABASE_URL = 'https://supabase.devaw.xyz';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2Utc2VsZmhvc3RlZCJ9.BRt2JdvaIUDnBEipe2-BPe3RClfYjh4M9cH2YhG-Ea4';

// Price formatting
const formatPrice = (cents) => {
  if (!cents) return 0;
  return Math.round(cents / 100);
};

// Main execution function
const startTime = Date.now();

try {
  // Parse input
  const { action, filters, activity_id } = typeof $input === 'string' ? JSON.parse($input) : $input;
  
  if (!action) {
    return JSON.stringify({
      success: false,
      error: 'Action parameter is required',
      available_actions: ['get_catalog', 'search_activities', 'get_activity', 'check_availability']
    });
  }

  // Check cache first
  const cacheKey = `${action}_${JSON.stringify(filters || {})}_${activity_id || ''}`;
  const cachedResult = getCache(cacheKey);
  
  if (cachedResult) {
    return JSON.stringify({
      ...JSON.parse(cachedResult),
      execution: {
        action: action,
        execution_time_ms: Date.now() - startTime,
        timestamp: new Date().toISOString(),
        cache_used: true,
        query_type: 'cache'
      }
    });
  }

  // GET CATALOG
  if (action === 'get_catalog') {
    const url = `${SUPABASE_URL}/rest/v1/activities?select=*,providers(name,contact_info)`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      console.log('Database error, using fallback');
      return getMockData();
    }

    const activities = await response.json();
    
    const formattedActivities = activities.map(activity => ({
      id: activity.id,
      title: activity.title,
      description: activity.description,
      price_eur: formatPrice(activity.base_price_cents),
      price_display: `${formatPrice(activity.base_price_cents)}€`,
      capacity: activity.capacity,
      duration: activity.duration_minutes ? `${Math.round(activity.duration_minutes / 60)} horas` : 'Variable',
      location: activity.location,
      provider: {
        name: activity.providers?.name || 'Proveedor no especificado',
        contact: activity.providers?.contact_info || {}
      },
      summary: `${activity.title} - ${formatPrice(activity.base_price_cents)}€ (hasta ${activity.capacity} personas)`
    }));

    const result = JSON.stringify({
      success: true,
      data: formattedActivities,
      count: formattedActivities.length,
      action: action,
      execution: {
        action: action,
        execution_time_ms: Date.now() - startTime,
        timestamp: new Date().toISOString(),
        cache_used: false,
        query_type: 'database'
      }
    });

    setCache(cacheKey, result);
    return result;
  }

  // SEARCH ACTIVITIES
  if (action === 'search_activities') {
    let url = `${SUPABASE_URL}/rest/v1/activities?select=*,providers(name,contact_info)`;
    
    // Apply filters
    if (filters) {
      if (filters.activity_type) {
        url += `&title=ilike.*${filters.activity_type}*`;
      }
      if (filters.min_capacity) {
        url += `&capacity=gte.${filters.min_capacity}`;
      }
      if (filters.max_price_eur) {
        const maxPriceCents = filters.max_price_eur * 100;
        url += `&base_price_cents=lte.${maxPriceCents}`;
      }
      if (filters.location) {
        url += `&location=ilike.*${filters.location}*`;
      }
    }

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      return JSON.stringify({
        success: false,
        error: 'Search failed',
        filters: filters,
        execution: {
          action: action,
          execution_time_ms: Date.now() - startTime,
          timestamp: new Date().toISOString(),
          error_type: 'database_error'
        }
      });
    }

    const activities = await response.json();
    
    const formattedActivities = activities.map(activity => ({
      id: activity.id,
      title: activity.title,
      description: activity.description,
      price_eur: formatPrice(activity.base_price_cents),
      price_display: `${formatPrice(activity.base_price_cents)}€`,
      capacity: activity.capacity,
      duration: activity.duration_minutes ? `${Math.round(activity.duration_minutes / 60)} horas` : 'Variable',
      location: activity.location,
      provider: {
        name: activity.providers?.name || 'Proveedor no especificado',
        contact: activity.providers?.contact_info || {}
      },
      summary: `${activity.title} - ${formatPrice(activity.base_price_cents)}€ (hasta ${activity.capacity} personas)`
    }));

    const result = JSON.stringify({
      success: true,
      data: formattedActivities,
      count: formattedActivities.length,
      action: action,
      filters: filters || {},
      execution: {
        action: action,
        execution_time_ms: Date.now() - startTime,
        timestamp: new Date().toISOString(),
        cache_used: false,
        query_type: 'database'
      }
    });

    setCache(cacheKey, result);
    return result;
  }

  // GET ACTIVITY
  if (action === 'get_activity') {
    if (!activity_id) {
      return JSON.stringify({
        success: false,
        error: 'activity_id parameter is required for get_activity',
        action: action
      });
    }

    const url = `${SUPABASE_URL}/rest/v1/activities?select=*,providers(name,contact_info)&id=eq.${activity_id}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      return JSON.stringify({
        success: false,
        error: 'Activity not found',
        activity_id: activity_id,
        execution: {
          action: action,
          execution_time_ms: Date.now() - startTime,
          timestamp: new Date().toISOString(),
          error_type: 'not_found'
        }
      });
    }

    const activities = await response.json();
    
    if (activities.length === 0) {
      return JSON.stringify({
        success: false,
        error: 'Activity not found',
        activity_id: activity_id
      });
    }

    const activity = activities[0];
    const formattedActivity = {
      id: activity.id,
      title: activity.title,
      description: activity.description,
      price_eur: formatPrice(activity.base_price_cents),
      price_display: `${formatPrice(activity.base_price_cents)}€`,
      capacity: activity.capacity,
      duration: activity.duration_minutes ? `${Math.round(activity.duration_minutes / 60)} horas` : 'Variable',
      location: activity.location,
      provider: {
        name: activity.providers?.name || 'Proveedor no especificado',
        contact: activity.providers?.contact_info || {}
      },
      summary: `${activity.title} - ${formatPrice(activity.base_price_cents)}€ (hasta ${activity.capacity} personas)`
    };

    const result = JSON.stringify({
      success: true,
      data: formattedActivity,
      action: action,
      activity_id: activity_id,
      execution: {
        action: action,
        execution_time_ms: Date.now() - startTime,
        timestamp: new Date().toISOString(),
        cache_used: false,
        query_type: 'database'
      }
    });

    setCache(cacheKey, result);
    return result;
  }

  // CHECK AVAILABILITY
  if (action === 'check_availability') {
    return JSON.stringify({
      success: true,
      data: {
        available: true,
        message: 'Availability checking not implemented yet - assuming available',
        activity_id: activity_id,
        dates: filters?.dates
      },
      action: action,
      execution: {
        action: action,
        execution_time_ms: Date.now() - startTime,
        timestamp: new Date().toISOString(),
        implementation_status: 'placeholder'
      }
    });
  }

  // Invalid action
  return JSON.stringify({
    success: false,
    error: `Unknown action: ${action}`,
    available_actions: ['get_catalog', 'search_activities', 'get_activity', 'check_availability']
  });

} catch (error) {
  console.error('Activity database tool error:', error);
  
  // Fallback to mock data for catalog
  if (typeof $input === 'object' && $input.action === 'get_catalog') {
    const mockResult = JSON.parse(getMockData());
    mockResult.fallback_reason = 'Database error - using mock data';
    mockResult.original_error = error.message;
    return JSON.stringify(mockResult);
  }
  
  // Return error for other actions
  return JSON.stringify({
    success: false,
    error: error.message,
    action: typeof $input === 'object' ? $input.action : 'unknown',
    execution: {
      execution_time_ms: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      error_type: error.constructor.name
    },
    fallback_available: false
  });
}
