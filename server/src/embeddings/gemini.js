// The only file that knows how to get embeddings from Gemini.
// Docs: https://aistudio.google.com/docs/embeddings

import { fetchWithRetry } from '../llm/retry.js';

const MODELS_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 30 * 1000; // 30 seconds for all the attempts together

// The inputs and the results are explained in index.js.
// The start of the text tells gemini-embedding-2 if it is a document or a search.
// These two formats are from its docs, and must be used together.
export async function embedDocuments(chunks, { size }) {
  const texts = chunks.map(({ title, text }) => `title: ${title} | text: ${text}`);
  return embedTexts(texts, { size });
}

export async function embedQuery(text, { size, signal }) {
  const [vector] = await embedTexts([`task: search result | query: ${text}`], { size, signal });
  return vector;
}

// Sends all the texts in one request, and returns one vector for each of them, in the same order.
async function embedTexts(texts, { size, signal }) {
  const { GEMINI_API_KEY, GEMINI_EMBEDDING_MODEL } = process.env;
  if (!GEMINI_API_KEY || !GEMINI_EMBEDDING_MODEL) {
    throw new Error('GEMINI_API_KEY and GEMINI_EMBEDDING_MODEL must be set in .env (see .env.example)');
  }

  const timeout = AbortSignal.timeout(TIMEOUT_MS); // cancels the request when the time ends

  const response = await fetchWithRetry(`${MODELS_URL}/${GEMINI_EMBEDDING_MODEL}:batchEmbedContents`, {
    method: 'POST',
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout, // any = the first one that ends
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({
      // One item for each text. Several texts inside one item would give one vector for all of them.
      requests: texts.map((text) => ({
        model: `models/${GEMINI_EMBEDDING_MODEL}`,
        content: { parts: [{ text }] },
        embedContentConfig: { outputDimensionality: size },
      })),
    }),
  });

  if (!response.ok) {
    const error = new Error(`Gemini embeddings answered ${response.status}: ${await response.text()}`);
    error.llmStatus = response.status; // not error.status, for the same reason as in llm/gemini.js
    throw error;
  }

  const { embeddings } = await response.json();
  return embeddings.map((embedding) => embedding.values);
}
