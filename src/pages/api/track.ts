import type { APIRoute } from 'astro';
import { getEnv } from '@/lib/env';

export const prerender = false;

async function sha256Hex(data: string | null | undefined): Promise<string | undefined> {
  if (!data) return undefined;
  const clean = data.trim().toLowerCase();
  if (!clean) return undefined;
  const encoded = new TextEncoder().encode(clean);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface CfProperties {
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as {
      eventName?: string;
      eventSourceUrl?: string;
      userData?: Record<string, string | undefined>;
      customData?: Record<string, unknown>;
      eventId?: string;
      _prehashed?: boolean;
      testEventCode?: string;
    };

    const {
      eventName,
      eventSourceUrl,
      userData = {},
      customData = {},
      eventId,
      _prehashed = false,
      testEventCode: bodyTestEventCode,
    } = body;

    if (!eventName) {
      return Response.json(
        { success: false, message: 'eventName is required' },
        { status: 400 }
      );
    }

    const h = request.headers;
    const cfIpv6 = h.get('cf-connecting-ipv6');
    const cfIp = h.get('cf-connecting-ip');
    const realIp = h.get('x-real-ip');
    const forwardedFor = h.get('x-forwarded-for');
    const clientIp =
      cfIpv6 ||
      cfIp ||
      realIp ||
      (forwardedFor ? forwardedFor.split(',')[0].trim() : undefined);
    const userAgent = h.get('user-agent') || undefined;

    // Instant 0ms geolocation from Cloudflare Edge (no external ipapi.co rate limit or latency)
    const cf = (request as Request & { cf?: CfProperties }).cf;
    const geoCity = typeof cf?.city === 'string' && cf.city ? cf.city.toLowerCase() : undefined;
    const geoState = typeof cf?.region === 'string' && cf.region ? cf.region.toLowerCase() : undefined;

    const buildUserField = async (val: string | undefined) =>
      _prehashed ? val : await sha256Hex(val);

    const [em, ph, fn, ln, defaultCountry, geoCityHash, geoStateHash, zp, ge, externalId] =
      await Promise.all([
        buildUserField(userData.em),
        buildUserField(userData.ph),
        buildUserField(userData.fn),
        buildUserField(userData.ln),
        userData.country ? Promise.resolve(userData.country) : sha256Hex('bd'),
        !userData.ct && geoCity ? sha256Hex(geoCity) : Promise.resolve(undefined),
        !userData.st && geoState ? sha256Hex(geoState) : Promise.resolve(undefined),
        userData.zp ? buildUserField(userData.zp) : Promise.resolve(undefined),
        userData.ge ? buildUserField(userData.ge) : Promise.resolve(undefined),
        userData.external_id ? buildUserField(userData.external_id) : Promise.resolve(undefined),
      ]);

    const testEventCode = bodyTestEventCode || getEnv('FACEBOOK_TEST_EVENT_CODE');

    const resolvedClientIp =
      clientIp ||
      (userData.client_ip_address && userData.client_ip_address !== '0.0.0.0'
        ? userData.client_ip_address
        : undefined);

    const capiPayload: Record<string, unknown> = {
      data: [
        {
          event_name: eventName,
          event_time: Math.floor(Date.now() / 1000),
          action_source: 'website',
          event_source_url: eventSourceUrl,
          event_id: eventId,
          user_data: {
            client_ip_address: resolvedClientIp,
            client_user_agent: userData.client_user_agent || userAgent,
            em,
            ph,
            fn,
            ln,
            country: defaultCountry,
            ...(userData.ct ? { ct: userData.ct } : geoCityHash ? { ct: geoCityHash } : {}),
            ...(userData.st ? { st: userData.st } : geoStateHash ? { st: geoStateHash } : {}),
            ...(zp ? { zp } : {}),
            ...(ge ? { ge } : {}),
            // Raw per Meta CAPI spec
            fbc: userData.fbc,
            fbp: userData.fbp,
            ...(externalId ? { external_id: externalId } : {}),
          },
          custom_data: {
            ...customData,
            ...(eventName === 'Purchase'
              ? { delivery_category: customData.delivery_category || 'home_delivery' }
              : {}),
          },
        },
      ],
      ...(testEventCode ? { test_event_code: testEventCode } : {}),
    };

    const pixelId = getEnv('FB_PIXEL_ID') || getEnv('PUBLIC_FB_PIXEL_ID');
    const accessToken = getEnv('FB_ACCESS_TOKEN');

    if (!pixelId || !accessToken) {
      console.error('[CAPI] Missing FB_PIXEL_ID or FB_ACCESS_TOKEN in Cloudflare Secrets / .dev.vars');
      return Response.json(
        { success: false, message: 'Server CAPI tokens not configured' },
        { status: 500 }
      );
    }

    const fbGraphUrl = `https://graph.facebook.com/v22.0/${pixelId}/events?access_token=${accessToken}`;

    const fbRes = await fetch(fbGraphUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(capiPayload),
    });

    if (!fbRes.ok) {
      const errText = await fbRes.text();
      throw new Error(`Facebook CAPI Error: ${fbRes.status} ${errText}`);
    }

    const result = await fbRes.json();
    return Response.json({ success: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown CAPI error';
    console.error('[CAPI] Error:', message);
    return Response.json({ success: false, error: message }, { status: 500 });
  }
};
