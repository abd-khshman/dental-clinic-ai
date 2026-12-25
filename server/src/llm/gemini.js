// The only file that knows how to talk to Gemini (its Interactions API).
// Docs: https://aistudio.google.com/docs/interactions

import { fetchWithRetry } from './retry.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1/interactions';
const TIMEOUT_MS = 30 * 1000; // 30 seconds for all the attempts together

// The input and the result are explained in index.js.
export async function generateReply({ instructions, messages }) {
  const { GEMINI_API_KEY, GEMINI_MODEL } = process.env;
  if (!GEMINI_API_KEY || !GEMINI_MODEL) {
    throw new Error('GEMINI_API_KEY and GEMINI_MODEL must be set in .env (see .env.example)');
  }

  const response = await fetchWithRetry(GEMINI_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS), // cancels the request when the time ends
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      system_instruction: instructions,
      input: messages.flatMap(toSteps),
      store: false, // Google must not keep the conversation to continue it later
    }),
  });

  if (!response.ok) {
    const error = new Error(`Gemini answered ${response.status}: ${await response.text()}`);
    // Not error.status: our error handler in app.js would treat it as the user's mistake.
    error.llmStatus = response.status;
    throw error;
  }

  const interaction = await response.json();
  // For example "incomplete", when the reply was cut because it is too long.
  if (interaction.status !== 'completed') {
    throw new Error(`Gemini did not finish the reply (status: ${interaction.status})`);
  }

  const text = getText(interaction.steps);
  if (!text) {
    throw new Error('Gemini sent no text');
  }

  return { role: 'assistant', text, raw: interaction.steps };
}

// Turns one of our messages into Gemini's format, which is a list of "steps".
function toSteps(message) {
  if (message.role === 'assistant') {
    return message.raw; // Gemini wants its earlier steps back unchanged, including its thoughts
  }

  return [{ type: 'user_input', content: [{ type: 'text', text: message.text }] }];
}

// A reply can have several steps, such as "thought". Only "model_output" is for the user.
function getText(steps) {
  return steps
    .filter((step) => step.type === 'model_output')
    .flatMap((step) => step.content)
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('');
}
