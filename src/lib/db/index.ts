import { createClient } from '@libsql/client/web';
import { drizzle } from 'drizzle-orm/libsql';
import { getEnv } from '../env';
import * as schema from './schema';

/**
 * Returns an Edge-compatible Drizzle Turso client using `@libsql/client/web` (HTTP/fetch).
 * Created per request so Cloudflare Workers never reuse I/O handles across requests.
 */
export function getDb() {
  const url = getEnv('TURSO_DATABASE_URL');
  const authToken = getEnv('TURSO_AUTH_TOKEN');

  if (!url || !authToken) {
    throw new Error('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must be configured in Cloudflare Secrets / .dev.vars');
  }

  const client = createClient({ url, authToken });
  return drizzle(client, { schema });
}
