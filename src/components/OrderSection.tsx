import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { XCircle, MessageCircle, Facebook } from 'lucide-react';
import { getActiveTestEventCode, getCookie, normalizePhone, type UserDataInput } from '@/lib/fbcapi';
import { trackAddToCart, trackInitiateCheckout } from '@/lib/fbEvents';
import { fetchClientIpOnce, getOrCreateDeviceId } from '@/scripts/pageTracker';
import {
  BOOK_PRICE,
  CURRENCY,
  DEFAULT_SHIPPING_METHOD_BN,
  DELIVERY_CHARGE,
  POST_ID,
  POST_TYPE,
  PRODUCT_CATEGORY,
  PRODUCT_ID,
  PRODUCT_NAME,
  TOTAL_SINGLE_BOOK,
} from '@/lib/pricing';

const PRODUCT_PRICE = BOOK_PRICE;

export default function OrderSection() {
  const [shipping, setShipping] = useState('nationwide');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutStarted, setCheckoutStarted] = useState(false);

  const [formData, setFormData] = useState({ name: '', number: '', address: '' });

  const [clientInfo, setClientInfo] = useState<{ ip: string | null; userAgent: string | null }>({
    ip: null,
    userAgent: null,
  });
  const [marketingData, setMarketingData] = useState({
    utm_source: 'direct',
    utm_medium: 'none',
    utm_campaign: 'none',
    referrer: 'direct',
    landing_page: '',
  });
  const [behaviorData, setBehaviorData] = useState({
    visit_count: 1,
    device_id: '',
    first_visit_date: '',
  });

  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const hasAddedToCart = useRef(false);

  // Sync live form inputs to window so Layout's scroll/25s tracker picks them up for EMQ
  useEffect(() => {
    window.__liveFormData = formData;
  }, [formData]);

  // Helper for current Advanced Matching parameters (1:1 parity with hero/page.jsx)
  const getAdvancedMatchingData = (): UserDataInput => {
    const ud: UserDataInput = { country: 'bd' };

    try {
      const savedDistrict = localStorage.getItem('billing_district');
      const savedThana = localStorage.getItem('billing_thana');
      const savedZip = localStorage.getItem('billing_zip');
      const savedGender = localStorage.getItem('billing_gender');

      if (savedDistrict) ud.st = savedDistrict.toLowerCase();
      if (savedThana) ud.ct = savedThana.toLowerCase();
      if (savedZip) ud.zp = savedZip;
      if (savedGender === 'm' || savedGender === 'f') ud.ge = savedGender;

      const rawPhone = formData.number || localStorage.getItem('billing_phone');
      if (rawPhone) ud.ph = normalizePhone(rawPhone);

      const n = formData.name || localStorage.getItem('billing_name');
      if (n) {
        const np = n.trim().split(' ');
        if (np.length > 0) ud.fn = np[0].toLowerCase();
        if (np.length > 1) ud.ln = np.slice(1).join(' ').toLowerCase();
      }

      if (clientInfo.ip) ud.client_ip_address = clientInfo.ip;
      if (typeof navigator !== 'undefined') ud.client_user_agent = navigator.userAgent;

      const deviceId = behaviorData.device_id || localStorage.getItem('device_id');
      if (deviceId) ud.external_id = deviceId;

      ud.fbc = getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined;
      ud.fbp = getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined;
    } catch {}

    return ud;
  };

  // 1. Hydrate clientInfo, marketingData, behaviorData (reuses IP already fetched by Layout.astro)
  useEffect(() => {
    let active = true;
    const init = async () => {
      const ip = await fetchClientIpOnce();
      if (!active) return;

      const deviceId = getOrCreateDeviceId();
      const ua = navigator.userAgent;
      setClientInfo({ ip, userAgent: ua });

      const params = new URLSearchParams(window.location.search);
      setMarketingData({
        utm_source: params.get('utm_source') || 'direct',
        utm_medium: params.get('utm_medium') || 'none',
        utm_campaign: params.get('utm_campaign') || 'none',
        referrer: document.referrer || 'direct',
        landing_page: window.location.href,
      });

      let visits = 1;
      let firstVisit = new Date().toISOString();
      try {
        visits = parseInt(localStorage.getItem('visit_count') || '1', 10);
        firstVisit = localStorage.getItem('first_visit_date') || firstVisit;
      } catch {}

      setBehaviorData({
        visit_count: visits,
        device_id: deviceId,
        first_visit_date: firstVisit,
      });
    };

    init();
    return () => {
      active = false;
    };
  }, []);

  // 2. Abandoned Cart 1-second debounced auto-save to Turso `partial_orders`
  useEffect(() => {
    if (
      (!formData.name && !formData.number && !formData.address) ||
      !behaviorData.device_id ||
      !clientInfo.ip
    ) {
      return;
    }

    const autoSaveTimer = setTimeout(async () => {
      const partialData = {
        deviceId: behaviorData.device_id,
        name: formData.name,
        number: formData.number,
        address: formData.address,
        shipping: DEFAULT_SHIPPING_METHOD_BN,
        shippingCost: DELIVERY_CHARGE,
        totalValue: TOTAL_SINGLE_BOOK,
        items: [
          {
            item_id: PRODUCT_ID,
            item_name: PRODUCT_NAME,
            price: PRODUCT_PRICE,
            item_category: PRODUCT_CATEGORY,
            quantity: 1,
          },
        ],
        currency: CURRENCY,
        postId: POST_ID.toString(),
        postType: POST_TYPE,
        clientInfo: {
          ip: clientInfo.ip,
          userAgent: clientInfo.userAgent,
          deviceId: behaviorData.device_id,
          fbp: getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined,
          fbc: getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined,
        },
        marketing: marketingData,
        localTime: new Date().toLocaleString(),
      };

      try {
        await fetch('/api/save-partial-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(partialData),
        });
      } catch (error) {
        console.error('Partial Save Error:', error);
      }
    }, 1000);

    return () => clearTimeout(autoSaveTimer);
  }, [formData, shipping, behaviorData.device_id, clientInfo, marketingData]);

  // 3. AddToCart tracking when #order section reaches 50% visibility
  useEffect(() => {
    if (!sectionRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasAddedToCart.current) {
            trackAddToCart(
              [PRODUCT_ID],
              PRODUCT_NAME,
              PRODUCT_PRICE,
              CURRENCY,
              {
                category_name: PRODUCT_CATEGORY,
                tags: ['f-commerce', 'book'],
              },
              getAdvancedMatchingData()
            );
            hasAddedToCart.current = true;

            const currentDeviceId =
              behaviorData.device_id || localStorage.getItem('device_id');
            if (currentDeviceId) {
              fetch('/api/track-session', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deviceId: currentDeviceId, action: 'add_to_cart' }),
              }).catch((e) => console.error('Session Update Error', e));
            }
          }
        });
      },
      { threshold: 0.5 }
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [clientInfo]);

  // 4. InitiateCheckout on first input focus
  const handleBeginCheckout = () => {
    if (!checkoutStarted) {
      trackInitiateCheckout(
        [PRODUCT_ID],
        PRODUCT_NAME,
        PRODUCT_PRICE,
        CURRENCY,
        1,
        {
          category_name: PRODUCT_CATEGORY,
          tags: ['f-commerce', 'book'],
          subtotal: PRODUCT_PRICE,
        },
        getAdvancedMatchingData()
      );

      const currentDeviceId = behaviorData.device_id || localStorage.getItem('device_id');
      if (currentDeviceId) {
        fetch('/api/track-session', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: currentDeviceId, action: 'initiate_checkout' }),
        }).catch((e) => console.error('Session Update Error', e));
      }

      setCheckoutStarted(true);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'name') setFormData((prev) => ({ ...prev, name: value }));
    if (name === 'billing_phone') {
      const sanitizedValue = value.replace(/[^0-9+]/g, '');
      setFormData((prev) => ({ ...prev, number: sanitizedValue }));
    }
    if (name === 'billing_address_1') setFormData((prev) => ({ ...prev, address: value }));
  };

  const handleOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    let duplicateHit = false;

    try {
      const name = formData.name;
      const number = formData.number.trim();
      const address = formData.address;
      const shippingCost = DELIVERY_CHARGE;
      const totalValue = TOTAL_SINGLE_BOOK;
      const currentDeviceId =
        behaviorData.device_id || localStorage.getItem('device_id') || 'unknown';

      const currentFbp = getCookie('_fbp') || localStorage.getItem('_fbp_backup') || undefined;
      const currentFbc = getCookie('_fbc') || localStorage.getItem('_fbc_constructed') || undefined;
      const priorPurchases = parseInt(localStorage.getItem('purchase_count') || '0', 10) || 0;
      const testEventCode = getActiveTestEventCode();

      const orderData = {
        name,
        number,
        address,
        shipping: DEFAULT_SHIPPING_METHOD_BN,
        shippingCost,
        totalValue,
        status: 'Processing',
        phoneCallStatus: 'Pending',
        items: [
          {
            item_id: PRODUCT_ID,
            item_name: PRODUCT_NAME,
            price: PRODUCT_PRICE,
            item_category: PRODUCT_CATEGORY,
            quantity: 1,
          },
        ],
        currency: CURRENCY,
        postId: POST_ID.toString(),
        postType: POST_TYPE,
        eventSourceUrl: window.location.href,
        purchaseCount: priorPurchases,
        ...(testEventCode ? { testEventCode } : {}),
        clientInfo: {
          ip: clientInfo.ip,
          userAgent: clientInfo.userAgent || navigator.userAgent,
          deviceId: currentDeviceId,
          visitCount: behaviorData.visit_count,
          firstVisit: behaviorData.first_visit_date,
          fbp: currentFbp,
          fbc: currentFbc,
        },
        marketing: marketingData,
      };

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData),
      });

      const result = (await response.json()) as {
        success?: boolean;
        reason?: string;
        message?: string;
        orderId?: string;
        gender?: string;
        district?: string;
        thana?: string;
        zip?: string;
        bookPrice?: number;
        shippingCost?: number;
        totalValue?: number;
        quantity?: number;
        serverPurchaseSent?: boolean;
      };

      if (response.status === 409 || result.reason === 'active_order_exists') {
        duplicateHit = true;
        setShowDuplicateModal(true);
        setIsSubmitting(false);
        return;
      }

      if (!response.ok || !result.success || !result.orderId) {
        throw new Error(result.message || 'Order creation failed');
      }

      // Save billing details for Advanced Matching on Thank You page & returning visits
      try {
        localStorage.setItem('billing_name', name);
        localStorage.setItem('billing_phone', number);
        if (result.gender) {
          localStorage.setItem('billing_gender', result.gender);
        }
        if (result.district) {
          localStorage.setItem('billing_district', result.district);
          if (result.thana) localStorage.setItem('billing_thana', result.thana);
          if (result.zip) localStorage.setItem('billing_zip', result.zip);
        }
      } catch {}

      const finalTotal = result.totalValue ?? totalValue;
      const finalShippingCost = result.shippingCost ?? shippingCost;
      const finalBookPrice = result.bookPrice ?? PRODUCT_PRICE;
      const finalQuantity = result.quantity ?? 1;

      const params = new URLSearchParams({
        orderId: result.orderId.toString(),
        total: finalTotal.toString(),
        shippingCost: finalShippingCost.toString(),
        currency: CURRENCY,
        productId: PRODUCT_ID,
        productName: PRODUCT_NAME,
        categoryName: PRODUCT_CATEGORY,
        price: finalBookPrice.toString(),
        quantity: finalQuantity.toString(),
        ...(result.serverPurchaseSent ? { sp: '1' } : {}),
      });

      window.location.href = `/thank-you?${params.toString()}`;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Something went wrong';
      console.error('❌ Error placing order:', error);
      alert('Order Failed: ' + msg);
      setIsSubmitting(false);
    } finally {
      if (duplicateHit) setIsSubmitting(false);
    }
  };

  const calculatedTotal = TOTAL_SINGLE_BOOK;

  return (
    <>
      <section
        id="order"
        ref={sectionRef}
        className="bg-gray-100 px-2 shadow-2xl border relative"
      >
        {showDuplicateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 text-center relative animate-in fade-in zoom-in duration-300">
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                className="absolute right-4 top-4 text-gray-500 hover:text-red-500"
              >
                <XCircle size={28} />
              </button>
              <div className="flex justify-center mb-4">
                <div className="h-16 w-16 bg-yellow-100 rounded-full flex items-center justify-center text-yellow-600">
                  <MessageCircle size={32} />
                </div>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                আপনার একটি অর্ডার ইতিমধ্যে প্রসেসিং এ আছে!
              </h2>
              <p className="text-gray-600 mb-6">
                আপনি যদি ভুলে ভুল তথ্য দিয়ে থাকেন বা তথ্য পরিবর্তন করতে চান, দয়া করে নতুন অর্ডার না করে আমাদের সাথে সরাসরি যোগাযোগ করুন।
              </p>
              <div className="space-y-3">
                <a
                  href="https://wa.me/8801931692180"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3 bg-green-500 hover:bg-green-600 text-white rounded-lg font-semibold transition-all"
                >
                  <MessageCircle size={20} />
                  WhatsApp এ মেসেজ দিন
                </a>
                <a
                  href="https://www.facebook.com/fb.uddokta"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-all"
                >
                  <Facebook size={20} />
                  Facebook এ মেসেজ দিন
                </a>
              </div>
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                className="mt-4 text-sm text-gray-400 hover:text-gray-600 underline"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        )}

        <div className="bg-white px-2 py-8">
          <h1 className="text-4xl text-center mb-8 font-bold">
            বইটি অর্ডার করতে নিচের ফর্মটি পূরণ করুন
          </h1>
          <form onSubmit={handleOrder} className="grid gap-4 max-w-2xl mx-auto">
            <div className="flex flex-col sm:flex-row gap-4">
              <Input
                className="py-6"
                placeholder="Name (আপনার নাম)"
                name="name"
                required
                type="text"
                value={formData.name}
                onChange={handleInputChange}
                onFocus={handleBeginCheckout}
                disabled={isSubmitting}
                autoComplete="name"
              />
              <Input
                placeholder="Number (মোবাইল নম্বর)"
                name="billing_phone"
                required
                type="tel"
                pattern="[0-9+]+"
                title="Please enter a valid phone number (only numbers and + sign allowed)"
                minLength={11}
                maxLength={16}
                className="py-6"
                value={formData.number}
                onChange={handleInputChange}
                onFocus={handleBeginCheckout}
                disabled={isSubmitting}
                autoComplete="tel"
              />
            </div>
            <Input
              className="py-6"
              placeholder="Address (সম্পূর্ণ ঠিকানা)"
              name="billing_address_1"
              required
              type="text"
              value={formData.address}
              onChange={handleInputChange}
              onFocus={handleBeginCheckout}
              disabled={isSubmitting}
              autoComplete="street-address"
              id="billing_address_1"
            />

            <div className="w-full">
              <h2 className="text-2xl font-semibold mb-4">Delivery (ডেলিভারি চার্জ)</h2>
              <RadioGroup
                value={shipping}
                onValueChange={setShipping}
                className="gap-3"
                disabled={isSubmitting}
              >
                <Label
                  htmlFor="nationwide-delivery"
                  className={`flex items-center justify-between p-4 border rounded-lg cursor-pointer text-xl transition-all bg-green-50 border-green-500 shadow-sm ring-1 ring-green-500 ${
                    isSubmitting ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <RadioGroupItem
                      value="nationwide"
                      id="nationwide-delivery"
                      disabled={isSubmitting}
                      className="h-6 w-6 border-2 data-[state=checked]:border-green-600 data-[state=checked]:text-green-600"
                    />
                    <span className="text-2xl font-medium">{DEFAULT_SHIPPING_METHOD_BN}:</span>
                  </div>
                  <span className="font-bold text-gray-700">৳{DELIVERY_CHARGE}</span>
                </Label>
              </RadioGroup>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg border">
              <div className="flex justify-between items-center mb-2">
                <span className="text-lg">বই মূল্য:</span>
                <span className="text-lg font-medium">৳{PRODUCT_PRICE}</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-lg">ডেলিভারি চার্জ:</span>
                <span className="text-lg font-medium">৳{DELIVERY_CHARGE}</span>
              </div>
              <div className="border-t pt-2 mt-2">
                <div className="flex justify-between items-center">
                  <span className="text-xl font-bold">মোট:</span>
                  <span className="text-xl font-bold text-green-600">৳{calculatedTotal}</span>
                </div>
              </div>
            </div>

            <Button
              className="w-full py-6 text-2xl font-bold cursor-pointer"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'অর্ডার প্রসেসিং...' : `অর্ডার করুন ৳${calculatedTotal}`}
            </Button>
          </form>

          <div className="text-center mt-6 text-gray-600">
            <p>✅ ক্যাশ অন ডেলিভারি সুবিধা</p>
            <p>✅ সারাদেশে হোম ডেলিভারি</p>
          </div>
        </div>
      </section>

      {/* Contact Section at the very bottom (carbon copy) */}
      <section className="bg-slate-50 py-10 md:py-16 border-t border-slate-200 mt-10">
        <div className="container mx-auto px-4 text-center">
          <h3 className="text-xl md:text-2xl font-bold text-slate-800 mb-2">
            বইটি সম্পর্কে যেকোনো প্রয়োজনে যোগাযোগ করুন
          </h3>
          <p className="text-slate-500 mb-8">আমাদের সাপোর্ট টিম আপনাকে সাহায্য করার জন্য প্রস্তুত</p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-lg mx-auto">
            <a
              href="tel:01410860683"
              className="flex items-center justify-center gap-2 w-full sm:w-auto bg-white border-2 border-[#ff6b00] text-[#ff6b00] hover:bg-[#ff6b00] hover:text-white py-3.5 px-6 rounded-xl text-lg font-bold shadow-sm hover:shadow-md transition-all duration-300 group"
            >
              <i className="fas fa-phone-alt group-hover:animate-bounce"></i>
              01410860683
            </a>

            <a
              href="https://wa.me/8801725755220"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full sm:w-auto bg-[#25D366] text-white hover:bg-[#1ebe57] py-3.5 px-6 rounded-xl text-lg font-bold shadow-md hover:shadow-lg transition-all duration-300"
            >
              <i className="fab fa-whatsapp text-xl"></i>
              WhatsApp
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
