export const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
  return null;
};

export const getFbp = () => getCookie('_fbp');
export const getFbc = () => getCookie('_fbc');

export const setFbcCookie = (fbclid: string): string | null => {
  if (typeof window === 'undefined' || !fbclid) return null;

  const existingFbc = getCookie('_fbc');
  if (existingFbc) return existingFbc;

  const timestamp = Date.now();
  const fbcValue = `fb.1.${timestamp}.${fbclid}`;

  const date = new Date();
  date.setTime(date.getTime() + 90 * 24 * 60 * 60 * 1000);
  const expires = `expires=${date.toUTCString()}`;

  document.cookie = `_fbc=${fbcValue};${expires};path=/;SameSite=Lax`;
  try {
    localStorage.setItem('_fbc_constructed', fbcValue);
  } catch {}
  return fbcValue;
};
