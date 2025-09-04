// Quick debug test for context handling
const testCase = {
  conversation_id: 'test-007',
  message: 'Hola',
  context: [
    "[object Object]",
    "[object Object]", 
    {
      slots: { activity: 'kayak' },
      current_intent: 'booking_request'
    }
  ]
};

console.log('Input context:', JSON.stringify(testCase.context, null, 2));

let context = testCase.context || {};
if (Array.isArray(context) && context.length > 0) {
  console.log('Context is array with length:', context.length);
  
  context = context.reverse().find(ctx => {
    console.log('Checking ctx:', typeof ctx, ctx);
    const isValidObject = typeof ctx === 'object' && ctx !== null && typeof ctx !== 'string';
    const hasRequiredFields = ctx.slots || ctx.current_intent;
    console.log('Valid object:', isValidObject, 'Has fields:', hasRequiredFields);
    return isValidObject && hasRequiredFields;
  }) || {};
}

console.log('Final context:', JSON.stringify(context, null, 2));
const slots = context.slots || {};
console.log('Final slots:', JSON.stringify(slots, null, 2));
