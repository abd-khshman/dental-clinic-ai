// Saves the clinic documents, so that the AI agent can search them. Run it again after changing a
// document or the embedding model. Safe to repeat: it replaces only the table document_chunks.
// It sends one request to the embedding provider.
import { readdir, readFile } from 'node:fs/promises';
import { pool } from '../src/db.js';
import { saveChunks, splitIntoChunks } from '../src/documents.js';

const DOCUMENTS_FOLDER = new URL('../documents/', import.meta.url);

try {
  const files = (await readdir(DOCUMENTS_FOLDER)).filter((file) => file.endsWith('.md'));

  const chunks = [];
  for (const file of files) {
    const fileChunks = splitIntoChunks(await readFile(new URL(file, DOCUMENTS_FOLDER), 'utf8'));
    chunks.push(...fileChunks);
    console.log(`Read ${file}: ${fileChunks.length} chunks`);
  }

  await saveChunks(chunks);
  console.log(`Saved ${chunks.length} chunks`);
} catch (error) {
  console.error('Saving the documents failed:', error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
