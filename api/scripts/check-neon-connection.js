import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString) {
  console.error('[NEON CHECK] DATABASE_URL or POSTGRES_URL is not set.');
  process.exit(1);
}

let parsedUrl;
try {
  parsedUrl = new URL(connectionString);
} catch {
  console.error('[NEON CHECK] The configured database URL is not a valid URL.');
  process.exit(1);
}

const timeoutMs = Number.parseInt(process.env.NEON_CONNECT_TIMEOUT_MS, 10) || 15000;
const client = new Client({
  connectionString,
  connectionTimeoutMillis: timeoutMs,
});

console.log(`[NEON CHECK] Connecting to ${parsedUrl.hostname}:${parsedUrl.port || 5432}/${decodeURIComponent(parsedUrl.pathname.slice(1))} (credentials hidden)`);

try {
  await client.connect();
  const { rows } = await client.query(`
    SELECT
      current_database() AS database,
      current_user AS user,
      current_setting('server_version') AS server_version,
      EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') AS vector_extension_enabled
  `);

  console.log('[NEON CHECK] Connection succeeded.');
  console.log(`[NEON CHECK] Database: ${rows[0].database}; user: ${rows[0].user}; PostgreSQL: ${rows[0].server_version}`);
  console.log(`[NEON CHECK] pgvector extension enabled: ${rows[0].vector_extension_enabled ? 'yes' : 'no'}`);
} catch (error) {
  console.error(`[NEON CHECK] Connection failed${error.code ? ` (${error.code})` : ''}: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
