// Semantic FAQ Search Function
// Purpose: Search for semantically similar FAQs before contacting provider
// Usage: Add as Function node in n8n workflow before provider notification

// Get input data from previous node
const inputData = $input.all()[0].json;

/**
 * Generate embedding for question using OpenAI API
 * @param {string} question - The question text
 * @param {Object} context - n8n execution context
 * @returns {Promise<Array>} - The embedding vector
 */
async function generateEmbedding(question, context) {
  try {
    const options = {
      url: 'https://api.openai.com/v1/embeddings',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        input: question,
        model: 'text-embedding-3-small',
        encoding_format: 'float'
      },
      json: true
    };

    const response = await context.helpers.httpRequestWithAuthentication.call(
      context,
      'openAiApi', // Credential type name
      options
    );

    return response.data[0].embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    return null;
  }
}

/**
 * Search for similar FAQs in database
 * @param {string} activityId - The activity ID
 * @param {Array} embedding - The question embedding
 * @param {number} threshold - Similarity threshold (default 0.8)
 * @returns {Object} - Search results
 */
function searchSimilarFAQs(activityId, embedding, threshold = 0.8) {
  if (!embedding) {
    return {
      found: false,
      error: 'No embedding available',
      results: []
    };
  }

  // This would be replaced with actual Supabase query in n8n
  // Here we prepare the data structure for the next Supabase node
  return {
    found: null, // Will be determined by Supabase query
    search_params: {
      activity_id: activityId,
      question_embedding: `[${embedding.join(',')}]`,
      similarity_threshold: threshold,
      limit: 3
    },
    embedding_generated: true,
    timestamp: new Date().toISOString()
  };
}

// Main execution
async function main() {
  const {
    activity_id,
    customer_question,
    similarity_threshold = 0.8
  } = inputData;

  if (!customer_question) {
    return {
      ...inputData,
      faq_search: {
        found: false,
        error: 'No question provided',
        should_contact_provider: true
      }
    };
  }

  // Generate embedding for the customer question
  console.log(`Generating embedding for question: "${customer_question}"`);
  const embedding = await generateEmbedding(customer_question, this);

  // Prepare search parameters
  const searchResult = searchSimilarFAQs(activity_id, embedding, similarity_threshold);

  return {
    ...inputData,
    faq_search: searchResult,
    customer_question_normalized: customer_question.trim().toLowerCase()
  };
}

// Execute and return result
return await main.call(this);
