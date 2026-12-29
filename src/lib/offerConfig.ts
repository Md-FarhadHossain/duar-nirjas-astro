/**
 * ============================================================================
 * SINGLE SOURCE OF TRUTH — KITAFA / “দু’আর নির্যাস”
 * ============================================================================
 * Shared by Astro frontend AND Cloudflare Worker APIs (`/api/orders`,
 * `/api/save-partial-order`, `/api/track`) — zero duplicated pricing logic.
 */

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBdt(amount: number): string {
  return `৳${toBengaliDigits(Math.round(amount))}`;
}

export const BOOK_INFO = {
  productId: 'duar-nirjash-01',
  postId: 'duar-nirjash',
  postType: 'product',
  category: 'Islamic Books',
  tags: ['kitafa', 'islamic-book', 'dua', 'duar-nirjash'],
  title: 'দু’আর নির্যাস',
  subtitle: '২৪ ঘণ্টার দু’আ ও যিকির',
  fullTitle: 'দু’আর নির্যাস — ২৪ ঘণ্টার দু’আ ও যিকির',
  publisher: 'ওরানোট প্রকাশনী',
  publisherAddress: '৩৮/৪, বাংলাবাজার, ঢাকা-১১০০',
  translatorEditor: 'মোহাম্মদ ফরহাদ',
  originalAttribution: 'ইমাম আন-নববী (রহ.)',
  pageCount: '২০৮ পৃষ্ঠা',
  storefrontBn: 'কিতাফা',
  storefrontEn: 'Kitafa',
  website: 'https://www.kitafa.com',
  websiteDisplay: 'www.kitafa.com',
  helplineDisplay: '01629-786168',
  helplineTel: '01629786168',
  helplineWhatsapp: '8801629786168',
  communityUrl: 'https://facebook.com/groups/kitafa',
  returnPolicyUrl: null as string | null,
} as const;

// Drop real cover & inside images in `landing/public/images/` and update paths here.
export const BOOK_IMAGES = {
  heroCover: {
    src: null as string | null,
    alt: 'দু’আর নির্যাস — ২৪ ঘণ্টার দু’আ ও যিকির মূল প্রচ্ছদ',
    aspect: 'aspect-[4/5]',
    placeholderLabel: 'বইয়ের মূল প্রচ্ছদ / হিরো ফটো (৪:৫)',
  },
  lookInsidePronunciation: {
    src: null as string | null,
    alt: 'উচ্চারণ নির্দেশিকা ও সূচিপত্রের পৃষ্ঠা',
    aspect: 'aspect-[4/3]',
    caption: 'আরবি উচ্চারণ নির্দেশিকা ও সূচিপত্র',
    placeholderLabel: 'উচ্চারণ নির্দেশিকা ও সূচিপত্র (৪:৩)',
  },
  lookInsideDuaPage: {
    src: null as string | null,
    alt: 'আরবি, বাংলা উচ্চারণ, অর্থ ও রেফারেন্সসহ দু’আর পৃষ্ঠা',
    aspect: 'aspect-[4/3]',
    caption: 'আরবি + বাংলা উচ্চারণ + অর্থ ও ফজিলত',
    placeholderLabel: 'ভেতরের দু’আর পৃষ্ঠা (৪:৩)',
  },
  lookInsideAdhkar: {
    src: null as string | null,
    alt: 'সকাল ও সন্ধ্যার যিকিরের ইনফোগ্রাফিক পৃষ্ঠা',
    aspect: 'aspect-[4/3]',
    caption: 'সকাল-সন্ধ্যার যিকির ও সুরক্ষা চার্ট',
    placeholderLabel: 'সকাল-সন্ধ্যার যিকির চার্ট (৪:৩)',
  },
  packagePhoto: {
    src: null as string | null,
    alt: 'দু’আর নির্যাস বই ও গিফট প্যাকেজ ফটো',
    aspect: 'aspect-[16/9]',
    caption: 'বই, বুকমার্ক ও দু’আ স্টিকার প্যাকেজ',
    placeholderLabel: 'বই ও গিফট প্যাকেজের বাস্তব ছবি (১৬:৯)',
  },
} as const;

export interface BookSpecRow {
  label: string;
  value: string;
}

export const BOOK_SPECS: BookSpecRow[] = [
  { label: 'বইয়ের নাম', value: 'দু’আর নির্যাস (২৪ ঘণ্টার দু’আ ও যিকির)' },
  { label: 'মূল গ্রন্থকার', value: 'ইমাম আন-নববী (রহ.)' },
  { label: 'অনুবাদ ও সম্পাদনা', value: 'মোহাম্মদ ফরহাদ' },
  { label: 'প্রকাশক', value: 'ওরানোট প্রকাশনী' },
  { label: 'পরিবেশনায়', value: 'কিতাফা (Kitafa)' },
  { label: 'পৃষ্ঠা সংখ্যা', value: '২০৮ পৃষ্ঠা' },
];

export interface BookChapter {
  number: string;
  title: string;
  badge: string;
  defaultOpen: boolean;
  points: string[];
}

export const BOOK_CHAPTERS: BookChapter[] = [
  {
    number: '০১',
    title: 'আল্লাহর পথে চলার পাথেয়',
    badge: 'ফজিলত ও আদব',
    defaultOpen: true,
    points: [
      'যিকিরের ১০টি বিশেষ ফজিলত ও গুরুত্ব',
      'দু’আ কবুলের ১৪টি বিশেষ সময়',
      'আল্লাহর ৯৯টি গুণবাচক নাম (আসমাউল হুসনা)',
      'দরূদ শরিফ পাঠের ৪০টি উপকারিতা ও ফজিলত',
    ],
  },
  {
    number: '০২',
    title: 'সকাল ও সন্ধ্যার যিকির',
    badge: '২৫টি আমল',
    defaultOpen: true,
    points: [
      'ফজর ও আসরের পর নিয়মিত পাঠের ২৫টি মাসনূন আমল',
      'সহজে মনে রাখার জন্য ১৬টি বিষয়ের বিশেষ সুরক্ষা চার্ট',
      'আরবি, বাংলা উচ্চারণ, অর্থ ও হাদিসের রেফারেন্সসহ',
    ],
  },
  {
    number: '০৩',
    title: 'ঘুমের দু’আ ও যিকির',
    badge: '১৮টি আমল + ২ সূরা',
    defaultOpen: false,
    points: [
      'ঘুমানোর পূর্বের ১৮টি সুন্নাহসম্মত আমল ও যিকির',
      'ঘুম থেকে ওঠা ও দুঃস্বপ্ন দেখলে পড়ার ৪টি দু’আ',
      'সম্পূর্ণ ৩০ আয়াত বিশিষ্ট সূরা আস-সাজদাহ ও সূরা আল-মুলক',
    ],
  },
  {
    number: '০৪',
    title: 'ফরজ সালাতের পর দু’আ ও যিকির',
    badge: '১২টি আমল',
    defaultOpen: false,
    points: [
      'পাঁচ ওয়াক্ত ফরজ সালাত শেষে পড়ার ১২টি গুরুত্বপূর্ণ আমল',
      'সালাম ফেরানোর পরের তাসবিহ, ইস্তিগফার ও মাসনূন দু’আ',
    ],
  },
  {
    number: '০৫',
    title: 'দৈনন্দিন জীবনের প্রয়োজনীয় দু’আ ও যিকির',
    badge: '৪৩ অবস্থা • ৫৬+ দু’আ',
    defaultOpen: false,
    points: [
      'ঘর, মসজিদ, খাবার, পোশাক, ওযু, সফর ও বাজারসহ ৪৩টি বাস্তব পরিস্থিতির ৫৬+ দু’আ',
      'প্রতিটি দু’আ বিষয়ভিত্তিকভাবে সাজানো যাতে মুহূর্তেই খুঁজে পাওয়া যায়',
    ],
  },
  {
    number: '০৬',
    title: 'রুকইয়াহ ও অসুস্থতা-সংক্রান্ত দু’আ',
    badge: 'রুকইয়াহ ও শিফা',
    defaultOpen: false,
    points: [
      '৫টি কুরআনি রুকইয়াহ ও ১৩টি নববী রুকইয়াহ ও অসুস্থতার দু’আ',
      'সুন্নাহভিত্তিক ১০টি প্রাকৃতিক উপায় ও ১০টি সুরক্ষামূলক আমল',
      'অসুস্থতায় আল্লাহর কাছে আশ্রয় প্রার্থনার আমল (প্রয়োজনীয় চিকিৎসার পাশাপাশি)',
    ],
  },
];

// ─── Multi-Copy Bundle & Pricing Config ──────────────────────────────────────
export interface OfferPackage {
  id: string;
  shortTitle: string;
  label: string;
  quantity: number;
  price: number;
  regularPrice: number;
  perCopyPrice: number;
  freeDelivery: boolean;
  badge?: string;
  badgeType?: 'best' | 'popular';
  subtitle: string;
  gifts: string[];
  enabled: boolean;
}

export interface DeliveryOption {
  id: 'inside_dhaka' | 'outside_dhaka';
  label: string;
  charge: number;
}

export const OFFER_CONFIG = {
  currency: 'BDT',
  defaultPackageId: 'copy-1',
  defaultDeliveryArea: 'inside_dhaka' as 'inside_dhaka' | 'outside_dhaka',
  multiCopyEnabled: true,
  stickerAddonEnabled: true,

  packages: [
    {
      id: 'copy-1',
      shortTitle: '১ কপি বই',
      label: '১ কপি — দু’আর নির্যাস',
      quantity: 1,
      price: 350,
      regularPrice: 450,
      perCopyPrice: 350,
      freeDelivery: false,
      subtitle: '১টি প্রিমিয়াম বুকমার্ক ফ্রি',
      gifts: ['১টি বুকমার্ক ফ্রি'],
      enabled: true,
    },
    {
      id: 'copy-2',
      shortTitle: '২ কপি বই',
      label: '২ কপি — দু’আর নির্যাস',
      quantity: 2,
      price: 650,
      regularPrice: 900,
      perCopyPrice: 325,
      freeDelivery: true,
      badge: 'ফ্রি ডেলিভারি',
      badgeType: 'popular',
      subtitle: 'ফ্রি ডেলিভারি + ২টি বুকমার্ক ফ্রি',
      gifts: ['ফ্রি ডেলিভারি (৳৪৯ সাশ্রয়)', '২টি বুকমার্ক ফ্রি'],
      enabled: true,
    },
    {
      id: 'copy-3',
      shortTitle: '৩ কপি বই',
      label: '৩ কপি — দু’আর নির্যাস',
      quantity: 3,
      price: 930,
      regularPrice: 1350,
      perCopyPrice: 310,
      freeDelivery: true,
      badge: 'সেরা অফার • BEST DEAL',
      badgeType: 'best',
      subtitle: 'ফ্রি ডেলিভারি + ৩টি বুকমার্ক + ১০টি দু’আ স্টিকার ফ্রি!',
      gifts: ['ফ্রি ডেলিভারি', '৩টি বুকমার্ক ফ্রি', '১০টি ঘরোয়া দু’আ স্টিকার ফ্রি (৳৯৯ মূল্য)'],
      enabled: true,
    },
  ] as OfferPackage[],

  deliveryOptions: [
    {
      id: 'inside_dhaka',
      label: 'সারাদেশে হোম ডেলিভারি',
      charge: 49,
    },
    {
      id: 'outside_dhaka',
      label: 'ঢাকার বাইরে হোম ডেলিভারি',
      charge: 49,
    },
  ] as DeliveryOption[],

  addon: {
    id: 'dua-stickers-10',
    label: '১০টি ঘরোয়া দু’আ স্টিকার প্যাক যুক্ত করুন',
    price: 99,
  },
} as const;

export function getActivePackages(): OfferPackage[] {
  if (!OFFER_CONFIG.multiCopyEnabled) {
    return OFFER_CONFIG.packages.filter((p) => p.id === OFFER_CONFIG.defaultPackageId);
  }
  return OFFER_CONFIG.packages.filter((p) => p.enabled);
}

export interface CalculatedOfferPricing {
  packageId: string;
  packageLabel: string;
  quantity: number;
  unitPrice: number;
  bookSubtotal: number;
  addonIncluded: boolean;
  addonAmount: number;
  deliveryArea: 'inside_dhaka' | 'outside_dhaka';
  deliveryLabel: string;
  shippingCost: number;
  totalValue: number;
  currency: string;
  freeDelivery: boolean;
  items: Array<{
    item_id: string;
    item_name: string;
    item_category: string;
    price: number;
    quantity: number;
  }>;
}

export function calculateOfferPricing(input: {
  packageId?: string;
  deliveryArea?: string;
  includeAddon?: boolean;
  quantity?: number | string;
} = {}): CalculatedOfferPricing {
  const activePackages = getActivePackages();
  let selectedPkg = activePackages.find((p) => p.id === input.packageId);

  if (!selectedPkg && input.quantity) {
    const parsedQty = parseInt(String(input.quantity), 10);
    selectedPkg = activePackages.find((p) => p.quantity === parsedQty);
  }

  if (!selectedPkg) {
    selectedPkg =
      activePackages.find((p) => p.id === OFFER_CONFIG.defaultPackageId) ||
      OFFER_CONFIG.packages[0];
  }

  const deliveryOpt =
    OFFER_CONFIG.deliveryOptions.find((d) => d.id === input.deliveryArea) ||
    OFFER_CONFIG.deliveryOptions[0];

  // 3-copy bundle already includes the 10 dua stickers free, so never charge extra addon on copy-3
  const addonIncluded = Boolean(
    OFFER_CONFIG.stickerAddonEnabled && input.includeAddon && selectedPkg.id !== 'copy-3'
  );
  const addonAmount = addonIncluded ? OFFER_CONFIG.addon.price : 0;
  const shippingCost = selectedPkg.freeDelivery ? 0 : deliveryOpt.charge;
  const bookSubtotal = selectedPkg.price;
  const totalValue = bookSubtotal + addonAmount + shippingCost;
  const unitPrice = Math.round(bookSubtotal / selectedPkg.quantity);

  const items: CalculatedOfferPricing['items'] = [
    {
      item_id: BOOK_INFO.productId,
      item_name: `${BOOK_INFO.fullTitle} (${selectedPkg.shortTitle})`,
      item_category: BOOK_INFO.category,
      price: unitPrice,
      quantity: selectedPkg.quantity,
    },
  ];

  if (addonIncluded) {
    items.push({
      item_id: OFFER_CONFIG.addon.id,
      item_name: OFFER_CONFIG.addon.label,
      item_category: 'Accessories',
      price: OFFER_CONFIG.addon.price,
      quantity: 1,
    });
  }

  return {
    packageId: selectedPkg.id,
    packageLabel: selectedPkg.label,
    quantity: selectedPkg.quantity,
    unitPrice,
    bookSubtotal,
    addonIncluded,
    addonAmount,
    deliveryArea: deliveryOpt.id,
    deliveryLabel: deliveryOpt.label,
    shippingCost,
    totalValue,
    currency: OFFER_CONFIG.currency,
    freeDelivery: selectedPkg.freeDelivery,
    items,
  };
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'অগ্রিম কোনো টাকা দিতে হবে কি?',
    answer:
      'না, ক্যাশ অন ডেলিভারি সুবিধা রয়েছে। বই হাতে পাওয়ার পর ডেলিভারি ম্যানের কাছে সম্পূর্ণ টাকা পরিশোধ করতে পারবেন।',
  },
  {
    question: 'বইটির আরবি ও বাংলা লেখা কি স্পষ্টভাবে পড়া যাবে?',
    answer:
      'জি, বইটিতে বড় ও স্পষ্ট আরবি হরফ, বাংলা উচ্চারণ নির্দেশিকা, সহজ বাংলা অর্থ এবং হাদিসের রেফারেন্স পরিচ্ছন্নভাবে সাজানো রয়েছে যেন ছোট-বড় সবাই সহজে পড়তে পারেন।',
  },
  {
    question: 'ঢাকার ভেতরে ও বাইরে কত দিনে ডেলিভারি পাব?',
    answer:
      'অর্ডার কনফার্ম করার পর সাধারণত ঢাকার ভেতরে ১–২ কর্মদিবস এবং ঢাকার বাইরে ২–৩ কর্মদিবসের মধ্যে হোম ডেলিভারি পৌঁছে দেওয়া হয়।',
  },
  {
    question: 'বইয়ে কোনো ত্রুটি থাকলে পরিবর্তন করা যাবে কি?',
    answer:
      'জি, ছাপাজনিত বা বাঁধাইজনিত কোনো ত্রুটি থাকলে কিতাফা হেল্পলাইন 01629-786168 নম্বরে যোগাযোগ করলে দ্রুত পরিবর্তনের ব্যবস্থা করা হবে।',
  },
];
