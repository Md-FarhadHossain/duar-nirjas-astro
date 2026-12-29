import hubsDataRaw from './data/steadfast_hubs.json' with { type: 'json' };

interface RawHub {
  name: string;
  bn_name?: string;
  postal_code?: string;
}

interface RawDistrict {
  name: string;
  bn_name?: string;
  postal_code?: string;
  steadfast_hubs: RawHub[];
}

interface RawHubsData {
  districts: RawDistrict[];
}

interface IndexedHub {
  name: string;
  postalCode: string | null;
  enNorm: string;
  enSadarRest: string[] | null;
  bnNorm: string;
  bnSadarRest: string[] | null;
  isSadar: boolean;
}

interface IndexedDistrict {
  name: string;
  postalCode: string | null;
  enNameLow: string;
  bnNameNorm: string;
  hubs: IndexedHub[];
  sadarHub: IndexedHub | null;
}

export interface ParsedLocation {
  district: string | null;
  thana: string | null;
  postal_code: string | null;
}

// ─── Bengali helpers ─────────────────────────────────────────────────────────
function isBengali(str: string): boolean {
  return /[\u0980-\u09FF]/.test(str);
}

function normalizeBengali(str: string): string {
  if (!str) return '';
  return str
    .replace(/[^\u0980-\u09FF\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── Sadar normalization ──────────────────────────────────────────────────────
const SADAR_VARIANTS_EN = [
  'sadar upazila', 'sadar thana', 'sadar model',
  'district sadar', 'zilla sadar', 'zila sadar',
  'sodor upazila', 'sodor thana', 'sodor',
];

const SADAR_VARIANTS_BN = [
  'সদর উপজেলা', 'সদর থানা', 'সদর মডেল',
  'জেলা সদর', 'সোদর উপজেলা', 'সোদর থানা', 'সোদর',
];

function normalizeSadarEn(str: string): string {
  let result = str;
  for (const v of SADAR_VARIANTS_EN) {
    if (result.includes(v)) {
      result = result.split(v).join('sadar');
    }
  }
  return result.replace(/\bsdr\b/g, 'sadar').replace(/\s+/g, ' ').trim();
}

function normalizeSadarBn(str: string): string {
  let result = str;
  for (const v of SADAR_VARIANTS_BN) {
    if (result.includes(v)) {
      result = result.split(v).join('সদর');
    }
  }
  return result.replace(/\s+/g, ' ').trim();
}

function stripMetadata(str: string): string {
  return str
    .replace(/\(জেলা\s*:\s*[^)]*\)/g, '')
    .replace(/\(থানা\s*:\s*[^)]*\)/g, '')
    .replace(/\(পোস্ট\s*কোড\s*:\s*[^)]*\)/g, '')
    .replace(/\(district\s*:\s*[^)]*\)/gi, '')
    .replace(/\(thana\s*:\s*[^)]*\)/gi, '')
    .replace(/\(postal\s*code\s*:\s*[^)]*\)/gi, '')
    .replace(/\(post\s*code\s*:\s*[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fast zero-allocation whole-token substring check.
 * `paddedText` MUST already be whitespace-collapsed and wrapped as ` ${text} `.
 * Semantically identical to `new RegExp('(?:^|\\s)' + escaped + '(?:\\s|$)').test(text)`.
 */
function exactMatchFast(paddedText: string, needle: string): boolean {
  if (!needle) return false;
  return paddedText.includes(` ${needle} `);
}

const BN_DIGIT: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

function toAsciiDigits(str: string): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    out += BN_DIGIT[ch] ?? ch;
  }
  return out;
}

const SADAR_SIGNALS_EN = ['sadar', 'sodor', 'sdr'];
const SADAR_SIGNALS_BN = ['সদর', 'সোদর'];

function hasSadarVariant(str: string): boolean {
  const lower = str.toLowerCase();
  return (
    SADAR_SIGNALS_EN.some((v) => lower.includes(v)) ||
    SADAR_SIGNALS_BN.some((v) => str.includes(v))
  );
}

// ─── One-time module-level pre-indexing (<1ms per request on Cloudflare Free) ─
const hubsData = hubsDataRaw as RawHubsData;

const INDEXED_DISTRICTS: IndexedDistrict[] = hubsData.districts.map((dist) => {
  const indexedHubs: IndexedHub[] = (dist.steadfast_hubs || []).map((hub) => {
    const enNorm = normalizeSadarEn(
      hub.name.toLowerCase().replace(/\([^)]*\)/g, '').trim()
    );
    const enTokens = enNorm.split(' ').filter((t) => t.length > 2);
    const enSadarRest =
      enTokens.includes('sadar') && enTokens.length > 1
        ? enTokens.filter((t) => t !== 'sadar')
        : null;

    const bnRaw = hub.bn_name ? normalizeBengali(hub.bn_name) : '';
    const bnNorm = normalizeSadarBn(bnRaw)
      .replace(/উপজেলা|জেলা/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const bnTokens = bnNorm ? bnNorm.split(' ').filter((t) => t.length > 0) : [];
    const bnSadarRest =
      bnTokens.includes('সদর') && bnTokens.length > 1
        ? bnTokens.filter((t) => t !== 'সদর')
        : null;

    return {
      name: hub.name,
      postalCode: hub.postal_code || dist.postal_code || null,
      enNorm,
      enSadarRest: enSadarRest && enSadarRest.length > 0 ? enSadarRest : null,
      bnNorm,
      bnSadarRest: bnSadarRest && bnSadarRest.length > 0 ? bnSadarRest : null,
      isSadar: hub.name.toLowerCase().includes('sadar'),
    };
  });

  return {
    name: dist.name,
    postalCode: dist.postal_code || null,
    enNameLow: dist.name.toLowerCase().replace(/\s+/g, ' ').trim(),
    bnNameNorm: dist.bn_name ? normalizeBengali(dist.bn_name) : '',
    hubs: indexedHubs,
    sadarHub: indexedHubs.find((h) => h.isSadar) || null,
  };
});

const DISTRICT_BY_NAME = new Map<string, IndexedDistrict>(
  INDEXED_DISTRICTS.map((d) => [d.name, d])
);

const POSTAL_CANDIDATES = new Map<string, Array<{ dist: IndexedDistrict; hub: IndexedHub | null }>>();
for (const dist of INDEXED_DISTRICTS) {
  let distMatchedInHub = false;
  for (const hub of dist.hubs) {
    if (hub.postalCode) {
      const list = POSTAL_CANDIDATES.get(hub.postalCode) ?? [];
      list.push({ dist, hub });
      POSTAL_CANDIDATES.set(hub.postalCode, list);
      if (hub.postalCode === dist.postalCode) distMatchedInHub = true;
    }
  }
  if (dist.postalCode && !distMatchedInHub) {
    const list = POSTAL_CANDIDATES.get(dist.postalCode) ?? [];
    list.push({ dist, hub: null });
    POSTAL_CANDIDATES.set(dist.postalCode, list);
  }
}

// ─── Exported parser (100% parity with dashboard/lib/addressParser.js) ────────
export function parseAddress(addressString: string | null | undefined): ParsedLocation {
  if (!addressString || typeof addressString !== 'string') {
    return { district: null, thana: null, postal_code: null };
  }

  const cleanAddress = stripMetadata(addressString);
  if (!cleanAddress) return { district: null, thana: null, postal_code: null };

  let bestDistrict: string | null = null;
  let bestThana: string | null = null;
  let bestPostalCode: string | null = null;

  const explicitDistricts = new Set<string>();
  let explicitHubMatched = false;

  // PRIORITY 1: Text-based matching (Bengali or English)
  if (isBengali(cleanAddress)) {
    const normalizedAddress = normalizeSadarBn(normalizeBengali(cleanAddress));
    const padded = ` ${normalizedAddress} `;
    const hasSadarToken = exactMatchFast(padded, 'সদর');

    for (const dist of INDEXED_DISTRICTS) {
      if (dist.bnNameNorm.length > 1 && exactMatchFast(padded, dist.bnNameNorm)) {
        explicitDistricts.add(dist.name);
      }
    }

    for (const dist of INDEXED_DISTRICTS) {
      if (explicitDistricts.size > 0 && !explicitDistricts.has(dist.name)) continue;

      for (const hub of dist.hubs) {
        if (hub.bnNorm.length <= 1) continue;

        const isExplicit = exactMatchFast(padded, hub.bnNorm);
        const isSadarMatch =
          !isExplicit &&
          hasSadarToken &&
          hub.bnSadarRest !== null &&
          hub.bnSadarRest.every((t) => exactMatchFast(padded, t));

        if (isExplicit) {
          if (!explicitHubMatched || hub.bnNorm.length > (bestThana ? bestThana.length : 0)) {
            bestDistrict = dist.name;
            bestThana = hub.name;
            bestPostalCode = hub.postalCode;
            explicitHubMatched = true;
          }
        } else if (isSadarMatch && !explicitHubMatched) {
          bestDistrict = dist.name;
          bestThana = hub.name;
          bestPostalCode = hub.postalCode;
        }
      }
    }

    if (explicitDistricts.size > 0 && !bestThana) {
      bestDistrict = [...explicitDistricts][0];
      const matchedDist = DISTRICT_BY_NAME.get(bestDistrict);
      if (matchedDist) bestPostalCode = matchedDist.postalCode;
    }
  } else {
    const rawNorm = cleanAddress.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const normalizedAddress = normalizeSadarEn(rawNorm);
    const padded = ` ${normalizedAddress} `;
    const hasSadarToken = exactMatchFast(padded, 'sadar');

    for (const dist of INDEXED_DISTRICTS) {
      if (dist.enNameLow.length > 1 && exactMatchFast(padded, dist.enNameLow)) {
        explicitDistricts.add(dist.name);
      }
    }

    for (const dist of INDEXED_DISTRICTS) {
      if (explicitDistricts.size > 0 && !explicitDistricts.has(dist.name)) continue;

      for (const hub of dist.hubs) {
        if (hub.enNorm.length <= 3) continue;

        const isExplicit = exactMatchFast(padded, hub.enNorm);
        const isSadarMatch =
          !isExplicit &&
          hasSadarToken &&
          hub.enSadarRest !== null &&
          hub.enSadarRest.every((t) => exactMatchFast(padded, t));

        if (isExplicit) {
          if (!explicitHubMatched || hub.enNorm.length > (bestThana ? bestThana.length : 0)) {
            bestDistrict = dist.name;
            bestThana = hub.name;
            bestPostalCode = hub.postalCode;
            explicitHubMatched = true;
          }
        } else if (isSadarMatch && !explicitHubMatched) {
          bestDistrict = dist.name;
          bestThana = hub.name;
          bestPostalCode = hub.postalCode;
        }
      }
    }

    if (explicitDistricts.size > 0 && !bestThana) {
      bestDistrict = [...explicitDistricts][0];
      const matchedDist = DISTRICT_BY_NAME.get(bestDistrict);
      if (matchedDist) bestPostalCode = matchedDist.postalCode;
    }
  }

  // PRIORITY 1.5: Sadar Thana Fallback
  if (bestDistrict && !bestThana && hasSadarVariant(cleanAddress)) {
    const distObj = DISTRICT_BY_NAME.get(bestDistrict);
    if (distObj?.sadarHub) {
      bestThana = distObj.sadarHub.name;
      bestPostalCode = distObj.sadarHub.postalCode || distObj.postalCode;
    }
  }

  // PRIORITY 2: Postal code fallback
  if (!bestThana) {
    const asciiAddress = toAsciiDigits(addressString);
    const postalMatches = [...asciiAddress.matchAll(/\b([1-9]\d{3})\b/g)].map((m) => m[1]);

    for (const code of postalMatches) {
      if (!bestDistrict) {
        const candidates = POSTAL_CANDIDATES.get(code);
        if (!candidates || candidates.length === 0) continue;

        const distinctDistricts = [...new Set(candidates.map((c) => c.dist.name))];
        if (distinctDistricts.length === 1) {
          bestDistrict = distinctDistricts[0];
          bestPostalCode = code;
          const distinctThanas = [
            ...new Set(candidates.filter((c) => c.hub).map((c) => c.hub!.name)),
          ];
          if (distinctThanas.length === 1) bestThana = distinctThanas[0];
          break;
        }
      } else {
        const distObj = DISTRICT_BY_NAME.get(bestDistrict);
        if (!distObj) continue;
        const hubMatches = distObj.hubs.filter((h) => h.postalCode === code);
        if (hubMatches.length === 1) {
          bestThana = hubMatches[0].name;
          bestPostalCode = code;
          break;
        } else if (hubMatches.length > 1 || distObj.postalCode === code) {
          bestPostalCode = code;
          break;
        }
      }
    }
  }

  return {
    district: bestDistrict,
    thana: bestThana,
    postal_code: bestPostalCode,
  };
}
