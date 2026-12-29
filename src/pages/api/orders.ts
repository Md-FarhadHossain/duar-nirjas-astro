import type { APIRoute } from 'astro';
import { and, eq, inArray, not, or } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { orders, partialOrders } from '@/lib/db/schema';
import { parseAddress } from '@/lib/addressParser';
import { sendConfirmationSMS } from '@/lib/smsProvider';
import { detectGenderWithTimeout } from '@/lib/genderDetector';
import {
  DEFAULT_SHIPPING_METHOD_BN,
  POST_ID,
  POST_TYPE,
  calculateOrderPricing,
  type OrderItemInput,
} from '@/lib/pricing';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const data = (await request.json()) as {
      name?: string;
      number?: string;
      address?: string;
      shipping?: string;
      items?: OrderItemInput[];
      quantity?: number | string;
      status?: string;
      phoneCallStatus?: string;
      postId?: string;
      postType?: string;
      deviceId?: string;
      clientInfo?: Record<string, unknown> & { deviceId?: string };
      marketing?: Record<string, unknown>;
      note?: string;
      scheduledDate?: string;
    };

    if (!data.name?.trim() || !data.number?.trim() || !data.address?.trim()) {
      return Response.json(
        { success: false, message: 'Name, phone number, and address are required.' },
        { status: 400 }
      );
    }

    const db = getDb();
    const cleanName = data.name.trim();
    const cleanNumber = data.number.trim();
    const cleanAddress = data.address.trim();

    // 1. Authoritative Server-Side Pricing
    const pricing = calculateOrderPricing({
      items: data.items,
      quantity: data.quantity,
    });
    const shippingLabel =
      typeof data.shipping === 'string' && data.shipping.trim()
        ? data.shipping.trim()
        : DEFAULT_SHIPPING_METHOD_BN;

    // 2. Duplicate Active Order Prevention (matches dashboard/app/api/orders/route.js)
    const existingActiveOrder = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.number, cleanNumber),
          not(inArray(orders.status, ['Delivered', 'Cancelled', 'Returned', 'Abandoned', 'Fake']))
        )
      )
      .limit(1);

    if (existingActiveOrder.length > 0) {
      return Response.json(
        {
          success: false,
          reason: 'active_order_exists',
          message: 'An active order already exists for this phone number.',
        },
        { status: 409 }
      );
    }

    // 3. Parse BD District / Thana / Postal Code (<1ms pre-indexed) + 1.5s-capped Groq Gender
    const parsedLocation = parseAddress(cleanAddress);
    const predictedGender = await detectGenderWithTimeout(cleanName, 1500);

    const orderId = `ORD-${Math.floor(10000 + Math.random() * 90000)}`;

    // Enrich clientInfo IP from Cloudflare Edge headers if client couldn't provide it
    const cfIp =
      request.headers.get('cf-connecting-ipv6') ||
      request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-real-ip') ||
      undefined;
    const enrichedClientInfo = {
      ...(data.clientInfo || {}),
      ip: (data.clientInfo?.ip as string) || cfIp || null,
      userAgent: (data.clientInfo?.userAgent as string) || request.headers.get('user-agent') || null,
    };

    const inserted = await db
      .insert(orders)
      .values({
        orderId,
        name: cleanName,
        number: cleanNumber,
        address: cleanAddress,
        shipping: shippingLabel,
        shippingCost: pricing.shippingCost,
        totalValue: pricing.totalValue,
        status: data.status || 'Processing',
        phoneCallStatus: data.phoneCallStatus || 'Pending',
        items: pricing.items,
        currency: pricing.currency,
        postId: data.postId || String(POST_ID),
        postType: data.postType || POST_TYPE,
        clientInfo: enrichedClientInfo,
        marketing: data.marketing ?? null,
        gender: predictedGender,
        district: parsedLocation.district,
        thana: parsedLocation.thana,
        note: data.note || null,
        scheduledDate: data.scheduledDate || null,
      })
      .returning({ id: orders.id, orderId: orders.orderId, gender: orders.gender });

    const createdOrder = inserted[0];

    // 4. Non-blocking SMS + Abandoned Cart cleanup via Cloudflare ctx.waitUntil()
    // Keeps checkout redirect instant while guaranteeing background completion.
    const backgroundWork = async () => {
      try {
        if (createdOrder?.orderId) {
          await sendConfirmationSMS(cleanNumber, cleanName, createdOrder.orderId);
        }
      } catch (smsError) {
        console.error('[API /orders] SMS Failed:', smsError);
      }

      try {
        const deviceId = data.deviceId || data.clientInfo?.deviceId;
        if (deviceId && cleanNumber) {
          await db
            .delete(partialOrders)
            .where(or(eq(partialOrders.deviceId, deviceId), eq(partialOrders.number, cleanNumber)));
        } else if (cleanNumber) {
          await db.delete(partialOrders).where(eq(partialOrders.number, cleanNumber));
        } else if (deviceId) {
          await db.delete(partialOrders).where(eq(partialOrders.deviceId, deviceId));
        }
      } catch (cleanupError) {
        console.error('[API /orders] Partial order cleanup failed:', cleanupError);
      }
    };

    const cfCtx = (locals as unknown as { cfContext?: { waitUntil?: (p: Promise<unknown>) => void } })
      ?.cfContext;
    if (cfCtx && typeof cfCtx.waitUntil === 'function') {
      cfCtx.waitUntil(backgroundWork());
    } else {
      await backgroundWork();
    }

    return Response.json({
      success: true,
      orderId: createdOrder.orderId,
      insertedId: createdOrder.id,
      gender: createdOrder.gender,
      district: parsedLocation.district,
      thana: parsedLocation.thana,
      zip: parsedLocation.postal_code,
      bookPrice: pricing.unitPrice,
      bookSubtotal: pricing.bookSubtotal,
      shippingCost: pricing.shippingCost,
      totalValue: pricing.totalValue,
      quantity: pricing.quantity,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[API /orders] Order Creation Error:', message);
    return Response.json({ success: false, message }, { status: 500 });
  }
};
