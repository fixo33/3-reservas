// Test HTTP Request Function for n8n
// Purpose: Test the correct way to make HTTP requests in n8n Function nodes
// API: https://api.sampleapis.com/coffee/hot (free coffee API for testing)

// Get input data (if any) - for testing we'll create mock data
const inputData = $input.all()[0]?.json || { test: true };

/**
 * Test HTTP request using n8n's native method (WITHOUT authentication)
 * @returns {Promise<Object>} - API response
 */
async function testHttpRequestWithoutAuth() {
  try {
    console.log('Testing HTTP Request without authentication...');
    
    const options = {
      url: 'https://api.sampleapis.com/coffee/hot',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'n8n-test-client'
      },
      json: true, // Automatically parse JSON response
      returnFullResponse: false // Only return body, not full response object
    };

    const response = await this.helpers.httpRequest(options);
    
    return {
      success: true,
      method: 'httpRequest (no auth)',
      data: response,
      count: Array.isArray(response) ? response.length : 1,
      first_item: Array.isArray(response) ? response[0] : response
    };
    
  } catch (error) {
    console.error('Error in httpRequest:', error);
    return {
      success: false,
      method: 'httpRequest (no auth)',
      error: error.message,
      details: error
    };
  }
}

/**
 * Test HTTP request with full response details
 * @returns {Promise<Object>} - Full API response including headers and status
 */
async function testHttpRequestFullResponse() {
  try {
    console.log('Testing HTTP Request with full response...');
    
    const options = {
      url: 'https://api.sampleapis.com/coffee/hot',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      },
      json: true,
      returnFullResponse: true // Return complete response object
    };

    const response = await this.helpers.httpRequest(options);
    
    return {
      success: true,
      method: 'httpRequest (full response)',
      status_code: response.statusCode,
      status_message: response.statusMessage,
      headers: response.headers,
      body_type: typeof response.body,
      body_length: Array.isArray(response.body) ? response.body.length : 1,
      sample_data: Array.isArray(response.body) ? response.body[0] : response.body
    };
    
  } catch (error) {
    console.error('Error in httpRequest full response:', error);
    return {
      success: false,
      method: 'httpRequest (full response)',
      error: error.message
    };
  }
}

/**
 * Test HTTP request with query parameters
 * @returns {Promise<Object>} - API response with query params
 */
async function testHttpRequestWithParams() {
  try {
    console.log('Testing HTTP Request with query parameters...');
    
    const options = {
      url: 'https://api.sampleapis.com/coffee/hot',
      method: 'GET',
      qs: {
        // Aunque esta API no usa params, esto demuestra la sintaxis
        limit: 5,
        format: 'json'
      },
      headers: {
        'Accept': 'application/json'
      },
      json: true
    };

    const response = await this.helpers.httpRequest(options);
    
    return {
      success: true,
      method: 'httpRequest (with query params)',
      url_used: options.url,
      query_params: options.qs,
      data_count: Array.isArray(response) ? response.length : 1
    };
    
  } catch (error) {
    console.error('Error in httpRequest with params:', error);
    return {
      success: false,
      method: 'httpRequest (with params)',
      error: error.message
    };
  }
}

/**
 * Test what DOESN'T work in n8n (for comparison)
 * @returns {Object} - Error demonstration
 */
function testWhatDoesntWork() {
  console.log('Demonstrating what DOESN\'T work in n8n...');
  
  const results = {
    fetch_available: typeof fetch !== 'undefined',
    process_env_available: typeof process !== 'undefined' && typeof process.env !== 'undefined',
    window_available: typeof window !== 'undefined',
    document_available: typeof document !== 'undefined'
  };
  
  return {
    success: true,
    method: 'environment check',
    results: results,
    message: 'fetch and browser APIs are not available in n8n Function nodes'
  };
}

// Main execution function
async function main() {
  console.log('=== n8n HTTP Request Test Suite ===');
  
  const results = {
    input_data: inputData,
    timestamp: new Date().toISOString(),
    tests: {}
  };
  
  // Test 1: Basic HTTP request
  console.log('\n--- Test 1: Basic HTTP Request ---');
  results.tests.basic_request = await testHttpRequestWithoutAuth.call(this);
  
  // Test 2: Full response
  console.log('\n--- Test 2: Full Response ---');
  results.tests.full_response = await testHttpRequestFullResponse.call(this);
  
  // Test 3: Query parameters
  console.log('\n--- Test 3: Query Parameters ---');
  results.tests.with_params = await testHttpRequestWithParams.call(this);
  
  // Test 4: Environment check
  console.log('\n--- Test 4: Environment Check ---');
  results.tests.environment = testWhatDoesntWork();
  
  // Summary
  const successful_tests = Object.values(results.tests).filter(test => test.success).length;
  const total_tests = Object.keys(results.tests).length;
  
  results.summary = {
    total_tests: total_tests,
    successful_tests: successful_tests,
    success_rate: `${successful_tests}/${total_tests}`,
    all_passed: successful_tests === total_tests
  };
  
  console.log('\n=== Test Results Summary ===');
  console.log(`✅ Passed: ${successful_tests}/${total_tests}`);
  console.log('🎉 All tests completed!');
  
  return results;
}

// Execute and return result
return await main.call(this);