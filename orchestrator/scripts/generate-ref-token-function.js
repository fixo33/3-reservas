// Generate Reference Token Function
// Purpose: Generate a unique 6-8 character alphanumeric reference token for provider notifications
// Usage: Add as Function node in n8n workflow before sending provider notifications

// Get input data from previous node
const inputData = $input.all()[0].json;

/**
 * Generate alphanumeric reference token
 * @param {number} length - Length of token (default 6)
 * @returns {string} - Alphanumeric token
 */
function generateRefToken(length = 6) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return result;
}

/**
 * Generate timestamp-based token for better uniqueness
 * @param {number} length - Length of token (default 8)
 * @returns {string} - Timestamp-based alphanumeric token
 */
function generateTimestampToken(length = 8) {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substr(2, 4).toUpperCase();
  
  // Combine timestamp and random, then truncate to desired length
  const combined = (timestamp + random).replace(/[^A-Z0-9]/g, '');
  return combined.substr(0, length);
}

// Generate the reference token
const refToken = generateTimestampToken(8);

// Return the input data plus the generated ref_token
return {
  ...inputData,
  ref_token: refToken,
  token_generated_at: new Date().toISOString(),
  token_length: refToken.length
};