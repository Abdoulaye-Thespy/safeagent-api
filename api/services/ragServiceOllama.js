// api/services/ragService.js
import { PGVectorStore } from "@langchain/community/vectorstores/pgvector";
import { OllamaEmbeddings } from "@langchain/ollama";
import dotenv from 'dotenv';
dotenv.config();

// ============================================
// 🔥 UTILISER OLLAMA POUR LES EMBEDDINGS
// ============================================
const embeddings = new OllamaEmbeddings({
  model: process.env.OLLAMA_EMBEDDING_MODEL || "mistral",  // ou "nomic-embed-text"
  baseUrl: process.env.OLLAMA_HOST || 'http://localhost:11434',
});

console.log('🦙 RAG Embeddings: Ollama');
console.log(`📦 Modèle embedding: ${embeddings.model}`);
console.log(`🔗 Ollama URL: ${embeddings.baseUrl}`);

// ============================================
// CONFIGURATION PGVECTOR
// ============================================
const config = {
  postgresConnectionOptions: {
    type: "postgres",
    host: process.env.PG_HOST || "localhost",
    port: parseInt(process.env.PG_PORT) || 5432,
    user: process.env.PG_USER || "safeagent",
    password: process.env.PG_PASSWORD || "safeagent123",
    database: process.env.PG_DATABASE || "safeagent",
  },
  tableName: "documents",
  columns: {
    idColumnName: "id",
    vectorColumnName: "embedding",
    contentColumnName: "content",
    metadataColumnName: "metadata",
  },
};

let vectorStorePromise = null;

function getVectorStore() {
  if (!vectorStorePromise) {
    vectorStorePromise = PGVectorStore.initialize(embeddings, config);
  }
  return vectorStorePromise;
}

// ============================================
// ✅ RÉCUPÉRER LE CONTEXTE
// ============================================
export async function retrieveContext(query, k = 5) {
  try {
    console.log(`🔍 RAG (Ollama): Recherche pour "${query.slice(0, 50)}..."`);
    
    const store = await getVectorStore();
    const docs = await store.similaritySearch(query, k);
    
    if (docs.length === 0) {
      console.log('📭 Aucun document trouvé');
      return '';
    }
    
    const context = docs.map(d => d.pageContent).join('\n\n');
    console.log(`✅ RAG: ${docs.length} documents trouvés (${context.length} caractères)`);
    return context;
  } catch (error) {
    console.error('❌ retrieveContext error:', error.message);
    return '';
  }
}

// ============================================
// ✅ AJOUTER DES DOCUMENTS
// ============================================
export async function addDocuments(docs) {
  try {
    const store = await getVectorStore();
    await store.addDocuments(docs);
    console.log(`✅ ${docs.length} documents ajoutés`);
    return true;
  } catch (error) {
    console.error('❌ addDocuments error:', error.message);
    throw error;
  }
}

// ============================================
// ✅ VÉRIFIER LA CONNEXION
// ============================================
export async function checkRAGConnection() {
  try {
    const store = await getVectorStore();
    await store.similaritySearch('test', 1);
    return { status: true, provider: 'ollama' };
  } catch (error) {
    return { status: false, provider: 'ollama', error: error.message };
  }
}

export default {
  retrieveContext,
  addDocuments,
  checkRAGConnection,
};