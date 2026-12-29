import React, { useEffect, useState } from 'react';
import { getCookie, normalizePhone, type UserDataInput } from '@/lib/fbcapi';
import { trackPurchase, trackCustomEvent } from '@/lib/fbEvents';

const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/facebook.uddokta';

export default function ThankYouView() {
  const [orderSummary, setOrderSummary] = useState<{
    total: string | null;
    shipping: string | null;
    bookSubtotal: string | null;
    quantity: number;
  }>({
    total: null,
    shipping: null,
    bookSubtotal: null,
    quantity: 1,
  });

  // Confetti bursts from both sides (carbon copy)
  useEffect(() => {
    const fire = async () => {
      const mod = await import('canvas-confetti');
      const confetti = mod.default;

      const colors = [
        '#ff4d6d', '#ff6b35', '#ffd166', '#06d6a0',
        '#a855f7', '#f72585', '#4cc9f0', '#f9c74f', '#90be6d',
      ];

      const shared = {
        particleCount: 80,
        spread: 70,
        colors,
        ticks: 200,
        gravity: 1.1,
        scalar: 1.1,
        shapes: ['square', 'circle'] as ('square' | 'circle')[],
      };

      confetti({ ...shared, origin: { x: 0, y: 0.6 }, angle: 60 });
      confetti({ ...shared, origin: { x: 1, y: 0.6 }, angle: 120 });

      setTimeout(() => {
        confetti({ ...shared, particleCount: 60, origin: { x: 0, y: 0.5 }, angle: 55 });
        confetti({ ...shared, particleCount: 60, origin: { x: 1, y: 0.5 }, angle: 125 });
      }, 400);

      setTimeout(() => {
        confetti({ ...shared, particleCount: 40, origin: { x: 0, y: 0.65 }, angle: 65 });
        confetti({ ...shared, particleCount: 40, origin: { x: 1, y: 0.65 }, angle: 115 });
      }, 800);
    };

    fire();
  }, []);

  // Parse URL params + fire Purchase + post-purchase LTV/tier custom events (with reload dedup)
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);

    const orderId = searchParams.get('orderId');
    const total = searchParams.get('total');
    const shippingCost = searchParams.get('shippingCost');
    const currency = searchParams.get('currency') || 'BDT';
    const productId = searchParams.get('productId') || '973';
    const productName = searchParams.get('productName') || 'Profit First for F-Commerce';
    const categoryName = searchParams.get('categoryName') || 'Books';
    const price = searchParams.get('price');
    const quantity = parseInt(searchParams.get('quantity') || '1', 10) || 1;

    setOrderSummary({
      total,
      shipping: shippingCost,
      bookSubtotal: price ? (parseFloat(price) * quantity).toString() : null,
      quantity,
    });

    if (!orderId) {
      console.log('No order ID found. Skipping purchase tracking.');
      return;
    }

    const trackedOrders: string[] = JSON.parse(localStorage.getItem('tracked_orders') || '[]');
    if (trackedOrders.includes(orderId)) {
      console.log('Purchase already tracked for order ID:', orderId);
      return;
    }

    trackedOrders.push(orderId);
    localStorage.setItem('tracked_orders', JSON.stringify(trackedOrders));

    const totalValue = parseFloat(total || '0');
    const shippingValue = parseFloat(shippingCost || '0');

    const userData: UserDataInput = { country: 'bd' };
    try {
      const savedPhone = localStorage.getItem('billing_phone');
      const savedName = localStorage.getItem('billing_name');

      if (savedPhone) userData.ph = normalizePhone(savedPhone);
      if (savedName) {
        const nameParts = savedName.trim().split(' ');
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

      // Match Layout.astro's Pixel external_id (device_id) so Browser + Server Purchase deduplicate cleanly
      userData.external_id = localStorage.getItem('device_id') || orderId;
      userData.fbc = getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined;
      userData.fbp = getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined;
      userData.client_user_agent = navigator.userAgent;
    } catch {}

    let purchaseCount = parseInt(localStorage.getItem('purchase_count') || '0', 10);
    const isNewCustomer = purchaseCount === 0;
    const predictedLtv = isNewCustomer ? totalValue * 1.5 : totalValue * 2.5;
    const serverPurchaseAlreadySent = searchParams.get('sp') === '1';

    trackPurchase(
      [productId],
      productName,
      totalValue,
      currency,
      quantity,
      orderId,
      {
        average_order: totalValue,
        category_name: categoryName,
        coupon_used: 'No',
        predicted_ltv: predictedLtv,
        new_customer: isNewCustomer,
        shipping: shippingValue,
        shipping_cost: shippingValue,
        delivery_category: 'home_delivery',
        tax: 0,
        total: totalValue,
        transactions_count: 1,
      },
      userData,
      { skipServer: serverPurchaseAlreadySent }
    );

    purchaseCount += 1;
    localStorage.setItem('purchase_count', purchaseCount.toString());

    if (purchaseCount === 1) {
      trackCustomEvent('FirstTimeBuyer', totalValue, currency, {}, userData);
    } else {
      trackCustomEvent('ReturningCustomer', totalValue, currency, {}, userData);
      if (purchaseCount >= 3) trackCustomEvent('FrequentShopper', totalValue, currency, {}, userData);
      if (purchaseCount >= 5) trackCustomEvent('VIPClient', totalValue, currency, {}, userData);
    }

    if (totalValue >= 900) {
      trackCustomEvent('BigWhale', totalValue, currency, {}, userData);
    }
  }, []);

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-lg w-full">
        {/* Success Icon */}
        <div className="mb-6 relative">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-20 w-20 bg-green-100 rounded-full animate-ping opacity-20"></div>
          </div>
          <svg
            className="mx-auto h-16 w-16 text-green-500 relative z-10"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>

        <h1 className="text-3xl font-bold text-gray-800 mb-2 text-center">
          অর্ডার সফল হয়েছে! 🎉
        </h1>

        <p className="text-lg text-gray-600 mb-6 text-center">
          খুব শীঘ্রই আপনাকে কল করে অর্ডারটি কনফার্ম করা হবে
        </p>

        {/* Order Details */}
        <div className="space-y-3 mb-2">
          {orderSummary.total && (
            <div className="bg-linear-to-r from-green-50 to-emerald-50 rounded-xl p-4 border border-green-200 space-y-2">
              {orderSummary.bookSubtotal && orderSummary.shipping && (
                <>
                  <div className="flex justify-between items-center text-sm text-gray-600">
                    <span>
                      বই মূল্য{orderSummary.quantity > 1 ? ` (${orderSummary.quantity}টি)` : ''}:
                    </span>
                    <span className="font-medium text-gray-800">৳{orderSummary.bookSubtotal}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm text-gray-600 pb-2 border-b border-green-200/80">
                    <span>ডেলিভারি চার্জ:</span>
                    <span className="font-medium text-gray-800">৳{orderSummary.shipping}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between items-center">
                <p className="text-gray-700 font-semibold">মোট মূল্য</p>
                <p className="text-2xl font-bold text-green-600">৳{orderSummary.total}</p>
              </div>
            </div>
          )}
        </div>

        {/* Delivery Info */}
        <div className="bg-blue-50 rounded-xl p-4 mb-2 border border-blue-100">
          <p className="text-gray-700 font-medium mb-3 text-center">
            আমরা শীঘ্রই আপনার সাথে যোগাযোগ করব।
          </p>
          <div className="flex items-center justify-center gap-6 text-sm text-gray-600">
            <div className="flex items-center gap-2">
              <span className="text-green-500">✅</span>
              <span>ক্যাশ অন ডেলিভারি</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-green-500">✅</span>
              <span>২-৩ কর্মদিবসে ডেলিভারি</span>
            </div>
          </div>
        </div>

        {/* Facebook Community Section */}
        <div className="bg-linear-to-r from-blue-600 to-blue-700 rounded-xl p-6 mb-2 text-white relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center justify-center mb-3">
              <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </div>

            <h3 className="text-xl font-bold text-center mb-2">আমাদের কমিউনিটিতে যোগ দিন! 🌟</h3>
            <p className="text-blue-100 text-center mb-4">
              বিশেষ অফার, টিপস এবং আপডেট পেতে আমাদের Facebook কমিউনিটির সদস্য হন
            </p>

            <a
              href={FACEBOOK_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full bg-white text-blue-600 font-bold py-3 px-6 rounded-lg hover:bg-blue-50 transition-all duration-300 text-center shadow-lg hover:shadow-xl"
            >
              <span className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                কমিউনিটিতে যুক্ত হন
              </span>
            </a>
          </div>
        </div>

        <a
          href="/"
          className="block w-full bg-gray-800 text-white font-medium py-3 px-6 rounded-lg hover:bg-gray-900 transition-colors text-center"
        >
          হোম পেজে ফিরে যান
        </a>
      </div>
    </div>
  );
}
