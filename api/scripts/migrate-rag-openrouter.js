import 'dotenv/config';
import pg from 'pg';
import { OpenRouterEmbeddings } from '../services/openRouterEmbeddings.js';

const { Pool } = pg;
const BATCH_SIZE = 64;
const pool = new Pool(process.env.DATABASE_URL || process.env.POSTGRES_URL
  ? {
      connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
      max: 1,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 10000,
    }
  : {
      host: process.env.PG_HOST || 'localhost',
      port: Number.parseInt(process.env.PG_PORT, 10) || 5432,
      user: process.env.PG_USER || 'safeagent',
      password: process.env.PG_PASSWORD || 'safeagent123',
      database: process.env.PG_DATABASE || 'safeagent',
    });

const embeddings = new OpenRouterEmbeddings();

async function migrate() {
  if (!process.env.OPENROUTER_API_KEY?.trim()) {
    throw new Error('OPENROUTER_API_KEY is not configured');
  }

  await pool.query('CREATE EXTENSION IF NOT EXISTS vector');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS documents_openrouter (
      id uuid PRIMARY KEY,
      content text,
      metadata jsonb,
      embedding vector(1024)
    )
  `);

  const source = await pool.query('SELECT id, content, metadata FROM documents ORDER BY id');
  console.log(`[RAG MIGRATION] Re-embedding ${source.rowCount} documents via OpenRouter.`);

  for (let offset = 0; offset < source.rows.length; offset += BATCH_SIZE) {
    const batch = source.rows.slice(offset, offset + BATCH_SIZE);
    const vectors = await embeddings.embedDocuments(batch.map(row => row.content || ''));
    const values = [];
    const placeholders = batch.map((row, index) => {
      const n = index * 4;
      values.push(row.id, row.content || '', JSON.stringify(row.metadata || {}), `[${vectors[index].join(',')}]`);
      return `($${n + 1}::uuid, $${n + 2}, $${n + 3}::jsonb, $${n + 4}::vector)`;
    });

    await pool.query(`
      INSERT INTO documents_openrouter (id, content, metadata, embedding)
      VALUES ${placeholders.join(', ')}
      ON CONFLICT (id) DO UPDATE SET
        content = EXCLUDED.content,
        metadata = EXCLUDED.metadata,
        embedding = EXCLUDED.embedding
    `, values);

    console.log(`[RAG MIGRATION] ${Math.min(offset + batch.length, source.rows.length)}/${source.rows.length} documents indexed.`);
  }

  const destination = await pool.query('SELECT COUNT(*)::int AS count FROM documents_openrouter');
  console.log(`[RAG MIGRATION] Complete. New index contains ${destination.rows[0].count} documents.`);
}

migrate()
  .catch(error => {
    console.error('[RAG MIGRATION] Failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
