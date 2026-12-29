import type { APIRoute } from 'astro';
import { and, eq, gte, lte } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { sessions } from '@/lib/db/schema';

export const prerender = false;

function getTodayBounds() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);
  return { startIso: startOfDay.toISOString(), endIso: endOfDay.toISOString() };
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const { deviceId } = (await request.json()) as { deviceId?: string };

    if (!deviceId) {
      return Response.json({ error: 'Device ID is required' }, { status: 400 });
    }

    const db = getDb();
    const { startIso, endIso } = getTodayBounds();

    const existingSession = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.deviceId, deviceId),
          gte(sessions.date, startIso),
          lte(sessions.date, endIso)
        )
      )
      .limit(1);

    if (existingSession.length === 0) {
      await db.insert(sessions).values({ deviceId });
      return Response.json({ success: true, message: 'Session tracked' }, { status: 201 });
    }

    return Response.json({ success: true, message: 'Session already tracked today' }, { status: 200 });
  } catch (error) {
    console.error('[API /track-session POST] Error:', error);
    return Response.json({ error: 'Failed to track session' }, { status: 500 });
  }
};

export const PUT: APIRoute = async ({ request }) => {
  try {
    const { deviceId, action } = (await request.json()) as {
      deviceId?: string;
      action?: 'add_to_cart' | 'initiate_checkout';
    };

    if (!deviceId || !action) {
      return Response.json({ error: 'Device ID and action are required' }, { status: 400 });
    }

    const db = getDb();
    const { startIso, endIso } = getTodayBounds();

    const existingSession = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.deviceId, deviceId),
          gte(sessions.date, startIso),
          lte(sessions.date, endIso)
        )
      )
      .limit(1);

    if (existingSession.length > 0) {
      const updateData: { addedToCart?: boolean; initiatedCheckout?: boolean } = {};
      if (action === 'add_to_cart') updateData.addedToCart = true;
      if (action === 'initiate_checkout') updateData.initiatedCheckout = true;

      if (Object.keys(updateData).length > 0) {
        await db
          .update(sessions)
          .set(updateData)
          .where(eq(sessions.id, existingSession[0].id));
      }
      return Response.json(
        { success: true, message: `Session updated with ${action}` },
        { status: 200 }
      );
    }

    const insertData: { deviceId: string; addedToCart?: boolean; initiatedCheckout?: boolean } = {
      deviceId,
    };
    if (action === 'add_to_cart') insertData.addedToCart = true;
    if (action === 'initiate_checkout') insertData.initiatedCheckout = true;

    await db.insert(sessions).values(insertData);
    return Response.json(
      { success: true, message: `Session created and tracked ${action}` },
      { status: 201 }
    );
  } catch (error) {
    console.error('[API /track-session PUT] Error:', error);
    return Response.json({ error: 'Failed to update session' }, { status: 500 });
  }
};
