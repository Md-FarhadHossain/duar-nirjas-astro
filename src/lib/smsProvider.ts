import { getEnv } from './env';
import { BOOK_INFO } from './offerConfig';

const BASE_URL = 'https://msg.mram.com.bd/smsapi';

/**
 * Extracts a valid 11-digit Bangladeshi mobile number (`01[3-9]XXXXXXXX`).
 */
export function normalizePhoneNumber(input: string | null | undefined): string | null {
  if (!input) return null;
  const digitsOnly = input.toString().replace(/\D/g, '');
  const match = digitsOnly.match(/(01[3-9]\d{8})/);
  return match ? match[0] : null;
}

export async function sendConfirmationSMS(
  phoneNumber: string,
  _customerName: string,
  orderId: string
): Promise<string | null> {
  const apiKey = getEnv('SMS_API_KEY');
  const senderId = getEnv('SMS_SENDER_ID') || '8809601017175';

  if (!apiKey) {
    console.warn(`[SMS] Skipping confirmation SMS for ${orderId}: SMS_API_KEY not set.`);
    return null;
  }

  const validNumber = normalizePhoneNumber(phoneNumber);
  if (!validNumber) {
    console.warn(`[SMS] Skipping SMS for Order ${orderId}: Invalid phone (${phoneNumber})`);
    return null;
  }

  const rawMessage = `ধন্যবাদ! ${BOOK_INFO.storefrontBn} থেকে "${BOOK_INFO.title}" বইটির আপনার অর্ডার (${orderId}) গৃহীত হয়েছে। প্রয়োজনে: ${BOOK_INFO.helplineDisplay}`;

  const url = new URL(BASE_URL);
  url.searchParams.append('api_key', apiKey);
  url.searchParams.append('type', 'text');
  url.searchParams.append('contacts', validNumber);
  url.searchParams.append('senderid', senderId);
  url.searchParams.append('msg', rawMessage);

  try {
    const response = await fetch(url.toString(), { method: 'POST' });
    const result = await response.text();
    console.log(`[SMS] Sent for Order ${orderId}. Result: ${result}`);
    return result;
  } catch (error) {
    console.error(`[SMS] Failed for Order ${orderId}:`, error);
    return null;
  }
}
