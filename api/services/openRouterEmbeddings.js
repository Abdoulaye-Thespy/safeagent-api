import { Embeddings } from '@langchain/core/embeddings';

const API_KEY = process.env.OPENROUTER_API_KEY?.trim();
const API_URL = 'https://openrouter.ai/api/v1/embeddings';

export class OpenRouterEmbeddings extends Embeddings {
  constructor(fields = {}) {
    super(fields);
    this.apiKey = fields.apiKey || process.env.OPENROUTER_API_KEY?.trim() || API_KEY;
    this.model = fields.model || process.env.OPENROUTER_EMBEDDING_MODEL || 'mistralai/mistral-embed-2312';
    this.batchSize = fields.batchSize || Number.parseInt(process.env.OPENROUTER_EMBEDDING_BATCH_SIZE, 10) || 64;
  }

  async embedDocuments(texts) {
    if (!this.apiKey) {
      throw new Error('OPENROUTER_API_KEY is not configured');
    }

    const vectors = [];
    for (let offset = 0; offset < texts.length; offset += this.batchSize) {
      const batch = texts.slice(offset, offset + this.batchSize);
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          'HTTP-Referer': 'https://safeagent.local',
          'X-Title': 'SafeAgent',
        },
        body: JSON.stringify({ model: this.model, input: batch }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenRouter embeddings error ${response.status}: ${errorText}`);
      }

      const result = await response.json();
      const data = result.data;
      if (!Array.isArray(data) || data.length !== batch.length) {
        throw new Error(`OpenRouter returned ${data?.length ?? 0} embeddings for ${batch.length} inputs`);
      }

      const ordered = [...data].sort((a, b) => a.index - b.index);
      for (const item of ordered) {
        if (!Array.isArray(item.embedding) || item.embedding.length !== 1024) {
          throw new Error(`Expected a 1024-dimensional embedding from ${this.model}`);
        }
        vectors.push(item.embedding);
      }
    }

    return vectors;
  }

  async embedQuery(text) {
    const [embedding] = await this.embedDocuments([text]);
    return embedding;
  }
}

export default OpenRouterEmbeddings;
