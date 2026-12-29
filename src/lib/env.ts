import { env as cfEnv } from 'cloudflare:workers';

/**
 * Safely reads runtime secrets/env vars on Cloudflare Workers (Astro 7 / @astrojs/cloudflare v15)
 * with a fallback to Vite/Astro `import.meta.env` for build-time or local dev variables.
 */
export function getEnv(key: string): string | undefined {
  const runtimeRecord = cfEnv as unknown as Record<string, unknown> | undefined;
  const runtimeVal = runtimeRecord?.[key];
  if (typeof runtimeVal === 'string' && runtimeVal.length > 0) {
    return runtimeVal;
  }

  const metaEnv = (import.meta.env ?? {}) as Record<string, unknown>;
  const metaVal = metaEnv[key];
  if (typeof metaVal === 'string' && metaVal.length > 0) {
    return metaVal;
  }

  return undefined;
}
