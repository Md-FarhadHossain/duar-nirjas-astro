import { getCookie, normalizePhone, type UserDataInput } from '@/lib/fbcapi';
import { trackCustomEvent, trackPurchase } from '@/lib/fbEvents';
import { BOOK_INFO, formatBdt } from '@/lib/offerConfig';

export function initThankYouPage() {
  const searchParams = new URLSearchParams(window.location.search);

  const orderId = searchParams.get('orderId');
  const packageLabel = searchParams.get('packageLabel') || `১ কপি — ${BOOK_INFO.title}`;
  const deliveryLabel = searchParams.get('deliveryLabel') || 'হোম ডেলিভারি';
  const total = searchParams.get('total');
  const subtotal = searchParams.get('subtotal');
  const addonAmount = searchParams.get('addonAmount');
  const shippingCost = searchParams.get('shippingCost');
  const currency = searchParams.get('currency') || 'BDT';
  const productId = searchParams.get('productId') || BOOK_INFO.productId;
  const productName = searchParams.get('productName') || BOOK_INFO.fullTitle;
  const categoryName = searchParams.get('categoryName') || BOOK_INFO.category;
  const price = searchParams.get('price');
  const quantity = parseInt(searchParams.get('quantity') || '1', 10) || 1;
  const serverPurchaseAlreadySent = searchParams.get('sp') === '1';

  // Populate confirmation DOM cleanly with Bengali numerals
  const orderIdEl = document.getElementById('ty-order-id');
  const packageEl = document.getElementById('ty-package-label');
  const subtotalEl = document.getElementById('ty-subtotal');
  const addonRowEl = document.getElementById('ty-addon-row');
  const addonEl = document.getElementById('ty-addon');
  const deliveryLabelEl = document.getElementById('ty-delivery-label');
  const shippingEl = document.getElementById('ty-shipping');
  const totalEl = document.getElementById('ty-total');
  const summaryCard = document.getElementById('ty-summary-card');

  if (orderId && orderIdEl) orderIdEl.textContent = orderId;
  if (packageEl) packageEl.textContent = packageLabel;
  if (deliveryLabelEl) deliveryLabelEl.textContent = deliveryLabel;

  const totalNum = parseFloat(total || '0');
  const shippingNum = parseFloat(shippingCost || '0');
  const addonNum = parseFloat(addonAmount || '0');
  const subtotalNum = subtotal
    ? parseFloat(subtotal)
    : price
      ? parseFloat(price) * quantity
      : Math.max(0, totalNum - shippingNum - addonNum);

  if (total && totalNum > 0 && summaryCard) {
    summaryCard.hidden = false;
    if (subtotalEl) subtotalEl.textContent = formatBdt(subtotalNum);
    if (addonRowEl && addonEl && addonNum > 0) {
      addonRowEl.hidden = false;
      addonEl.textContent = formatBdt(addonNum);
    }
    if (shippingEl) {
      shippingEl.textContent = shippingNum === 0 ? 'ফ্রি' : formatBdt(shippingNum);
    }
    if (totalEl) totalEl.textContent = formatBdt(totalNum);
  }

  // Only fire Purchase when a real backend-confirmed orderId exists (prevents ghost conversions)
  if (!orderId) return;

  try {
    const trackedOrders: string[] = JSON.parse(localStorage.getItem('tracked_orders') || '[]');
    if (trackedOrders.includes(orderId)) return;
    trackedOrders.push(orderId);
    localStorage.setItem('tracked_orders', JSON.stringify(trackedOrders));
  } catch {}

  const userData: UserDataInput = { country: 'bd' };
  try {
    const savedPhone = localStorage.getItem('billing_phone');
    const savedName = localStorage.getItem('billing_name');

    if (savedPhone) userData.ph = normalizePhone(savedPhone);
    if (savedName) {
      const nameParts = savedName.trim().split(/\s+/);
      if (nameParts.length > 0) userData.fn = nameParts[0].toLowerCase();
      if (nameParts.length > 1) userData.ln = nameParts.slice(1).join(' ').toLowerCase();
    }

    const savedGender = localStorage.getItem('billing_gender');
    if (savedGender === 'm' || savedGender === 'f') userData.ge = savedGender;

    const savedDistrict = localStorage.getItem('billing_district');
    const savedThana = localStorage.getItem('billing_thana');
    const savedZip = localStorage.getItem('billing_zip');

    if (savedDistrict) userData.st = savedDistrict.toLowerCase();
    if (savedThana) userData.ct = savedThana.toLowerCase();
    if (savedZip) userData.zp = savedZip;

    userData.external_id = localStorage.getItem('device_id') || orderId;
    userData.fbc = getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined;
    userData.fbp = getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined;
    userData.client_user_agent = navigator.userAgent;
  } catch {}

  let purchaseCount = 0;
  try {
    purchaseCount = parseInt(localStorage.getItem('purchase_count') || '0', 10) || 0;
  } catch {}
  const isNewCustomer = purchaseCount === 0;
  const predictedLtv = isNewCustomer ? totalNum * 1.5 : totalNum * 2.5;

  // Browser Pixel Purchase with exact same eventID (`purchase_${orderId}`) as Server CAPI
  trackPurchase(
    [productId],
    productName,
    totalNum,
    currency,
    quantity,
    orderId,
    {
      average_order: totalNum,
      category_name: categoryName,
      coupon_used: 'No',
      predicted_ltv: predictedLtv,
      new_customer: isNewCustomer,
      shipping: shippingNum,
      shipping_cost: shippingNum,
      delivery_category: 'home_delivery',
      tax: 0,
      total: totalNum,
      transactions_count: 1,
    },
    userData,
    { skipServer: serverPurchaseAlreadySent }
  );

  purchaseCount += 1;
  try {
    localStorage.setItem('purchase_count', String(purchaseCount));
  } catch {}

  if (purchaseCount === 1) {
    trackCustomEvent('FirstTimeBuyer', totalNum, currency, {}, userData);
  } else {
    trackCustomEvent('ReturningCustomer', totalNum, currency, {}, userData);
    if (purchaseCount >= 3) trackCustomEvent('FrequentShopper', totalNum, currency, {}, userData);
    if (purchaseCount >= 5) trackCustomEvent('VIPClient', totalNum, currency, {}, userData);
  }

  if (totalNum >= 900) {
    trackCustomEvent('BigWhale', totalNum, currency, {}, userData);
  }
}
