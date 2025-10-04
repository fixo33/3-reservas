// Save FAQ with Embedding Function
// Purpose: Save provider response as FAQ with semantic embedding for future searches
// Usage: Add as Function node in provider reply handler workflow after AI interpretation

// Get input data from previous node
const inputData = $input.all()[0].json;

/**
 * Generate embedding for question using OpenAI API
 * @param {string} question - The question text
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
        model: 'text-embedding-3-small' // Actualizado al modelo más reciente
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
 * Determine expiration date based on question type
 * @param {string} question - The question text
 * @param {string} answer - The answer text
 * @returns {Date|null} - Expiration date or null for permanent answers
 */
function determineExpirationDate(question, answer) {
  const questionLower = question.toLowerCase();
  const answerLower = answer.toLowerCase();
  
  // Questions about prices might change more frequently
  if (questionLower.includes('precio') || questionLower.includes('coste') || 
      questionLower.includes('tarifa') || answerLower.includes('euro') || 
      answerLower.includes('€') || answerLower.includes('precio')) {
    // Price info expires in 6 months
    const expiration = new Date();
    expiration.setMonth(expiration.getMonth() + 6);
    return expiration;
  }
  
  // Questions about availability are time-sensitive
  if (questionLower.includes('disponib') || questionLower.includes('fecha') ||
      questionLower.includes('cuándo') || questionLower.includes('horario')) {
    // Availability expires in 3 months
    const expiration = new Date();
    expiration.setMonth(expiration.getMonth() + 3);
    return expiration;
  }
  
  // General questions about what's included, policies, etc. are more permanent
  // Return null for no expiration
  return null;
}

/**
 * Calculate confidence score based on provider response characteristics
 * @param {string} answer - The answer text
 * @param {Object} interpretation - AI interpretation of provider response
 * @returns {number} - Confidence score between 0 and 1
 */
function calculateConfidenceScore(answer, interpretation) {
  let confidence = 1.0;
  
  // Lower confidence for vague answers
  const vagueIndicators = ['quizás', 'tal vez', 'no estoy seguro', 'creo que', 'probablemente'];
  if (vagueIndicators.some(indicator => answer.toLowerCase().includes(indicator))) {
    confidence -= 0.3;
  }
  
  // Lower confidence if AI interpretation shows uncertainty
  if (interpretation && interpretation.confidence < 0.8) {
    confidence *= interpretation.confidence;
  }
  
  // Ensure confidence is between 0 and 1
  return Math.max(0, Math.min(1, confidence));
}

// Main execution
async function main() {
  const {
    activity_id,
    original_question,
    provider_response_text,
    provider_response_interpretation,
    final_answer_for_client
  } = inputData;

  if (!original_question || !final_answer_for_client) {
    return {
      ...inputData,
      faq_save_result: {
        success: false,
        error: 'Missing required fields: original_question or final_answer_for_client'
      }
    };
  }

  try {
    // Generate embedding for the original question
    console.log(`Generating embedding for FAQ: "${original_question}"`);
    const embedding = await generateEmbedding(original_question, this);

    if (!embedding) {
      return {
        ...inputData,
        faq_save_result: {
          success: false,
          error: 'Failed to generate embedding'
        }
      };
    }

    // Determine expiration date
    const expiresAt = determineExpirationDate(original_question, final_answer_for_client);
    
    // Calculate confidence score
    const confidenceScore = calculateConfidenceScore(
      provider_response_text || final_answer_for_client,
      provider_response_interpretation
    );

    // Prepare data for Supabase insert
    const faqData = {
      activity_id,
      question: original_question.trim(),
      answer: final_answer_for_client.trim(),
      question_embedding: `[${embedding.join(',')}]`,
      source: 'provider_response',
      confidence_score: confidenceScore,
      expires_at: expiresAt ? expiresAt.toISOString() : null
    };

    return {
      ...inputData,
      faq_save_result: {
        success: true,
        data: faqData,
        embedding_generated: true,
        confidence_score: confidenceScore,
        expires_at: expiresAt,
        timestamp: new Date().toISOString()
      }
    };

  } catch (error) {
    console.error('Error preparing FAQ save:', error);
    return {
      ...inputData,
      faq_save_result: {
        success: false,
        error: error.message
      }
    };
  }
}

// Execute and return result
return await main.call(this);
