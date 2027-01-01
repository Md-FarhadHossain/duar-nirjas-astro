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
    src: '/duar-nirjas-book-hero.webp' as string | null,
    alt: 'দু’আর নির্যাস — ২৪ ঘণ্টার দোয়া ও জিকির পেপারব্যাক বই',
    aspect: 'aspect-[7/10]',
    placeholderLabel: 'বইয়ের মূল প্রচ্ছদ / হিরো ফটো',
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
    alt: 'দু’আর নির্যাস বইয়ের বাস্তব ছবি',
    aspect: 'aspect-[16/9]',
    caption: 'দু’আর নির্যাস বইয়ের বাস্তব ছবি',
    placeholderLabel: 'বইয়ের বাস্তব ছবি (১৬:৯)',
  },
} as const;

export interface SampleBookPage {
  src: string;
  alt: string;
  label: string;
}

export const SAMPLE_BOOK_PAGES: SampleBookPage[] = [
  {
    src: '/pages-webp/cover-page.webp',
    alt: 'দু’আর নির্যাস — মূল প্রচ্ছদ',
    label: 'প্রচ্ছদ',
  },
  ...Array.from({ length: 17 }, (_, i) => ({
    src: `/pages-webp/${i + 1}.webp`,
    alt: `দু’আর নির্যাস — নমুনা পৃষ্ঠা ${toBengaliDigits(i + 1)}`,
    label: `নমুনা পৃষ্ঠা ${toBengaliDigits(i + 1)}`,
  })),
];

export interface BookSpecRow {
  label: string;
  value: string;
}

export const BOOK_SPECS: BookSpecRow[] = [
  { label: 'বইয়ের নাম', value: 'দু’আর নির্যাস (২৪ ঘণ্টার দোয়া ও জিকির)' },
  { label: 'মূল গ্রন্থকার', value: 'ইমাম আন-নববী (রহ.)' },
  { label: 'পৃষ্ঠা', value: '২০৮ পৃষ্ঠা' },
  { label: 'কভার', value: 'পেপারব্যাক' },
  { label: 'ক্যাটাগরি', value: 'ইসলামিক / দু’আ ও যিকির' },
  { label: 'প্রকাশনী', value: 'ওরানোট প্রকাশনী' },
  { label: 'ভাষা', value: 'বাংলা ও আরবি (উচ্চারণ ও অর্থসহ)' },
];

export interface BookHighlightItem {
  title: string;
  detail: string;
}

export const BOOK_HIGHLIGHTS: BookHighlightItem[] = [
  {
    title: 'সকাল-সন্ধ্যার আযকার',
    detail: 'সময় ও ফজিলতসহ ২৫টি মাসনূন আমল ও ১৬টি বিপদের সুরক্ষা চার্ট',
  },
  {
    title: 'ফরজ নামাজের পর',
    detail: '৫ ওয়াক্ত ফরজ সালাতের পর ১২টি আমল এবং ফজর, মাগরিব ও বিতর আযকার',
  },
  {
    title: 'ঘুমের আগে ও পরে',
    detail: 'ঘুমের ১৮টি সুন্নাহ, সম্পূর্ণ সূরা সাজদাহ ও মুলক, দুঃস্বপ্ন ও জেগে ওঠার ৪টি দু’আ',
  },
  {
    title: 'দৈনন্দিন জীবন ও সফর',
    detail: 'খাবার, ঘর, মসজিদ, ওযু ও সফরসহ ৪৩টি পরিস্থিতির ৫৬+ দু’আ',
  },
  {
    title: 'দুশ্চিন্তা ও কঠিন সময়',
    detail: 'মন ভারী থাকলে, ঋণ, ভয় ও কঠিন সময়ের মাসনূন দু’আ',
  },
  {
    title: 'জাদু, বদনজর ও রুকইয়াহ',
    detail: 'হিংসা, বদনজর, জাদু ও জিন থেকে আশ্রয়ের ৫টি কুরআনি ও ১৩টি নববী রুকইয়াহ',
  },
  {
    title: 'রোগমুক্তি ও নববী চিকিৎসা',
    detail: 'অসুস্থতায় শিফার দু’আ, নববী উপায় ও রোগী দেখার আমল',
  },
  {
    title: 'আল্লাহর ৯৯ নাম, দু’আ কবুল ও তওবা',
    detail: 'অর্থসহ ৯৯ নাম, দু’আ কবুলের ১৪টি বিশেষ সময়, যিকিরের ১০ ফজিলত ও দরূদের ৪০ উপকারিতা',
  },
  {
    title: 'ইস্তিখারা ও জুমার আমল',
    detail: 'সঠিক সিদ্ধান্তের ইস্তিখারা ও জুমার দিনের বিশেষ সুন্নাহ',
  },
  {
    title: 'বিশুদ্ধ উচ্চারণ, অর্থ ও রেফারেন্স',
    detail: 'শুরুতেই আরবি উচ্চারণ নির্দেশিকা, সহজ বাংলা অর্থ ও নির্ভরযোগ্য হাদিসের রেফারেন্স',
  },
];

export interface BookChapter {
  number: string;
  title: string;
  defaultOpen: boolean;
  points: string[];
}

export const BOOK_CHAPTERS: BookChapter[] = [
  {
    number: '০১',
    title: 'আল্লাহর পথে চলার পাথেয় (৯৯ নাম ও তওবা)',
    defaultOpen: true,
    points: [
      'আরবি উচ্চারণ নির্দেশিকা এবং যিকিরের ১০টি বিশেষ ফজিলত',
      'দু’আ কবুলের ১৪টি বিশেষ সময় ও ইস্তিগফার-তওবার আমল',
      'অর্থসহ শ্রেণিবদ্ধ আল্লাহর ৯৯টি গুণবাচক নাম (আসমাউল হুসনা)',
      'দরূদ শরিফ পাঠের ৪০টি উপকারিতা ও ফজিলত',
    ],
  },
  {
    number: '০২',
    title: 'সকাল ও সন্ধ্যার আযকার',
    defaultOpen: false,
    points: [
      'সময় ও ফজিলতসহ ফজর ও আসরের পর পাঠের ২৫টি মাসনূন আমল',
      'সহজে মনে রাখার জন্য ১৬টি বিষয়ের বিশেষ সুরক্ষা চার্ট',
      'আরবি, বাংলা উচ্চারণ, অর্থ ও হাদিসের রেফারেন্সসহ',
    ],
  },
  {
    number: '০৩',
    title: 'ঘুমের আগে ও পরে (দু’আ ও যিকির)',
    defaultOpen: false,
    points: [
      'ঘুমানোর পূর্বের ১৮টি সুন্নাহসম্মত আমল ও যিকির',
      'ঘুম থেকে ওঠা ও দুঃস্বপ্ন দেখলে পড়ার ৪টি দু’আ',
      'সম্পূর্ণ ৩০ আয়াত বিশিষ্ট সূরা আস-সাজদাহ ও সূরা আল-মুলক',
    ],
  },
  {
    number: '০৪',
    title: 'ফরজ নামাজের পর দু’আ ও যিকির',
    defaultOpen: false,
    points: [
      'পাঁচ ওয়াক্ত ফরজ সালাত শেষে পড়ার ১২টি গুরুত্বপূর্ণ আমল',
      'ফজর, মাগরিব ও বিতর নামাজের পরের বিশেষ আযকার ও তাসবিহ',
    ],
  },
  {
    number: '০৫',
    title: 'দৈনন্দিন জীবন, সফর, ইস্তিখারা ও দুশ্চিন্তার দু’আ',
    defaultOpen: false,
    points: [
      'খাবার, ঘর, মসজিদ, ওযু ও সফরসহ ৪৩টি পরিস্থিতির ৫৬+ দু’আ',
      'সঠিক সিদ্ধান্তের ইস্তিখারা ও জুমার দিনের বিশেষ সুন্নাহ',
      'দুশ্চিন্তা, মানসিক চাপ, ভয় ও কঠিন সময়ের দু’আ',
    ],
  },
  {
    number: '০৬',
    title: 'রোগমুক্তি, নববী চিকিৎসা ও জাদু-বদনজরের রুকইয়াহ',
    defaultOpen: false,
    points: [
      'রোগমুক্তির নববী চিকিৎসা, শিফার দু’আ ও রোগী দেখার আমল',
      'হিংসা, বদনজর, জাদু ও জিন থেকে আশ্রয় প্রার্থনার ৫টি কুরআনি ও ১৩টি নববী রুকইয়াহ',
      'অসুস্থতায় আল্লাহর কাছে শিফা প্রার্থনার আমল (প্রয়োজনীয় চিকিৎসার পাশাপাশি)',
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
  // Disabled for now (no stickers/gifts yet — flip to `true` later when ready)
  stickerAddonEnabled: false,

  packages: [
    {
      id: 'copy-1',
      shortTitle: '১ কপি',
      label: '১ কপি — দু’আর নির্যাস',
      quantity: 1,
      price: 350,
      regularPrice: 500,
      perCopyPrice: 350,
      freeDelivery: false,
      subtitle: '১ কপি',
      gifts: [],
      enabled: true,
    },
    {
      id: 'copy-2',
      shortTitle: '২ কপি',
      label: '২ কপি — দু’আর নির্যাস',
      quantity: 2,
      price: 699,
      regularPrice: 1000,
      perCopyPrice: 349.5,
      freeDelivery: true,
      badge: 'ফ্রি ডেলি.',
      badgeType: 'popular',
      subtitle: 'ফ্রি ডেলিভারি (৳৫০ সাশ্রয়)',
      gifts: [],
      enabled: true,
    },
    {
      id: 'copy-3',
      shortTitle: '৩ কপি',
      label: '৩ কপি — দু’আর নির্যাস',
      quantity: 3,
      price: 999,
      regularPrice: 1500,
      perCopyPrice: 333,
      freeDelivery: true,
      badge: 'সেরা ডিল',
      badgeType: 'best',
      subtitle: 'ফ্রি ডেলিভারিসহ মাত্র ৳৯৯৯ (৳১০০ সাশ্রয়)',
      gifts: [],
      enabled: true,
    },
    {
      id: 'copy-4',
      shortTitle: '৪ কপি',
      label: '৪ কপি — দু’আর নির্যাস',
      quantity: 4,
      price: 1299,
      regularPrice: 2000,
      perCopyPrice: 324.75,
      freeDelivery: true,
      subtitle: 'ফ্রি ডেলিভারিসহ ৳১৫০ সাশ্রয়',
      gifts: [],
      enabled: true,
    },
    {
      id: 'copy-5',
      shortTitle: '৫ কপি',
      label: '৫ কপি — দু’আর নির্যাস',
      quantity: 5,
      price: 1599,
      regularPrice: 2500,
      perCopyPrice: 319.8,
      freeDelivery: true,
      subtitle: 'ফ্রি ডেলিভারিসহ ৳২০০ সাশ্রয়',
      gifts: [],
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
  baseSubtotal: number;
  bookDiscount: number;
  deliverySaved: number;
  totalSaved: number;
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
  const singleCopyPrice = OFFER_CONFIG.packages[0]?.price ?? 350;
  const baseSubtotal = selectedPkg.quantity * singleCopyPrice;
  const bookDiscount = Math.max(0, baseSubtotal - bookSubtotal);
  const deliverySaved = selectedPkg.freeDelivery ? deliveryOpt.charge : 0;
  const totalSaved = bookDiscount + deliverySaved;
  const totalValue = bookSubtotal + addonAmount + shippingCost;
  const unitPrice = Number((bookSubtotal / selectedPkg.quantity).toFixed(2));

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
    baseSubtotal,
    bookDiscount,
    deliverySaved,
    totalSaved,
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
      'না, এক টাকাও অগ্রিম দিতে হবে না। সম্পূর্ণ ক্যাশ অন ডেলিভারিতে বই হাতে পেয়ে তারপর ডেলিভারি ম্যানের কাছে টাকা পরিশোধ করবেন।',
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
