import {
  getActiveTestEventCode,
  getCookie,
  normalizePhone,
  type UserDataInput,
} from '@/lib/fbcapi';
import { trackAddToCart, trackInitiateCheckout } from '@/lib/fbEvents';
import {
  BOOK_INFO,
  OFFER_CONFIG,
  calculateOfferPricing,
  formatBdt,
  toBengaliDigits,
  type CalculatedOfferPricing,
} from '@/lib/offerConfig';
import { fetchClientIpOnce, getOrCreateDeviceId } from '@/scripts/pageTracker';

const ORDER_API_ENDPOINT = '/api/orders';
const PARTIAL_ORDER_ENDPOINT = '/api/save-partial-order';

export interface OrderSubmissionPayload {
  name: string;
  number: string;
  address: string;
  packageId: string;
  quantity: number;
  deliveryArea: 'inside_dhaka' | 'outside_dhaka';
  shipping: string;
  includeAddon: boolean;
  productSubtotal: number;
  addonAmount: number;
  shippingCost: number;
  totalValue: number;
  currency: string;
  items: CalculatedOfferPricing['items'];
  postId: string;
  postType: string;
  orderTimestamp: string;
  eventSourceUrl: string;
  purchaseCount: number;
  testEventCode?: string;
  clientInfo: {
    ip: string | null;
    userAgent: string;
    deviceId: string;
    visitCount: number;
    firstVisit: string;
    fbp?: string;
    fbc?: string;
  };
  marketing: {
    utm_source: string;
    utm_medium: string;
    utm_campaign: string;
    referrer: string;
    landing_page: string;
  };
}

interface OrderApiResponse {
  success?: boolean;
  reason?: string;
  message?: string;
  orderId?: string;
  gender?: string;
  district?: string;
  thana?: string;
  zip?: string;
  packageLabel?: string;
  deliveryLabel?: string;
  bookPrice?: number;
  bookSubtotal?: number;
  addonAmount?: number;
  shippingCost?: number;
  totalValue?: number;
  quantity?: number;
  serverPurchaseSent?: boolean;
}

export async function submitOrder(
  payload: OrderSubmissionPayload
): Promise<{ status: number; ok: boolean; data: OrderApiResponse }> {
  const response = await fetch(ORDER_API_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => ({}))) as OrderApiResponse;
  return { status: response.status, ok: response.ok, data };
}

function isValidBdPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return /(?:^880|^0)1[3-9]\d{8}$/.test(digits);
}

/**
 * Starts the subtle daily countdown timer in the top offer strip (resets at midnight local time).
 */
function startOfferCountdown() {
  const hoursEl = document.getElementById('cd-hours');
  const minsEl = document.getElementById('cd-mins');
  const secsEl = document.getElementById('cd-secs');
  if (!hoursEl || !minsEl || !secsEl) return;

  const tick = () => {
    const now = new Date();
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const diffSec = Math.max(0, Math.floor((endOfDay.getTime() - now.getTime()) / 1000));

    const h = Math.floor(diffSec / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;

    hoursEl.textContent = toBengaliDigits(String(h).padStart(2, '0'));
    minsEl.textContent = toBengaliDigits(String(m).padStart(2, '0'));
    secsEl.textContent = toBengaliDigits(String(s).padStart(2, '0'));
  };

  tick();
  window.setInterval(tick, 1000);
}

export function initKitafaOrderPage() {
  startOfferCountdown();

  const form = document.getElementById('kitafa-cod-form') as HTMLFormElement | null;
  const orderSection = document.getElementById('order');
  if (!form || !orderSection) return;

  const nameInput = form.querySelector<HTMLInputElement>('input[name="name"]');
  const phoneInput = form.querySelector<HTMLInputElement>('input[name="billing_phone"]');
  const addressInput = form.querySelector<HTMLInputElement>('input[name="billing_address_1"]');
  const addonContainer = document.getElementById('addon-container');
  const addonCheckbox = form.querySelector<HTMLInputElement>('input[name="include_addon"]');
  const submitBtn = document.getElementById('order-submit-btn') as HTMLButtonElement | null;
  const submitLabel = document.getElementById('order-submit-label');
  const formErrorBox = document.getElementById('form-error-box');

  const deliveryCardCharge = document.getElementById('delivery-card-charge');
  const summaryBookLabel = document.getElementById('summary-book-label');
  const summaryBookPrice = document.getElementById('summary-book-price');
  const summaryAddonRow = document.getElementById('summary-addon-row');
  const summaryAddonPrice = document.getElementById('summary-addon-price');
  const summaryDeliveryPrice = document.getElementById('summary-delivery-price');
  const summaryTotalPrice = document.getElementById('summary-total-price');
  const qtyTopBadge = document.getElementById('qty-top-badge');
  const qtySavingsNudge = document.getElementById('qty-savings-nudge');

  const heroCtaPrice = document.getElementById('hero-cta-price');
  const stickyBar = document.getElementById('sticky-mobile-cta');
  const stickyPriceEl = document.getElementById('sticky-price-display');
  const stickyPackageEl = document.getElementById('sticky-package-display');
  const heroCtaEl = document.getElementById('hero-cta');
  const floatingCallBtn = document.getElementById('floating-call-btn');

  const duplicateModal = document.getElementById('duplicate-order-modal');
  const closeDuplicateButtons = document.querySelectorAll('[data-close-duplicate-modal]');

  // Default to the highlighted bundle (or copy-1) from OFFER_CONFIG
  let selectedPackageId: string = OFFER_CONFIG.defaultPackageId;
  const selectedDeliveryArea: 'inside_dhaka' | 'outside_dhaka' = OFFER_CONFIG.defaultDeliveryArea;
  let includeAddon = false;
  let isSubmitting = false;
  let checkoutStarted = false;
  let addToCartTracked = false;
  let partialSaveTimer: number | undefined;

  let clientIp: string | null = null;
  const deviceId = getOrCreateDeviceId();

  const urlParams = new URLSearchParams(window.location.search);
  const marketing = {
    utm_source: urlParams.get('utm_source') || 'direct',
    utm_medium: urlParams.get('utm_medium') || 'none',
    utm_campaign: urlParams.get('utm_campaign') || 'none',
    referrer: document.referrer || 'direct',
    landing_page: window.location.href,
  };

  fetchClientIpOnce().then((ip) => {
    clientIp = ip;
  });

  function getAdvancedMatchingData(): UserDataInput {
    const ud: UserDataInput = {
      country: 'bd',
      client_user_agent: navigator.userAgent,
      external_id: deviceId,
    };

    if (clientIp && clientIp !== '0.0.0.0') ud.client_ip_address = clientIp;

    try {
      const district = localStorage.getItem('billing_district');
      const thana = localStorage.getItem('billing_thana');
      const zip = localStorage.getItem('billing_zip');
      const gender = localStorage.getItem('billing_gender');

      if (district) ud.st = district.toLowerCase();
      if (thana) ud.ct = thana.toLowerCase();
      if (zip) ud.zp = zip;
      if (gender === 'm' || gender === 'f') ud.ge = gender;

      const rawPhone = phoneInput?.value.trim() || localStorage.getItem('billing_phone');
      if (rawPhone) ud.ph = normalizePhone(rawPhone);

      const rawName = nameInput?.value.trim() || localStorage.getItem('billing_name');
      if (rawName) {
        const np = rawName.split(/\s+/);
        if (np.length > 0) ud.fn = np[0].toLowerCase();
        if (np.length > 1) ud.ln = np.slice(1).join(' ').toLowerCase();
      }

      ud.fbc = getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined;
      ud.fbp = getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined;
    } catch {}

    return ud;
  }

  function renderPricingSummary(): CalculatedOfferPricing {
    const pricing = calculateOfferPricing({
      packageId: selectedPackageId,
      deliveryArea: selectedDeliveryArea,
      includeAddon,
    });

    // Sync BOTH Hero bundle buttons AND Order Form bundle buttons
    document.querySelectorAll<HTMLElement>('[data-select-package]').forEach((el) => {
      el.dataset.selected = el.dataset.selectPackage === pricing.packageId ? 'true' : 'false';
      el.setAttribute('aria-pressed', el.dataset.selectPackage === pricing.packageId ? 'true' : 'false');
    });

    // Hide optional ৳99 sticker add-on if 3-copy bundle is selected (already free in copy-3!)
    if (addonContainer) {
      addonContainer.hidden = pricing.packageId === 'copy-3';
    }
    if (pricing.packageId === 'copy-3' && addonCheckbox && addonCheckbox.checked) {
      addonCheckbox.checked = false;
      includeAddon = false;
    }

    const deliveryChargeText = formatBdt(OFFER_CONFIG.deliveryOptions[0]?.charge ?? 49);

    if (deliveryCardCharge) {
      if (pricing.shippingCost === 0) {
        deliveryCardCharge.innerHTML = `<s class="text-gray-400 font-normal mr-1.5">${deliveryChargeText}</s>ফ্রি`;
        deliveryCardCharge.className = 'font-bold text-green-600';
      } else {
        deliveryCardCharge.textContent = formatBdt(pricing.shippingCost);
        deliveryCardCharge.className = 'font-bold text-gray-700';
      }
    }
    if (summaryBookLabel) {
      summaryBookLabel.textContent =
        pricing.quantity > 1
          ? `বই মূল্য (${toBengaliDigits(pricing.quantity)} কপি):`
          : 'বই মূল্য:';
    }
    if (summaryBookPrice) {
      if (pricing.bookDiscount > 0) {
        summaryBookPrice.innerHTML = `<s class="text-gray-400 font-normal mr-1.5">${formatBdt(pricing.baseSubtotal)}</s>${formatBdt(pricing.bookSubtotal)}`;
      } else {
        summaryBookPrice.textContent = formatBdt(pricing.bookSubtotal);
      }
    }
    if (qtyTopBadge) {
      qtyTopBadge.textContent =
        pricing.quantity === 1
          ? '২+ কপিতে ডেলিভারি ফ্রি!'
          : `✓ ডেলিভারি ফ্রি • ${formatBdt(pricing.totalSaved)} সাশ্রয়!`;
    }
    if (qtySavingsNudge) {
      if (pricing.quantity === 1) {
        qtySavingsNudge.className =
          'font-sans mt-2.5 w-full text-center rounded-lg border-2 border-[#F59E0B] bg-[#FEF3C7]/85 hover:bg-[#FDE68A]/80 px-3 py-2 text-[15px] sm:text-base font-extrabold text-[#78350F] shadow-2xs transition-colors cursor-pointer';
        qtySavingsNudge.innerHTML =
          '🎁 ২ কপি নিলেই <span class="text-[#15803D] underline decoration-2 underline-offset-2">ডেলিভারি চার্জ ফ্রি!</span>';
        qtySavingsNudge.dataset.upgradeTo = 'copy-2';
      } else if (pricing.quantity === 2) {
        qtySavingsNudge.className =
          'font-sans mt-2.5 w-full text-center rounded-lg border-2 border-[#22C55E] bg-[#DCFCE7]/85 hover:bg-[#BBF7D0]/80 px-3 py-2 text-[15px] sm:text-base font-extrabold text-[#14532D] shadow-2xs transition-colors cursor-pointer';
        qtySavingsNudge.innerHTML =
          '✅ ডেলিভারি ফ্রি চালু হয়েছে! (৳৫০ সাশ্রয় &bull; ৩ কপিতে আরও ছাড়)';
        qtySavingsNudge.dataset.upgradeTo = 'copy-3';
      } else {
        qtySavingsNudge.className =
          'font-sans mt-2.5 w-full text-center rounded-lg border-2 border-[#22C55E] bg-[#DCFCE7]/85 px-3 py-2 text-[15px] sm:text-base font-extrabold text-[#14532D] shadow-2xs transition-colors cursor-default';
        qtySavingsNudge.innerHTML = `🎉 ফ্রি ডেলিভারিসহ মোট ${formatBdt(pricing.totalSaved)} সাশ্রয় পেয়েছেন!`;
        delete qtySavingsNudge.dataset.upgradeTo;
      }
    }
    if (summaryAddonRow && summaryAddonPrice) {
      if (pricing.addonIncluded) {
        summaryAddonRow.hidden = false;
        summaryAddonPrice.textContent = formatBdt(pricing.addonAmount);
      } else {
        summaryAddonRow.hidden = true;
      }
    }
    if (summaryDeliveryPrice) {
      if (pricing.shippingCost === 0) {
        summaryDeliveryPrice.innerHTML = `<s class="text-gray-400 font-normal mr-1.5">${deliveryChargeText}</s>ফ্রি`;
        summaryDeliveryPrice.className = 'text-lg font-bold text-green-600';
      } else {
        summaryDeliveryPrice.textContent = formatBdt(pricing.shippingCost);
        summaryDeliveryPrice.className = 'text-lg font-medium';
      }
    }
    if (summaryTotalPrice) {
      summaryTotalPrice.innerHTML =
        pricing.totalSaved > 0
          ? `<span class="text-xs sm:text-sm font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full mr-1.5">${formatBdt(pricing.totalSaved)} সাশ্রয়</span>${formatBdt(pricing.totalValue)}`
          : formatBdt(pricing.totalValue);
    }
    if (submitLabel && !isSubmitting) {
      submitLabel.textContent = `অর্ডার করুন ${formatBdt(pricing.totalValue)}`;
    }
    if (heroCtaPrice) heroCtaPrice.textContent = formatBdt(pricing.totalValue);
    if (stickyPriceEl) stickyPriceEl.textContent = formatBdt(pricing.totalValue);
    if (stickyPackageEl) stickyPackageEl.textContent = pricing.packageLabel;

    return pricing;
  }

  function selectPackage(pkgId: string) {
    selectedPackageId = pkgId;
    renderPricingSummary();
    schedulePartialSave();
  }

  function showFormError(message: string | null) {
    if (!formErrorBox) return;
    if (!message) {
      formErrorBox.hidden = true;
      formErrorBox.textContent = '';
    } else {
      formErrorBox.hidden = false;
      formErrorBox.textContent = message;
    }
  }

  function syncLiveFormData() {
    window.__liveFormData = {
      name: nameInput?.value || '',
      number: phoneInput?.value || '',
      address: addressInput?.value || '',
    };
  }

  function schedulePartialSave() {
    if (partialSaveTimer) window.clearTimeout(partialSaveTimer);
    const name = nameInput?.value.trim() || '';
    const number = phoneInput?.value.trim() || '';
    const address = addressInput?.value.trim() || '';
    if (!name && !number && !address) return;

    partialSaveTimer = window.setTimeout(async () => {
      const pricing = calculateOfferPricing({
        packageId: selectedPackageId,
        deliveryArea: selectedDeliveryArea,
        includeAddon,
      });

      const partialPayload = {
        deviceId,
        name,
        number,
        address,
        packageId: pricing.packageId,
        deliveryArea: pricing.deliveryArea,
        includeAddon: pricing.addonIncluded,
        shipping: pricing.deliveryLabel,
        shippingCost: pricing.shippingCost,
        totalValue: pricing.totalValue,
        items: pricing.items,
        currency: pricing.currency,
        postId: BOOK_INFO.postId,
        postType: BOOK_INFO.postType,
        clientInfo: {
          ip: clientIp,
          userAgent: navigator.userAgent,
          deviceId,
          fbp: getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined,
          fbc: getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined,
        },
        marketing,
        localTime: new Date().toLocaleString(),
      };

      try {
        await fetch(PARTIAL_ORDER_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(partialPayload),
        });
      } catch (err) {
        console.error('Partial Save Error:', err);
      }
    }, 1000);
  }

  function handleBeginCheckout() {
    if (checkoutStarted) return;
    checkoutStarted = true;

    const pricing = calculateOfferPricing({
      packageId: selectedPackageId,
      deliveryArea: selectedDeliveryArea,
      includeAddon,
    });

    trackInitiateCheckout(
      [BOOK_INFO.productId],
      BOOK_INFO.fullTitle,
      pricing.totalValue,
      pricing.currency,
      pricing.quantity,
      {
        category_name: BOOK_INFO.category,
        tags: [...BOOK_INFO.tags],
        subtotal: pricing.bookSubtotal,
      },
      getAdvancedMatchingData()
    );

    fetch('/api/track-session', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId, action: 'initiate_checkout' }),
      keepalive: true,
    }).catch((err) => console.error('Session Update Error:', err));
  }

  // Wire BOTH Hero bundle selector & Form bundle selector
  document.querySelectorAll<HTMLElement>('[data-select-package]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pkgId = btn.dataset.selectPackage;
      if (pkgId) selectPackage(pkgId);
    });
  });

  // Tapping the highlight bar upgrades 1 -> 2 copies (or 2 -> 3 copies)
  qtySavingsNudge?.addEventListener('click', () => {
    const targetPkg = qtySavingsNudge.dataset.upgradeTo;
    if (targetPkg) selectPackage(targetPkg);
  });

  addonCheckbox?.addEventListener('change', () => {
    includeAddon = Boolean(addonCheckbox.checked);
    renderPricingSummary();
    schedulePartialSave();
  });

  nameInput?.addEventListener('focus', handleBeginCheckout);
  phoneInput?.addEventListener('focus', handleBeginCheckout);
  addressInput?.addEventListener('focus', handleBeginCheckout);

  nameInput?.addEventListener('input', () => {
    nameInput.removeAttribute('aria-invalid');
    showFormError(null);
    syncLiveFormData();
    schedulePartialSave();
  });

  phoneInput?.addEventListener('input', () => {
    const sanitized = phoneInput.value.replace(/[^0-9+]/g, '');
    if (phoneInput.value !== sanitized) phoneInput.value = sanitized;
    phoneInput.removeAttribute('aria-invalid');
    showFormError(null);
    syncLiveFormData();
    schedulePartialSave();
  });

  addressInput?.addEventListener('input', () => {
    addressInput.removeAttribute('aria-invalid');
    showFormError(null);
    syncLiveFormData();
    schedulePartialSave();
  });

  // Duplicate Order Modal handlers
  const toggleDuplicateModal = (show: boolean) => {
    if (!duplicateModal) return;
    duplicateModal.hidden = !show;
    document.body.style.overflow = show ? 'hidden' : '';
  };

  closeDuplicateButtons.forEach((btn) => {
    btn.addEventListener('click', () => toggleDuplicateModal(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && duplicateModal && !duplicateModal.hidden) {
      toggleDuplicateModal(false);
    }
  });

  // AddToCart tracking when #order section reaches viewport
  const orderObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && !addToCartTracked) {
          addToCartTracked = true;
          const pricing = calculateOfferPricing({
            packageId: selectedPackageId,
            deliveryArea: selectedDeliveryArea,
            includeAddon,
          });
          trackAddToCart(
            [BOOK_INFO.productId],
            BOOK_INFO.fullTitle,
            pricing.bookSubtotal,
            pricing.currency,
            {
              category_name: BOOK_INFO.category,
              tags: [...BOOK_INFO.tags],
            },
            getAdvancedMatchingData()
          );

          fetch('/api/track-session', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deviceId, action: 'add_to_cart' }),
            keepalive: true,
          }).catch((err) => console.error('Session Update Error:', err));
        }
      }
    },
    { threshold: 0.4 }
  );
  orderObserver.observe(orderSection);

  // Sticky Mobile CTA & Floating Right-Side CALL NOW Button visibility
  // - CALL NOW appears once the user starts scrolling (> 80px) and disappears when #order enters/nears view.
  // - Sticky mobile bar appears after scrolling past hero CTA and hides when #order is visible.
  let pastHero = false;
  let hasScrolled = window.scrollY > 80;
  let orderVisible = false;

  const updateFloatingControls = () => {
    if (stickyBar) {
      stickyBar.dataset.visible = pastHero && !orderVisible ? 'true' : 'false';
    }
    if (floatingCallBtn) {
      floatingCallBtn.dataset.visible = hasScrolled && !orderVisible ? 'true' : 'false';
    }
  };

  window.addEventListener(
    'scroll',
    () => {
      const scrolledNow = window.scrollY > 80;
      if (scrolledNow !== hasScrolled) {
        hasScrolled = scrolledNow;
        updateFloatingControls();
      }
    },
    { passive: true }
  );

  if (heroCtaEl) {
    const heroObs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
          updateFloatingControls();
        }
      },
      { threshold: 0 }
    );
    heroObs.observe(heroCtaEl);
  }

  const formVisibilityObs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        orderVisible = entry.isIntersecting;
        updateFloatingControls();
      }
    },
    { threshold: 0, rootMargin: '100px 0px 0px 0px' }
  );
  formVisibilityObs.observe(orderSection);
  updateFloatingControls();

  // Form Submission → Turso + Server Purchase CAPI + SMS + Redirect to /thank-you
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const name = nameInput?.value.trim() || '';
    const number = phoneInput?.value.trim() || '';
    const address = addressInput?.value.trim() || '';

    if (name.length < 2) {
      nameInput?.setAttribute('aria-invalid', 'true');
      nameInput?.focus();
      showFormError('অনুগ্রহ করে আপনার সঠিক নাম লিখুন।');
      return;
    }

    if (!isValidBdPhone(number)) {
      phoneInput?.setAttribute('aria-invalid', 'true');
      phoneInput?.focus();
      showFormError('অনুগ্রহ করে সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }

    if (address.length < 5) {
      addressInput?.setAttribute('aria-invalid', 'true');
      addressInput?.focus();
      showFormError('অনুগ্রহ করে আপনার সম্পূর্ণ ঠিকানা লিখুন।');
      return;
    }

    showFormError(null);
    isSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;
    if (submitLabel) submitLabel.textContent = 'অর্ডার প্রসেসিং...';

    try {
      const pricing = calculateOfferPricing({
        packageId: selectedPackageId,
        deliveryArea: selectedDeliveryArea,
        includeAddon,
      });

      const currentFbp = getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined;
      const currentFbc = getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined;
      const priorPurchases = parseInt(localStorage.getItem('purchase_count') || '0', 10) || 0;
      const visitCount = parseInt(localStorage.getItem('visit_count') || '1', 10) || 1;
      const firstVisit = localStorage.getItem('first_visit_date') || new Date().toISOString();
      const testEventCode = getActiveTestEventCode();

      const payload: OrderSubmissionPayload = {
        name,
        number,
        address,
        packageId: pricing.packageId,
        quantity: pricing.quantity,
        deliveryArea: pricing.deliveryArea,
        shipping: pricing.deliveryLabel,
        includeAddon: pricing.addonIncluded,
        productSubtotal: pricing.bookSubtotal,
        addonAmount: pricing.addonAmount,
        shippingCost: pricing.shippingCost,
        totalValue: pricing.totalValue,
        currency: pricing.currency,
        items: pricing.items,
        postId: BOOK_INFO.postId,
        postType: BOOK_INFO.postType,
        orderTimestamp: new Date().toISOString(),
        eventSourceUrl: window.location.href,
        purchaseCount: priorPurchases,
        ...(testEventCode ? { testEventCode } : {}),
        clientInfo: {
          ip: clientIp,
          userAgent: navigator.userAgent,
          deviceId,
          visitCount,
          firstVisit,
          fbp: currentFbp,
          fbc: currentFbc,
        },
        marketing,
      };

      const { status, ok, data: result } = await submitOrder(payload);

      if (status === 409 || result.reason === 'active_order_exists') {
        toggleDuplicateModal(true);
        isSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
        renderPricingSummary();
        return;
      }

      if (!ok || !result.success || !result.orderId) {
        throw new Error(result.message || 'অর্ডার সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।');
      }

      try {
        localStorage.setItem('billing_name', name);
        localStorage.setItem('billing_phone', number);
        if (result.gender === 'm' || result.gender === 'f') {
          localStorage.setItem('billing_gender', result.gender);
        }
        if (result.district) {
          localStorage.setItem('billing_district', result.district);
          if (result.thana) localStorage.setItem('billing_thana', result.thana);
          if (result.zip) localStorage.setItem('billing_zip', result.zip);
        }
      } catch {}

      const params = new URLSearchParams({
        orderId: result.orderId,
        packageLabel: result.packageLabel || pricing.packageLabel,
        deliveryLabel: result.deliveryLabel || pricing.deliveryLabel,
        total: String(result.totalValue ?? pricing.totalValue),
        subtotal: String(result.bookSubtotal ?? pricing.bookSubtotal),
        addonAmount: String(result.addonAmount ?? pricing.addonAmount),
        shippingCost: String(result.shippingCost ?? pricing.shippingCost),
        currency: pricing.currency,
        productId: BOOK_INFO.productId,
        productName: BOOK_INFO.fullTitle,
        categoryName: BOOK_INFO.category,
        price: String(result.bookPrice ?? pricing.unitPrice),
        quantity: String(result.quantity ?? pricing.quantity),
        ...(result.serverPurchaseSent ? { sp: '1' } : {}),
      });

      window.location.href = `/thank-you?${params.toString()}`;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'অর্ডার সম্পন্ন করতে সমস্যা হয়েছে।';
      showFormError(msg);
      isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
      renderPricingSummary();
    }
  });

  renderPricingSummary();
}
