// src/lib/fbcapi.ts — Client-side Meta Pixel + Pre-hashed Server-Side CAPI helper

export const getCookie = (name: string): string | undefined => {
  if (typeof document === 'undefined') return undefined;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift();
  return undefined;
};

/**
 * Allows live Meta Test Events verification without redeploying:
 * Visit your site with `?fb_test_code=TEST12345` (code from Meta Events Manager -> Test Events).
 * Saved in sessionStorage for the current tab only so `/thank-you` inherits it too.
 */
export const getActiveTestEventCode = (): string | undefined => {
  if (typeof window === 'undefined') return undefined;
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('fb_test_code')?.trim();
    if (fromUrl) {
      sessionStorage.setItem('fb_test_event_code', fromUrl);
      return fromUrl;
    }
    return sessionStorage.getItem('fb_test_event_code') || undefined;
  } catch {
    return undefined;
  }
};

export const generateEventId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => {
    const n = Number(c);
    return (n ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (n / 4)))).toString(16);
  });
};

// ─── SHA-256 using Web Crypto API (browser-native, no dependencies) ─────────
export const sha256 = async (value: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(value.trim().toLowerCase());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
};

// ─── Normalize phone to international BD format before hashing ──────────────
export const normalizePhone = (ph: string): string => {
  let phone = ph.trim().replace(/\s+/g, '').replace(/-/g, '');
  if (phone.startsWith('01') && phone.length === 11) phone = '880' + phone;
  else if (phone.startsWith('+')) phone = phone.replace('+', '');
  return phone;
};

export interface UserDataInput {
  ph?: string;
  fn?: string;
  ln?: string;
  em?: string;
  ge?: string;
  ct?: string;
  st?: string;
  zp?: string;
  country?: string;
  external_id?: string;
  fbc?: string;
  fbp?: string;
  client_ip_address?: string;
  client_user_agent?: string;
}

const hashUserData = async (userData: UserDataInput): Promise<Record<string, string>> => {
  const hashed: Record<string, string> = {};

  if (userData.ph) hashed.ph = await sha256(normalizePhone(userData.ph));
  if (userData.fn) hashed.fn = await sha256(userData.fn);
  if (userData.ln) hashed.ln = await sha256(userData.ln);
  if (userData.em) hashed.em = await sha256(userData.em);
  if (userData.ge) hashed.ge = await sha256(userData.ge);
  if (userData.ct) hashed.ct = await sha256(userData.ct);
  if (userData.st) hashed.st = await sha256(userData.st);
  if (userData.zp) hashed.zp = await sha256(userData.zp.replace(/\s/g, '').toLowerCase());
  hashed.country = await sha256(userData.country || 'bd');
  if (userData.external_id) hashed.external_id = await sha256(userData.external_id);

  // Never hash these fields per Meta CAPI spec
  if (userData.fbc) hashed.fbc = userData.fbc;
  if (userData.fbp) hashed.fbp = userData.fbp;
  if (userData.client_ip_address && userData.client_ip_address !== '0.0.0.0') {
    hashed.client_ip_address = userData.client_ip_address;
  }
  if (userData.client_user_agent) hashed.client_user_agent = userData.client_user_agent;

  return hashed;
};

// ─── Fire browser pixel event ──────────────────────────────────────────────
export const firePixelEvent = (
  eventName: string,
  data: Record<string, unknown>,
  eventId: string
) => {
  if (typeof window !== 'undefined') {
    const fbq = (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq;
    if (typeof fbq === 'function') {
      const standardEvents = [
        'PageView',
        'ViewContent',
        'AddToCart',
        'InitiateCheckout',
        'Purchase',
        'Lead',
        'CompleteRegistration',
      ];
      if (standardEvents.includes(eventName)) {
        fbq('track', eventName, data, { eventID: eventId });
      } else {
        fbq('trackCustom', eventName, data, { eventID: eventId });
      }
    } else {
      console.warn('fbq not found on window, event not fired natively:', eventName);
    }
  }
};

// ─── Send server-side CAPI event ───────────────────────────────────────────
export const sendServerEvent = async (
  eventName: string,
  customData: Record<string, unknown>,
  userData: UserDataInput,
  eventId: string
) => {
  try {
    const fbcFromCookie = getCookie('_fbc');
    const fbcConstructed =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('_fbc_constructed') ?? undefined
        : undefined;
    const fbc = fbcFromCookie || userData.fbc || fbcConstructed;

    // Always prefer the real Meta `_fbp` cookie when present so Browser & Server match 100%
    const fbpFromCookie = getCookie('_fbp');
    if (fbpFromCookie && typeof localStorage !== 'undefined') {
      localStorage.setItem('_fbp_backup', fbpFromCookie);
    }
    const fbpBackup =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('_fbp_backup') ?? undefined
        : undefined;
    const fbp = fbpFromCookie || userData.fbp || fbpBackup;

    const deviceId =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('device_id') ?? undefined
        : undefined;

    const rawUserData: UserDataInput = {
      ...userData,
      fbc,
      fbp,
      external_id: userData.external_id || deviceId,
      client_user_agent:
        userData.client_user_agent ||
        (typeof navigator !== 'undefined' ? navigator.userAgent : undefined),
    };

    const hashedUserData = await hashUserData(rawUserData);
    const testEventCode = getActiveTestEventCode();

    const payload = {
      eventName,
      eventSourceUrl: typeof window !== 'undefined' ? window.location.href : '',
      userData: hashedUserData,
      customData,
      eventId,
      _prehashed: true,
      ...(testEventCode ? { testEventCode } : {}),
    };

    await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch (e) {
    console.error('Failed to send server event', e);
  }
};
