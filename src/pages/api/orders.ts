import type { APIRoute } from 'astro';
import { and, eq, inArray, not, or } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { orders, partialOrders } from '@/lib/db/schema';
import { parseAddress } from '@/lib/addressParser';
import { sendConfirmationSMS } from '@/lib/smsProvider';
import { detectGenderWithTimeout } from '@/lib/genderDetector';
import { getEnv } from '@/lib/env';
import {
  BOOK_PRICE,
  DEFAULT_SHIPPING_METHOD_BN,
  POST_ID,
  POST_TYPE,
  PRODUCT_CATEGORY,
  PRODUCT_ID,
  PRODUCT_NAME,
  calculateOrderPricing,
  type OrderItemInput,
} from '@/lib/pricing';

export const prerender = false;

async function sha256Hex(val: string | null | undefined): Promise<string | undefined> {
  if (!val) return undefined;
  const clean = val.trim().toLowerCase();
  if (!clean) return undefined;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizeBdPhone(ph: string): string {
  let phone = ph.trim().replace(/\s+/g, '').replace(/-/g, '');
  if (phone.startsWith('01') && phone.length === 11) phone = '880' + phone;
  else if (phone.startsWith('+')) phone = phone.replace('+', '');
  return phone;
}

interface CfProperties {
  city?: string;
  region?: string;
}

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
      eventSourceUrl?: string;
      testEventCode?: string;
      purchaseCount?: number;
      clientInfo?: Record<string, unknown> & {
        deviceId?: string;
        ip?: string;
        userAgent?: string;
        fbp?: string;
        fbc?: string;
      };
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

    // 2. Duplicate Active Order Prevention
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

    // 3. Parse BD District / Thana / Postal Code (<1ms) + 1.5s-capped Groq Gender
    const parsedLocation = parseAddress(cleanAddress);
    const predictedGender = await detectGenderWithTimeout(cleanName, 1500);

    const orderId = `ORD-${Math.floor(10000 + Math.random() * 90000)}`;

    const cfIp =
      request.headers.get('cf-connecting-ipv6') ||
      request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-real-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      undefined;
    const userAgent =
      (typeof data.clientInfo?.userAgent === 'string' && data.clientInfo.userAgent) ||
      request.headers.get('user-agent') ||
      undefined;

    const enrichedClientInfo = {
      ...(data.clientInfo || {}),
      ip: cfIp || (data.clientInfo?.ip && data.clientInfo.ip !== '0.0.0.0' ? data.clientInfo.ip : null),
      userAgent: userAgent || null,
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
    const pixelId = getEnv('FB_PIXEL_ID') || getEnv('PUBLIC_FB_PIXEL_ID');
    const accessToken = getEnv('FB_ACCESS_TOKEN');
    const canSendServerPurchase = Boolean(pixelId && accessToken && createdOrder?.orderId);

    // 4. Non-blocking background tasks via Cloudflare ctx.waitUntil():
    //    (a) True Server-Side Purchase CAPI (guaranteed even if user closes tab before /thank-you)
    //    (b) Order Confirmation SMS
    //    (c) Abandoned Cart (partial_orders) cleanup
    const backgroundWork = async () => {
      // (a) Server-Side Meta CAPI Purchase (matches Browser Pixel eventID: `purchase_${orderId}`)
      if (canSendServerPurchase) {
        try {
          const cf = (request as Request & { cf?: CfProperties }).cf;
          const nameParts = cleanName.split(/\s+/);
          const fnRaw = nameParts[0];
          const lnRaw = nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined;
          const deviceId = data.deviceId || data.clientInfo?.deviceId;
          const ctRaw = parsedLocation.thana || cf?.city;
          const stRaw = parsedLocation.district || cf?.region;

          const [ph, fn, ln, ge, ct, st, zp, country, externalId] = await Promise.all([
            sha256Hex(normalizeBdPhone(cleanNumber)),
            sha256Hex(fnRaw),
            sha256Hex(lnRaw),
            predictedGender === 'm' || predictedGender === 'f'
              ? sha256Hex(predictedGender)
              : Promise.resolve(undefined),
            sha256Hex(ctRaw),
            sha256Hex(stRaw),
            sha256Hex(parsedLocation.postal_code),
            sha256Hex('bd'),
            sha256Hex(deviceId || createdOrder.orderId),
          ]);

          const priorPurchases = Number.isFinite(data.purchaseCount) ? Number(data.purchaseCount) : 0;
          const isNewCustomer = priorPurchases === 0;
          const predictedLtv = isNewCustomer ? pricing.totalValue * 1.5 : pricing.totalValue * 2.5;
          const testEventCode = data.testEventCode || getEnv('FACEBOOK_TEST_EVENT_CODE');

          const capiPayload: Record<string, unknown> = {
            data: [
              {
                event_name: 'Purchase',
                event_time: Math.floor(Date.now() / 1000),
                action_source: 'website',
                event_source_url:
                  data.eventSourceUrl || request.headers.get('referer') || request.url,
                event_id: `purchase_${createdOrder.orderId}`,
                user_data: {
                  client_ip_address: cfIp,
                  client_user_agent: userAgent,
                  ph,
                  fn,
                  ...(ln ? { ln } : {}),
                  ...(ge ? { ge } : {}),
                  ...(ct ? { ct } : {}),
                  ...(st ? { st } : {}),
                  ...(zp ? { zp } : {}),
                  country,
                  ...(externalId ? { external_id: externalId } : {}),
                  ...(data.clientInfo?.fbc ? { fbc: data.clientInfo.fbc } : {}),
                  ...(data.clientInfo?.fbp ? { fbp: data.clientInfo.fbp } : {}),
                },
                custom_data: {
                  content_ids: [PRODUCT_ID],
                  content_name: PRODUCT_NAME,
                  content_type: 'product',
                  value: pricing.totalValue,
                  currency: pricing.currency,
                  num_items: pricing.quantity,
                  order_id: createdOrder.orderId,
                  contents: pricing.items.map((item) => ({
                    id: item.item_id || PRODUCT_ID,
                    quantity: item.quantity || 1,
                    item_price: BOOK_PRICE,
                  })),
                  average_order: pricing.totalValue,
                  category_name: PRODUCT_CATEGORY,
                  coupon_used: 'No',
                  predicted_ltv: predictedLtv,
                  new_customer: isNewCustomer,
                  shipping: pricing.shippingCost,
                  shipping_cost: pricing.shippingCost,
                  delivery_category: 'home_delivery',
                  tax: 0,
                  total: pricing.totalValue,
                  transactions_count: 1,
                  post_id: String(POST_ID),
                  post_type: POST_TYPE,
                  tags: ['f-commerce', 'book', 'purchase'],
                },
              },
            ],
            ...(testEventCode ? { test_event_code: testEventCode } : {}),
          };

          const fbRes = await fetch(
            `https://graph.facebook.com/v22.0/${pixelId}/events?access_token=${accessToken}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(capiPayload),
            }
          );
          if (!fbRes.ok) {
            console.error('[API /orders] Server Purchase CAPI failed:', fbRes.status, await fbRes.text());
          } else {
            console.log('[API /orders] Server Purchase CAPI sent for', createdOrder.orderId);
          }
        } catch (capiErr) {
          console.error('[API /orders] Server Purchase CAPI error:', capiErr);
        }
      }

      // (b) Confirmation SMS
      try {
        if (createdOrder?.orderId) {
          await sendConfirmationSMS(cleanNumber, cleanName, createdOrder.orderId);
        }
      } catch (smsError) {
        console.error('[API /orders] SMS Failed:', smsError);
      }

      // (c) Abandoned Cart cleanup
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
      serverPurchaseSent: canSendServerPurchase,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[API /orders] Order Creation Error:', message);
    return Response.json({ success: false, message }, { status: 500 });
  }
};
