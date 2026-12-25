// The clinic documents (RAG): cuts them into chunks, saves the chunks, and searches them by meaning.

import { pool, withTransaction } from './db.js';
import { embedDocuments, embedQuery } from './embeddings/index.js';

const MAX_RESULTS = 4;

// Cuts one Markdown document into its "##" sections.
// Returns [{ document, section, content }]. document is the "#" title at the top.
export function splitIntoChunks(markdown) {
  const text = markdown.replaceAll('\r\n', '\n').trim(); // Windows ends each line with \r\n
  const [top, ...parts] = text.split('\n## ');

  // Any other text above the first section would be lost without anyone noticing.
  if (!/^# [^\n]+$/.test(top.trim())) {
    throw new Error('A document must start with a "# title" line, followed directly by "##" sections');
  }
  const document = top.trim().slice(2).trim(); // without "# "
  if (parts.length === 0) throw new Error(`"${document}" has no "##" sections`);

  return parts.map((part) => {
    const [section, ...lines] = part.split('\n');
    const content = lines.join('\n').trim();
    if (!content) throw new Error(`The section "${section}" of "${document}" is empty`);
    return { document, section: section.trim(), content };
  });
}

// Replaces all the saved chunks with these ones.
// The vectors are ready before anything is deleted, so if this fails, the old chunks stay.
export async function saveChunks(chunks) {
  const vectors = await embedDocuments(
    chunks.map(({ document, section, content }) => ({
      title: `${document} - ${section}`,
      text: content,
    })),
  );

  await withTransaction(async (client) => {
    await client.query('DELETE FROM document_chunks');

    for (const [index, { document, section, content }] of chunks.entries()) {
      await client.query(
        `INSERT INTO document_chunks (document, section, content, embedding)
         VALUES ($1, $2, $3, $4)`,
        [document, section, content, toSqlVector(vectors[index])],
      );
    }
  });
}

// Returns the 4 chunks with the nearest meaning, the nearest first: [{ document, section, content }]
// They are the nearest ones that exist, so they may still not have the answer.
// signal: optional, an AbortSignal that can cancel the request for the embedding
export async function searchDocuments(search, { signal } = {}) {
  const vector = await embedQuery(search, { signal });

  // <=> is the cosine distance between two vectors: a smaller number means a nearer meaning.
  const result = await pool.query(
    `SELECT document, section, content
     FROM document_chunks
     ORDER BY embedding <=> $1
     LIMIT $2`,
    [toSqlVector(vector), MAX_RESULTS],
  );
  return result.rows;
}

// pgvector reads a vector as text: "[0.1,0.2]". The pg package would send an array as "{0.1,0.2}".
function toSqlVector(vector) {
  return JSON.stringify(vector);
}
