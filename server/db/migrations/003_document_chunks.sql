-- 003_document_chunks.sql
-- The clinic documents, cut into chunks that the AI agent can search by meaning (RAG).
-- The original documents are in server/documents/. This table is only a copy, made by a script.

BEGIN;

-- pgvector: adds the "vector" type, and operators that compare two vectors
CREATE EXTENSION IF NOT EXISTS vector;

-- One row per "##" section of a document
CREATE TABLE document_chunks (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document   TEXT        NOT NULL,  -- the "#" title of the document, shown as the source of an answer
  section    TEXT        NOT NULL,  -- the "##" heading
  content    TEXT        NOT NULL,  -- the text under the heading
  embedding  vector(768) NOT NULL,  -- the meaning of the chunk. Must match the size asked from the model
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- No index on embedding: with a few dozen chunks, comparing all of them is fast and always exact.

COMMIT;
