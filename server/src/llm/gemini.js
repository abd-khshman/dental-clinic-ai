// The only file that knows how to talk to Gemini (its Interactions API).
// Docs: https://aistudio.google.com/docs/interactions

import { fetchWithRetry } from './retry.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1/interactions';
const TIMEOUT_MS = 30 * 1000; // 30 seconds for all the attempts together

// The input and the result are explained in index.js.
export async function generateReply({ instructions, messages, tools, signal }) {
  const { GEMINI_API_KEY, GEMINI_MODEL } = process.env;
  if (!GEMINI_API_KEY || !GEMINI_MODEL) {
    throw new Error('GEMINI_API_KEY and GEMINI_MODEL must be set in .env (see .env.example)');
  }

  const timeout = AbortSignal.timeout(TIMEOUT_MS); // cancels the request when the time ends

  const response = await fetchWithRetry(GEMINI_URL, {
    method: 'POST',
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout, // any = the first one that ends
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      system_instruction: instructions,
      input: messages.flatMap(toSteps),
      // JSON.stringify leaves out a field that is undefined, so without tools nothing is sent.
      tools: tools.length > 0 ? tools.map(toGeminiTool) : undefined,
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
  // "requires_action" = the model waits for the result of a tool.
  // Anything else is an error, for example "incomplete", when the reply was cut because it is too long.
  if (interaction.status !== 'completed' && interaction.status !== 'requires_action') {
    throw new Error(`Gemini did not finish the reply (status: ${interaction.status})`);
  }

  const text = getText(interaction.steps);
  const toolCalls = getToolCalls(interaction.steps);
  if (!text && toolCalls.length === 0) {
    throw new Error('Gemini sent no text and no tool calls');
  }

  return { role: 'assistant', text, toolCalls, raw: interaction.steps };
}

function toGeminiTool({ name, description, parameters }) {
  return { type: 'function', name, description, parameters };
}

// Turns one of our messages into Gemini's format, which is a list of "steps".
function toSteps(message) {
  if (message.role === 'assistant') {
    return message.raw; // Gemini wants its earlier steps back unchanged, including its thoughts
  }

  if (message.role === 'tool') {
    return [
      {
        type: 'function_result',
        call_id: message.callId, // tells Gemini which of its calls this result answers
        name: message.name,
        result: [{ type: 'text', text: JSON.stringify(message.result) }],
      },
    ];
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

// The tools the model asks us to run. One reply can ask for several.
// We look at the steps, not at the status, because Gemini's docs say that the status of a reply
// with a tool call is not always "requires_action".
function getToolCalls(steps) {
  return steps
    .filter((step) => step.type === 'function_call')
    .map((step) => ({ id: step.id, name: step.name, arguments: step.arguments }));
}
