import * as gemini from './gemini.js';

// Every provider file exports the same function, generateReply. To add one, write its file and add it here.
const providers = { gemini };

// The only LLM function the rest of the app uses, so it never knows which provider answers.
//
// instructions: text with the rules the model must follow
// messages: the whole conversation, oldest first, because the model remembers nothing:
//   { role: 'user', text: '...' }
//   or a reply that this function returned before, unchanged
//   or the result of a tool: { role: 'tool', callId, name, result }, one message for each call.
//     callId is the id of the call, and result is an object, such as { error: '...' } if the tool failed
// tools: the functions the model may ask for: [{ name, description, parameters }]
//   parameters is a JSON Schema that describes the arguments
// signal: optional, an AbortSignal that can cancel the request before the provider's own time limit
//
// Returns the reply: { role: 'assistant', text, toolCalls, raw }
// toolCalls: [{ id, name, arguments }], or [] if the model asked for nothing. This function does not
// run them. text can be '' when there are toolCalls.
export async function generateReply({ instructions, messages, tools = [], signal }) {
  const name = process.env.LLM_PROVIDER || 'gemini';
  const provider = providers[name];
  if (!provider) {
    throw new Error(`Unknown LLM_PROVIDER "${name}". Use one of: ${Object.keys(providers).join(', ')}`);
  }

  return provider.generateReply({ instructions, messages, tools, signal });
}
