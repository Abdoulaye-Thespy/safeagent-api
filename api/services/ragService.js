// api/services/ragService.js
import { PGVectorStore } from "@langchain/community/vectorstores/pgvector";
import { OpenRouterEmbeddings } from './openRouterEmbeddings.js';
import dotenv from 'dotenv';
dotenv.config();

// ------------------------------------------------------------
// 1. LOGGING: Embedding Model Selection
// ------------------------------------------------------------
const EMBEDDING_MODEL = process.env.OPENROUTER_EMBEDDING_MODEL || 'mistralai/mistral-embed-2312';
const embeddings = new OpenRouterEmbeddings();
console.log(`[RAG INIT] Using OpenRouter embeddings: ${EMBEDDING_MODEL} (1024 dimensions).`);
console.log(`[RAG INIT] OpenRouter API key detected: ${process.env.OPENROUTER_API_KEY ? '✅ Present' : '❌ Missing'}`);

// ------------------------------------------------------------
// 2. DATABASE CONFIG (Redacted password for logs)
// ------------------------------------------------------------
const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const connectionTimeoutMillis = Number.parseInt(process.env.PG_CONNECTION_TIMEOUT_MS, 10) || 30000;
// PGVectorStore.initialize() reserves one client with pool.connect() and then
// runs schema checks through pool.query(). A max of 1 deadlocks those queries.
const poolMax = Number.parseInt(process.env.PG_POOL_MAX, 10) || 2;
const dbConfig = databaseUrl
  ? {
      connectionString: databaseUrl,
      // One client is held by PGVectorStore; leave another available for queries.
      max: poolMax,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis,
    }
  : {
      host: process.env.PG_HOST || "localhost",
      port: parseInt(process.env.PG_PORT) || 5432,
      user: process.env.PG_USER || "safeagent",
      password: process.env.PG_PASSWORD || "safeagent123",
      database: process.env.PG_DATABASE || "safeagent",
      max: poolMax,
      connectionTimeoutMillis,
    };

const dbTarget = databaseUrl
  ? (() => { try { return new URL(databaseUrl).host; } catch { return 'DATABASE_URL'; } })()
  : `${dbConfig.user}@${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`;
console.log(`[RAG INIT] DB Target: ${dbTarget} (credentials redacted)`);

const config = {
  postgresConnectionOptions: {
    type: "postgres",
    ...dbConfig,
  },
  tableName: "documents_openrouter",
  dimensions: 1024,
  // PGVectorStore already defaults to cosine, but it is stated explicitly
  // because retrieveContext relies on the score being a cosine DISTANCE
  // (SQL operator `<=>`, lower = more relevant), not a similarity.
  distanceStrategy: "cosine",
  columns: {
    idColumnName: "id",
    vectorColumnName: "embedding",
    contentColumnName: "content",
    metadataColumnName: "metadata",
  },
};

let vectorStorePromise = null;

// ------------------------------------------------------------
// 3. DATABASE CONNECTION (with explicit success/fail logs)
// ------------------------------------------------------------
function getVectorStore() {
  if (!vectorStorePromise) {
    console.log("[RAG DB] ⏳ Initializing PGVectorStore connection...");
    vectorStorePromise = PGVectorStore.initialize(embeddings, config)
      .then((store) => {
        console.log("[RAG DB] ✅ PGVectorStore initialized successfully.");
        return store;
      })
      .catch((err) => {
        console.error("[RAG DB] ❌ Failed to initialize PGVectorStore:", err.message);
        throw err;
      });
  }
  return vectorStorePromise;
}

export async function getRagStatus() {
  const store = await getVectorStore();
  const result = await store.pool.query(
    'SELECT COUNT(*)::int AS count FROM documents_openrouter'
  );
  return { databaseConnected: true, indexedDocuments: result.rows[0].count };
}

// ------------------------------------------------------------
// 4. RETRIEVAL SCORING
// ------------------------------------------------------------
// PGVectorStore returns a cosine DISTANCE (SQL `embedding <=> $query`), ordered
// ASC so the best match comes first:
//   0        = identical vector (best possible match)
//   ~0.5     = loosely related
//   ~1+      = unrelated
// A chunk is therefore RELEVANT when its distance is LOW, so the filter below
// must be `distance <= MAX_DISTANCE`. The previous test `score >= 0.4` was
// inverted: it discarded the closest/best chunks and kept the least relevant
// ones, which is why relevant documents disappeared after the embeddings step.
//
// RAG_MIN_SIMILARITY = minimum cosine similarity (1 - distance) required to keep
// a chunk. 0.2 is deliberately conservative so genuinely relevant documents are
// never dropped. Set it to 0 to disable filtering entirely (keep every candidate).
const RAW_MIN_SIMILARITY = Number.parseFloat(process.env.RAG_MIN_SIMILARITY);
const MIN_SIMILARITY = Number.isFinite(RAW_MIN_SIMILARITY) ? RAW_MIN_SIMILARITY : 0.2;
const MAX_DISTANCE = MIN_SIMILARITY > 0 ? 1 - MIN_SIMILARITY : Infinity;

function distanceToSimilarity(distance) {
  // cosine similarity = 1 - cosine distance, clamped into [0, 1]
  return Math.max(0, Math.min(1, 1 - distance));
}

/**
 * Selection gate (the "reranking" step after the embeddings search).
 *
 * PGVectorStore hands back `[[Document, cosineDistance], ...]` already ordered
 * best-first, so a document is relevant when its distance is LOW. This keeps
 * every chunk whose distance is within the threshold, and if the threshold were
 * to reject everything it falls back to the closest chunk — the most relevant
 * document returned by the database is therefore never dropped.
 *
 * Pure function (no I/O) so it can be unit tested with plain numbers.
 *
 * @param {Array<[import("@langchain/core/documents").Document, number]>} docsWithScores
 * @param {number} minSimilarity minimum cosine similarity (1 - distance); 0 disables filtering
 * @returns {Array<[import("@langchain/core/documents").Document, number]>}
 */
export function selectRelevantChunks(docsWithScores, minSimilarity = MIN_SIMILARITY) {
  if (!Array.isArray(docsWithScores) || docsWithScores.length === 0) {
    return [];
  }

  const maxDistance = minSimilarity > 0 ? 1 - minSimilarity : Infinity;
  const maxDistanceLabel = maxDistance === Infinity ? '∞' : maxDistance.toFixed(2);

  const kept = docsWithScores.filter(([, distance]) => {
    const passed = distance <= maxDistance;
    if (!passed) {
      console.log(`[RETRIEVAL] 🚫 Discarded chunk (distance ${distance.toFixed(4)} > ${maxDistanceLabel})`);
    }
    return passed;
  });

  if (kept.length > 0) {
    return kept;
  }

  // Safety net: never drop ALL candidates just because the threshold is
  // mis-tuned for this corpus. docsWithScores[0] is the closest one.
  const [, bestDistance] = docsWithScores[0];
  console.warn(`[RETRIEVAL] ⚠️ minSimilarity=${minSimilarity} rejected all ${docsWithScores.length} candidates; keeping the closest chunk (distance ${bestDistance.toFixed(4)}) so the most relevant document is never dropped.`);
  return [docsWithScores[0]];
}

// ------------------------------------------------------------
// 4b. RETRIEVE CONTEXT (Full visibility on scoring & filtering)
// ------------------------------------------------------------
export async function retrieveContext(query, k = 10, filter = {}) {
  const startTime = performance.now();
  console.log(`\n[RETRIEVAL START] Query: "${query.substring(0, 100)}${query.length > 100 ? '...' : ''}"`);
  console.log(`[RETRIEVAL] k=${k}, filter=${JSON.stringify(filter)}, minSimilarity=${MIN_SIMILARITY} (maxDistance=${MAX_DISTANCE === Infinity ? 'disabled' : MAX_DISTANCE.toFixed(2)})`);

  try {
    const store = await getVectorStore();

    // --- 4a. Perform the search ---
    console.log("[RETRIEVAL] ⏳ Querying vector store...");
    const searchStart = performance.now();
    const docsWithScores = await store.similaritySearchWithScore(query, k, filter);
    const searchDuration = (performance.now() - searchStart).toFixed(2);
    console.log(`[RETRIEVAL] ⚡ DB search completed in ${searchDuration}ms. Found ${docsWithScores.length} raw results.`);

    // --- 4b. Log EVERY raw distance (lower = better) ---
    // Each entry is [Document, cosineDistance]; the DB already sorted them best-first.
    if (docsWithScores.length === 0) {
      console.warn("[RETRIEVAL] ⚠️ The database returned 0 documents (even before filtering).");
    } else {
      console.log("[RETRIEVAL] 📊 Raw cosine distances (best → worst):");
      docsWithScores.forEach(([doc, distance], idx) => {
        const preview = doc.pageContent.replace(/\n/g, ' ').substring(0, 60);
        console.log(`  ${idx + 1}. Distance: ${distance.toFixed(4)} | Similarity: ${distanceToSimilarity(distance).toFixed(4)} | Chunk: "${preview}..."`);
      });
    }

    // --- 4c. Keep every chunk that is close enough (distance-based, not score-based) ---
    const relevantDocs = selectRelevantChunks(docsWithScores);

    console.log(`[RETRIEVAL] 🎯 After filtering: ${relevantDocs.length} / ${docsWithScores.length} chunks kept.`);

    // --- 4d. Handle empty context ---
    if (relevantDocs.length === 0) {
      console.warn(`[RETRIEVAL] ❌ NO context found: the vector store returned 0 documents.`);
      console.warn(`[RETRIEVAL] 💡 Suggestion: check that the "documents" table is seeded and that the embedding model/dimensions match what was indexed.`);
      return '';
    }

    // --- 4e. Build final context ---
    const context = relevantDocs.map(([doc]) => doc.pageContent).join('\n\n---\n\n');
    const totalChars = context.length;
    const estimatedTokens = Math.round(totalChars / 4); // rough estimate

    console.log(`[RETRIEVAL] ✅ Context built: ${totalChars} characters (~${estimatedTokens} tokens).`);
    console.log(`[RETRIEVAL] 📄 Preview of first 200 chars: "${context.substring(0, 200)}..."`);

    const totalDuration = (performance.now() - startTime).toFixed(2);
    console.log(`[RETRIEVAL] 🕒 Total retrieval time: ${totalDuration}ms.\n`);

    return context;

  } catch (error) {
    console.error('[RETRIEVAL] ❌ CRITICAL ERROR:', error);
    if (error.stack) console.error(error.stack);
    return '';
  }
}

// ------------------------------------------------------------
// 5. ADD DOCUMENTS (Full visibility on ingestion)
// ------------------------------------------------------------
export async function addDocuments(docs) {
  console.log(`\n[INGESTION START] Received ${docs.length} documents to add.`);

  if (docs.length === 0) {
    console.warn("[INGESTION] ⚠️ No documents provided. Skipping.");
    return;
  }

  // --- 5a. Log metadata & content previews ---
  docs.forEach((doc, idx) => {
    const metadataStr = doc.metadata ? JSON.stringify(doc.metadata) : '{}';
    const contentPreview = doc.pageContent.replace(/\n/g, ' ').substring(0, 100);
    console.log(`[INGESTION] Doc #${idx + 1}:`);
    console.log(`  - Metadata: ${metadataStr}`);
    console.log(`  - Content length: ${doc.pageContent.length} chars`);
    console.log(`  - Preview: "${contentPreview}${doc.pageContent.length > 100 ? '...' : ''}"`);
  });

  try {
    const store = await getVectorStore();

    console.log("[INGESTION] ⏳ Generating embeddings and storing in PG...");
    const ingestStart = performance.now();

    await store.addDocuments(docs);

    const ingestDuration = (performance.now() - ingestStart).toFixed(2);
    console.log(`[INGESTION] ✅ ${docs.length} documents successfully added to the vector store.`);
    console.log(`[INGESTION] ⚡ Ingestion completed in ${ingestDuration}ms.\n`);

  } catch (error) {
    console.error('[INGESTION] ❌ Failed to add documents:', error);
    if (error.stack) console.error(error.stack);
    throw error; // re-throw so the caller knows it failed
  }
}

export default {
  retrieveContext,
  addDocuments,
  getRagStatus,
};
