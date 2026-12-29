// Re-exports from the single source of truth `offerConfig.ts`
// so no pricing constant is ever duplicated across client/server files.
import {
  BOOK_INFO,
  OFFER_CONFIG,
  calculateOfferPricing,
  type CalculatedOfferPricing,
} from './offerConfig';

export {
  BOOK_INFO,
  OFFER_CONFIG,
  calculateOfferPricing,
  type CalculatedOfferPricing,
};

const baseline = calculateOfferPricing();

export const BOOK_PRICE = baseline.bookSubtotal; // 350
export const DELIVERY_CHARGE = baseline.shippingCost; // 49
export const TOTAL_SINGLE_BOOK = baseline.totalValue; // 399

export const CURRENCY = OFFER_CONFIG.currency;
export const DEFAULT_SHIPPING_METHOD_BN = baseline.deliveryLabel;
export const PRODUCT_ID = BOOK_INFO.productId;
export const PRODUCT_NAME = BOOK_INFO.fullTitle;
export const PRODUCT_CATEGORY = BOOK_INFO.category;
export const POST_ID = BOOK_INFO.postId;
export const POST_TYPE = BOOK_INFO.postType;

export interface OrderItemInput {
  item_id?: string;
  postId?: string;
  item_name?: string;
  item_category?: string;
  price?: number;
  quantity?: number | string;
  [key: string]: unknown;
}

/**
 * Backward-compatible wrapper used by API endpoints.
 */
export function calculateOrderPricing(input: {
  packageId?: string;
  deliveryArea?: string;
  includeAddon?: boolean;
  items?: OrderItemInput[];
  quantity?: number | string;
} = {}) {
  let qty = input.quantity;
  if (!qty && Array.isArray(input.items) && input.items.length > 0) {
    qty = input.items.reduce((sum, i) => {
      const q = parseInt(String(i?.quantity ?? '1'), 10);
      return sum + (Number.isFinite(q) && q > 0 ? q : 1);
    }, 0);
  }
  return calculateOfferPricing({
    packageId: input.packageId,
    deliveryArea: input.deliveryArea,
    includeAddon: input.includeAddon,
    quantity: qty,
  });
}
