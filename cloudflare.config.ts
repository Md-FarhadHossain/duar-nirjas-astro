import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'duar-nirjas-astro',
    compatibilityDate: '2026-06-01',
    compatibilityFlags: ['nodejs_compat'],
    observability: {
      enabled: true,
    },
    env: {
      TURSO_DATABASE_URL: bindings.secret(),
      TURSO_AUTH_TOKEN: bindings.secret(),
      FB_PIXEL_ID: bindings.secret(),
      FB_ACCESS_TOKEN: bindings.secret(),
      GROQ_API_KEY: bindings.secret(),
      SMS_API_KEY: bindings.secret(),
      SMS_SENDER_ID: bindings.secret(),
    },
  },
});
