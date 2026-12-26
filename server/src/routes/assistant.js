import { Router } from 'express';
import { z } from 'zod';
import { askAgent } from '../agent/agent.js';
import { canUseAssistant } from '../country.js';
import { requireAuth } from '../middleware/auth.js';

const MAX_MESSAGES = 100; // about 25 questions, because one question adds about 4 messages

// The formats are explained in llm/index.js. role tells Zod which of the three to check.
const messageSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('user'), text: z.string().trim().min(1).max(2000) }),
  z.object({
    role: z.literal('assistant'),
    text: z.string(),
    toolCalls: z.array(z.unknown()), // never run: the agent runs only the calls of new replies
    raw: z.array(z.unknown()), // unknown = anything, and it is not changed
  }),
  z.object({
    role: z.literal('tool'),
    callId: z.string(),
    name: z.string(),
    result: z.record(z.string(), z.unknown()), // an object with any fields
  }),
]);

const conversationSchema = z.object({
  messages: z
    .array(messageSchema)
    .min(1)
    .max(MAX_MESSAGES)
    .refine((messages) => messages.at(-1)?.role === 'user', 'The last message must be a question'),
});

export const assistantRouter = Router();

assistantRouter.use(requireAuth);

// The server does not save the conversation: the browser sends all of it with each question.
assistantRouter.post('/', async (req, res) => {
  if (!canUseAssistant(req.ip)) {
    return res.status(403).json({ error: 'The assistant is not available in your country' });
  }

  const input = conversationSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({ error: 'Invalid conversation' });
  }

  try {
    res.json({ messages: await askAgent(input.data.messages) });
  } catch (error) {
    if (!isBusy(error)) throw error; // goes to the error handler in app.js

    console.error('The assistant is busy:', error.message);
    res.status(503).json({ error: 'The assistant is busy. Try again later' });
  }
});

// The limit of the LLM was reached (429), it has a problem on its side (5xx), or it took too long.
// Asking again later may work.
function isBusy(error) {
  return error.llmStatus === 429 || error.llmStatus >= 500 || error.name === 'TimeoutError';
}
