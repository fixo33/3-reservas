// Simple HTTP Test for n8n - Coffee API Example
// Purpose: Minimal test to verify HTTP requests work in n8n Function nodes
// Usage: Copy this code into a Function node in n8n and execute

// Simple test with the Coffee API
async function testCoffeeAPI() {
  try {
    console.log('🚀 Testing Coffee API with n8n HTTP helper...');
    
    // Configure the HTTP request
    const options = {
      url: 'https://api.sampleapis.com/coffee/hot',
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'n8n-test'
      },
      json: true // Automatically parse JSON response
    };
    
    // Make the request using n8n's helper
    const coffeeData = await this.helpers.httpRequest(options);
    
    // Process the response
    const result = {
      success: true,
      message: '✅ HTTP request successful!',
      api_url: options.url,
      total_coffees: coffeeData.length,
      first_coffee: {
        title: coffeeData[0]?.title || 'Unknown',
        description: coffeeData[0]?.description || 'No description',
        ingredients: coffeeData[0]?.ingredients || []
      },
      sample_names: coffeeData.slice(0, 5).map(coffee => coffee.title),
      timestamp: new Date().toISOString()
    };
    
    console.log(`✅ Successfully fetched ${coffeeData.length} coffee recipes`);
    console.log(`🔥 First coffee: ${result.first_coffee.title}`);
    
    return result;
    
  } catch (error) {
    console.error('❌ Error fetching coffee data:', error);
    
    return {
      success: false,
      error: error.message,
      error_type: error.constructor.name,
      timestamp: new Date().toISOString(),
      message: '❌ HTTP request failed - check the error details'
    };
  }
}

// Execute the test
return await testCoffeeAPI.call(this);