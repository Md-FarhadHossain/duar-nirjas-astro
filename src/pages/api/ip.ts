import type { APIRoute } from 'astro';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  try {
    const h = request.headers;
    const cfIpv6 = h.get('cf-connecting-ipv6');
    const cfIp = h.get('cf-connecting-ip');
    const realIp = h.get('x-real-ip');
    const forwardedFor = h.get('x-forwarded-for');

    const ip =
      cfIpv6 ||
      cfIp ||
      realIp ||
      (forwardedFor ? forwardedFor.split(',')[0].trim() : null) ||
      '127.0.0.1';

    return Response.json({ ip });
  } catch (error) {
    console.error('[API /ip] Error:', error);
    return Response.json({ ip: '0.0.0.0' }, { status: 500 });
  }
};
