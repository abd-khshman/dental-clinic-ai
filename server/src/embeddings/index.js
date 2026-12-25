import * as gemini from './gemini.js';

// Every provider file exports the same two functions. To add one, write its file and add it here.
// After changing the provider or its model, run "npm run seed:documents" again: vectors of two
// different models cannot be compared.
const providers = { gemini };

// How many numbers each vector has. The same as vector(768) in migration 003.
const VECTOR_SIZE = 768;

// Turns chunks of the clinic documents into vectors, to save them.
// chunks: [{ title, text }]
// Returns one vector (an array of numbers) for each chunk, in the same order.
export async function embedDocuments(chunks) {
  const vectors = await getProvider().embedDocuments(chunks, { size: VECTOR_SIZE });
  checkVectors(vectors, chunks.length);
  return vectors;
}

// Turns what the user is looking for into one vector, to compare it with the saved ones.
// signal: optional, an AbortSignal that can cancel the request before the provider's own time limit
export async function embedQuery(text, { signal } = {}) {
  const vector = await getProvider().embedQuery(text, { size: VECTOR_SIZE, signal });
  checkVectors([vector], 1);
  return vector;
}

function getProvider() {
  const name = process.env.EMBEDDING_PROVIDER || 'gemini';
  const provider = providers[name];
  if (!provider) {
    throw new Error(
      `Unknown EMBEDDING_PROVIDER "${name}". Use one of: ${Object.keys(providers).join(', ')}`,
    );
  }
  return provider;
}

// A missing vector would give a chunk the meaning of another one, so it must not pass silently.
function checkVectors(vectors, expectedCount) {
  if (vectors.length !== expectedCount) {
    throw new Error(`Expected ${expectedCount} vectors, but got ${vectors.length}`);
  }
  for (const vector of vectors) {
    if (vector?.length !== VECTOR_SIZE) {
      throw new Error(`Expected a vector of ${VECTOR_SIZE} numbers, but got ${vector?.length}`);
    }
  }
}
