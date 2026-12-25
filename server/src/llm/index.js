import * as gemini from './gemini.js';

// Every provider file exports the same function, generateReply. To add one, write its file and add it here.
const providers = { gemini };

// The only LLM function the rest of the app uses, so it never knows which provider answers.
//
// instructions: text with the rules the model must follow
// messages: the whole conversation, oldest first, because the model remembers nothing:
//   { role: 'user', text: '...' }, or a reply that this function returned before, unchanged
// Returns the reply: { role: 'assistant', text, raw }
export async function generateReply({ instructions, messages }) {
  const name = process.env.LLM_PROVIDER || 'gemini';
  const provider = providers[name];
  if (!provider) {
    throw new Error(`Unknown LLM_PROVIDER "${name}". Use one of: ${Object.keys(providers).join(', ')}`);
  }

  return provider.generateReply({ instructions, messages });
}
