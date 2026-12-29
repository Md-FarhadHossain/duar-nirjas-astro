import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

/**
 * Exact 1:1 mirror of `dashboard/lib/db/schema.js`.
 * Keep in sync with `dashboard/lib/db/schema.js` whenever Turso columns change.
 */
export const orders = sqliteTable('orders', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderId: text('order_id').notNull().unique(),
  name: text('name').notNull(),
  number: text('number').notNull(),
  address: text('address').notNull(),
  shipping: text('shipping'),
  shippingCost: real('shipping_cost'),
  totalValue: real('total_value'),
  status: text('status').default('Processing'),
  phoneCallStatus: text('phone_call_status').default('Pending'),
  items: text('items', { mode: 'json' }),
  district: text('district'),
  thana: text('thana'),
  currency: text('currency').default('BDT'),
  postId: text('post_id'),
  postType: text('post_type'),
  clientInfo: text('client_info', { mode: 'json' }),
  marketing: text('marketing', { mode: 'json' }),
  date: text('date').default(sql`(CURRENT_TIMESTAMP)`),
  updatedAt: text('updated_at'),
  shippedAt: text('shipped_at'),
  deliveredAt: text('delivered_at'),
  returnedAt: text('returned_at'),
  smsStatus: text('sms_status').default('Pending'),
  note: text('note'),
  consignmentId: text('consignment_id'),
  trackingCode: text('tracking_code'),
  courierStatus: text('courier_status').default('pending'),
  gender: text('gender'),
  courierNote: text('courier_note'),
  scheduledDate: text('scheduled_date'),
}, (table) => [
  index('idx_orders_number').on(table.number),
  index('idx_orders_status').on(table.status),
  index('idx_orders_date').on(table.date),
  index('idx_orders_consignment_id').on(table.consignmentId),
  index('idx_orders_courier_status').on(table.courierStatus),
]);

export const partialOrders = sqliteTable('partial_orders', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  deviceId: text('device_id').notNull().unique(),
  name: text('name'),
  number: text('number'),
  address: text('address'),
  shipping: text('shipping'),
  shippingCost: real('shipping_cost'),
  totalValue: real('total_value'),
  items: text('items', { mode: 'json' }),
  district: text('district'),
  thana: text('thana'),
  currency: text('currency'),
  postId: text('post_id'),
  postType: text('post_type'),
  clientInfo: text('client_info', { mode: 'json' }),
  marketing: text('marketing', { mode: 'json' }),
  localTime: text('local_time'),
  status: text('status').default('Processing'),
  phoneCallStatus: text('phone_call_status').default('Pending'),
  gender: text('gender'),
  note: text('note'),
  scheduledDate: text('scheduled_date'),
  isMigrated: integer('is_migrated', { mode: 'boolean' }).default(false),
  migratedAt: text('migrated_at'),
  migratedOrderId: text('migrated_order_id'),
  date: text('date').default(sql`(CURRENT_TIMESTAMP)`),
}, (table) => [
  index('idx_partial_orders_number').on(table.number),
  index('idx_partial_orders_date').on(table.date),
]);

export const sessions = sqliteTable('sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  deviceId: text('device_id').notNull(),
  date: text('date').default(sql`(CURRENT_TIMESTAMP)`),
  addedToCart: integer('added_to_cart', { mode: 'boolean' }).default(false),
  initiatedCheckout: integer('initiated_checkout', { mode: 'boolean' }).default(false),
}, (table) => [
  index('idx_sessions_device_date').on(table.deviceId, table.date),
  index('idx_sessions_date').on(table.date),
]);
