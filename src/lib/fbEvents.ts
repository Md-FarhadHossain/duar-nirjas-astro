// src/lib/fbEvents.ts — Exact 1:1 parity with dashboard/lib/fbEvents.ts
import {
  generateEventId,
  firePixelEvent,
  sendServerEvent,
  type UserDataInput,
} from './fbcapi';
import { BOOK_INFO } from './offerConfig';

export const trackPageView = (userData: UserDataInput = {}) => {
  const eventId = generateEventId();
  firePixelEvent('PageView', {}, eventId);
  sendServerEvent('PageView', {}, userData, eventId);
};

export const trackViewContent = (
  contentIds: string[],
  contentName: string,
  value: number,
  currency = 'BDT',
  userData: UserDataInput = {}
) => {
  const eventId = generateEventId();
  const customData = {
    content_ids: contentIds,
    content_name: contentName,
    content_type: 'product',
    value,
    currency,
  };

  firePixelEvent('ViewContent', customData, eventId);
  sendServerEvent('ViewContent', customData, userData, eventId);
};

export const trackAddToCart = (
  contentIds: string[],
  contentName: string,
  value: number,
  currency = 'BDT',
  extraParams: Record<string, unknown> = {},
  userData: UserDataInput = {}
) => {
  const eventId = generateEventId();
  const now = new Date();

  const customData = {
    content_ids: contentIds,
    content_name: contentName,
    content_type: 'product',
    contents: contentIds.map((id) => ({ id, quantity: 1, item_price: value })),
    value,
    currency,
    category_name: extraParams.category_name,
    event_day: now.toLocaleDateString('en-US', { weekday: 'long' }),
    event_hour: now.getHours().toString(),
    event_month: now.toLocaleDateString('en-US', { month: 'long' }),
    event_url: typeof window !== 'undefined' ? window.location.href : '',
    landing_page:
      typeof window !== 'undefined'
        ? localStorage.getItem('landing_page') || window.location.href
        : '',
    page_title: typeof document !== 'undefined' ? document.title : '',
    post_id: extraParams.post_id || BOOK_INFO.postId,
    post_type: extraParams.post_type || BOOK_INFO.postType,
    tags: extraParams.tags || [...BOOK_INFO.tags],
    traffic_source:
      typeof document !== 'undefined' ? document.referrer || 'direct' : 'direct',
    user_role: 'guest',
    ...extraParams,
  };

  firePixelEvent('AddToCart', customData, eventId);
  sendServerEvent('AddToCart', customData, userData, eventId);
};

export const trackInitiateCheckout = (
  contentIds: string[],
  contentName: string,
  value: number,
  currency = 'BDT',
  numItems = 1,
  extraParams: Record<string, unknown> = {},
  userData: UserDataInput = {}
) => {
  const eventId = generateEventId();
  const now = new Date();

  const customData = {
    content_ids: contentIds,
    content_name: contentName,
    content_type: 'product',
    contents: contentIds.map((id) => ({ id, quantity: numItems, item_price: value })),
    value,
    currency,
    num_items: numItems,
    category_name: extraParams.category_name,
    event_day: now.toLocaleDateString('en-US', { weekday: 'long' }),
    event_hour: now.getHours().toString(),
    event_month: now.toLocaleDateString('en-US', { month: 'long' }),
    event_url: typeof window !== 'undefined' ? window.location.href : '',
    landing_page:
      typeof window !== 'undefined'
        ? localStorage.getItem('landing_page') || window.location.href
        : '',
    page_title: typeof document !== 'undefined' ? document.title : '',
    post_id: extraParams.post_id || BOOK_INFO.postId,
    post_type: extraParams.post_type || BOOK_INFO.postType,
    subtotal: extraParams.subtotal || value,
    tags: extraParams.tags || [...BOOK_INFO.tags],
    traffic_source:
      typeof document !== 'undefined' ? document.referrer || 'direct' : 'direct',
    user_role: 'guest',
    ...extraParams,
  };

  firePixelEvent('InitiateCheckout', customData, eventId);
  sendServerEvent('InitiateCheckout', customData, userData, eventId);
};

export const trackPurchase = (
  contentIds: string[],
  contentName: string,
  value: number,
  currency = 'BDT',
  numItems = 1,
  orderId: string,
  extraParams: Record<string, unknown> = {},
  userData: UserDataInput = {},
  options: { skipServer?: boolean } = {}
) => {
  const eventId = orderId ? `purchase_${orderId}` : generateEventId();
  const now = new Date();

  const customData = {
    content_ids: contentIds,
    content_name: contentName,
    content_type: 'product',
    value,
    currency,
    num_items: numItems,
    order_id: orderId,
    contents: contentIds.map((id) => ({ id, quantity: numItems, item_price: value })),
    average_order: extraParams.average_order,
    category_name: extraParams.category_name,
    coupon_used: extraParams.coupon_used,
    event_day: now.toLocaleDateString('en-US', { weekday: 'long' }),
    event_hour: now.getHours().toString(),
    event_month: now.toLocaleDateString('en-US', { month: 'long' }),
    event_url: typeof window !== 'undefined' ? window.location.href : '',
    landing_page:
      typeof window !== 'undefined'
        ? localStorage.getItem('landing_page') || window.location.href
        : '',
    new_customer: extraParams.new_customer !== undefined ? extraParams.new_customer : true,
    page_title: typeof document !== 'undefined' ? document.title : '',
    post_id: extraParams.post_id || BOOK_INFO.postId,
    post_type: extraParams.post_type || BOOK_INFO.postType,
    predicted_ltv: extraParams.predicted_ltv,
    shipping: extraParams.shipping_cost,
    shipping_cost: extraParams.shipping_cost,
    tags: extraParams.tags || [...BOOK_INFO.tags, 'purchase'],
    tax: extraParams.tax,
    total: extraParams.total || value,
    traffic_source:
      typeof document !== 'undefined' ? document.referrer || 'direct' : 'direct',
    transactions_count: extraParams.transactions_count,
    user_role: 'guest',
    ...extraParams,
  };

  firePixelEvent('Purchase', customData, eventId);
  if (!options.skipServer) {
    sendServerEvent('Purchase', customData, userData, eventId);
  }
};

export const trackLead = (userData: UserDataInput) => {
  const eventId = generateEventId();
  firePixelEvent('Lead', {}, eventId);
  sendServerEvent('Lead', {}, userData, eventId);
};

export const trackCompleteRegistration = (userData: UserDataInput) => {
  const eventId = generateEventId();
  firePixelEvent('CompleteRegistration', {}, eventId);
  sendServerEvent('CompleteRegistration', {}, userData, eventId);
};

export const trackCustomEvent = (
  eventName: string,
  value = 0,
  currency = 'BDT',
  extraParams: Record<string, unknown> = {},
  userData: UserDataInput = {}
) => {
  const eventId = generateEventId();
  const now = new Date();

  const customData = {
    value,
    currency,
    event_day: now.toLocaleDateString('en-US', { weekday: 'long' }),
    event_hour: now.getHours().toString(),
    event_month: now.toLocaleDateString('en-US', { month: 'long' }),
    event_url: typeof window !== 'undefined' ? window.location.href : '',
    landing_page:
      typeof window !== 'undefined'
        ? localStorage.getItem('landing_page') || window.location.href
        : '',
    page_title: typeof document !== 'undefined' ? document.title : '',
    traffic_source:
      typeof document !== 'undefined' ? document.referrer || 'direct' : 'direct',
    user_role: 'guest',
    ...extraParams,
  };

  firePixelEvent(eventName, customData, eventId);
  sendServerEvent(eventName, customData, userData, eventId);
};
