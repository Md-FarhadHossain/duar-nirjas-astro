import { getCookie, normalizePhone, type UserDataInput } from '@/lib/fbcapi';
import { setFbcCookie } from '@/lib/fbParams';
import { trackCustomEvent, trackPageView, trackViewContent } from '@/lib/fbEvents';
import {
  BOOK_INFO,
  BOOK_PRICE,
  CURRENCY,
  POST_ID,
  POST_TYPE,
  PRODUCT_CATEGORY,
  PRODUCT_ID,
  PRODUCT_NAME,
} from '@/lib/pricing';

declare global {
  interface Window {
    __clientIp?: string;
    __clientIpPromise?: Promise<string>;
    __liveFormData?: { name: string; number: string; address: string };
    hasScrolled50?: boolean;
    hasScrolled90?: boolean;
  }
}

export function getOrCreateDeviceId(): string {
  try {
    let deviceId = localStorage.getItem('device_id');
    if (!deviceId) {
      deviceId = 'dev_' + Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
      localStorage.setItem('device_id', deviceId);
    }
    return deviceId;
  } catch {
    return 'unknown';
  }
}

export function fetchClientIpOnce(): Promise<string> {
  if (typeof window === 'undefined') return Promise.resolve('0.0.0.0');
  if (window.__clientIp) return Promise.resolve(window.__clientIp);
  if (!window.__clientIpPromise) {
    window.__clientIpPromise = fetch('/api/ip')
      .then((res) => res.json() as Promise<{ ip?: string }>)
      .then((data) => {
        const ip = data.ip || '0.0.0.0';
        window.__clientIp = ip;
        return ip;
      })
      .catch((err) => {
        console.error('IP Fetch Error', err);
        window.__clientIp = '0.0.0.0';
        return '0.0.0.0';
      });
  }
  return window.__clientIpPromise;
}

function buildReturningVisitorUserData(ip?: string): UserDataInput {
  const ud: UserDataInput = {
    country: 'bd',
    client_user_agent: navigator.userAgent,
  };

  if (ip) ud.client_ip_address = ip;

  try {
    ud.fbc = getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined;
    ud.fbp = getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined;
    ud.external_id = localStorage.getItem('device_id') || undefined;

    const livePhone = window.__liveFormData?.number;
    const savedPhone = livePhone || localStorage.getItem('billing_phone');
    if (savedPhone) ud.ph = normalizePhone(savedPhone);

    const liveName = window.__liveFormData?.name;
    const savedName = liveName || localStorage.getItem('billing_name');
    if (savedName) {
      const np = savedName.trim().split(' ');
      if (np.length > 0) ud.fn = np[0].toLowerCase();
      if (np.length > 1) ud.ln = np.slice(1).join(' ').toLowerCase();
    }

    const district = localStorage.getItem('billing_district');
    const thana = localStorage.getItem('billing_thana');
    const zip = localStorage.getItem('billing_zip');
    const gender = localStorage.getItem('billing_gender');
    if (district) ud.st = district.toLowerCase();
    if (thana) ud.ct = thana.toLowerCase();
    if (zip) ud.zp = zip;
    if (gender === 'm' || gender === 'f') ud.ge = gender;
  } catch {}

  return ud;
}

/**
 * Lightweight vanilla-JS page tracker loaded via Layout.astro.
 * Fires immediately without waiting for React hydration (<OrderSection client:idle />).
 */
export async function initPageTracking(isLandingPage: boolean) {
  if (typeof window === 'undefined') return;

  const params = new URLSearchParams(window.location.search);

  // 1. Capture fbclid → real _fbc cookie (90d) + localStorage backup
  const fbclid = params.get('fbclid');
  if (fbclid) {
    setFbcCookie(fbclid);
  }

  // 2. Backup _fbp cookie for Safari/iOS ITP
  try {
    const fbpCookieVal = getCookie('_fbp');
    if (fbpCookieVal) localStorage.setItem('_fbp_backup', fbpCookieVal);
  } catch {}

  const deviceId = getOrCreateDeviceId();

  // 3. Fire PageView (browser Pixel + CAPI with shared event_id) on every route
  trackPageView(buildReturningVisitorUserData());

  if (!isLandingPage) return;

  // 4. Landing-page-only initialization (matches dashboard/app/(landing-page)/hero/page.jsx)
  try {
    localStorage.setItem('landing_page', window.location.href);

    const visits = parseInt(localStorage.getItem('visit_count') || '0', 10) + 1;
    localStorage.setItem('visit_count', visits.toString());

    if (!localStorage.getItem('first_visit_date')) {
      localStorage.setItem('first_visit_date', new Date().toISOString());
    }
  } catch {}

  const ip = await fetchClientIpOnce();

  // 5. Fire ViewContent (browser Pixel + CAPI)
  const viewContentUserData = buildReturningVisitorUserData(ip);
  viewContentUserData.external_id = deviceId;
  trackViewContent([PRODUCT_ID], PRODUCT_NAME, BOOK_PRICE, CURRENCY, viewContentUserData);

  // 6. Track unique daily session in Turso
  fetch('/api/track-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId }),
    keepalive: true,
  }).catch((err) => console.error('Session Tracking Error', err));

  // 7. 25 Seconds on page engagement event
  const engagementExtra = {
    category_name: PRODUCT_CATEGORY,
    content_name: PRODUCT_NAME,
    content_type: 'product',
    content_ids: [PRODUCT_ID],
    post_id: String(POST_ID),
    post_type: POST_TYPE,
    tags: [...BOOK_INFO.tags],
  };

  window.setTimeout(() => {
    trackCustomEvent(
      '25_sec_onpage',
      BOOK_PRICE,
      CURRENCY,
      engagementExtra,
      buildReturningVisitorUserData(window.__clientIp)
    );
  }, 25000);

  // 8. Scroll depth (50% and 90%)
  const handleScroll = () => {
    const scrollHeight =
      Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight,
        document.body.offsetHeight,
        document.documentElement.offsetHeight,
        document.body.clientHeight,
        document.documentElement.clientHeight
      ) - window.innerHeight;

    const scrollPercent = scrollHeight > 0 ? (window.scrollY / scrollHeight) * 100 : 0;

    if (scrollPercent >= 50 && !window.hasScrolled50) {
      window.hasScrolled50 = true;
      trackCustomEvent(
        'scroll_50',
        BOOK_PRICE,
        CURRENCY,
        engagementExtra,
        buildReturningVisitorUserData(window.__clientIp)
      );
    }

    if (scrollPercent >= 90 && !window.hasScrolled90) {
      window.hasScrolled90 = true;
      trackCustomEvent(
        'scroll_90',
        BOOK_PRICE,
        CURRENCY,
        engagementExtra,
        buildReturningVisitorUserData(window.__clientIp)
      );
    }
  };

  window.addEventListener('scroll', handleScroll, { passive: true });
}
