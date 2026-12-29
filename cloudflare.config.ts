export default {
  worker: {
    name: 'profit-first-landing',
    compatibilityDate: '2026-06-01',
    compatibilityFlags: ['nodejs_compat'],
    observability: {
      enabled: true,
    },
    env: {
      TURSO_DATABASE_URL: { type: 'secret' },
      TURSO_AUTH_TOKEN: { type: 'secret' },
      FB_PIXEL_ID: { type: 'secret' },
      FB_ACCESS_TOKEN: { type: 'secret' },
      FACEBOOK_TEST_EVENT_CODE: { type: 'secret' },
      GROQ_API_KEY: { type: 'secret' },
      SMS_API_KEY: { type: 'secret' },
      SMS_SENDER_ID: { type: 'secret' },
    },
  },
};
