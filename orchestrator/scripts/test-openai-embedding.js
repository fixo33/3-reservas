// OpenAI API Test for n8n - Embedding Generation
// Purpose: Test OpenAI embeddings using n8n's httpRequestWithAuthentication
// Requirements: OpenAI credential named 'openAiApi' must be configured in n8n
// Usage: Copy this code into a Function node and ensure OpenAI credentials are set up

async function testOpenAIEmbedding() {
  try {
    console.log('🧠 Testing OpenAI Embedding API with n8n...');
    
    // Test text for embedding
    const testText = "¿Cuál es el precio de la actividad de senderismo?";
    
    // Configure the OpenAI API request
    const options = {
      url: 'https://api.openai.com/v1/embeddings',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        input: testText,
        model: 'text-embedding-3-small',
        encoding_format: 'float'
      },
      json: true // Automatically stringify body and parse response
    };
    
    console.log(`📝 Generating embedding for: "${testText}"`);
    
    // Make authenticated request to OpenAI
    const response = await this.helpers.httpRequestWithAuthentication.call(
      this,
      'openAiApi', // Credential name - must match exactly
      options
    );
    
    // Validate response
    if (!response.data || !response.data[0] || !response.data[0].embedding) {
      throw new Error('Invalid response format from OpenAI API');
    }
    
    const embedding = response.data[0].embedding;
    
    // Prepare result
    const result = {
      success: true,
      message: '✅ OpenAI embedding generated successfully!',
      test_input: testText,
      embedding_info: {
        model: response.model,
        dimensions: embedding.length,
        first_10_values: embedding.slice(0, 10),
        usage: response.usage
      },
      validation: {
        is_array: Array.isArray(embedding),
        length_correct: embedding.length === 1536,
        all_numbers: embedding.every(val => typeof val === 'number'),
        has_positive_negative: embedding.some(val => val > 0) && embedding.some(val => val < 0)
      },
      timestamp: new Date().toISOString()
    };
    
    console.log(`✅ Embedding generated: ${embedding.length} dimensions`);
    console.log(`💰 Tokens used: ${response.usage?.total_tokens || 'N/A'}`);
    
    return result;
    
  } catch (error) {
    console.error('❌ OpenAI API error:', error);
    
    // Detailed error analysis
    let errorAnalysis = {
      general: error.message,
      suggestions: []
    };
    
    if (error.message.includes('Credential')) {
      errorAnalysis.suggestions.push(
        '🔑 Verify OpenAI credential "openAiApi" exists in n8n',
        '🔑 Check that the credential name is exactly "openAiApi"',
        '🔑 Ensure the API key is valid and active'
      );
    }
    
    if (error.message.includes('401') || error.message.includes('Unauthorized')) {
      errorAnalysis.suggestions.push(
        '🔐 API key is invalid or expired',
        '🔐 Check API key permissions in OpenAI dashboard'
      );
    }
    
    if (error.message.includes('429') || error.message.includes('rate limit')) {
      errorAnalysis.suggestions.push(
        '⏰ Rate limit exceeded - wait and retry',
        '💳 Check OpenAI account billing status'
      );
    }
    
    return {
      success: false,
      error: error.message,
      error_type: error.constructor.name,
      error_analysis: errorAnalysis,
      timestamp: new Date().toISOString(),
      message: '❌ OpenAI API test failed - check credentials and error details'
    };
  }
}

// Execute the OpenAI test
return await testOpenAIEmbedding.call(this);