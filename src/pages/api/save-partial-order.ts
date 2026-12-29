import type { APIRoute } from 'astro';
import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { partialOrders } from '@/lib/db/schema';
import { parseAddress } from '@/lib/addressParser';
import { detectGenderWithTimeout } from '@/lib/genderDetector';
import {
  DEFAULT_SHIPPING_METHOD_BN,
  POST_ID,
  POST_TYPE,
  calculateOrderPricing,
  type OrderItemInput,
} from '@/lib/pricing';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const data = (await request.json()) as {
      deviceId?: string;
      name?: string;
      number?: string;
      address?: string;
      packageId?: string;
      deliveryArea?: string;
      includeAddon?: boolean;
      shipping?: string;
      items?: OrderItemInput[];
      quantity?: number | string;
      postId?: string;
      postType?: string;
      clientInfo?: Record<string, unknown>;
      marketing?: Record<string, unknown>;
      localTime?: string;
      gender?: string;
    };

    if (!data.deviceId) {
      return Response.json({ success: false, error: 'DeviceId is required' }, { status: 400 });
    }

    const db = getDb();
    const parsedLocation = parseAddress(data.address);
    const pricing = calculateOrderPricing({
      packageId: data.packageId,
      deliveryArea: data.deliveryArea,
      includeAddon: data.includeAddon,
      items: data.items,
      quantity: data.quantity,
    });
    const shippingLabel =
      typeof data.shipping === 'string' && data.shipping.trim()
        ? data.shipping.trim()
        : pricing.deliveryLabel || DEFAULT_SHIPPING_METHOD_BN;

    // Avoid redundant Groq calls if customer name has not changed
    let predictedGender = data.gender || '';
    let existingName: string | null = null;
    const existing = await db
      .select({ name: partialOrders.name, gender: partialOrders.gender })
      .from(partialOrders)
      .where(eq(partialOrders.deviceId, data.deviceId))
      .limit(1);

    if (existing.length > 0) {
      existingName = existing[0].name;
      if (!predictedGender) {
        predictedGender = existing[0].gender || '';
      }
    }

    if (data.name && data.name !== existingName) {
      predictedGender = await detectGenderWithTimeout(data.name, 1500);
    }

    await db
      .insert(partialOrders)
      .values({
        deviceId: data.deviceId,
        name: data.name ?? null,
        number: data.number ?? null,
        address: data.address ?? null,
        shipping: shippingLabel,
        shippingCost: pricing.shippingCost,
        totalValue: pricing.totalValue,
        items: pricing.items,
        currency: pricing.currency,
        postId: data.postId || String(POST_ID),
        postType: data.postType || POST_TYPE,
        clientInfo: data.clientInfo ?? null,
        marketing: data.marketing ?? null,
        localTime: data.localTime ?? null,
        gender: predictedGender,
        district: parsedLocation.district,
        thana: parsedLocation.thana,
      })
      .onConflictDoUpdate({
        target: partialOrders.deviceId,
        set: {
          name: data.name ?? null,
          number: data.number ?? null,
          address: data.address ?? null,
          shipping: shippingLabel,
          shippingCost: pricing.shippingCost,
          totalValue: pricing.totalValue,
          items: pricing.items,
          currency: pricing.currency,
          clientInfo: data.clientInfo ?? null,
          marketing: data.marketing ?? null,
          localTime: data.localTime ?? null,
          gender: predictedGender,
          district: parsedLocation.district,
          thana: parsedLocation.thana,
          date: new Date().toISOString(),
        },
      });

    return Response.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[API /save-partial-order] Error:', message);
    return Response.json({ success: false, message }, { status: 500 });
  }
};
