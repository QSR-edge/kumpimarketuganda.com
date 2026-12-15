var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/data/districts.ts
var UGANDA_REGIONS, ALL_DISTRICTS, UGANDA_DISTRICTS;
var init_districts = __esm({
  "src/data/districts.ts"() {
    UGANDA_REGIONS = [
      {
        region: "Cities",
        districts: [
          "Kampala Capital City",
          "Arua City",
          "Fort Portal City",
          "Gulu City",
          "Hoima City",
          "Jinja City",
          "Lira City",
          "Masaka City",
          "Mbale City",
          "Mbarara City",
          "Soroti City"
        ]
      },
      {
        region: "Central Region",
        districts: [
          "Buikwe",
          "Bukomansimbi",
          "Butambala",
          "Buvuma",
          "Gomba",
          "Kalangala",
          "Kalungu",
          "Kassanda",
          "Kayunga",
          "Kiboga",
          "Kyankwanzi",
          "Kyotera",
          "Luweero",
          "Lwengo",
          "Lyantonde",
          "Masaka",
          "Mityana",
          "Mpigi",
          "Mubende",
          "Mukono",
          "Nakaseke",
          "Nakasongola",
          "Rakai",
          "Sembabule",
          "Wakiso"
        ]
      },
      {
        region: "Eastern Region",
        districts: [
          "Amuria",
          "Budaka",
          "Bududa",
          "Bugiri",
          "Bugweri",
          "Bukedea",
          "Bukwo",
          "Bulambuli",
          "Busia",
          "Butaleja",
          "Butebo",
          "Buyende",
          "Iganga",
          "Kaberamaido",
          "Kalaki",
          "Kaliro",
          "Kamuli",
          "Kapchorwa",
          "Katakwi",
          "Kibuku",
          "Kumi",
          "Kween",
          "Luuka",
          "Manafwa",
          "Mayuge",
          "Namisindwa",
          "Namayingo",
          "Namutumba",
          "Ngora",
          "Pallisa",
          "Serere",
          "Sironko",
          "Soroti",
          "Tororo"
        ]
      },
      {
        region: "Northern Region",
        districts: [
          "Abim",
          "Adjumani",
          "Agago",
          "Alebtong",
          "Amolatar",
          "Amudat",
          "Amuru",
          "Apac",
          "Dokolo",
          "Kaabong",
          "Karenga",
          "Kitgum",
          "Koboko",
          "Kole",
          "Kotido",
          "Kwania",
          "Lamwo",
          "Lira",
          "Madi-Okollo",
          "Maracha",
          "Moroto",
          "Moyo",
          "Nabilatuk",
          "Nakapiripirit",
          "Napak",
          "Nebbi",
          "Nwoya",
          "Obongi",
          "Omoro",
          "Otuke",
          "Oyam",
          "Pader",
          "Pakwach",
          "Terego",
          "Yumbe",
          "Zombo"
        ]
      },
      {
        region: "Western Region",
        districts: [
          "Buhweju",
          "Buliisa",
          "Bundibugyo",
          "Bunyangabu",
          "Bushenyi",
          "Ibanda",
          "Isingiro",
          "Kabale",
          "Kabarole",
          "Kagadi",
          "Kakumiro",
          "Kamwenge",
          "Kanungu",
          "Kasese",
          "Kibaale",
          "Kikuube",
          "Kiruhura",
          "Kiryandongo",
          "Kisoro",
          "Kitagwenda",
          "Kyegegwa",
          "Kyenjojo",
          "Masindi",
          "Mbarara",
          "Mitooma",
          "Ntoroko",
          "Ntungamo",
          "Rubanda",
          "Rubirizi",
          "Rukiga",
          "Rukungiri",
          "Rwampara",
          "Sheema",
          "Kazo"
        ]
      }
    ];
    ALL_DISTRICTS = Array.from(
      new Set(UGANDA_REGIONS.flatMap((r) => r.districts))
    ).sort();
    UGANDA_DISTRICTS = ["All Districts", ...ALL_DISTRICTS];
  }
});

// src/lib/packages.ts
function getDefaultPrivilegesForTier(tierId) {
  switch (tierId) {
    case "bronze":
    case "agent":
      return {
        freeReposting: true,
        freeEditingAndReplacement: true,
        priorityPlacement: true,
        featuredBadge: false,
        storefrontHighlight: false,
        urgentLeadAlerts: false,
        maxImagesPerListing: 4
      };
    case "business_pro":
    case "business":
      return {
        freeReposting: true,
        freeEditingAndReplacement: true,
        priorityPlacement: true,
        featuredBadge: true,
        storefrontHighlight: true,
        urgentLeadAlerts: false,
        maxImagesPerListing: 4
      };
    case "business_golden":
      return {
        freeReposting: true,
        freeEditingAndReplacement: true,
        priorityPlacement: true,
        featuredBadge: true,
        storefrontHighlight: true,
        urgentLeadAlerts: true,
        maxImagesPerListing: 4
      };
    case "diamond":
      return {
        freeReposting: true,
        freeEditingAndReplacement: true,
        priorityPlacement: true,
        featuredBadge: true,
        storefrontHighlight: true,
        urgentLeadAlerts: true,
        maxImagesPerListing: 4
      };
    default:
      return {};
  }
}
function resolveSubscriptionTierId(rawPkgId, pkg) {
  const clean = String(rawPkgId || "").trim().toLowerCase();
  const cleanName = String(pkg?.name || "").trim().toLowerCase();
  if (clean === "bronze") return "bronze";
  if (clean === "agent") {
    if (cleanName === "agent") return null;
    return "bronze";
  }
  if (clean === "business_pro" || clean === "business" || clean === "business_pro_pack") {
    return "business_pro";
  }
  if (clean === "business_golden") {
    return "business_golden";
  }
  if (clean === "diamond") {
    return "diamond";
  }
  if (cleanName === "bronze") return "bronze";
  if (cleanName === "business pro" || cleanName === "business pro pack") return "business_pro";
  if (cleanName === "business golden") return "business_golden";
  if (cleanName === "diamond") return "diamond";
  return null;
}
function isEligibleSubscriptionPackage(rawPkgId, pkg) {
  return resolveSubscriptionTierId(rawPkgId, pkg) !== null;
}
function getCanonicalTierLabel(tierId) {
  switch (tierId) {
    case "bronze":
    case "agent":
      return "Bronze";
    case "business_pro":
    case "business":
      return "Business Pro Pack";
    case "business_golden":
      return "Business Golden";
    case "diamond":
      return "Diamond";
    default:
      return String(tierId || "");
  }
}
function normalizePackagesMap(rawPackages, settings) {
  const merged = {};
  for (const [key, defPkg] of Object.entries(DEFAULT_LISTING_PACKAGES)) {
    merged[key] = {
      ...defPkg,
      features: [...defPkg.features],
      privileges: defPkg.privileges ? { ...defPkg.privileges } : void 0
    };
  }
  if (rawPackages && typeof rawPackages === "object") {
    for (const [rawKey, rawVal] of Object.entries(rawPackages)) {
      if (!rawVal || typeof rawVal !== "object") continue;
      const key = rawKey === "business" || rawKey === "business_pro_pack" ? "business_pro" : rawKey === "bronze" ? "agent" : rawKey;
      if (rawKey === "urgent" || rawKey === "airtel" || rawKey === "mtn" || rawKey === "boosted" || rawKey === "featured" || rawKey === "renew" || Boolean(rawVal.isRenewal)) {
        continue;
      }
      const tier = resolveSubscriptionTierId(key, rawVal);
      const base = merged[key] || {
        id: key,
        name: key === "agent" ? "Bronze" : String(rawVal.name || key),
        tagline: String(rawVal.tagline || ""),
        feeUgx: typeof rawVal.feeUgx === "number" ? Math.max(0, rawVal.feeUgx) : 5e3,
        renewalFeeUgx: typeof rawVal.renewalFeeUgx === "number" ? Math.max(0, rawVal.renewalFeeUgx) : 2e3,
        durationDays: Number(rawVal.durationDays || 30),
        listingQuantity: Number(rawVal.listingQuantity || 1),
        allowedAccountTypes: rawVal.allowedAccountTypes || "all",
        isActive: rawVal.isActive !== false,
        isRenewal: false,
        badge: key === "agent" ? "Bronze" : rawVal.badge,
        boostPriceUgx: typeof rawVal.boostPriceUgx === "number" ? Math.max(0, rawVal.boostPriceUgx) : 5e3,
        featuredPriceUgx: typeof rawVal.featuredPriceUgx === "number" ? Math.max(0, rawVal.featuredPriceUgx) : 1e4,
        features: Array.isArray(rawVal.features) ? rawVal.features.map(String) : [],
        privileges: tier ? getDefaultPrivilegesForTier(tier) : void 0
      };
      let resolvedName = String(rawVal.name || base.name);
      let resolvedBadge = rawVal.badge || base.badge;
      if (key === "agent" && (resolvedName === "Agent" || resolvedBadge === "Agent")) {
        resolvedName = "Bronze";
        resolvedBadge = "Bronze";
      }
      if (key === "business_pro" && resolvedName === "Business Pro") {
        resolvedName = "Business Pro Pack";
        if (resolvedBadge === "Business Pro") resolvedBadge = "Business Pro Pack";
      }
      const defaultPriv = tier ? getDefaultPrivilegesForTier(tier) : void 0;
      const mergedPrivileges = defaultPriv || rawVal.privileges ? { ...defaultPriv || {}, ...base.privileges || {}, ...rawVal.privileges || {} } : void 0;
      merged[key] = {
        ...base,
        ...rawVal,
        id: key,
        name: resolvedName,
        badge: resolvedBadge,
        tagline: String(rawVal.tagline ?? base.tagline),
        feeUgx: typeof rawVal.feeUgx === "number" ? Math.max(0, rawVal.feeUgx) : base.feeUgx,
        renewalFeeUgx: typeof rawVal.renewalFeeUgx === "number" ? Math.max(0, rawVal.renewalFeeUgx) : base.renewalFeeUgx ?? 2e3,
        durationDays: typeof rawVal.durationDays === "number" ? rawVal.durationDays : base.durationDays,
        listingQuantity: typeof rawVal.listingQuantity === "number" && rawVal.listingQuantity > 0 ? rawVal.listingQuantity : base.listingQuantity || 1,
        allowedAccountTypes: rawVal.allowedAccountTypes || base.allowedAccountTypes || "all",
        isActive: rawVal.isActive !== void 0 ? Boolean(rawVal.isActive) : base.isActive !== false,
        isRenewal: false,
        boostPriceUgx: typeof rawVal.boostPriceUgx === "number" ? Math.max(0, rawVal.boostPriceUgx) : base.boostPriceUgx ?? 5e3,
        featuredPriceUgx: typeof rawVal.featuredPriceUgx === "number" ? Math.max(0, rawVal.featuredPriceUgx) : base.featuredPriceUgx ?? 1e4,
        features: Array.isArray(rawVal.features) && rawVal.features.length > 0 ? rawVal.features.map(String) : base.features,
        privileges: mergedPrivileges
      };
    }
  }
  if (settings && typeof settings.standardListingFeeUgx === "number" && merged.standard) {
    if (!rawPackages?.standard?.feeUgx) {
      merged.standard.feeUgx = settings.standardListingFeeUgx;
    }
  }
  return merged;
}
function isListingCountedAsActiveSlot(ad, nowMs = Date.now()) {
  if (!ad || !ad.id) return false;
  const st = String(ad.status || "").toLowerCase();
  if (st !== "active" && st !== "pending_moderation") return false;
  if (ad.expiresAt) {
    const expMs = new Date(ad.expiresAt).getTime();
    if (!isNaN(expMs) && expMs <= nowMs) return false;
  }
  return Boolean(ad.subscriptionId || ad.coveredBySubscription || isEligibleSubscriptionPackage(ad.packageId));
}
var ELIGIBLE_SUBSCRIPTION_TIER_ORDER, DEFAULT_LISTING_PACKAGES;
var init_packages = __esm({
  "src/lib/packages.ts"() {
    init_districts();
    ELIGIBLE_SUBSCRIPTION_TIER_ORDER = [
      "bronze",
      "business_pro",
      "business_golden",
      "diamond"
    ];
    DEFAULT_LISTING_PACKAGES = {
      standard: {
        id: "standard",
        name: "Standard",
        tagline: "Single-product visibility in search & district listings",
        feeUgx: 5e3,
        renewalFeeUgx: 2e3,
        durationDays: 30,
        listingQuantity: 1,
        allowedAccountTypes: "all",
        isActive: true,
        badge: "Standard",
        boostPriceUgx: 4e3,
        featuredPriceUgx: 3e3,
        features: [
          "1 active product listing",
          "30 days public visibility",
          "Direct phone & WhatsApp buyer contact",
          "Search & district placement across Uganda"
        ]
      },
      agent: {
        id: "agent",
        name: "Bronze",
        tagline: "Cost-effective high-visibility tier with priority lead matching",
        feeUgx: 2e4,
        renewalFeeUgx: 1e4,
        durationDays: 30,
        listingQuantity: 1,
        allowedAccountTypes: "all",
        isActive: true,
        badge: "Bronze",
        boostPriceUgx: 7e3,
        featuredPriceUgx: 5e3,
        privileges: getDefaultPrivilegesForTier("bronze"),
        features: [
          "1 Bronze-priority product listing (free edit, replace & repost)",
          "Highlighted Bronze seller card",
          "30 days priority lead matching",
          "Zero sales commission"
        ]
      },
      business_pro: {
        id: "business_pro",
        name: "Business Pro Pack",
        tagline: "Multi-item or single-product promotion for verified Uganda shops",
        feeUgx: 35e3,
        renewalFeeUgx: 15e3,
        durationDays: 45,
        listingQuantity: 5,
        allowedAccountTypes: "all",
        isActive: true,
        badge: "Business Pro Pack",
        boostPriceUgx: 1e4,
        featuredPriceUgx: 8e3,
        privileges: getDefaultPrivilegesForTier("business_pro"),
        features: [
          "Up to 5 active product listings (free edit, delete, replace & repost)",
          "45 days extended marketplace duration",
          "Business storefront highlight",
          "Priority buyer inquiry routing"
        ]
      },
      business_golden: {
        id: "business_golden",
        name: "Business Golden",
        tagline: "Premium high-volume business tier with homepage & district priority",
        feeUgx: 65e3,
        renewalFeeUgx: 25e3,
        durationDays: 60,
        listingQuantity: 15,
        allowedAccountTypes: "all",
        isActive: true,
        badge: "Business Golden",
        boostPriceUgx: 15e3,
        featuredPriceUgx: 12e3,
        privileges: getDefaultPrivilegesForTier("business_golden"),
        features: [
          "Up to 15 active product listings (free edit, delete, replace & repost)",
          "60 days extended visibility",
          "Golden business placement across categories",
          "Priority WhatsApp & call lead alerts"
        ]
      },
      diamond: {
        id: "diamond",
        name: "Diamond",
        tagline: "Maximum nationwide spotlight for flagship listings & enterprise brands",
        feeUgx: 1e5,
        renewalFeeUgx: 4e4,
        durationDays: 90,
        listingQuantity: 30,
        allowedAccountTypes: "all",
        isActive: true,
        badge: "Diamond",
        boostPriceUgx: 2e4,
        featuredPriceUgx: 15e3,
        privileges: getDefaultPrivilegesForTier("diamond"),
        features: [
          "Up to 30 active listings (free edit, delete, replace & repost)",
          "90 days nationwide priority placement",
          "Top placement in search & categories",
          "Dedicated VIP marketplace visibility"
        ]
      }
    };
  }
});

// src/lib/withdrawalTariff.ts
function cloneDefaultWithdrawalTariff() {
  return DEFAULT_JJUMA_WITHDRAWAL_TARIFF.map((b) => ({ ...b }));
}
function formatTariffBandLabel(band) {
  return `UGX ${Number(band.minUgx || 0).toLocaleString()} - ${Number(band.maxUgx || 0).toLocaleString()}`;
}
function normalizeMarkupPercent(rawMarkupPercent) {
  if (rawMarkupPercent === void 0 || rawMarkupPercent === null || rawMarkupPercent === "") {
    return DEFAULT_KUMPI_MARKUP_PERCENT;
  }
  const num = Number(rawMarkupPercent);
  if (!Number.isFinite(num)) return DEFAULT_KUMPI_MARKUP_PERCENT;
  return Math.max(0, Math.min(100, Math.round(num * 100) / 100));
}
function calculateWithdrawalBreakdown(rawAmountUgx, rawTariffBands, rawMarkupPercent) {
  const bands = Array.isArray(rawTariffBands) && rawTariffBands.length > 0 ? [...rawTariffBands].map((b) => ({
    minUgx: Math.floor(Number(b.minUgx || 0)),
    maxUgx: Math.floor(Number(b.maxUgx || 0)),
    baseFeeUgx: Math.max(0, Math.round(Number(b.baseFeeUgx || 0)))
  })).filter((b) => b.minUgx >= 1 && b.maxUgx >= b.minUgx).sort((a, b) => a.minUgx - b.minUgx) : cloneDefaultWithdrawalTariff();
  const markupPercent = normalizeMarkupPercent(rawMarkupPercent);
  const minAllowedUgx = bands.length > 0 ? bands[0].minUgx : 1;
  const maxAllowedUgx = bands.length > 0 ? bands[bands.length - 1].maxUgx : 5e6;
  const numericAmount = Number(rawAmountUgx);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || !Number.isInteger(numericAmount)) {
    return {
      valid: false,
      reason: "Enter a whole-number withdrawal amount in UGX.",
      minAllowedUgx,
      maxAllowedUgx,
      band: null,
      bandLabel: "",
      amountUgx: Number.isFinite(numericAmount) && numericAmount > 0 ? Math.floor(numericAmount) : 0,
      baseFeeUgx: 0,
      markupPercent,
      kumpiMarkupUgx: 0,
      totalFeeUgx: 0,
      netAmountUgx: 0
    };
  }
  const amountUgx = Math.floor(numericAmount);
  const matched = bands.find((b) => amountUgx >= b.minUgx && amountUgx <= b.maxUgx) || null;
  if (!matched) {
    return {
      valid: false,
      reason: amountUgx < minAllowedUgx || amountUgx > maxAllowedUgx ? `Withdrawal amount must be between UGX ${minAllowedUgx.toLocaleString()} and UGX ${maxAllowedUgx.toLocaleString()}.` : `No configured withdrawal tariff band covers UGX ${amountUgx.toLocaleString()}.`,
      minAllowedUgx,
      maxAllowedUgx,
      band: null,
      bandLabel: "",
      amountUgx,
      baseFeeUgx: 0,
      markupPercent,
      kumpiMarkupUgx: 0,
      totalFeeUgx: 0,
      netAmountUgx: 0
    };
  }
  const baseFeeUgx = Math.max(0, Math.round(matched.baseFeeUgx));
  const kumpiMarkupUgx = Math.max(0, Math.round(baseFeeUgx * markupPercent / 100));
  const totalFeeUgx = baseFeeUgx + kumpiMarkupUgx;
  const netAmountUgx = amountUgx - totalFeeUgx;
  const bandLabel = formatTariffBandLabel(matched);
  if (netAmountUgx <= 0) {
    return {
      valid: false,
      reason: `Withdrawal amount (UGX ${amountUgx.toLocaleString()}) must exceed the total withdrawal fee of UGX ${totalFeeUgx.toLocaleString()}.`,
      minAllowedUgx,
      maxAllowedUgx,
      band: matched,
      bandLabel,
      amountUgx,
      baseFeeUgx,
      markupPercent,
      kumpiMarkupUgx,
      totalFeeUgx,
      netAmountUgx: 0
    };
  }
  return {
    valid: true,
    minAllowedUgx,
    maxAllowedUgx,
    band: matched,
    bandLabel,
    amountUgx,
    baseFeeUgx,
    markupPercent,
    kumpiMarkupUgx,
    totalFeeUgx,
    netAmountUgx
  };
}
var DEFAULT_KUMPI_MARKUP_PERCENT, DEFAULT_JJUMA_WITHDRAWAL_TARIFF;
var init_withdrawalTariff = __esm({
  "src/lib/withdrawalTariff.ts"() {
    DEFAULT_KUMPI_MARKUP_PERCENT = 20;
    DEFAULT_JJUMA_WITHDRAWAL_TARIFF = [
      { minUgx: 1, maxUgx: 19999, baseFeeUgx: 1e3 },
      { minUgx: 2e4, maxUgx: 5e4, baseFeeUgx: 1500 },
      { minUgx: 50001, maxUgx: 1e5, baseFeeUgx: 2e3 },
      { minUgx: 100001, maxUgx: 125e3, baseFeeUgx: 2500 },
      { minUgx: 125001, maxUgx: 2e5, baseFeeUgx: 3500 },
      { minUgx: 200001, maxUgx: 3e5, baseFeeUgx: 5e3 },
      { minUgx: 300001, maxUgx: 4e5, baseFeeUgx: 6500 },
      { minUgx: 400001, maxUgx: 5e5, baseFeeUgx: 8e3 },
      { minUgx: 500001, maxUgx: 6e5, baseFeeUgx: 9500 },
      { minUgx: 600001, maxUgx: 7e5, baseFeeUgx: 11e3 },
      { minUgx: 700001, maxUgx: 8e5, baseFeeUgx: 12500 },
      { minUgx: 800001, maxUgx: 9e5, baseFeeUgx: 14e3 },
      { minUgx: 900001, maxUgx: 1e6, baseFeeUgx: 16e3 },
      { minUgx: 1000001, maxUgx: 125e4, baseFeeUgx: 2e4 },
      { minUgx: 1250001, maxUgx: 15e5, baseFeeUgx: 24e3 },
      { minUgx: 1500001, maxUgx: 175e4, baseFeeUgx: 28e3 },
      { minUgx: 1750001, maxUgx: 2e6, baseFeeUgx: 32e3 },
      { minUgx: 2000001, maxUgx: 25e5, baseFeeUgx: 4e4 },
      { minUgx: 2500001, maxUgx: 3e6, baseFeeUgx: 48e3 },
      { minUgx: 3000001, maxUgx: 35e5, baseFeeUgx: 56e3 },
      { minUgx: 3500001, maxUgx: 4e6, baseFeeUgx: 64e3 },
      { minUgx: 4000001, maxUgx: 45e5, baseFeeUgx: 72e3 },
      { minUgx: 4500001, maxUgx: 5e6, baseFeeUgx: 8e4 }
    ];
  }
});

// server/firebaseJwt.ts
import crypto from "crypto";
function isAllowedGmailEmail(email) {
  if (typeof email !== "string") return false;
  const clean = email.trim().toLowerCase();
  if (!clean || clean.length > 254) return false;
  return GMAIL_ONLY_RE.test(clean);
}
function decodeBase64UrlToBuffer(segment) {
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - padded.length % 4) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64");
}
async function loadFirebasePublicKeys(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && jwkCache && now < jwkCache.expiresAtMs && jwkCache.keys.size > 0) {
    return jwkCache.keys;
  }
  let lastStatus = 0;
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(GOOGLE_JWK_URL, {
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      if (res.ok) {
        const cc = res.headers.get("cache-control") || "";
        const maxAgeMatch = cc.match(/max-age=(\d+)/i);
        const ttlMs = maxAgeMatch ? Math.max(60, Math.min(21600, Number(maxAgeMatch[1]))) * 1e3 : 3600 * 1e3;
        const data = await res.json();
        const map = /* @__PURE__ */ new Map();
        for (const jwk of data.keys || []) {
          if (jwk && typeof jwk.kid === "string") {
            try {
              const keyObj = crypto.createPublicKey({ key: jwk, format: "jwk" });
              map.set(jwk.kid, keyObj);
            } catch {
            }
          }
        }
        if (map.size > 0) {
          jwkCache = { keys: map, expiresAtMs: now + ttlMs };
          return map;
        }
      } else {
        lastStatus = res.status;
      }
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  if (!forceRefresh && jwkCache?.keys.size) return jwkCache.keys;
  throw lastErr instanceof Error ? lastErr : new Error(`Failed to load Firebase public keys (${lastStatus || "network_error"})`);
}
function isAllowedBrowserOrigin(origin, extraAllowedOrigins) {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if (u.protocol === "capacitor:" || u.protocol === "ionic:") return true;
    if ((u.protocol === "http:" || u.protocol === "https:") && (host === "localhost" || host === "127.0.0.1")) {
      return true;
    }
    if (u.protocol !== "https:") return false;
    const rawExtra = extraAllowedOrigins ?? process.env.ALLOWED_ORIGINS ?? "";
    if (rawExtra) {
      const extra = String(rawExtra).split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
      if (extra.includes(origin.toLowerCase()) || extra.includes(host)) return true;
    }
    return host === "kumpimarketuganda.com" || host === "www.kumpimarketuganda.com" || host.endsWith(".kumpimarketuganda.com") || host === "kumpimarketaccountworker.saviorquest3.workers.dev" || host.endsWith(".pages.dev") || host.endsWith(".run.app");
  } catch {
    return false;
  }
}
function getCorsHeaders(originHeader, methods = "GET, POST, DELETE, OPTIONS", extraAllowedOrigins) {
  const origin = (Array.isArray(originHeader) ? originHeader[0] : originHeader || "").trim();
  const headers = {
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Cache-Control, X-Admin-Passcode-Token",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
  if (origin && isAllowedBrowserOrigin(origin, extraAllowedOrigins)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}
async function verifyFirebaseIdTokenDetailed(token) {
  if (!token || typeof token !== "string") return { auth: null, jwkUnavailable: false };
  const clean = token.trim();
  if (!clean || clean.length > MAX_BEARER_TOKEN_CHARS) return { auth: null, jwkUnavailable: false };
  const parts = clean.split(".");
  if (parts.length !== 3) return { auth: null, jwkUnavailable: false };
  try {
    const header = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString("utf8"));
    if (header.alg !== "RS256" || !header.kid) return { auth: null, jwkUnavailable: false };
    if (header.typ && header.typ !== "JWT") return { auth: null, jwkUnavailable: false };
    const payload = JSON.parse(decodeBase64UrlToBuffer(parts[1]).toString("utf8"));
    const nowSec = Math.floor(Date.now() / 1e3);
    const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
    if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== expectedIss) return { auth: null, jwkUnavailable: false };
    if (typeof payload.sub !== "string" || !/^[A-Za-z0-9_.:-]{4,128}$/.test(payload.sub)) return { auth: null, jwkUnavailable: false };
    if (payload.user_id !== void 0 && payload.user_id !== payload.sub) return { auth: null, jwkUnavailable: false };
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= nowSec) return { auth: null, jwkUnavailable: false };
    if (typeof payload.iat !== "number" || !Number.isFinite(payload.iat) || payload.iat > nowSec + 300) return { auth: null, jwkUnavailable: false };
    if (typeof payload.auth_time !== "number" || !Number.isFinite(payload.auth_time) || payload.auth_time <= 0 || payload.auth_time > nowSec + 300) {
      return { auth: null, jwkUnavailable: false };
    }
    let keys;
    try {
      keys = await loadFirebasePublicKeys(false);
    } catch {
      return { auth: null, jwkUnavailable: true };
    }
    let pubKey = keys.get(header.kid);
    if (!pubKey) {
      try {
        keys = await loadFirebasePublicKeys(true);
      } catch {
        return { auth: null, jwkUnavailable: true };
      }
      pubKey = keys.get(header.kid);
    }
    if (!pubKey) return { auth: null, jwkUnavailable: false };
    const signedContent = Buffer.from(`${parts[0]}.${parts[1]}`, "utf8");
    const signature = decodeBase64UrlToBuffer(parts[2]);
    const valid = crypto.verify("RSA-SHA256", signedContent, pubKey, signature);
    if (!valid) return { auth: null, jwkUnavailable: false };
    return {
      jwkUnavailable: false,
      auth: {
        uid: payload.sub,
        email: typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "",
        emailVerified: Boolean(payload.email_verified),
        name: typeof payload.name === "string" ? payload.name.trim() : void 0,
        picture: typeof payload.picture === "string" ? payload.picture.trim() : void 0,
        signInProvider: typeof payload.firebase?.sign_in_provider === "string" ? payload.firebase.sign_in_provider : void 0
      }
    };
  } catch {
    return { auth: null, jwkUnavailable: false };
  }
}
async function verifyFirebaseIdToken(token) {
  const result = await verifyFirebaseIdTokenDetailed(token);
  return result.auth;
}
function extractBearerToken(authHeader) {
  if (!authHeader) return null;
  const val = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!val || typeof val !== "string") return null;
  if (val.length > MAX_BEARER_TOKEN_CHARS + 16) return null;
  const match = val.match(/^Bearer\s+([^\s]+)$/i);
  return match && match[1].length <= MAX_BEARER_TOKEN_CHARS ? match[1].trim() : null;
}
function isAdminToken(auth) {
  return Boolean(auth && auth.emailVerified && auth.email && auth.email.toLowerCase() === ADMIN_EMAIL);
}
function encodeBase64Url(buf) {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function hashAdminPasscode(passcode) {
  const saltBytes = crypto.randomBytes(16);
  const saltHex = saltBytes.toString("hex");
  const dk = crypto.pbkdf2Sync(passcode, saltBytes, ADMIN_PASSCODE_PBKDF2_ITERATIONS, 32, "sha256");
  const hashHex = dk.toString("hex");
  return {
    salt: saltHex,
    passcodeHash: `pbkdf2_sha256$${ADMIN_PASSCODE_PBKDF2_ITERATIONS}$${saltHex}$${hashHex}`
  };
}
function verifyAdminPasscodeHash(passcode, storedHash) {
  if (!passcode || !storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 1e4 || iterations > 5e5) return false;
  if (!/^[0-9a-f]{32}$/i.test(saltHex) || !/^[0-9a-f]{64}$/i.test(expectedHex)) return false;
  try {
    const saltBytes = Buffer.from(saltHex, "hex");
    const expectedBytes = Buffer.from(expectedHex, "hex");
    const actualBytes = crypto.pbkdf2Sync(passcode, saltBytes, iterations, 32, "sha256");
    if (actualBytes.length !== expectedBytes.length) return false;
    return crypto.timingSafeEqual(actualBytes, expectedBytes);
  } catch {
    return false;
  }
}
function verifyWalletPinHash(pin, storedHash) {
  return verifyAdminPasscodeHash(pin, storedHash);
}
function constantTimeCompareStrings(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  const ha = crypto.createHash("sha256").update(a, "utf8").digest();
  const hb = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}
function signAdminUnlockToken(auth, hmacSecret, ttlSec = ADMIN_UNLOCK_TOKEN_TTL_SEC) {
  const nowSec = Math.floor(Date.now() / 1e3);
  const expSec = nowSec + Math.max(60, ttlSec);
  const payload = {
    uid: auth.uid,
    email: auth.email.toLowerCase(),
    scope: "admin_panel",
    iat: nowSec,
    exp: expSec
  };
  const encodedPayload = encodeBase64Url(Buffer.from(JSON.stringify(payload), "utf8"));
  const sig = crypto.createHmac("sha256", hmacSecret).update(encodedPayload, "utf8").digest();
  const unlockToken = `${encodedPayload}.${encodeBase64Url(sig)}`;
  return {
    unlockToken,
    expiresAt: new Date(expSec * 1e3).toISOString()
  };
}
function verifyAdminUnlockToken(tokenHeader, auth, hmacSecret) {
  if (!auth || !isAdminToken(auth) || !hmacSecret || !tokenHeader) return false;
  const raw = (Array.isArray(tokenHeader) ? tokenHeader[0] : tokenHeader).trim();
  if (!raw || raw.length > 2048) return false;
  const parts = raw.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  try {
    const expectedSig = crypto.createHmac("sha256", hmacSecret).update(parts[0], "utf8").digest();
    const actualSig = decodeBase64UrlToBuffer(parts[1]);
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      return false;
    }
    const payload = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString("utf8"));
    const nowSec = Math.floor(Date.now() / 1e3);
    if (payload.scope !== "admin_panel") return false;
    if (payload.uid !== auth.uid) return false;
    if (String(payload.email || "").toLowerCase() !== auth.email.toLowerCase()) return false;
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) return false;
    if (typeof payload.iat !== "number" || payload.iat > nowSec + 60) return false;
    return true;
  } catch {
    return false;
  }
}
var FIREBASE_PROJECT_ID, ADMIN_EMAIL, GMAIL_ONLY_RE, GMAIL_ONLY_ERROR, GOOGLE_JWK_URL, jwkCache, MAX_BEARER_TOKEN_CHARS, ADMIN_PASSCODE_PBKDF2_ITERATIONS, ADMIN_UNLOCK_TOKEN_TTL_SEC;
var init_firebaseJwt = __esm({
  "server/firebaseJwt.ts"() {
    FIREBASE_PROJECT_ID = "kumpimarketuganda";
    ADMIN_EMAIL = "saviorquest3@gmail.com";
    GMAIL_ONLY_RE = /^[^\s@]+@gmail\.com$/i;
    GMAIL_ONLY_ERROR = "Only @gmail.com email addresses are allowed.";
    GOOGLE_JWK_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
    jwkCache = null;
    MAX_BEARER_TOKEN_CHARS = 16384;
    ADMIN_PASSCODE_PBKDF2_ITERATIONS = 1e5;
    ADMIN_UNLOCK_TOKEN_TTL_SEC = 12 * 60 * 60;
  }
});

// server/db.ts
var db_exports = {};
__export(db_exports, {
  Database: () => Database,
  db: () => db
});
import crypto2 from "crypto";
import fs from "fs";
import path from "path";
var DATA_DIR, DB_FILE, defaultSettings, defaultUsers, defaultCategories, defaultListings, defaultPayments, defaultWantedRequests, defaultConversations, defaultReports, defaultAuditLogs, Database, db;
var init_db = __esm({
  "server/db.ts"() {
    init_packages();
    init_withdrawalTariff();
    init_firebaseJwt();
    DATA_DIR = path.resolve(process.cwd(), "data");
    DB_FILE = path.join(DATA_DIR, "database.json");
    defaultSettings = {
      siteName: "Kumpi Market Uganda",
      tagline: "Buy & Sell. Connect. Grow. Anyone can post \u2022 Buyers connect directly with sellers",
      defaultCurrency: "UGX",
      standardListingFeeUgx: 5e3,
      renewalFeeUgx: 2e3,
      standardDurationDays: 30,
      autoApprovePaidListings: true,
      mtnMomoEnabled: true,
      airtelMoneyEnabled: true,
      cardPaymentsEnabled: true,
      sandboxMode: true,
      hostedCheckoutEnabled: true,
      freePostingEnabled: false,
      freeRenewalEnabled: false,
      freeRenewalLimitPerUser: 1,
      freeRenewalPromoId: "promo_1",
      heroNotice: "Notice: Platform requires small publication fee to stop spam & fraud. Buyers contact sellers directly with zero middleman fees.",
      freeBoostEnabled: false,
      boostBannerDurationDays: 14,
      boostBannerRotationSeconds: 5,
      packages: DEFAULT_LISTING_PACKAGES,
      ambassadorCommissionPercent: 5,
      ambassadorMinWithdrawalUgx: 1e4,
      ambassadorWithdrawalFeeUgx: 500,
      ambassadorQualifyingPackages: [
        "standard",
        "featured",
        "boosted",
        "urgent",
        "agent",
        "bronze",
        "business_pro",
        "business_golden",
        "diamond",
        "renew"
      ],
      ambassadorRequireManualApproval: true,
      ambassadorProgramEnabled: true
    };
    defaultUsers = [
      {
        id: "bpzCx5PnIcQTJKRuq6GHl9mHCnN2",
        name: "Savior Quest",
        email: "saviorquest3@gmail.com",
        role: "admin",
        phone: "+256 700 123 456",
        whatsapp: "256700123456",
        district: "Kampala",
        businessName: "FindIt Super Administrator",
        isVerified: true,
        joinedDate: "2025-01-01",
        avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=SQ&backgroundColor=059669"
      },
      {
        id: "user_admin",
        name: "Grace Kyomugisha",
        email: "admin@findit.ug",
        role: "seller",
        phone: "+256 782 100 000",
        whatsapp: "256782100000",
        district: "Kampala",
        businessName: "FindIt Market Support",
        isVerified: true,
        joinedDate: "2025-01-10",
        avatarUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80"
      },
      {
        id: "user_seller_tech",
        name: "Dennis Okello",
        email: "okello@techzone.ug",
        role: "seller",
        phone: "+256 772 450 120",
        whatsapp: "256772450120",
        district: "Kampala",
        businessName: "Kampala Gadget Masters",
        isVerified: true,
        joinedDate: "2025-03-15",
        avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80"
      },
      {
        id: "user_seller_agri",
        name: "Joseph Mwesigwa",
        email: "mwesigwa@agripro.ug",
        role: "seller",
        phone: "+256 701 889 340",
        whatsapp: "256701889340",
        district: "Mbarara",
        businessName: "Western Organic Farms Ltd",
        isVerified: true,
        joinedDate: "2025-04-02",
        avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80"
      },
      {
        id: "user_buyer_sarah",
        name: "Sarah Namubiru",
        email: "sarah.namubiru@gmail.com",
        role: "buyer",
        phone: "+256 755 990 114",
        whatsapp: "256755990114",
        district: "Wakiso",
        isVerified: true,
        joinedDate: "2025-05-18",
        avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
      }
    ];
    defaultCategories = [
      {
        id: "cat_electronics",
        name: "Electronics and computers",
        slug: "electronics-computers",
        icon: "Laptop",
        description: "Laptops, desktops, audio gear, TVs, and computer parts",
        listingFeeUgx: 5e3,
        subcategories: ["Laptops", "Desktop PCs", "Computer Accessories", "Audio & Speakers", "TV & Monitors", "Printers & Scanners"],
        fields: [
          { name: "brand", label: "Brand", type: "text", required: true },
          { name: "model", label: "Model", type: "text" },
          { name: "ram", label: "RAM / Memory", type: "select", options: ["4GB", "8GB", "16GB", "32GB", "64GB+"] },
          { name: "storage", label: "Storage Capacity", type: "select", options: ["128GB SSD", "256GB SSD", "512GB SSD", "1TB SSD", "1TB HDD", "2TB+"] },
          { name: "warranty", label: "Warranty Remaining", type: "select", options: ["None", "1 Month", "3 Months", "6 Months", "1 Year+"] }
        ]
      },
      {
        id: "cat_phones",
        name: "Phones and accessories",
        slug: "phones-accessories",
        icon: "Smartphone",
        description: "Smartphones, feature phones, tablets, smartwatches, and accessories",
        listingFeeUgx: 5e3,
        subcategories: ["Smartphones", "Feature Phones", "Tablets & iPads", "Smartwatches", "Cases & Chargers"],
        fields: [
          { name: "brand", label: "Brand", type: "select", options: ["Apple", "Samsung", "Tecno", "Infinix", "Xiaomi", "Google Pixel", "Oppo", "Huawei", "Other"], required: true },
          { name: "storage", label: "Storage", type: "select", options: ["64GB", "128GB", "256GB", "512GB", "1TB"] },
          { name: "simType", label: "SIM Type", type: "select", options: ["Single SIM", "Dual SIM", "eSIM + Physical SIM"] }
        ]
      },
      {
        id: "cat_vehicles",
        name: "Vehicles and motorcycles",
        slug: "vehicles-motorcycles",
        icon: "Car",
        description: "Cars, boda bodas, trucks, tractors, and genuine spare parts",
        listingFeeUgx: 1e4,
        subcategories: ["Cars & SUVs", "Motorcycles & Boda Bodas", "Commercial Trucks & Vans", "Tractors & Machinery", "Auto Parts & Tyres"],
        fields: [
          { name: "make", label: "Make / Brand", type: "text", required: true },
          { name: "model", label: "Model", type: "text", required: true },
          { name: "year", label: "Year of Manufacture", type: "number", required: true },
          { name: "mileage", label: "Mileage (km)", type: "number", unit: "km" },
          { name: "transmission", label: "Transmission", type: "select", options: ["Automatic", "Manual"] },
          { name: "fuelType", label: "Fuel Type", type: "select", options: ["Petrol", "Diesel", "Hybrid", "Electric"] }
        ]
      },
      {
        id: "cat_property_sale",
        name: "Property for sale",
        slug: "property-for-sale",
        icon: "Building2",
        description: "Residential houses, commercial estates, and apartment blocks",
        listingFeeUgx: 15e3,
        subcategories: ["Residential Houses", "Commercial Buildings", "Apartments & Condos", "Warehouses"],
        fields: [
          { name: "propertyType", label: "Property Type", type: "select", options: ["Bungalow", "Mansion", "Commercial Mall", "Apartment Unit", "Store/Warehouse"] },
          { name: "bedrooms", label: "Bedrooms", type: "number" },
          { name: "bathrooms", label: "Bathrooms", type: "number" },
          { name: "titleDeed", label: "Land Title Status", type: "select", options: ["Mailo Title Ready", "Freehold Title Ready", "Leasehold", "Customary"] }
        ]
      },
      {
        id: "cat_rentals",
        name: "Houses and rooms for rent",
        slug: "houses-rooms-for-rent",
        icon: "Home",
        description: "Furnished & unfurnished apartments, self-contained rooms, and shops",
        listingFeeUgx: 8e3,
        subcategories: ["Self-contained Apartments", "Single Rooms", "Furnished Airbnbs", "Commercial Retail Shops", "Office Suites"],
        fields: [
          { name: "rentPeriod", label: "Rent Frequency", type: "select", options: ["Per Month", "Per Day", "Per Year"] },
          { name: "bedrooms", label: "Bedrooms", type: "number" },
          { name: "waterElectricity", label: "Utilities Included", type: "select", options: ["Yaka & National Water Pre-installed", "Inclusive in Rent", "Separate Meter"] }
        ]
      },
      {
        id: "cat_land",
        name: "Land and plots",
        slug: "land-and-plots",
        icon: "MapPin",
        description: "Residential surveyed plots, commercial acreage, and agricultural farms",
        listingFeeUgx: 1e4,
        subcategories: ["Surveyed 50x100 Plots", "100x100 Plots", "Commercial Highway Land", "Agricultural Farm Land (Acres)"],
        fields: [
          { name: "plotSize", label: "Size / Dimensions", type: "text", required: true },
          { name: "tenureType", label: "Tenure", type: "select", options: ["Private Mailo Title", "Freehold Title", "Kabaka Land (Buganda Land Board)", "Leasehold"] },
          { name: "waterPowerDistance", label: "Utility Proximity", type: "select", options: ["On Site (Power & Piped Water)", "Within 100 meters", "Off-grid"] }
        ]
      },
      {
        id: "cat_furniture",
        name: "Furniture and home appliances",
        slug: "furniture-home-appliances",
        icon: "Armchair",
        description: "Sofas, orthopaedic beds, refrigerators, cookers, and solar systems",
        listingFeeUgx: 5e3,
        subcategories: ["Living Room Sets", "Beds & Mattresses", "Kitchen Appliances", "Solar Power Systems", "Refrigerators & Freezers"],
        fields: [
          { name: "material", label: "Material", type: "text" },
          { name: "powerSource", label: "Power Source", type: "select", options: ["Electric 240V", "Solar DC", "Gas", "Dual Fuel", "Not Applicable"] }
        ]
      },
      {
        id: "cat_agriculture",
        name: "Agriculture and farm produce",
        slug: "agriculture-farm-produce",
        icon: "Wheat",
        description: "Fresh grains, organic coffee beans, matooke, honey, and farm inputs",
        listingFeeUgx: 4e3,
        subcategories: ["Coffee & Cocoa", "Maize & Cereals", "Beans & Pulses", "Bananas & Tubers", "Animal Feeds & Fertilizers", "Seedlings & Seeds"],
        fields: [
          { name: "produceType", label: "Crop / Produce Name", type: "text", required: true },
          { name: "quantityAvailable", label: "Quantity Available", type: "text", required: true },
          { name: "minimumOrder", label: "Minimum Order", type: "text" },
          { name: "pickupDistrict", label: "Farm Location / Collection Point", type: "text", required: true }
        ]
      },
      {
        id: "cat_livestock",
        name: "Livestock and poultry",
        slug: "livestock-poultry",
        icon: "Egg",
        description: "Dairy cows, beef bulls, goats, pigs, Kuroiler chicks, and eggs",
        listingFeeUgx: 5e3,
        subcategories: ["Dairy Cattle (Friesian / Jersey)", "Goats (Boer / Local)", "Piggery Breeds", "Layers & Broiler Chickens", "Fish Farming (Tilapia / Catfish)"],
        fields: [
          { name: "breed", label: "Breed", type: "text", required: true },
          { name: "ageMonths", label: "Age / Stage", type: "text" },
          { name: "vaccinationStatus", label: "Vaccination Status", type: "select", options: ["Fully Vaccinated with Veterinary Card", "Partially Vaccinated", "Buyer to Vaccinate"] }
        ]
      },
      {
        id: "cat_hardware",
        name: "Building materials and hardware",
        slug: "building-materials-hardware",
        icon: "Hammer",
        description: "Cement, iron sheets, steel bars, timber, tiles, and plumbing supplies",
        listingFeeUgx: 6e3,
        subcategories: ["Cement & Aggregates", "Iron Sheets & Roofing", "Steel TMT Bars", "Pipes & Sanitaryware", "Timber & Board"],
        fields: [
          { name: "brandOrOrigin", label: "Brand / Manufacturer", type: "text" },
          { name: "deliveryAvailable", label: "Site Delivery Available?", type: "select", options: ["Yes, Free Delivery within District", "Yes, Transport at Buyer Cost", "Self-Pickup Only"] }
        ]
      },
      {
        id: "cat_services",
        name: "Professional services",
        slug: "professional-services",
        icon: "Briefcase",
        description: "Accounting, legal, IT & software, graphic design, and surveying",
        listingFeeUgx: 5e3,
        subcategories: ["IT & Web Development", "Bookkeeping & Tax", "Land Surveying", "Architectural Design", "Marketing & Media"],
        fields: [
          { name: "experienceYears", label: "Years of Experience", type: "number" },
          { name: "pricingModel", label: "Pricing Model", type: "select", options: ["Per Project", "Hourly Rate", "Consultation Basis"] }
        ]
      },
      {
        id: "cat_repairs",
        name: "Repairs and maintenance",
        slug: "repairs-maintenance",
        icon: "Wrench",
        description: "Phone repair, electricians, plumbers, generator servicing, and auto mechanics",
        listingFeeUgx: 4e3,
        subcategories: ["Electronics Repair", "Vehicle Mechanics", "Electrical Installation", "Plumbing & Drainage", "Carpentry"],
        fields: [
          { name: "serviceArea", label: "Service Coverage Area", type: "text", required: true },
          { name: "calloutAvailable", label: "Mobile / Home Callout", type: "select", options: ["Yes, We Travel to Client", "Workshop Visit Only"] }
        ]
      }
    ];
    defaultListings = [];
    defaultPayments = [];
    defaultWantedRequests = [];
    defaultConversations = [];
    defaultReports = [];
    defaultAuditLogs = [
      {
        id: "log_001",
        actorId: "user_admin",
        actorName: "Grace Kyomugisha",
        actorRole: "admin",
        action: "PLATFORM_INITIALIZATION",
        targetType: "setting",
        targetId: "config",
        details: "Initialized FindIt Market Uganda platform settings and fee structures.",
        timestamp: "2026-10-15T09:00:00.000Z"
      },
      {
        id: "log_002",
        actorId: "user_seller_tech",
        actorName: "Dennis Okello",
        actorRole: "seller",
        action: "PAYMENT_CONFIRMED",
        targetType: "payment",
        targetId: "pay_txn_001",
        details: 'Paid UGX 15,000 via MTN MoMo for Featured listing: MacBook Pro 14"',
        timestamp: "2026-10-18T09:59:04.000Z"
      }
    ];
    Database = class {
      constructor(customDbFile) {
        this.persistTimeout = null;
        this.dataVersion = Date.now();
        this.pendingFirestorePurgeIds = /* @__PURE__ */ new Set();
        this.dbFile = customDbFile ? path.resolve(customDbFile) : DB_FILE;
        this.data = this.loadData();
        this.purgeExpiredListings();
      }
      loadData() {
        try {
          const targetDir = path.dirname(this.dbFile);
          if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
          }
          if (fs.existsSync(this.dbFile)) {
            const raw = JSON.parse(fs.readFileSync(this.dbFile, "utf-8"));
            const existingIds = new Set((raw.listings || []).map((l) => l.id));
            let modified = false;
            const beforeCount = (raw.listings || []).length;
            raw.listings = (raw.listings || []).filter((l) => !(l.status === "awaiting_payment" && (!l.feePaidUgx || l.feePaidUgx === 0) && !l.isFreeListing && l.paymentProvider !== "free_posting"));
            if (raw.listings.length !== beforeCount) {
              modified = true;
            }
            if (!Array.isArray(raw.freeRenewalClaims)) {
              raw.freeRenewalClaims = [];
              modified = true;
            }
            if (!Array.isArray(raw.privacyRequests)) {
              raw.privacyRequests = [];
              modified = true;
            }
            if (!Array.isArray(raw.adminPasscodes)) {
              raw.adminPasscodes = [];
              modified = true;
            }
            if (!Array.isArray(raw.packageSubscriptions)) {
              raw.packageSubscriptions = [];
              modified = true;
            }
            if (!raw.subscriptionPaymentLocks || typeof raw.subscriptionPaymentLocks !== "object") {
              raw.subscriptionPaymentLocks = {};
              modified = true;
            }
            if (!Array.isArray(raw.subscriptionAuditLogs)) {
              raw.subscriptionAuditLogs = [];
              modified = true;
            }
            if (!Array.isArray(raw.ambassadorReferrals)) {
              raw.ambassadorReferrals = [];
              modified = true;
            }
            if (!Array.isArray(raw.ambassadorCommissions)) {
              raw.ambassadorCommissions = [];
              modified = true;
            }
            if (!raw.ambassadorCommissions.some((c) => c.id === "comm_admin_grant_10000")) {
              raw.ambassadorCommissions.unshift({
                id: "comm_admin_grant_10000",
                referrerId: "bpzCx5PnIcQTJKRuq6GHl9mHCnN2",
                referredUserId: "system_admin_grant",
                referredUserName: "Admin Wallet Top-up",
                paymentId: "pay_admin_wallet_grant_10000",
                packageId: "diamond",
                packageName: "Admin Wallet Credit (UGX 10,000)",
                packageFeeUgx: 2e5,
                commissionPercent: 5,
                commissionUgx: 1e4,
                status: "approved",
                createdAt: "2026-12-12T02:00:00.000Z"
              });
              modified = true;
            }
            if (!Array.isArray(raw.ambassadorWithdrawals)) {
              raw.ambassadorWithdrawals = [];
              modified = true;
            }
            if (!Array.isArray(raw.ambassadorAuditLogs)) {
              raw.ambassadorAuditLogs = [];
              modified = true;
            }
            if (!Array.isArray(raw.processedWebhookEventIds)) {
              raw.processedWebhookEventIds = [];
              modified = true;
            }
            if (Array.isArray(raw.users)) {
              raw.users = raw.users.map((u) => {
                if (!u || typeof u !== "object") return u;
                const next = { ...u };
                if ("password" in next) {
                  delete next.password;
                  modified = true;
                }
                if (next.role === "admin" && String(next.email || "").trim().toLowerCase() !== "saviorquest3@gmail.com") {
                  next.role = "seller";
                  modified = true;
                }
                return next;
              });
            }
            raw.settings = {
              ...defaultSettings,
              ...raw.settings || {},
              packages: normalizePackagesMap(raw.settings?.packages, raw.settings)
            };
            if (modified) {
              this.saveData(raw);
            }
            return raw;
          }
        } catch (e) {
          console.error("Error reading database file, using defaults", e);
        }
        const initialData = {
          settings: defaultSettings,
          users: defaultUsers,
          categories: defaultCategories,
          listings: defaultListings,
          payments: defaultPayments,
          wantedRequests: defaultWantedRequests,
          conversations: defaultConversations,
          reports: defaultReports,
          auditLogs: defaultAuditLogs,
          searchLogs: [],
          freeRenewalClaims: [],
          privacyRequests: [],
          adminPasscodes: [],
          packageSubscriptions: [],
          subscriptionPaymentLocks: {},
          subscriptionAuditLogs: [],
          ambassadorReferrals: [],
          ambassadorCommissions: [],
          ambassadorWithdrawals: [],
          ambassadorAuditLogs: [],
          processedWebhookEventIds: []
        };
        this.saveData(initialData);
        return initialData;
      }
      getDataVersion() {
        return this.dataVersion;
      }
      saveData(data) {
        this.dataVersion += 1;
        try {
          const targetDir = path.dirname(this.dbFile);
          if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
          }
          fs.writeFileSync(this.dbFile, JSON.stringify(data, null, 2), "utf-8");
        } catch (e) {
          console.error("Failed to persist database file", e);
        }
      }
      persist() {
        this.dataVersion += 1;
        if (this.persistTimeout) return;
        this.persistTimeout = setTimeout(() => {
          this.persistTimeout = null;
          try {
            const targetDir = path.dirname(this.dbFile);
            if (!fs.existsSync(targetDir)) {
              fs.mkdirSync(targetDir, { recursive: true });
            }
            fs.promises.writeFile(this.dbFile, JSON.stringify(this.data, null, 2), "utf-8").catch((err) => {
              console.error("Async persist error:", err);
            });
          } catch (e) {
            console.error("Persist error:", e);
          }
        }, 150);
      }
      // --- Settings ---
      getSettings() {
        return {
          ...this.data.settings,
          packages: normalizePackagesMap(this.data.settings.packages, this.data.settings)
        };
      }
      updateSettings(patch, actor) {
        const existingPackages = normalizePackagesMap(this.data.settings.packages, this.data.settings);
        let mergedPackages = existingPackages;
        if (patch.packages) {
          mergedPackages = { ...existingPackages };
          for (const [key, pkgVal] of Object.entries(patch.packages)) {
            mergedPackages[key] = {
              ...existingPackages[key] || {},
              ...pkgVal,
              id: key
            };
          }
        }
        this.data.settings = {
          ...this.data.settings,
          ...patch,
          packages: mergedPackages
        };
        this.addAuditLog({
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "UPDATE_SETTINGS",
          targetType: "setting",
          targetId: "settings",
          details: `Updated settings: ${Object.keys(patch).join(", ")}`
        });
        this.saveData(this.data);
        return this.getSettings();
      }
      // --- Users ---
      getUsers() {
        return this.data.users;
      }
      getUser(id) {
        return this.data.users.find((u) => u.id === id);
      }
      getUserByEmail(email) {
        return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      }
      getUserByPhone(phone) {
        const clean = phone.replace(/[^0-9]/g, "");
        return this.data.users.find((u) => {
          const uClean = (u.phone || "").replace(/[^0-9]/g, "");
          return uClean && clean && (uClean.endsWith(clean.slice(-9)) || clean.endsWith(uClean.slice(-9)));
        });
      }
      createUser(user) {
        const newUser = {
          ...user,
          id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          joinedDate: (/* @__PURE__ */ new Date()).toISOString()
        };
        this.data.users.push(newUser);
        this.persist();
        return newUser;
      }
      updateUser(id, patch) {
        const index = this.data.users.findIndex((u) => u.id === id);
        if (index === -1) return void 0;
        this.data.users[index] = { ...this.data.users[index], ...patch };
        this.persist();
        return this.data.users[index];
      }
      upsertUserRecord(user) {
        const cleanEmail = (user.email || "").trim().toLowerCase();
        const index = this.data.users.findIndex(
          (u) => u.id === user.id || cleanEmail && (u.email || "").trim().toLowerCase() === cleanEmail
        );
        if (index === -1) {
          const cleanedNew = { ...user };
          if (cleanedNew.referredBy === cleanedNew.id) {
            delete cleanedNew.referredBy;
          }
          this.data.users.unshift(cleanedNew);
          this.persist();
          return cleanedNew;
        }
        const prev = this.data.users[index];
        const preservedReferredBy = prev.referredBy && String(prev.referredBy).trim() ? String(prev.referredBy).trim() : user.referredBy && String(user.referredBy).trim() !== prev.id ? String(user.referredBy).trim() : void 0;
        const merged = {
          ...prev,
          ...user,
          ...preservedReferredBy ? { referredBy: preservedReferredBy } : {}
        };
        if (!preservedReferredBy) delete merged.referredBy;
        this.data.users[index] = merged;
        this.persist();
        return merged;
      }
      updateSellerListingsVerified(sellerId, verified, sellerSuspended) {
        let changed = 0;
        const hasSuspended = typeof sellerSuspended === "boolean";
        for (const ad of this.data.listings) {
          if (ad.sellerId !== sellerId) continue;
          let rowChanged = false;
          if (Boolean(ad.sellerVerified) !== verified) {
            ad.sellerVerified = verified;
            rowChanged = true;
          }
          if (hasSuspended && Boolean(ad.sellerSuspended) !== sellerSuspended) {
            ad.sellerSuspended = sellerSuspended;
            rowChanged = true;
          }
          if (rowChanged) changed++;
        }
        if (changed > 0) this.persist();
        return changed;
      }
      // --- Categories ---
      getCategories() {
        return this.data.categories;
      }
      getCategory(idOrSlug) {
        return this.data.categories.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
      }
      createCategory(category, actor) {
        const newCat = {
          ...category,
          id: `cat_${Date.now()}`
        };
        this.data.categories.push(newCat);
        this.addAuditLog({
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "CREATE_CATEGORY",
          targetType: "category",
          targetId: newCat.id,
          details: `Created category: ${newCat.name}`
        });
        this.persist();
        return newCat;
      }
      updateCategory(id, patch, actor) {
        const index = this.data.categories.findIndex((c) => c.id === id);
        if (index === -1) return void 0;
        this.data.categories[index] = { ...this.data.categories[index], ...patch };
        this.addAuditLog({
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "UPDATE_CATEGORY",
          targetType: "category",
          targetId: id,
          details: `Updated category ${this.data.categories[index].name}`
        });
        this.persist();
        return this.data.categories[index];
      }
      // --- Listings ---
      getListings(filters) {
        this.enforceSubscriptionExpiry();
        this.purgeExpiredListings();
        let results = [...this.data.listings];
        const now = /* @__PURE__ */ new Date();
        const isDashboardOwnerQuery = Boolean(filters?.sellerId || filters?.phone);
        if (!isDashboardOwnerQuery) {
          results = results.filter((a) => {
            if (a.status !== "active") return false;
            if (a.expiresAt && new Date(a.expiresAt).getTime() < now.getTime()) {
              a.status = "expired";
              return false;
            }
            return true;
          });
        } else {
          results.forEach((a) => {
            if (a.status === "active" && a.expiresAt && new Date(a.expiresAt).getTime() < now.getTime()) {
              a.status = "expired";
            }
          });
          if (filters?.status) {
            results = results.filter((a) => a.status === filters.status);
          }
        }
        if (isDashboardOwnerQuery) {
          const targetSellerId = filters?.sellerId;
          const cleanPhone = filters?.phone ? filters.phone.replace(/[^0-9]/g, "") : "";
          results = results.filter((a) => {
            const matchesSeller = Boolean(targetSellerId && a.sellerId === targetSellerId);
            let matchesPhone = false;
            if (cleanPhone) {
              const aPhoneClean = (a.sellerPhone || "").replace(/[^0-9]/g, "");
              const aWhatsappClean = (a.sellerWhatsapp || "").replace(/[^0-9]/g, "");
              matchesPhone = Boolean(
                aPhoneClean && (aPhoneClean.endsWith(cleanPhone.slice(-9)) || cleanPhone.endsWith(aPhoneClean.slice(-9))) || aWhatsappClean && (aWhatsappClean.endsWith(cleanPhone.slice(-9)) || cleanPhone.endsWith(aWhatsappClean.slice(-9)))
              );
            }
            if (targetSellerId && cleanPhone) {
              return matchesSeller || matchesPhone;
            }
            return matchesSeller || matchesPhone;
          });
        }
        if (filters?.category && filters.category.toLowerCase() !== "all") {
          const catFilter = filters.category.toLowerCase().trim();
          results = results.filter(
            (a) => a.categoryId === filters.category || a.categoryName.toLowerCase().includes(catFilter)
          );
        }
        if (filters?.district && filters.district.toLowerCase().trim() !== "all" && !filters.district.toLowerCase().includes("all")) {
          const distFilter = filters.district.toLowerCase().trim();
          results = results.filter((a) => {
            const adDist = (a.district || "").toLowerCase();
            const adTown = (a.town || "").toLowerCase();
            return adDist === distFilter || adDist.includes(distFilter) || distFilter.includes(adDist) || adTown.includes(distFilter);
          });
        }
        if (filters?.condition && filters.condition !== "all") {
          results = results.filter((a) => a.condition === filters.condition);
        }
        if (filters?.verifiedOnly) {
          results = results.filter((a) => a.sellerVerified);
        }
        if (filters?.minPrice !== void 0 && !isNaN(filters.minPrice)) {
          results = results.filter((a) => a.price >= filters.minPrice);
        }
        if (filters?.maxPrice !== void 0 && !isNaN(filters.maxPrice)) {
          results = results.filter((a) => a.price <= filters.maxPrice);
        }
        if (filters?.search && filters.search.trim()) {
          const q = filters.search.toLowerCase().trim();
          const tokens = q.split(/\s+/).filter(Boolean);
          results = results.filter((a) => {
            const text = `${a.title || ""} ${a.description || ""} ${a.categoryName || ""} ${a.subcategory || ""} ${a.district || ""} ${a.town || ""} ${Object.values(a.attributes || {}).join(" ")}`.toLowerCase();
            return tokens.every((token) => text.includes(token));
          });
          this.data.searchLogs.push({
            query: q,
            resultsCount: results.length,
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          });
          if (this.data.searchLogs.length > 500) {
            this.data.searchLogs = this.data.searchLogs.slice(-500);
          }
        }
        const sort = filters?.sort || "relevance";
        if (sort === "newest") {
          results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        } else if (sort === "price_asc") {
          results.sort((a, b) => a.price - b.price);
        } else if (sort === "price_desc") {
          results.sort((a, b) => b.price - a.price);
        } else if (sort === "views") {
          results.sort((a, b) => b.viewsCount - a.viewsCount);
        } else {
          const userDist = filters?.nearDistrict;
          const isDistrictMatch = (d1, d2) => {
            if (!d1 || !d2) return false;
            const n1 = d1.toLowerCase().replace(/\b(city|capital|district)\b/g, "").trim();
            const n2 = d2.toLowerCase().replace(/\b(city|capital|district)\b/g, "").trim();
            if (!n1 || !n2) return false;
            return n1 === n2 || n1.includes(n2) || n2.includes(n1);
          };
          const computeTierScore = (ad) => {
            const isLocal = userDist ? isDistrictMatch(ad.district, userDist) : false;
            const isFeatured = ad.packageId === "featured";
            if (isFeatured) {
              return 1e4 + (isLocal ? 2e3 : 0);
            }
            if (isLocal) {
              return 2e3;
            }
            return 100;
          };
          results.sort((a, b) => {
            const scoreA = computeTierScore(a);
            const scoreB = computeTierScore(b);
            if (scoreA !== scoreB) return scoreB - scoreA;
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          });
        }
        return results;
      }
      getListing(id) {
        return this.data.listings.find((a) => a.id === id);
      }
      incrementListingViews(id) {
        const ad = this.getListing(id);
        if (ad) {
          ad.viewsCount = (ad.viewsCount || 0) + 1;
          this.persist();
        }
      }
      recordContactInteraction(id, type) {
        const ad = this.getListing(id);
        if (!ad) return;
        if (type === "phone") ad.phoneClicksCount = (ad.phoneClicksCount || 0) + 1;
        if (type === "whatsapp") ad.whatsappClicksCount = (ad.whatsappClicksCount || 0) + 1;
        if (type === "favorite") ad.favoritesCount = (ad.favoritesCount || 0) + 1;
        if (type === "share") ad.sharesCount = (ad.sharesCount || 0) + 1;
        this.persist();
      }
      recordBannerInteraction(id, type) {
        const ad = this.getListing(id);
        if (!ad) return;
        if (type === "view") ad.bannerViewCount = (ad.bannerViewCount || 0) + 1;
        if (type === "click") ad.bannerClickCount = (ad.bannerClickCount || 0) + 1;
        this.persist();
      }
      applyBufferedListingMetrics(batch) {
        const updatedAds = [];
        const allowedFields = /* @__PURE__ */ new Set([
          "viewsCount",
          "impressionsCount",
          "phoneClicksCount",
          "whatsappClicksCount",
          "inquiriesCount",
          "favoritesCount",
          "sharesCount",
          "bannerViewCount",
          "bannerClickCount"
        ]);
        let changed = false;
        for (const [id, deltas] of Object.entries(batch)) {
          const ad = this.getListing(id);
          if (!ad || !deltas) continue;
          let adChanged = false;
          for (const [field, delta] of Object.entries(deltas)) {
            const num = Number(delta || 0);
            if (!allowedFields.has(field) || !Number.isFinite(num) || num <= 0) continue;
            ad[field] = Math.max(0, Number(ad[field] || 0)) + Math.round(num);
            adChanged = true;
          }
          if (adChanged) {
            changed = true;
            updatedAds.push(ad);
          }
        }
        if (changed) {
          try {
            const targetDir = path.dirname(this.dbFile);
            if (!fs.existsSync(targetDir)) {
              fs.mkdirSync(targetDir, { recursive: true });
            }
            fs.promises.writeFile(this.dbFile, JSON.stringify(this.data, null, 2), "utf-8").catch(() => {
            });
          } catch {
          }
        }
        return updatedAds;
      }
      createListing(draft) {
        const now = /* @__PURE__ */ new Date();
        const durationDays = this.data.settings.standardDurationDays || 30;
        const expires = new Date(now.getTime() + durationDays * 864e5);
        const newAd = {
          ...draft,
          id: `ad_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          viewsCount: 0,
          impressionsCount: 0,
          phoneClicksCount: 0,
          whatsappClicksCount: 0,
          inquiriesCount: 0,
          favoritesCount: 0,
          sharesCount: 0,
          createdAt: now.toISOString(),
          expiresAt: expires.toISOString(),
          isPromoted: true
        };
        this.data.listings.unshift(newAd);
        this.persist();
        return newAd;
      }
      normalizePhoneTail(phone) {
        if (!phone) return "";
        const digits = phone.replace(/[^0-9]/g, "");
        if (digits.length < 9) return digits;
        return digits.slice(-9);
      }
      ownerMatchesIdentity(recordUserId, recordPhone, targetUserId, targetPhone) {
        if (targetUserId && recordUserId && targetUserId !== "usr_guest" && recordUserId === targetUserId) {
          return true;
        }
        const rTail = this.normalizePhoneTail(recordPhone);
        const tTail = this.normalizePhoneTail(targetPhone);
        return Boolean(rTail && tTail && rTail.length >= 9 && rTail === tTail);
      }
      getFreeRenewalEligibility(params) {
        const enabled = Boolean(this.data.settings.freeRenewalEnabled);
        const promoId = this.data.settings.freeRenewalPromoId || "promo_1";
        const limit = Math.max(0, Number(this.data.settings.freeRenewalLimitPerUser ?? 1));
        const claims = Array.isArray(this.data.freeRenewalClaims) ? this.data.freeRenewalClaims : [];
        const totalCampaignClaims = claims.filter((c) => c.promoId === promoId).length;
        const claimedSet = /* @__PURE__ */ new Set();
        const hasIdentity = Boolean(params.sellerId && params.sellerId !== "usr_guest" || params.phone);
        if (hasIdentity) {
          for (const c of claims) {
            if (c.promoId !== promoId) continue;
            if (this.ownerMatchesIdentity(c.userId, c.sellerPhone, params.sellerId, params.phone)) {
              claimedSet.add(c.listingId);
            }
          }
          for (const ad of this.data.listings) {
            if (ad.freeRenewalPromoId !== promoId) continue;
            if (this.ownerMatchesIdentity(ad.sellerId, ad.sellerPhone, params.sellerId, params.phone)) {
              claimedSet.add(ad.id);
            }
          }
        }
        const used = claimedSet.size;
        const remaining = enabled ? Math.max(0, limit - used) : 0;
        return {
          enabled,
          promoId,
          limit,
          used,
          remaining,
          claimedListingIds: Array.from(claimedSet),
          totalCampaignClaims
        };
      }
      claimFreeRenewal(listingId, actor, phoneHint) {
        const settings = this.data.settings;
        if (!settings.freeRenewalEnabled) {
          throw new Error("Free renewal promotion is currently disabled by administrator.");
        }
        const listing = this.getListing(listingId);
        if (!listing) {
          throw new Error("Advertisement not found");
        }
        if (actor.role !== "admin" && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canPostAds === false)) {
          throw new Error("Your account does not have permission to renew or post advertisements.");
        }
        const isOwner = actor.role === "admin" || this.ownerMatchesIdentity(listing.sellerId, listing.sellerPhone, actor.id, phoneHint || actor.phone);
        if (!isOwner) {
          throw new Error("You do not have permission to renew this advertisement.");
        }
        if (listing.status === "awaiting_payment") {
          throw new Error("Unpaid draft advertisements cannot be renewed. Please publish first.");
        }
        const nowMs = Date.now();
        const expMs = listing.expiresAt ? new Date(listing.expiresAt).getTime() : 0;
        const isExpired = listing.status === "expired" || expMs > 0 && expMs <= nowMs;
        if (!isExpired) {
          throw new Error("This advertisement is still active and has not expired yet. Renewal becomes available once it expires.");
        }
        const promoId = settings.freeRenewalPromoId || "promo_1";
        const checkUserId = listing.sellerId || (actor.id !== "usr_guest" ? actor.id : void 0);
        const checkPhone = listing.sellerPhone || phoneHint || actor.phone;
        const currentEligibility = this.getFreeRenewalEligibility({
          sellerId: checkUserId,
          phone: checkPhone
        });
        if (currentEligibility.limit <= 0 || currentEligibility.remaining <= 0) {
          throw new Error(
            `Free renewal limit reached (${currentEligibility.used}/${currentEligibility.limit} product(s) claimed in this promotion).`
          );
        }
        const baseMs = expMs > nowMs ? expMs : nowMs;
        const renewalDays = settings.standardDurationDays || 30;
        const newExpiresAt = new Date(baseMs + renewalDays * 864e5).toISOString();
        const claimedAt = (/* @__PURE__ */ new Date()).toISOString();
        const updated = this.updateListing(listing.id, {
          status: "active",
          expiresAt: newExpiresAt,
          freeRenewalPromoId: promoId,
          freeRenewalClaimedAt: claimedAt,
          rejectionReason: void 0
        });
        if (!Array.isArray(this.data.freeRenewalClaims)) {
          this.data.freeRenewalClaims = [];
        }
        this.data.freeRenewalClaims.unshift({
          id: `frc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          promoId,
          userId: checkUserId || actor.id,
          sellerPhone: checkPhone || "",
          listingId: listing.id,
          listingTitle: listing.title,
          claimedAt
        });
        this.addAuditLog({
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "CLAIM_FREE_RENEWAL",
          targetType: "listing",
          targetId: listing.id,
          details: `Claimed promotional free 30-day renewal for "${listing.title}" (Promo: ${promoId})`
        });
        this.persist();
        const nextEligibility = this.getFreeRenewalEligibility({
          sellerId: checkUserId,
          phone: checkPhone
        });
        return {
          listing: updated,
          eligibility: nextEligibility
        };
      }
      updateListing(id, patch) {
        const idx = this.data.listings.findIndex((a) => a.id === id);
        if (idx === -1) return void 0;
        this.data.listings[idx] = { ...this.data.listings[idx], ...patch };
        this.persist();
        return this.data.listings[idx];
      }
      deleteListing(id, actor) {
        const idx = this.data.listings.findIndex((a) => a.id === id);
        if (idx === -1) return false;
        const ad = this.data.listings[idx];
        this.data.listings.splice(idx, 1);
        this.addAuditLog({
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "DELETE_LISTING",
          targetType: "listing",
          targetId: id,
          details: `Deleted listing ${ad.title}`
        });
        this.persist();
        return true;
      }
      consumePendingFirestorePurgeIds() {
        const ids = Array.from(this.pendingFirestorePurgeIds);
        this.pendingFirestorePurgeIds.clear();
        return ids;
      }
      /**
       * Automatically and permanently purges listings from the database if they have been
       * expired for 3 or more days (3-day post-expiration auto-deletion rule).
       */
      purgeExpiredListingsAndReturnIds() {
        const now = Date.now();
        const threeDaysMs = 3 * 24 * 60 * 60 * 1e3;
        const purged = [];
        this.data.listings = this.data.listings.filter((ad) => {
          const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
          const isSubscriptionLinked = Boolean(ad.subscriptionId) || Boolean(ad.coveredBySubscription) || ad.paymentProvider === "package_subscription";
          if (isSubscriptionLinked && ad.status !== "awaiting_payment") {
            return true;
          }
          const isPastGrace = !isNaN(expMs) && now >= expMs + threeDaysMs;
          const isLegitFree = Boolean(ad.isFreeListing) || ad.paymentProvider === "free_posting";
          const isUnpaidFake = ad.status === "awaiting_payment" || (!ad.feePaidUgx || Number(ad.feePaidUgx) <= 0) && !isLegitFree;
          if (isPastGrace || isUnpaidFake) {
            purged.push(ad);
            return false;
          }
          return true;
        });
        if (purged.length > 0) {
          purged.forEach((ad) => {
            this.pendingFirestorePurgeIds.add(ad.id);
            this.addAuditLog({
              actorId: "system_auto_purge",
              actorName: "System Auto Purge",
              actorRole: "admin",
              action: "DELETE_EXPIRED_LISTING",
              targetType: "listing",
              targetId: ad.id,
              details: `Auto-deleted listing "${ad.title}" (ID: ${ad.id}) permanently from database: 3 days elapsed since expiration (${ad.expiresAt})`
            });
          });
          this.persist();
          console.log(`[Auto-Purge] Deleted ${purged.length} expired listing(s) past 3 days grace period from database.`);
        }
        return purged.map((ad) => ad.id);
      }
      purgeExpiredListings() {
        return this.purgeExpiredListingsAndReturnIds().length;
      }
      // --- Payments ---
      getPayments(filters) {
        let list = [...this.data.payments];
        if (filters?.sellerId) list = list.filter((p) => p.sellerId === filters.sellerId);
        if (filters?.status) list = list.filter((p) => p.status === filters.status);
        return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
      createPayment(payment) {
        const existing = this.data.payments.find((p) => p.idempotencyKey === payment.idempotencyKey && p.status === "successful");
        if (existing) {
          return existing;
        }
        const receiptNum = `RCP-${(/* @__PURE__ */ new Date()).getFullYear()}-${Math.floor(1e4 + Math.random() * 9e4)}`;
        const newTxn = {
          ...payment,
          id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          receiptNumber: receiptNum
        };
        this.data.payments.unshift(newTxn);
        this.persist();
        return newTxn;
      }
      updatePayment(id, patch) {
        const idx = this.data.payments.findIndex((p) => p.id === id);
        if (idx === -1) return void 0;
        this.data.payments[idx] = { ...this.data.payments[idx], ...patch };
        this.persist();
        return this.data.payments[idx];
      }
      confirmPayment(paymentId, actor) {
        const txn = this.data.payments.find((p) => p.id === paymentId);
        if (!txn) return void 0;
        if (txn.status === "successful") return txn;
        txn.status = "successful";
        txn.completedAt = (/* @__PURE__ */ new Date()).toISOString();
        const ad = this.getListing(txn.listingId);
        if (ad) {
          ad.status = "active";
          ad.feePaidUgx = (ad.feePaidUgx || 0) + txn.amountUgx;
          if (txn.packageId !== "renew") {
            ad.packageId = txn.packageId;
            ad.isPromoted = true;
          }
          const pkg = this.data.settings.packages[txn.packageId] || this.data.settings.packages.standard;
          const exp = new Date(Date.now() + (pkg.durationDays || 30) * 864e5);
          ad.expiresAt = exp.toISOString();
        }
        this.addAuditLog({
          actorId: actor?.id || txn.sellerId,
          actorName: actor?.name || txn.sellerName,
          actorRole: actor?.role || "seller",
          action: "PAYMENT_CONFIRMED",
          targetType: "payment",
          targetId: txn.id,
          details: `Confirmed payment of UGX ${txn.amountUgx.toLocaleString()} for listing ${txn.listingTitle} via ${txn.provider}`
        });
        this.persist();
        return txn;
      }
      // --- Wanted Requests ---
      getWantedRequests(filters) {
        let list = this.data.wantedRequests.filter((w) => w.status === "active");
        if (filters?.categoryId) {
          list = list.filter((w) => w.categoryId === filters.categoryId);
        }
        if (filters?.district && filters.district !== "all") {
          const targetDist = filters.district.toLowerCase().trim();
          list = list.filter((w) => {
            const reqDist = w.district.toLowerCase();
            return reqDist === targetDist || reqDist.includes(targetDist) || targetDist.includes(reqDist);
          });
        }
        if (filters?.search) {
          const q = filters.search.toLowerCase();
          list = list.filter((w) => w.title.toLowerCase().includes(q) || w.description.toLowerCase().includes(q));
        }
        return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
      createWantedRequest(req) {
        const newReq = {
          ...req,
          id: `wnt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          responsesCount: 0
        };
        this.data.wantedRequests.unshift(newReq);
        this.persist();
        return newReq;
      }
      // --- Conversations & Messaging ---
      getConversations(userId) {
        return this.data.conversations.filter((c) => c.buyerId === userId || c.sellerId === userId).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      }
      getConversation(id) {
        return this.data.conversations.find((c) => c.id === id);
      }
      addMessage(conversationId, sender, text) {
        let conv = this.data.conversations.find((c) => c.id === conversationId);
        if (!conv) return void 0;
        const newMsg = {
          id: `msg_${Date.now()}`,
          senderId: sender.id,
          senderName: sender.name,
          text,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        };
        conv.messages.push(newMsg);
        conv.updatedAt = newMsg.timestamp;
        const ad = this.getListing(conv.listingId);
        if (ad) {
          ad.inquiriesCount = (ad.inquiriesCount || 0) + 1;
        }
        this.persist();
        return conv;
      }
      createConversation(listingId, buyer, initialMessageText) {
        const ad = this.getListing(listingId);
        if (!ad) throw new Error("Listing not found");
        const existing = this.data.conversations.find((c) => c.listingId === listingId && c.buyerId === buyer.id);
        if (existing) {
          this.addMessage(existing.id, buyer, initialMessageText);
          return existing;
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const newConv = {
          id: `conv_${Date.now()}`,
          listingId: ad.id,
          listingTitle: ad.title,
          listingPrice: ad.price,
          buyerId: buyer.id,
          buyerName: buyer.name,
          sellerId: ad.sellerId,
          sellerName: ad.sellerName,
          updatedAt: now,
          messages: [
            {
              id: `msg_${Date.now()}`,
              senderId: buyer.id,
              senderName: buyer.name,
              text: initialMessageText,
              timestamp: now
            }
          ]
        };
        this.data.conversations.unshift(newConv);
        ad.inquiriesCount = (ad.inquiriesCount || 0) + 1;
        this.persist();
        return newConv;
      }
      // --- Reports & Moderation ---
      getReports() {
        return this.data.reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
      createReport(report) {
        const newRep = {
          ...report,
          id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          status: "pending",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        this.data.reports.unshift(newRep);
        this.persist();
        return newRep;
      }
      updateReport(id, patch, actor) {
        const idx = this.data.reports.findIndex((r) => r.id === id);
        if (idx === -1) return void 0;
        this.data.reports[idx] = { ...this.data.reports[idx], ...patch };
        this.addAuditLog({
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "MODERATION_ACTION",
          targetType: "moderation",
          targetId: id,
          details: `Updated report status to ${patch.status}`
        });
        this.persist();
        return this.data.reports[idx];
      }
      // --- Audit Logs ---
      getAuditLogs() {
        return this.data.auditLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      }
      addAuditLog(log) {
        const entry = {
          ...log,
          id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        };
        this.data.auditLogs.unshift(entry);
        if (this.data.auditLogs.length > 300) {
          this.data.auditLogs = this.data.auditLogs.slice(0, 300);
        }
        this.persist();
        return entry;
      }
      // --- Admin Analytics ---
      getAdminStats() {
        const totalUsers = this.data.users.length;
        const activeListingsCount = this.data.listings.filter((a) => a.status === "active").length;
        const paidListingsCount = this.data.listings.filter((a) => a.feePaidUgx > 0).length;
        const pendingReviewCount = this.data.listings.filter((a) => a.status === "pending_moderation").length;
        const reportedListingsCount = this.data.reports.filter((r) => r.status === "pending").length;
        const totalWantedCount = this.data.wantedRequests.length;
        const successfulPayments = this.data.payments.filter((p) => p.status === "successful");
        const totalRevenueUgx = successfulPayments.reduce((sum, p) => sum + p.amountUgx, 0);
        const catMap = /* @__PURE__ */ new Map();
        for (const ad of this.data.listings) {
          catMap.set(ad.categoryName, (catMap.get(ad.categoryName) || 0) + 1);
        }
        const categoryDistribution = Array.from(catMap.entries()).map(([categoryName, count]) => ({
          categoryName,
          count
        }));
        const pkgMap = /* @__PURE__ */ new Map();
        for (const p of successfulPayments) {
          const name = p.packageName || p.packageId;
          const curr = pkgMap.get(name) || { amountUgx: 0, count: 0 };
          pkgMap.set(name, { amountUgx: curr.amountUgx + p.amountUgx, count: curr.count + 1 });
        }
        const revenueByPackage = Array.from(pkgMap.entries()).map(([packageName, data]) => ({
          packageName,
          amountUgx: data.amountUgx,
          count: data.count
        }));
        const zeroSearches = this.data.searchLogs.filter((s) => s.resultsCount === 0).slice(-10).map((s) => ({ query: s.query, count: 1, date: s.timestamp }));
        return {
          totalUsers,
          activeListingsCount,
          paidListingsCount,
          totalRevenueUgx,
          pendingReviewCount,
          reportedListingsCount,
          totalWantedCount,
          categoryDistribution,
          revenueByPackage,
          recentZeroResultSearches: zeroSearches
        };
      }
      // --- Bidirectional Firebase Sync Helpers ---
      getAllListingsRaw() {
        return this.data.listings;
      }
      getAllWantedRequestsRaw() {
        return this.data.wantedRequests;
      }
      isMockSyncId(id) {
        if (!id) return false;
        return id.startsWith("ad_laptop_") || id.startsWith("ad_kampala_") || id.startsWith("ad_lira_") || id.startsWith("ad_gulu_") || id.startsWith("ad_wakiso_") || id.startsWith("ad_mbarara_") || id.startsWith("ad_jinja_") || id.startsWith("ad_masaka_") || id.startsWith("ad_fort_portal_") || id.startsWith("ad_arua_") || id.startsWith("ad_mock_") || id.startsWith("ad_demo_") || id.startsWith("wnt_initial_") || id.startsWith("wnt_001") || id.startsWith("wnt_002") || id.startsWith("wnt_003") || id.startsWith("wnt_demo_");
      }
      upsertListingFromSync(ad) {
        if (!ad || !ad.id || this.isMockSyncId(ad.id)) return false;
        const isSubLinked = Boolean(ad.subscriptionId) || Boolean(ad.coveredBySubscription) || ad.paymentProvider === "package_subscription";
        const isLegitFree = Boolean(ad.isFreeListing) || ad.paymentProvider === "free_posting" || isSubLinked;
        if (ad.status === "awaiting_payment" || (!ad.feePaidUgx || Number(ad.feePaidUgx) <= 0) && !isLegitFree) {
          return false;
        }
        const now = Date.now();
        const threeDaysMs = 3 * 24 * 60 * 60 * 1e3;
        const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
        if (!isSubLinked && !isNaN(expMs) && now >= expMs + threeDaysMs) {
          return false;
        }
        const idx = this.data.listings.findIndex((l) => l.id === ad.id);
        if (idx === -1) {
          this.data.listings.unshift(ad);
          this.persist();
          return true;
        }
        const current = this.data.listings[idx];
        const incomingUpdated = ad.updatedAt ? new Date(ad.updatedAt).getTime() : 0;
        const currentUpdated = current.updatedAt ? new Date(current.updatedAt).getTime() : 0;
        if (currentUpdated && incomingUpdated && incomingUpdated < currentUpdated) {
          return false;
        }
        const merged = {
          ...current,
          ...ad,
          viewsCount: Math.max(current.viewsCount || 0, ad.viewsCount || 0),
          impressionsCount: Math.max(current.impressionsCount || 0, ad.impressionsCount || 0),
          phoneClicksCount: Math.max(current.phoneClicksCount || 0, ad.phoneClicksCount || 0),
          whatsappClicksCount: Math.max(current.whatsappClicksCount || 0, ad.whatsappClicksCount || 0),
          favoritesCount: Math.max(current.favoritesCount || 0, ad.favoritesCount || 0),
          sharesCount: Math.max(current.sharesCount || 0, ad.sharesCount || 0),
          bannerViewCount: Math.max(current.bannerViewCount || 0, ad.bannerViewCount || 0),
          bannerClickCount: Math.max(current.bannerClickCount || 0, ad.bannerClickCount || 0)
        };
        if (JSON.stringify(current) === JSON.stringify(merged)) {
          return false;
        }
        this.data.listings[idx] = merged;
        this.persist();
        return true;
      }
      removeListingFromSync(id) {
        const idx = this.data.listings.findIndex((l) => l.id === id);
        if (idx === -1) return false;
        this.data.listings.splice(idx, 1);
        this.persist();
        return true;
      }
      upsertCategoryFromSync(cat) {
        if (!cat || !cat.id) return false;
        const idx = this.data.categories.findIndex((c) => c.id === cat.id);
        if (idx === -1) {
          this.data.categories.push(cat);
          this.persist();
          return true;
        }
        const merged = { ...this.data.categories[idx], ...cat };
        if (JSON.stringify(this.data.categories[idx]) === JSON.stringify(merged)) {
          return false;
        }
        this.data.categories[idx] = merged;
        this.persist();
        return true;
      }
      removeCategoryFromSync(id) {
        const idx = this.data.categories.findIndex((c) => c.id === id);
        if (idx === -1) return false;
        this.data.categories.splice(idx, 1);
        this.persist();
        return true;
      }
      upsertWantedRequestFromSync(req) {
        if (!req || !req.id || this.isMockSyncId(req.id)) return false;
        const idx = this.data.wantedRequests.findIndex((w) => w.id === req.id);
        if (idx === -1) {
          this.data.wantedRequests.unshift(req);
          this.persist();
          return true;
        }
        const merged = { ...this.data.wantedRequests[idx], ...req };
        if (JSON.stringify(this.data.wantedRequests[idx]) === JSON.stringify(merged)) {
          return false;
        }
        this.data.wantedRequests[idx] = merged;
        this.persist();
        return true;
      }
      removeWantedRequestFromSync(id) {
        const idx = this.data.wantedRequests.findIndex((w) => w.id === id);
        if (idx === -1) return false;
        this.data.wantedRequests.splice(idx, 1);
        this.persist();
        return true;
      }
      upsertReportFromSync(report) {
        if (!report || !report.id) return false;
        const idx = this.data.reports.findIndex((r) => r.id === report.id);
        if (idx === -1) {
          this.data.reports.unshift(report);
          this.persist();
          return true;
        }
        const merged = { ...this.data.reports[idx], ...report };
        if (JSON.stringify(this.data.reports[idx]) === JSON.stringify(merged)) {
          return false;
        }
        this.data.reports[idx] = merged;
        this.persist();
        return true;
      }
      upsertSettingsFromSync(patch) {
        if (!patch || typeof patch !== "object") return false;
        const existingPackages = this.data.settings.packages || {};
        let mergedPackages = existingPackages;
        if (patch.packages) {
          mergedPackages = { ...existingPackages };
          for (const [key, pkgVal] of Object.entries(patch.packages)) {
            mergedPackages[key] = {
              ...existingPackages[key] || {},
              ...pkgVal
            };
          }
        }
        const nextSettings = {
          ...this.data.settings,
          ...patch,
          packages: mergedPackages
        };
        if (JSON.stringify(this.data.settings) === JSON.stringify(nextSettings)) {
          return false;
        }
        this.data.settings = nextSettings;
        this.saveData(this.data);
        return true;
      }
      getPrivacyRequests(userId) {
        const list = Array.isArray(this.data.privacyRequests) ? this.data.privacyRequests : [];
        if (!userId) return list;
        return list.filter((r) => r.userId === userId);
      }
      createPrivacyRequest(reqData) {
        if (!Array.isArray(this.data.privacyRequests)) {
          this.data.privacyRequests = [];
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const record = {
          id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          userId: reqData.userId || "",
          name: reqData.name || "",
          email: reqData.email || "",
          type: reqData.type,
          subject: reqData.subject,
          message: reqData.message,
          status: reqData.status || "pending",
          adminNote: reqData.adminNote || "",
          createdAt: now,
          updatedAt: now
        };
        this.data.privacyRequests.unshift(record);
        this.persist();
        return record;
      }
      updatePrivacyRequest(id, patch) {
        if (!Array.isArray(this.data.privacyRequests)) return void 0;
        const idx = this.data.privacyRequests.findIndex((r) => r.id === id);
        if (idx === -1) return void 0;
        this.data.privacyRequests[idx] = {
          ...this.data.privacyRequests[idx],
          ...patch,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        this.persist();
        return this.data.privacyRequests[idx];
      }
      getOrCreateAdminPanelHmacSecret() {
        if (!this.data.adminPanelHmacSecret || this.data.adminPanelHmacSecret.length < 32) {
          this.data.adminPanelHmacSecret = crypto2.randomBytes(32).toString("hex");
          this.persist();
        }
        return this.data.adminPanelHmacSecret;
      }
      getAdminPasscodesRaw() {
        if (!Array.isArray(this.data.adminPasscodes)) {
          this.data.adminPasscodes = [];
        }
        return [...this.data.adminPasscodes].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      getAdminPasscodesSafe() {
        return this.getAdminPasscodesRaw().map(({ passcodeHash: _h, salt: _s, ...safe }) => safe);
      }
      createAdminPasscode(input) {
        if (!Array.isArray(this.data.adminPasscodes)) {
          this.data.adminPasscodes = [];
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const record = {
          id: input.id || `apc_${Date.now()}_${crypto2.randomBytes(4).toString("hex")}`,
          label: input.label,
          passcodeHash: input.passcodeHash,
          salt: input.salt,
          isActive: true,
          createdAt: now,
          updatedAt: now,
          createdBy: input.createdBy || ""
        };
        this.data.adminPasscodes.unshift(record);
        this.persist();
        return record;
      }
      upsertAdminPasscodeFromD1(record) {
        if (!Array.isArray(this.data.adminPasscodes)) {
          this.data.adminPasscodes = [];
        }
        const idx = this.data.adminPasscodes.findIndex((p) => p.id === record.id);
        if (idx === -1) {
          this.data.adminPasscodes.unshift(record);
        } else {
          this.data.adminPasscodes[idx] = record;
        }
        this.persist();
      }
      toggleAdminPasscode(id, isActive) {
        if (!Array.isArray(this.data.adminPasscodes)) return void 0;
        const idx = this.data.adminPasscodes.findIndex((p) => p.id === id);
        if (idx === -1) return void 0;
        this.data.adminPasscodes[idx] = {
          ...this.data.adminPasscodes[idx],
          isActive: Boolean(isActive),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        this.persist();
        return this.data.adminPasscodes[idx];
      }
      touchAdminPasscodeUsed(id) {
        if (!Array.isArray(this.data.adminPasscodes)) return;
        const idx = this.data.adminPasscodes.findIndex((p) => p.id === id);
        if (idx === -1) return;
        const now = (/* @__PURE__ */ new Date()).toISOString();
        this.data.adminPasscodes[idx] = {
          ...this.data.adminPasscodes[idx],
          lastUsedAt: now,
          updatedAt: now
        };
        this.persist();
      }
      deleteAdminPasscode(id) {
        if (!Array.isArray(this.data.adminPasscodes)) return false;
        const before = this.data.adminPasscodes.length;
        this.data.adminPasscodes = this.data.adminPasscodes.filter((p) => p.id !== id);
        if (this.data.adminPasscodes.length !== before) {
          this.persist();
          return true;
        }
        return false;
      }
      // --- Package Subscriptions (Bronze, Business Pro Pack, Business Golden, Diamond) ---
      resolvePkgForSubscriptionTier(rawPkgId) {
        const tier = resolveSubscriptionTierId(rawPkgId);
        if (!tier) return null;
        const pkgMap = normalizePackagesMap(this.data.settings.packages, this.data.settings);
        const targetKey = tier === "bronze" ? pkgMap.agent ? "agent" : "bronze" : tier;
        const pkg = pkgMap[targetKey] || Object.values(pkgMap).find((p) => resolveSubscriptionTierId(p?.id, p) === tier);
        if (!pkg) return null;
        return { key: String(pkg.id || targetKey), tier, pkg };
      }
      getPackageSubscriptions() {
        if (!Array.isArray(this.data.packageSubscriptions)) this.data.packageSubscriptions = [];
        return [...this.data.packageSubscriptions].sort(
          (a, b) => new Date(b.updatedAt || b.purchaseDate).getTime() - new Date(a.updatedAt || a.purchaseDate).getTime()
        );
      }
      getUserPackageSubscriptions(userIdOrIds) {
        const idSet = new Set(
          (Array.isArray(userIdOrIds) ? userIdOrIds : [userIdOrIds]).map((v) => String(v || "").trim()).filter(Boolean)
        );
        if (idSet.size === 0) return [];
        const seen = /* @__PURE__ */ new Set();
        const results = [];
        for (const s of this.getPackageSubscriptions()) {
          if (idSet.has(String(s.userId || "").trim()) && s.id && !seen.has(s.id)) {
            seen.add(s.id);
            results.push(s);
          }
        }
        return results;
      }
      getSubscriptionAuditLogs() {
        if (!Array.isArray(this.data.subscriptionAuditLogs)) this.data.subscriptionAuditLogs = [];
        return [...this.data.subscriptionAuditLogs].sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
      }
      addSubscriptionAuditLog(entry) {
        if (!Array.isArray(this.data.subscriptionAuditLogs)) this.data.subscriptionAuditLogs = [];
        const rec = {
          ...entry,
          id: `sublog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        };
        this.data.subscriptionAuditLogs.unshift(rec);
        if (this.data.subscriptionAuditLogs.length > 500) {
          this.data.subscriptionAuditLogs = this.data.subscriptionAuditLogs.slice(0, 500);
        }
        this.persist();
        return rec;
      }
      enforceSubscriptionExpiry(targetUserId) {
        if (!Array.isArray(this.data.packageSubscriptions)) return 0;
        const nowMs = Date.now();
        const now = (/* @__PURE__ */ new Date()).toISOString();
        let expiredCount = 0;
        for (let i = 0; i < this.data.packageSubscriptions.length; i++) {
          const sub = this.data.packageSubscriptions[i];
          if (!sub || sub.status !== "active") continue;
          if (targetUserId && sub.userId !== targetUserId) continue;
          const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : NaN;
          if (isNaN(expMs) || expMs > nowMs) continue;
          this.data.packageSubscriptions[i] = {
            ...sub,
            status: "expired",
            updatedAt: now
          };
          for (const ad of this.data.listings) {
            if (ad.sellerId !== sub.userId) continue;
            const adExpiryMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
            const covered = ad.subscriptionId === sub.id || !ad.subscriptionId && Boolean(ad.coveredBySubscription) && Number.isFinite(adExpiryMs) && Number.isFinite(expMs) && Math.abs(adExpiryMs - expMs) < 1e3;
            if (!covered) continue;
            if (ad.status === "active" || ad.status === "pending_moderation") {
              ad.status = "expired";
              ad.isFeatured = false;
              ad.isPromoted = false;
              ad.isBannerActive = false;
            }
          }
          this.addSubscriptionAuditLog({
            subscriptionId: sub.id,
            userId: sub.userId,
            userName: sub.userName || "",
            actorId: "system",
            actorName: "System Expiry Enforcer",
            actorRole: "system",
            action: "SUBSCRIPTION_EXPIRED",
            packageId: sub.packageId,
            packageName: sub.packageName,
            details: `${sub.packageName} subscription expired automatically. Premium privileges paused while preserving products and history.`
          });
          expiredCount++;
        }
        if (expiredCount > 0) this.persist();
        return expiredCount;
      }
      computeUserSubscriptionSummary(userIdOrIds) {
        const userIds = Array.from(
          new Set(
            (Array.isArray(userIdOrIds) ? userIdOrIds : [userIdOrIds]).map((v) => String(v || "").trim()).filter(Boolean)
          )
        );
        if (userIds.length === 0) {
          return {
            hasSubscription: false,
            subscription: null,
            history: [],
            isActive: false,
            isExpired: false,
            isExpiringSoon: false,
            remainingDays: 0,
            maxSlots: 0,
            usedSlots: 0,
            availableSlots: 0,
            activeListingIds: [],
            privileges: {}
          };
        }
        for (const id of userIds) {
          this.enforceSubscriptionExpiry(id);
        }
        const historySubs = this.getUserPackageSubscriptions(userIds);
        const nowMs = Date.now();
        const activeSub = historySubs.find((s) => s.status === "active" && new Date(s.expiresAt).getTime() > nowMs) || null;
        const currentSub = activeSub || historySubs[0] || null;
        const userIdSet = new Set(userIds);
        const activeListingIds = this.data.listings.filter((ad) => userIdSet.has(String(ad.sellerId || "").trim()) && isListingCountedAsActiveSlot(ad, nowMs)).map((ad) => ad.id);
        const resolvedPkg = currentSub ? this.resolvePkgForSubscriptionTier(currentSub.packageId) : null;
        const tier = resolvedPkg?.tier || (currentSub ? resolveSubscriptionTierId(currentSub.packageId) : null);
        const defaultPriv = tier ? getDefaultPrivilegesForTier(tier) : {};
        const privileges = currentSub?.status === "active" && activeSub ? { ...defaultPriv, ...resolvedPkg?.pkg?.privileges || {}, ...currentSub.privileges || {} } : {};
        const expMs = currentSub?.expiresAt ? new Date(currentSub.expiresAt).getTime() : 0;
        const remainingMs = activeSub && !isNaN(expMs) ? Math.max(0, expMs - nowMs) : 0;
        const remainingDays = activeSub ? Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1e3))) : 0;
        const maxSlots = currentSub ? Math.max(1, Number(currentSub.listingLimit || resolvedPkg?.pkg?.listingQuantity || 1)) : 0;
        const usedSlots = activeListingIds.length;
        const availableSlots = activeSub ? Math.max(0, maxSlots - usedSlots) : 0;
        return {
          hasSubscription: Boolean(currentSub),
          subscription: currentSub,
          history: historySubs,
          isActive: Boolean(activeSub),
          isExpired: Boolean(currentSub && currentSub.status === "expired"),
          isExpiringSoon: Boolean(activeSub && remainingDays > 0 && remainingDays <= 7),
          remainingDays,
          maxSlots,
          usedSlots,
          availableSlots,
          activeListingIds,
          privileges
        };
      }
      recordSubscriptionActivity(userId, field, subscriptionId) {
        if (!Array.isArray(this.data.packageSubscriptions)) return;
        const idx = subscriptionId ? this.data.packageSubscriptions.findIndex((s) => s.id === subscriptionId) : this.data.packageSubscriptions.findIndex((s) => s.userId === userId && s.status === "active");
        if (idx === -1) return;
        const sub = this.data.packageSubscriptions[idx];
        const act = sub.activity ? { ...sub.activity } : { uploads: 0, edits: 0, deletes: 0, replaces: 0, reposts: 0 };
        act[field] = Math.max(0, Number(act[field] || 0) + 1);
        act.lastActivityAt = (/* @__PURE__ */ new Date()).toISOString();
        this.data.packageSubscriptions[idx] = { ...sub, activity: act, updatedAt: act.lastActivityAt };
        this.persist();
      }
      reserveSubscriptionPaymentIntent(keys, userId, packageId) {
        if (!this.data.subscriptionPaymentLocks || typeof this.data.subscriptionPaymentLocks !== "object") {
          this.data.subscriptionPaymentLocks = {};
        }
        const cleanKeys = Array.from(new Set(keys.map((k) => String(k || "").trim()).filter(Boolean)));
        for (const k of cleanKeys) {
          const existing = this.data.subscriptionPaymentLocks[k];
          if (existing) {
            if (existing.subscriptionId && !existing.subscriptionId.startsWith("pending_intent_")) {
              return { ok: false, error: "Payment reference was already used to activate a subscription." };
            }
            if (existing.userId !== userId) {
              return { ok: false, error: "Payment reference belongs to another user." };
            }
          }
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        for (const k of cleanKeys) {
          this.data.subscriptionPaymentLocks[k] = {
            subscriptionId: `pending_intent_${Date.now()}`,
            userId,
            packageId,
            createdAt: now
          };
        }
        this.persist();
        return { ok: true };
      }
      getPendingSubscriptionLock(keys) {
        const locks = this.data.subscriptionPaymentLocks || {};
        for (const k of keys.map((v) => String(v || "").trim()).filter(Boolean)) {
          if (locks[k]) return locks[k];
        }
        return null;
      }
      activateOrUpdateSubscription(params) {
        if (!Array.isArray(this.data.packageSubscriptions)) this.data.packageSubscriptions = [];
        if (!this.data.subscriptionPaymentLocks) this.data.subscriptionPaymentLocks = {};
        const resolved = this.resolvePkgForSubscriptionTier(params.packageId);
        if (!resolved) {
          return { ok: false, conflictError: "Only Bronze, Business Pro Pack, Business Golden, and Diamond support package subscriptions." };
        }
        const lockKeys = Array.from(
          new Set([String(params.transactionId || "").trim(), String(params.paymentReference || "").trim()].filter(Boolean))
        );
        if (!params.skipPaymentLock && lockKeys.length > 0) {
          for (const k of lockKeys) {
            const existingLock = this.data.subscriptionPaymentLocks[k];
            if (existingLock) {
              if (existingLock.userId === params.userId && existingLock.subscriptionId && !existingLock.subscriptionId.startsWith("pending_intent_")) {
                const existingSub = this.data.packageSubscriptions.find((s) => s.id === existingLock.subscriptionId);
                if (existingSub) return { ok: true, alreadyActivated: true, subscription: existingSub };
              }
              if (!existingLock.subscriptionId.startsWith("pending_intent_")) {
                return { ok: false, conflictError: "This payment reference has already been used to activate a subscription." };
              }
              if (existingLock.userId !== params.userId) {
                return { ok: false, conflictError: "This payment reference belongs to another account." };
              }
            }
          }
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const nowMs = Date.now();
        const pkg = resolved.pkg;
        const durationDays = Math.max(1, Number(pkg.durationDays || 30));
        const listingLimit = Math.max(1, Number(pkg.listingQuantity || 1));
        const privileges = { ...getDefaultPrivilegesForTier(resolved.tier), ...pkg.privileges || {} };
        const mode = params.mode || "purchase";
        const userSubs = this.getUserPackageSubscriptions(params.userId);
        const activeSub = userSubs.find((s) => s.status === "active" && new Date(s.expiresAt).getTime() > nowMs) || null;
        const latestSameTier = userSubs.find((s) => resolveSubscriptionTierId(s.packageId) === resolved.tier) || null;
        let targetSub;
        if (mode === "renewal" && (activeSub || latestSameTier)) {
          const baseSub = activeSub && resolveSubscriptionTierId(activeSub.packageId) === resolved.tier ? activeSub : latestSameTier || activeSub;
          const prevExpMs = baseSub.expiresAt ? new Date(baseSub.expiresAt).getTime() : nowMs;
          const startMs = Math.max(nowMs, isNaN(prevExpMs) ? nowMs : prevExpMs);
          const newExpiresAt = new Date(startMs + durationDays * 24 * 60 * 60 * 1e3).toISOString();
          const histEntry = {
            id: `subhist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: "renewal",
            packageId: resolved.key,
            packageName: pkg.name,
            amountUgx: params.amountUgx,
            paymentReference: params.paymentReference,
            transactionId: params.transactionId,
            provider: params.provider || "jjuma_pay",
            purchasedAt: now,
            previousExpiresAt: baseSub.expiresAt,
            newExpiresAt,
            listingLimit
          };
          targetSub = {
            ...baseSub,
            userEmail: params.userEmail || baseSub.userEmail || "",
            userName: params.userName || baseSub.userName || "",
            userPhone: params.userPhone || baseSub.userPhone || "",
            packageId: resolved.key,
            packageName: pkg.name,
            paymentReference: params.paymentReference,
            transactionId: params.transactionId || baseSub.transactionId,
            amountUgx: Number(baseSub.amountUgx || 0) + params.amountUgx,
            listingLimit,
            expiresAt: newExpiresAt,
            status: "active",
            privileges,
            history: [histEntry, ...Array.isArray(baseSub.history) ? baseSub.history : []],
            updatedAt: now
          };
          const idx = this.data.packageSubscriptions.findIndex((s) => s.id === baseSub.id);
          if (idx !== -1) this.data.packageSubscriptions[idx] = targetSub;
          else this.data.packageSubscriptions.unshift(targetSub);
        } else {
          if (activeSub && activeSub.id) {
            const prevIdx = this.data.packageSubscriptions.findIndex((s) => s.id === activeSub.id);
            if (prevIdx !== -1) {
              this.data.packageSubscriptions[prevIdx] = {
                ...activeSub,
                status: mode === "upgrade" ? "upgraded" : "expired",
                updatedAt: now
              };
            }
          }
          const newSubId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const newExpiresAt = new Date(nowMs + durationDays * 24 * 60 * 60 * 1e3).toISOString();
          const histEntry = {
            id: `subhist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: mode === "admin_grant" ? "admin_grant" : mode === "upgrade" ? "upgrade" : "purchase",
            packageId: resolved.key,
            packageName: pkg.name,
            amountUgx: params.amountUgx,
            paymentReference: params.paymentReference,
            transactionId: params.transactionId,
            provider: params.provider || "jjuma_pay",
            purchasedAt: now,
            previousExpiresAt: activeSub?.expiresAt,
            newExpiresAt,
            listingLimit
          };
          targetSub = {
            id: newSubId,
            userId: params.userId,
            userEmail: params.userEmail || "",
            userName: params.userName || "",
            userPhone: params.userPhone || "",
            packageId: resolved.key,
            packageName: pkg.name,
            paymentReference: params.paymentReference,
            transactionId: params.transactionId || "",
            amountUgx: params.amountUgx,
            listingLimit,
            purchaseDate: now,
            expiresAt: newExpiresAt,
            status: "active",
            privileges,
            history: [histEntry],
            activity: { uploads: 0, edits: 0, deletes: 0, replaces: 0, reposts: 0 },
            createdAt: now,
            updatedAt: now
          };
          this.data.packageSubscriptions.unshift(targetSub);
        }
        const migrationSourceSubscriptionIds = new Set(
          [activeSub?.id, mode === "renewal" ? latestSameTier?.id : void 0].filter(Boolean).map(String)
        );
        for (const ad of this.data.listings) {
          if (ad.sellerId !== params.userId) continue;
          const belongsToRenewedSubscription = ad.subscriptionId === targetSub.id || migrationSourceSubscriptionIds.has(String(ad.subscriptionId || "")) || !ad.subscriptionId && Boolean(ad.coveredBySubscription);
          if (belongsToRenewedSubscription && (ad.status === "active" || ad.status === "pending_moderation" || ad.status === "expired")) {
            ad.status = ad.status === "pending_moderation" ? "pending_moderation" : "active";
            ad.subscriptionId = targetSub.id;
            ad.subscriptionPackageId = targetSub.packageId;
            ad.packageId = targetSub.packageId;
            ad.coveredBySubscription = true;
            ad.expiresAt = targetSub.expiresAt;
            ad.isPromoted = Boolean(privileges.priorityPlacement ?? true);
            ad.isFeatured = Boolean(privileges.featuredBadge);
          }
        }
        if (!params.skipPaymentLock) {
          for (const k of lockKeys) {
            this.data.subscriptionPaymentLocks[k] = {
              subscriptionId: targetSub.id,
              userId: params.userId,
              packageId: resolved.key,
              createdAt: now
            };
          }
        }
        this.addSubscriptionAuditLog({
          subscriptionId: targetSub.id,
          userId: params.userId,
          userName: params.userName || "",
          actorId: params.actorId || params.userId,
          actorName: params.actorName || params.userName || "Subscriber",
          actorRole: params.actorRole || "seller",
          action: mode === "renewal" ? "SUBSCRIPTION_RENEWED" : mode === "upgrade" ? "SUBSCRIPTION_UPGRADED" : mode === "admin_grant" ? "ADMIN_GRANTED" : "SUBSCRIPTION_ACTIVATED",
          packageId: resolved.key,
          packageName: pkg.name,
          details: `${pkg.name} ${mode === "renewal" ? "renewed" : mode === "upgrade" ? "upgraded" : "activated"} (Slots: ${listingLimit}, Expires: ${targetSub.expiresAt}, Ref: ${params.paymentReference})`
        });
        this.persist();
        return { ok: true, subscription: targetSub };
      }
      adminManageSubscription(params) {
        if (!Array.isArray(this.data.packageSubscriptions)) this.data.packageSubscriptions = [];
        const { actionType, actor } = params;
        if (actionType === "grant") {
          const targetUserId = String(params.userId || "").trim();
          const resolved = this.resolvePkgForSubscriptionTier(String(params.packageId || ""));
          if (!targetUserId || !resolved) {
            return { ok: false, error: "Valid userId and eligible packageId required." };
          }
          const targetUser = this.getUser(targetUserId);
          const granted = this.activateOrUpdateSubscription({
            userId: targetUserId,
            userEmail: targetUser?.email || "",
            userName: targetUser?.businessName || targetUser?.name || "Subscriber",
            userPhone: targetUser?.phone || "",
            packageId: resolved.key,
            mode: "admin_grant",
            paymentReference: `ADMIN-GRANT-${Date.now()}`,
            amountUgx: 0,
            actorId: actor.id,
            actorName: actor.name,
            actorRole: "admin",
            provider: "admin_grant",
            skipPaymentLock: true
          });
          return granted.ok ? { ok: true, subscription: granted.subscription } : { ok: false, error: granted.conflictError };
        }
        const idx = this.data.packageSubscriptions.findIndex((s) => s.id === params.subscriptionId);
        if (idx === -1) return { ok: false, error: "Subscription not found." };
        const existing = this.data.packageSubscriptions[idx];
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const nowMs = Date.now();
        let updated = { ...existing, updatedAt: now };
        let auditAction = "ADMIN_UPDATED_SUBSCRIPTION";
        let details = "";
        if (actionType === "extend") {
          const days = Math.max(1, Math.min(3650, Math.round(Number(params.extendDays || 30))));
          const baseMs = Math.max(nowMs, existing.expiresAt ? new Date(existing.expiresAt).getTime() : nowMs);
          updated.expiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1e3).toISOString();
          updated.status = "active";
          auditAction = "ADMIN_EXTENDED_SUBSCRIPTION";
          details = `Extended ${existing.packageName} by ${days} days until ${updated.expiresAt}${params.note ? ` \u2014 ${params.note}` : ""}`;
        } else if (actionType === "change_package") {
          const resolved = this.resolvePkgForSubscriptionTier(String(params.packageId || ""));
          if (!resolved) return { ok: false, error: "Selected package is not an eligible subscription package." };
          updated.packageId = resolved.key;
          updated.packageName = resolved.pkg.name;
          updated.listingLimit = Math.max(1, Number(resolved.pkg.listingQuantity || existing.listingLimit || 1));
          updated.privileges = { ...getDefaultPrivilegesForTier(resolved.tier), ...resolved.pkg.privileges || {} };
          auditAction = "ADMIN_CHANGED_PACKAGE";
          details = `Changed subscription package from ${existing.packageName} to ${resolved.pkg.name}${params.note ? ` \u2014 ${params.note}` : ""}`;
        } else if (actionType === "update_limit") {
          const nextLimit = Math.max(1, Math.min(1e4, Math.round(Number(params.listingLimit || existing.listingLimit || 1))));
          updated.listingLimit = nextLimit;
          auditAction = "ADMIN_UPDATED_LISTING_LIMIT";
          details = `Adjusted listing limit for ${existing.packageName} from ${existing.listingLimit} to ${nextLimit}${params.note ? ` \u2014 ${params.note}` : ""}`;
        } else if (actionType === "set_status") {
          const nextStatus = params.status;
          if (!nextStatus || !["active", "expired", "cancelled", "upgraded"].includes(nextStatus)) {
            return { ok: false, error: "Valid status (active, expired, cancelled) is required." };
          }
          updated.status = nextStatus;
          auditAction = "ADMIN_SET_SUBSCRIPTION_STATUS";
          details = `Changed subscription status from ${existing.status} to ${nextStatus}${params.note ? ` \u2014 ${params.note}` : ""}`;
        } else {
          return { ok: false, error: "Unsupported admin subscription action." };
        }
        this.data.packageSubscriptions[idx] = updated;
        if (updated.status === "active") {
          for (const ad of this.data.listings) {
            if (ad.sellerId !== updated.userId) continue;
            if ((ad.subscriptionId === updated.id || ad.coveredBySubscription) && (ad.status === "active" || ad.status === "pending_moderation")) {
              ad.packageId = updated.packageId;
              ad.subscriptionPackageId = updated.packageId;
              ad.expiresAt = updated.expiresAt;
            }
          }
        } else if (updated.status === "expired" || updated.status === "cancelled") {
          for (const ad of this.data.listings) {
            if (ad.sellerId !== updated.userId) continue;
            if ((ad.subscriptionId === updated.id || ad.coveredBySubscription) && (ad.status === "active" || ad.status === "pending_moderation")) {
              ad.status = "expired";
              ad.isFeatured = false;
              ad.isPromoted = false;
              ad.isBannerActive = false;
            }
          }
        }
        this.addSubscriptionAuditLog({
          subscriptionId: updated.id,
          userId: updated.userId,
          userName: updated.userName || "",
          actorId: actor.id,
          actorName: actor.name,
          actorRole: "admin",
          action: auditAction,
          packageId: updated.packageId,
          packageName: updated.packageName,
          details
        });
        this.persist();
        return { ok: true, subscription: updated };
      }
      getAdminSubscriptionOverview() {
        this.enforceSubscriptionExpiry();
        const nowMs = Date.now();
        const pkgMap = normalizePackagesMap(this.data.settings.packages, this.data.settings);
        const allSubs = this.getPackageSubscriptions().map((s) => {
          const user = this.getUser(s.userId);
          const userListings = this.data.listings.filter((ad) => ad.sellerId === s.userId);
          const userActiveSlots = userListings.filter((ad) => isListingCountedAsActiveSlot(ad, nowMs));
          const matchingSubProducts = userListings.filter(
            (ad) => ad.subscriptionId === s.id || resolveSubscriptionTierId(ad.packageId) === resolveSubscriptionTierId(s.packageId)
          );
          const expMs = s.expiresAt ? new Date(s.expiresAt).getTime() : 0;
          const isAct = s.status === "active" && !isNaN(expMs) && expMs > nowMs;
          const remainingDays = isAct ? Math.max(1, Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1e3))) : 0;
          const maxSlots = Math.max(1, Number(s.listingLimit || 1));
          const usedSlots = isAct ? userActiveSlots.length : 0;
          return {
            ...s,
            userName: user?.businessName || user?.name || s.userName || "Subscriber",
            userEmail: user?.email || s.userEmail || "",
            userPhone: user?.phone || s.userPhone || "",
            remainingDays,
            isExpiringSoon: isAct && remainingDays > 0 && remainingDays <= 7,
            usedSlots,
            availableSlots: isAct ? Math.max(0, maxSlots - usedSlots) : 0,
            activeListingsCount: userActiveSlots.length,
            totalProductsCount: matchingSubProducts.length
          };
        });
        const uniqueUserIds = new Set(allSubs.map((s) => s.userId).filter(Boolean));
        const activeSubs = allSubs.filter((s) => s.status === "active" && s.remainingDays > 0);
        const expiredSubs = allSubs.filter((s) => s.status === "expired");
        const expiringSoonSubs = activeSubs.filter((s) => s.isExpiringSoon);
        const totalPackageRevenueUgx = allSubs.reduce((sum, s) => sum + Math.max(0, Number(s.amountUgx || 0)), 0);
        const totalActiveSubscribedListings = this.data.listings.filter((ad) => isListingCountedAsActiveSlot(ad, nowMs)).length;
        const byPackage = ELIGIBLE_SUBSCRIPTION_TIER_ORDER.map((tier) => {
          const targetKey = tier === "bronze" ? pkgMap.agent ? "agent" : "bronze" : tier;
          const pkg = pkgMap[targetKey];
          const tierSubs = allSubs.filter((s) => resolveSubscriptionTierId(s.packageId) === tier);
          const tierActive = tierSubs.filter((s) => s.status === "active" && s.remainingDays > 0);
          const tierActivityCount = tierSubs.reduce((acc, s) => {
            const a = s.activity || { uploads: 0, edits: 0, deletes: 0, replaces: 0, reposts: 0 };
            return acc + Number(a.uploads || 0) + Number(a.edits || 0) + Number(a.deletes || 0) + Number(a.replaces || 0) + Number(a.reposts || 0);
          }, 0);
          const activeListingsCount = this.data.listings.filter(
            (ad) => isListingCountedAsActiveSlot(ad, nowMs) && resolveSubscriptionTierId(ad.packageId) === tier
          ).length;
          return {
            packageId: pkg?.id || targetKey,
            packageName: pkg?.name || getCanonicalTierLabel(tier),
            activeCount: tierActive.length,
            expiredCount: tierSubs.filter((s) => s.status === "expired").length,
            expiringSoonCount: tierActive.filter((s) => s.isExpiringSoon).length,
            revenueUgx: tierSubs.reduce((sum, s) => sum + Math.max(0, Number(s.amountUgx || 0)), 0),
            activeListingsCount,
            activityCount: tierActivityCount
          };
        });
        return {
          stats: {
            totalSubscribers: allSubs.length,
            uniqueSubscribers: uniqueUserIds.size,
            activeSubscriptions: activeSubs.length,
            expiredSubscriptions: expiredSubs.length,
            expiringSoonCount: expiringSoonSubs.length,
            totalPackageRevenueUgx,
            totalActiveSubscribedListings
          },
          byPackage,
          subscriptions: allSubs,
          auditLogs: this.getSubscriptionAuditLogs().slice(0, 120)
        };
      }
      // --- Ambassador Program (Single-Level Direct Referral & Commission Engine) ---
      canonicalAmbassadorPkg(rawPkgId) {
        const clean = String(rawPkgId || "").trim().toLowerCase();
        if (!clean) return "standard";
        if (clean === "bronze" || clean === "agent_starter") return "agent";
        if (clean === "business" || clean === "business_pro_pack") return "business_pro";
        if (clean === "golden" || clean === "business_gold") return "business_golden";
        return clean;
      }
      isAmbassadorPackageEligible(pkgId) {
        const configured = Array.isArray(this.data.settings.ambassadorQualifyingPackages) ? this.data.settings.ambassadorQualifyingPackages : defaultSettings.ambassadorQualifyingPackages;
        const canonicalTarget = this.canonicalAmbassadorPkg(pkgId);
        const rawLower = String(pkgId || "").trim().toLowerCase();
        const normalizedSet = new Set(configured.map((p) => this.canonicalAmbassadorPkg(p)));
        const rawSet = new Set(configured.map((p) => String(p || "").trim().toLowerCase()));
        if (normalizedSet.has(canonicalTarget) || rawSet.has(rawLower)) return true;
        if (canonicalTarget === "agent" && (rawSet.has("bronze") || rawSet.has("agent"))) return true;
        return false;
      }
      addAmbassadorAuditLog(entry) {
        if (!Array.isArray(this.data.ambassadorAuditLogs)) this.data.ambassadorAuditLogs = [];
        const rec = {
          ...entry,
          id: `amb_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        };
        this.data.ambassadorAuditLogs.unshift(rec);
        if (this.data.ambassadorAuditLogs.length > 1e3) {
          this.data.ambassadorAuditLogs = this.data.ambassadorAuditLogs.slice(0, 1e3);
        }
        this.persist();
        return rec;
      }
      isAmbassadorSuspended(userId) {
        if (!userId) return false;
        const u = this.getUser(userId);
        if (u) {
          if (u.accountStatus === "suspended" || u.accountStatus === "banned") return true;
          if (u.ambassadorSuspended === true) return true;
        }
        const logs = Array.isArray(this.data.ambassadorAuditLogs) ? this.data.ambassadorAuditLogs : [];
        const latest = logs.find(
          (l) => l.targetType === "ambassador" && l.targetId === userId && (l.action === "AMBASSADOR_SUSPENDED" || l.action === "AMBASSADOR_UNSUSPENDED")
        );
        return latest?.action === "AMBASSADOR_SUSPENDED";
      }
      ensureAmbassadorReferral(userObj) {
        if (!userObj?.id || !userObj?.referredBy) return null;
        if (!Array.isArray(this.data.ambassadorReferrals)) this.data.ambassadorReferrals = [];
        const referredUserId = String(userObj.id).trim();
        const referrerId = String(userObj.referredBy).trim();
        if (!referredUserId || !referrerId || referredUserId === referrerId) return null;
        const existing = this.data.ambassadorReferrals.find((r) => r.referredUserId === referredUserId);
        if (existing) return existing;
        const referrer = this.getUser(referrerId);
        if (referrer) {
          if (referrer.accountStatus === "banned") return null;
          const refEmail = (referrer.email || "").trim().toLowerCase();
          const uEmail = (userObj.email || "").trim().toLowerCase();
          const refPhoneDigits = (referrer.phone || "").replace(/\D/g, "");
          const uPhoneDigits = (userObj.phone || "").replace(/\D/g, "");
          if (refEmail && uEmail && refEmail === uEmail || refPhoneDigits.length >= 9 && uPhoneDigits.length >= 9 && refPhoneDigits.slice(-9) === uPhoneDigits.slice(-9)) {
            return null;
          }
        }
        const rec = {
          id: `ref_${referredUserId}`,
          referrerId,
          referredUserId,
          referredUserName: String(userObj.name || "User").slice(0, 120),
          referredUserEmail: String(userObj.email || "").trim().toLowerCase(),
          referredUserPhone: String(userObj.phone || "").slice(0, 40),
          joinedAt: userObj.joinedDate ? `${userObj.joinedDate}T00:00:00.000Z` : (/* @__PURE__ */ new Date()).toISOString()
        };
        this.data.ambassadorReferrals.unshift(rec);
        this.addAmbassadorAuditLog({
          actorId: referredUserId,
          actorName: rec.referredUserName,
          action: "REFERRAL_RECORDED",
          targetType: "referral",
          targetId: rec.id,
          details: `Recorded permanent direct referral: ${rec.referredUserName} (${referredUserId}) referred by ${referrerId}.`
        });
        this.persist();
        return rec;
      }
      recordAmbassadorCommission(params) {
        const buyerId = String(params.buyerId || "").trim();
        const paymentId = String(params.paymentId || "").trim();
        const amountUgx = Number(params.amountUgx || 0);
        if (!buyerId || !paymentId || !Number.isFinite(amountUgx) || amountUgx <= 0) {
          return { recorded: false, skipped: "invalid_payment_or_zero_amount" };
        }
        if (this.data.settings.ambassadorProgramEnabled === false) {
          return { recorded: false, skipped: "program_disabled" };
        }
        if (!this.isAmbassadorPackageEligible(params.packageId)) {
          return { recorded: false, skipped: "package_not_qualifying" };
        }
        if (!Array.isArray(this.data.ambassadorCommissions)) this.data.ambassadorCommissions = [];
        if (!Array.isArray(this.data.ambassadorReferrals)) this.data.ambassadorReferrals = [];
        if (this.data.ambassadorCommissions.some((c) => c.paymentId === paymentId)) {
          return { recorded: false, skipped: "duplicate_payment_commission" };
        }
        const buyerUser = params.buyerUser || this.getUser(buyerId);
        const existingRef = this.data.ambassadorReferrals.find((r) => r.referredUserId === buyerId);
        const referrerId = String(buyerUser?.referredBy || existingRef?.referrerId || "").trim();
        if (!referrerId || referrerId === buyerId) {
          return { recorded: false, skipped: "no_direct_referrer" };
        }
        if (this.isAmbassadorSuspended(referrerId)) {
          return { recorded: false, skipped: "referrer_suspended" };
        }
        if (!existingRef) {
          this.ensureAmbassadorReferral({
            ...buyerUser || {},
            id: buyerId,
            name: params.buyerName || buyerUser?.name || "Seller",
            referredBy: referrerId
          });
        }
        const ratePercent = Math.max(0, Math.min(100, Number(this.data.settings.ambassadorCommissionPercent ?? 5)));
        const commissionUgx = Math.round(amountUgx * ratePercent / 100);
        if (commissionUgx <= 0) {
          return { recorded: false, skipped: "zero_commission" };
        }
        const pkgMap = normalizePackagesMap(this.data.settings.packages, this.data.settings);
        const canonicalPkg = this.canonicalAmbassadorPkg(params.packageId);
        const pkgLabel = String(params.packageName || "").trim() || String(pkgMap[canonicalPkg]?.name || params.packageId || "Package");
        const comm = {
          id: `comm_${paymentId}`,
          referrerId,
          referredUserId: buyerId,
          referredUserName: String(params.buyerName || buyerUser?.name || "Seller").slice(0, 120),
          paymentId,
          packageId: String(params.packageId || canonicalPkg),
          packageName: pkgLabel,
          packageFeeUgx: amountUgx,
          commissionPercent: ratePercent,
          commissionUgx,
          status: "approved",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        this.data.ambassadorCommissions.unshift(comm);
        this.addAmbassadorAuditLog({
          actorId: "system",
          actorName: "Commission Engine",
          action: "COMMISSION_RECORDED",
          targetType: "commission",
          targetId: comm.id,
          details: `Credited UGX ${commissionUgx.toLocaleString()} (${ratePercent}% of UGX ${amountUgx.toLocaleString()}) to ${referrerId} from direct referral ${comm.referredUserName} (${buyerId}) on ${pkgLabel}.`
        });
        this.persist();
        return { recorded: true, commission: comm };
      }
      getAmbassadorDashboard(userId) {
        const user = this.getUser(userId) || (userId.includes("@") ? this.getUserByEmail(userId) : void 0);
        const isUserAdmin = Boolean(
          user && (user.role === "admin" || user.email?.toLowerCase() === ADMIN_EMAIL) || userId === "bpzCx5PnIcQTJKRuq6GHl9mHCnN2" || userId.toLowerCase() === ADMIN_EMAIL
        );
        const rawRefs = (this.data.ambassadorReferrals || []).filter(
          (r) => r.referrerId === userId || isUserAdmin && r.referrerId === "bpzCx5PnIcQTJKRuq6GHl9mHCnN2"
        );
        const commMap = /* @__PURE__ */ new Map();
        for (const c of this.data.ambassadorCommissions || []) {
          if (c.referrerId === userId || isUserAdmin && (c.referrerId === "bpzCx5PnIcQTJKRuq6GHl9mHCnN2" || c.referrerId === ADMIN_EMAIL)) {
            commMap.set(c.id, c);
          }
        }
        const commissions = Array.from(commMap.values()).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const withMap = /* @__PURE__ */ new Map();
        for (const w of this.data.ambassadorWithdrawals || []) {
          if (w.userId === userId || isUserAdmin && (w.userId === "bpzCx5PnIcQTJKRuq6GHl9mHCnN2" || w.userId === ADMIN_EMAIL)) {
            withMap.set(w.id, w);
          }
        }
        const withdrawals = Array.from(withMap.values()).sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
        const referrals = rawRefs.map((ref) => {
          const childComms = commissions.filter(
            (c) => c.referredUserId === ref.referredUserId && c.status !== "cancelled"
          );
          return {
            ...ref,
            successfulPurchasesCount: childComms.length,
            totalSpentUgx: childComms.reduce((s, c) => s + Number(c.packageFeeUgx || 0), 0),
            totalCommissionGeneratedUgx: childComms.reduce((s, c) => s + Number(c.commissionUgx || 0), 0)
          };
        }).sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());
        const nonCancelledComms = commissions.filter((c) => c.status !== "cancelled");
        const approvedOrPaidComms = commissions.filter((c) => c.status === "approved" || c.status === "paid").reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
        const pendingCommsUgx = commissions.filter((c) => c.status === "pending").reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
        const totalEarnedUgx = nonCancelledComms.reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
        const committedWithdrawalsUgx = withdrawals.filter((w) => ["pending", "approved", "processing", "paid"].includes(w.status)).reduce((s, w) => s + Number(w.amountUgx || 0), 0);
        const pendingWithdrawalsUgx = withdrawals.filter((w) => ["pending", "approved", "processing"].includes(w.status)).reduce((s, w) => s + Number(w.amountUgx || 0), 0);
        const totalWithdrawnUgx = withdrawals.filter((w) => w.status === "paid").reduce((s, w) => s + Number(w.amountUgx || 0), 0);
        const stats = {
          totalReferrals: referrals.length,
          successfulPurchasesCount: nonCancelledComms.length,
          availableBalanceUgx: Math.max(0, approvedOrPaidComms - committedWithdrawalsUgx),
          pendingBalanceUgx: pendingCommsUgx + pendingWithdrawalsUgx,
          totalEarnedUgx,
          totalWithdrawnUgx,
          commissionRatePercent: Math.max(0, Math.min(100, Number(this.data.settings.ambassadorCommissionPercent ?? 5))),
          minWithdrawalUgx: Math.max(500, Number(this.data.settings.ambassadorMinWithdrawalUgx ?? 1e4)),
          withdrawalFeeUgx: Math.max(0, Number(this.data.settings.ambassadorWithdrawalFeeUgx ?? 500)),
          programEnabled: this.data.settings.ambassadorProgramEnabled !== false,
          requireManualApproval: this.data.settings.ambassadorRequireManualApproval !== false,
          jjumaWithdrawalConfigured: Boolean(
            String(process.env.JJUMA_PAYOUT_SECRET_KEY || process.env.JJUMA_SECRET_KEY || "").trim()
          )
        };
        return {
          stats,
          referrals,
          commissions,
          withdrawals,
          ambassadorSuspended: this.isAmbassadorSuspended(userId)
        };
      }
      hasProcessedWebhookEvent(eventId) {
        const clean = String(eventId || "").trim();
        if (!clean) return false;
        return Array.isArray(this.data.processedWebhookEventIds) && this.data.processedWebhookEventIds.includes(clean);
      }
      recordProcessedWebhookEvent(eventId) {
        const clean = String(eventId || "").trim();
        if (!clean) return;
        if (!Array.isArray(this.data.processedWebhookEventIds)) this.data.processedWebhookEventIds = [];
        if (!this.data.processedWebhookEventIds.includes(clean)) {
          this.data.processedWebhookEventIds.unshift(clean);
          if (this.data.processedWebhookEventIds.length > 2e3) {
            this.data.processedWebhookEventIds = this.data.processedWebhookEventIds.slice(0, 2e3);
          }
          this.persist();
        }
      }
      getAmbassadorWithdrawalById(withdrawalId) {
        const clean = String(withdrawalId || "").trim();
        if (!clean) return void 0;
        return (this.data.ambassadorWithdrawals || []).find((w) => w.id === clean);
      }
      findAmbassadorWithdrawalByReference(lookup) {
        const clean = String(lookup || "").trim();
        if (!clean) return void 0;
        return (this.data.ambassadorWithdrawals || []).find(
          (w) => w.id === clean || w.jjumaReference === clean || w.transactionRef === clean
        );
      }
      getActiveJjumaWithdrawals(userId) {
        const cleanUid = String(userId || "").trim();
        return (this.data.ambassadorWithdrawals || []).filter((w) => {
          if (!["pending", "approved", "processing"].includes(w.status)) return false;
          const sentToJjuma = Boolean(w.jjumaReference) || Boolean(w.payoutStatus) && w.payoutStatus !== "validated_test_mode";
          if (!sentToJjuma) return false;
          if (!cleanUid) return true;
          const user = this.getUser(cleanUid) || (cleanUid.includes("@") ? this.getUserByEmail(cleanUid) : void 0);
          const isUserAdmin = Boolean(
            user && (user.role === "admin" || user.email?.toLowerCase() === ADMIN_EMAIL) || cleanUid === "bpzCx5PnIcQTJKRuq6GHl9mHCnN2" || cleanUid.toLowerCase() === ADMIN_EMAIL
          );
          return w.userId === cleanUid || isUserAdmin && (w.userId === "bpzCx5PnIcQTJKRuq6GHl9mHCnN2" || w.userId === ADMIN_EMAIL);
        });
      }
      requestAmbassadorWithdrawal(params) {
        if (!Array.isArray(this.data.ambassadorWithdrawals)) this.data.ambassadorWithdrawals = [];
        if (this.data.settings.ambassadorProgramEnabled === false) {
          return { ok: false, statusCode: 403, error: "The Ambassador Program is currently disabled by administrator." };
        }
        if (this.isAmbassadorSuspended(params.userId)) {
          return { ok: false, statusCode: 403, error: "Your ambassador account has been suspended by an administrator." };
        }
        const user = this.getUser(params.userId);
        if (user && user.walletPinHash) {
          const pin = String(params.walletPin || "").trim();
          if (!pin || !verifyWalletPinHash(pin, user.walletPinHash)) {
            return { ok: false, statusCode: 403, error: "Incorrect or missing Wallet PIN." };
          }
        }
        const breakdown = calculateWithdrawalBreakdown(
          params.amountUgx,
          this.data.settings.withdrawalTariffBands,
          this.data.settings.withdrawalMarkupPercent
        );
        if (!breakdown.valid) {
          return { ok: false, statusCode: 400, error: breakdown.reason || "Invalid withdrawal amount or tariff band." };
        }
        const amountUgx = breakdown.amountUgx;
        const baseFeeUgx = breakdown.baseFeeUgx;
        const markupPercent = breakdown.markupPercent;
        const kumpiMarkupUgx = breakdown.kumpiMarkupUgx;
        const feeUgx = breakdown.totalFeeUgx;
        const netAmountUgx = breakdown.netAmountUgx;
        const tariffBandLabel = breakdown.bandLabel;
        if (this.data.ambassadorWithdrawals.some(
          (w) => w.userId === params.userId && ["pending", "approved", "processing"].includes(w.status)
        )) {
          return {
            ok: false,
            statusCode: 409,
            error: "You already have a pending withdrawal request. Please wait for it to finish processing."
          };
        }
        const idem = String(params.idempotencyKey || "").trim();
        if (idem && this.data.ambassadorWithdrawals.some((w) => w.transactionRef === idem)) {
          return { ok: false, statusCode: 409, error: "Duplicate withdrawal request detected." };
        }
        const dash = this.getAmbassadorDashboard(params.userId);
        if (amountUgx > dash.stats.availableBalanceUgx) {
          return {
            ok: false,
            statusCode: 400,
            error: `Insufficient available balance. Available: UGX ${dash.stats.availableBalanceUgx.toLocaleString()}.`
          };
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const status = params.status || "pending";
        const isTerminalRestored = ["failed", "rejected", "cancelled"].includes(status);
        const rec = {
          id: `amb_with_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          userId: params.userId,
          userName: String(params.userName || "Ambassador").slice(0, 120),
          userPhone: params.userPhone,
          network: params.network,
          amountUgx,
          baseFeeUgx,
          markupPercent,
          kumpiMarkupUgx,
          feeUgx,
          netAmountUgx,
          tariffBandLabel,
          status,
          payoutStatus: params.payoutStatus || "",
          jjumaFailureReason: params.jjumaFailureReason || "",
          jjumaFeeUgx: params.jjumaFeeUgx,
          jjumaTestMode: params.jjumaTestMode,
          transactionRef: idem || `WDR-${Date.now().toString().slice(-8)}`,
          jjumaReference: params.jjumaReference || "",
          adminNote: params.adminNote || "",
          requestedAt: now,
          processedAt: status === "paid" || isTerminalRestored ? now : ""
        };
        this.data.ambassadorWithdrawals.unshift(rec);
        this.addAmbassadorAuditLog({
          actorId: params.userId,
          actorName: rec.userName,
          action: isTerminalRestored ? "WITHDRAWAL_FAILED_FUNDS_RESTORED" : "WITHDRAWAL_REQUESTED",
          targetType: "withdrawal",
          targetId: rec.id,
          details: `Requested UGX ${amountUgx.toLocaleString()} (base fee UGX ${baseFeeUgx.toLocaleString()}, Kumpi markup UGX ${kumpiMarkupUgx.toLocaleString()}, total fee UGX ${feeUgx.toLocaleString()}, net UGX ${netAmountUgx.toLocaleString()}) to ${params.network} ${params.userPhone}. Status: ${rec.status}.${rec.jjumaReference ? ` Jjuma ID: ${rec.jjumaReference}.` : ""}${rec.jjumaFailureReason ? ` Reason: ${rec.jjumaFailureReason}. Wallet balance remains available.` : ""}`
        });
        this.persist();
        return {
          ok: true,
          withdrawal: rec,
          dashboard: this.getAmbassadorDashboard(params.userId)
        };
      }
      reconcileAmbassadorWithdrawalFromJjuma(params) {
        if (!Array.isArray(this.data.ambassadorWithdrawals)) this.data.ambassadorWithdrawals = [];
        const idx = this.data.ambassadorWithdrawals.findIndex((w2) => w2.id === params.withdrawalId);
        if (idx === -1) return { ok: false, statusCode: 404, error: "Withdrawal request not found." };
        const w = this.data.ambassadorWithdrawals[idx];
        const terminalRestored = /* @__PURE__ */ new Set(["rejected", "failed", "cancelled"]);
        if (w.status === "paid") {
          return { ok: true, ignored: true, withdrawal: w };
        }
        if (terminalRestored.has(w.status)) {
          return { ok: true, ignored: true, withdrawal: w };
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const isTerminalNow = params.nextStatus === "paid" || terminalRestored.has(params.nextStatus);
        const updated = {
          ...w,
          status: params.nextStatus,
          payoutStatus: params.payoutStatus !== void 0 ? params.payoutStatus : w.payoutStatus,
          jjumaReference: params.jjumaReference || w.jjumaReference || "",
          jjumaFailureReason: params.jjumaFailureReason !== void 0 ? params.jjumaFailureReason : w.jjumaFailureReason,
          jjumaFeeUgx: params.jjumaFeeUgx !== void 0 ? params.jjumaFeeUgx : w.jjumaFeeUgx,
          adminNote: params.adminNote !== void 0 ? params.adminNote : w.adminNote,
          processedAt: isTerminalNow ? w.processedAt || now : w.processedAt || ""
        };
        this.data.ambassadorWithdrawals[idx] = updated;
        const actionLabel = params.nextStatus === "paid" ? "WITHDRAWAL_PAID" : terminalRestored.has(params.nextStatus) ? "WITHDRAWAL_FAILED_FUNDS_RESTORED" : params.nextStatus === "processing" ? "WITHDRAWAL_PROCESSING" : "WITHDRAWAL_APPROVED";
        const noteSuffix = terminalRestored.has(params.nextStatus) ? " Reserved funds automatically restored to ambassador available wallet." : "";
        this.addAmbassadorAuditLog({
          actorId: params.actorId || "system_jjuma",
          actorName: params.actorName || "JjumaPay Payout Sync",
          action: actionLabel,
          targetType: "withdrawal",
          targetId: w.id,
          details: `${actionLabel} (${w.status} -> ${params.nextStatus}) for ${w.userName}: UGX ${Number(w.amountUgx || 0).toLocaleString()} (${w.userPhone}).${updated.jjumaReference ? ` Jjuma Ref: ${updated.jjumaReference}.` : ""}${params.jjumaFailureReason ? ` Reason: ${params.jjumaFailureReason}.` : ""}${noteSuffix}`
        });
        this.persist();
        return { ok: true, withdrawal: updated };
      }
      adminManageAmbassador(params) {
        const operation = String(params.operation || "").trim().toLowerCase();
        if (!Array.isArray(this.data.ambassadorCommissions)) this.data.ambassadorCommissions = [];
        if (!Array.isArray(this.data.ambassadorWithdrawals)) this.data.ambassadorWithdrawals = [];
        if (operation === "suspend_ambassador" || operation === "unsuspend_ambassador") {
          const userId = String(params.userId || "").trim();
          if (!userId) return { ok: false, statusCode: 400, error: "userId is required." };
          const suspended = operation === "suspend_ambassador";
          const target = this.getUser(userId);
          if (target && target.email?.toLowerCase() === "saviorquest3@gmail.com" && suspended) {
            return { ok: false, statusCode: 403, error: "Protected administrator cannot be suspended." };
          }
          if (target) {
            this.updateUser(userId, { ambassadorSuspended: suspended });
          }
          const reason = String(params.reason || params.adminNote || "").trim().slice(0, 300);
          this.addAmbassadorAuditLog({
            actorId: params.actorId,
            actorName: params.actorName,
            action: suspended ? "AMBASSADOR_SUSPENDED" : "AMBASSADOR_UNSUSPENDED",
            targetType: "ambassador",
            targetId: userId,
            details: reason || (suspended ? `Suspended ambassador ${userId}` : `Re-activated ambassador ${userId}`)
          });
          this.persist();
          return { ok: true, userId, ambassadorSuspended: suspended };
        }
        if (operation === "cancel_commission") {
          const commissionId = String(params.commissionId || "").trim();
          if (!commissionId) return { ok: false, statusCode: 400, error: "commissionId is required." };
          const idx = this.data.ambassadorCommissions.findIndex((c) => c.id === commissionId);
          if (idx === -1) return { ok: false, statusCode: 404, error: "Commission record not found." };
          const comm = this.data.ambassadorCommissions[idx];
          const updated = { ...comm, status: "cancelled" };
          this.data.ambassadorCommissions[idx] = updated;
          const reason = String(params.reason || params.adminNote || "Cancelled by administrator").trim().slice(0, 300);
          this.addAmbassadorAuditLog({
            actorId: params.actorId,
            actorName: params.actorName,
            action: "COMMISSION_CANCELLED",
            targetType: "commission",
            targetId: commissionId,
            details: `Cancelled UGX ${Number(comm.commissionUgx || 0).toLocaleString()} commission for ${comm.referrerId}: ${reason}`
          });
          this.persist();
          return { ok: true, commission: updated };
        }
        if (["approve_withdrawal", "reject_withdrawal", "mark_paid"].includes(operation)) {
          const withdrawalId = String(params.withdrawalId || "").trim();
          if (!withdrawalId) return { ok: false, statusCode: 400, error: "withdrawalId is required." };
          const idx = this.data.ambassadorWithdrawals.findIndex((w2) => w2.id === withdrawalId);
          if (idx === -1) return { ok: false, statusCode: 404, error: "Withdrawal request not found." };
          const w = this.data.ambassadorWithdrawals[idx];
          if (["rejected", "failed", "cancelled", "paid"].includes(w.status)) {
            return { ok: false, statusCode: 409, error: `Withdrawal is already ${w.status} and cannot be modified.` };
          }
          const nextStatus = operation === "reject_withdrawal" ? "rejected" : operation === "mark_paid" ? "paid" : "approved";
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const adminNote = String(params.adminNote || params.reason || w.adminNote || "").trim().slice(0, 300);
          const jjumaReference = String(params.jjumaReference || w.jjumaReference || "").trim().slice(0, 120);
          const updated = {
            ...w,
            status: nextStatus,
            adminNote,
            jjumaReference,
            processedAt: nextStatus === "paid" || nextStatus === "rejected" ? now : w.processedAt || ""
          };
          this.data.ambassadorWithdrawals[idx] = updated;
          const actionLabel = nextStatus === "rejected" ? "WITHDRAWAL_REJECTED" : nextStatus === "paid" ? "WITHDRAWAL_PAID" : "WITHDRAWAL_APPROVED";
          const noteSuffix = nextStatus === "rejected" ? " Funds automatically restored to ambassador available balance." : "";
          this.addAmbassadorAuditLog({
            actorId: params.actorId,
            actorName: params.actorName,
            action: actionLabel,
            targetType: "withdrawal",
            targetId: withdrawalId,
            details: `${actionLabel} for ${w.userName || w.userId}: UGX ${Number(w.amountUgx || 0).toLocaleString()} (${w.userPhone}).${jjumaReference ? ` Ref: ${jjumaReference}.` : ""}${adminNote ? ` Note: ${adminNote}` : ""}${noteSuffix}`
          });
          this.persist();
          return { ok: true, withdrawal: updated };
        }
        return { ok: false, statusCode: 400, error: "Unsupported ambassador management operation." };
      }
      getAdminAmbassadorOverview() {
        for (const u of this.data.users) {
          if (u?.id && u?.referredBy) {
            this.ensureAmbassadorReferral(u);
          }
        }
        const rawRefs = Array.isArray(this.data.ambassadorReferrals) ? this.data.ambassadorReferrals : [];
        const commissions = [...this.data.ambassadorCommissions || []].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const withdrawals = [...this.data.ambassadorWithdrawals || []].sort(
          (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
        );
        const auditLogs = [...this.data.ambassadorAuditLogs || []].slice(0, 250);
        const referrals = rawRefs.map((ref) => {
          const childComms = commissions.filter(
            (c) => c.referredUserId === ref.referredUserId && c.status !== "cancelled"
          );
          return {
            ...ref,
            successfulPurchasesCount: childComms.length,
            totalSpentUgx: childComms.reduce((s, c) => s + Number(c.packageFeeUgx || 0), 0),
            totalCommissionGeneratedUgx: childComms.reduce((s, c) => s + Number(c.commissionUgx || 0), 0)
          };
        }).sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());
        const ambassadorIds = /* @__PURE__ */ new Set();
        for (const r of referrals) if (r.referrerId) ambassadorIds.add(r.referrerId);
        for (const c of commissions) if (c.referrerId) ambassadorIds.add(c.referrerId);
        for (const w of withdrawals) if (w.userId) ambassadorIds.add(w.userId);
        for (const u of this.data.users) if (u.id) ambassadorIds.add(u.id);
        const ambassadors = Array.from(ambassadorIds).map((uid) => {
          const u = this.getUser(uid) || {
            id: uid,
            name: "Member",
            email: "",
            phone: "",
            role: "seller",
            district: "",
            isVerified: false,
            joinedDate: ""
          };
          const myRefs = referrals.filter((r) => r.referrerId === uid);
          const myComms = commissions.filter((c) => c.referrerId === uid);
          const myWithdrawals = withdrawals.filter((w) => w.userId === uid);
          const approvedComms = myComms.filter((c) => c.status === "approved" || c.status === "paid").reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
          const pendingComms = myComms.filter((c) => c.status === "pending").reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
          const nonCancelled = myComms.filter((c) => c.status !== "cancelled");
          const totalEarnedUgx = nonCancelled.reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
          const committedW = myWithdrawals.filter((w) => ["pending", "approved", "processing", "paid"].includes(w.status)).reduce((s, w) => s + Number(w.amountUgx || 0), 0);
          const pendingW = myWithdrawals.filter((w) => ["pending", "approved", "processing"].includes(w.status)).reduce((s, w) => s + Number(w.amountUgx || 0), 0);
          const suspended = this.isAmbassadorSuspended(uid);
          return {
            user: { ...u, ambassadorSuspended: suspended },
            referralCount: myRefs.length,
            successfulPurchasesCount: nonCancelled.length,
            totalEarnedUgx,
            currentBalanceUgx: Math.max(0, approvedComms - committedW),
            pendingBalanceUgx: pendingComms + pendingW,
            withdrawalsCount: myWithdrawals.length,
            status: suspended ? "suspended" : "active"
          };
        }).sort((a, b) => b.referralCount - a.referralCount || b.totalEarnedUgx - a.totalEarnedUgx);
        const pendingWithdrawals = withdrawals.filter((w) => ["pending", "approved", "processing"].includes(w.status));
        const totalCommissionsPaidUgx = commissions.filter((c) => c.status !== "cancelled").reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
        return {
          totalAmbassadors: ambassadors.filter((a) => a.referralCount > 0 || a.totalEarnedUgx > 0).length,
          totalReferrals: referrals.length,
          totalCommissionsPaidUgx,
          totalSuccessfulPurchases: commissions.filter((c) => c.status !== "cancelled").length,
          pendingWithdrawalsCount: pendingWithdrawals.length,
          pendingWithdrawalsTotalUgx: pendingWithdrawals.reduce((s, w) => s + Number(w.amountUgx || 0), 0),
          ambassadors,
          referrals,
          commissions,
          withdrawals,
          auditLogs
        };
      }
    };
    db = new Database();
  }
});

// server.ts
init_db();
init_firebaseJwt();
import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import path3 from "path";
import fs3 from "fs";
import crypto5 from "crypto";
import zlib from "node:zlib";

// server/r2Storage.ts
import crypto3 from "crypto";
import fs2 from "fs";
import path2 from "path";
function getR2Config() {
  const accountId = (process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || "").trim();
  const bucketName = (process.env.R2_BUCKET_NAME || process.env.CLOUDFLARE_R2_BUCKET || process.env.R2_BUCKET || "").trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || process.env.CLOUDFLARE_R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  const customEndpoint = (process.env.R2_S3_ENDPOINT || process.env.R2_ENDPOINT || "").trim();
  let endpointHost = "";
  if (customEndpoint) {
    endpointHost = customEndpoint.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  } else if (accountId) {
    endpointHost = `${accountId}.r2.cloudflarestorage.com`;
  }
  const configured = Boolean(endpointHost && accessKeyId && secretAccessKey && bucketName);
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
    endpointHost,
    configured
  };
}
function sha256Hex(data) {
  return crypto3.createHash("sha256").update(data).digest("hex");
}
function hmacSha256(key, data) {
  return crypto3.createHmac("sha256", key).update(data, "utf8").digest();
}
function encodeRfc3986(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}
function encodeKeyPath(key) {
  return key.split("/").filter((s) => s.length > 0).map((s) => encodeRfc3986(s)).join("/");
}
function getAmzTimestamps(now = /* @__PURE__ */ new Date()) {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso,
    // YYYYMMDDTHHMMSSZ
    dateStamp: iso.slice(0, 8)
    // YYYYMMDD
  };
}
function getSigningKey(secretAccessKey, dateStamp, region = "auto", service = "s3") {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}
function buildSigV4Headers(cfg, method, objectKey, payloadHash) {
  const { amzDate, dateStamp } = getAmzTimestamps();
  const region = "auto";
  const service = "s3";
  const cleanKey = objectKey.replace(/^\/+/, "");
  const canonicalUri = `/${encodeRfc3986(cfg.bucketName)}/${encodeKeyPath(cleanKey)}`;
  const canonicalHeaders = `host:${cfg.endpointHost}
x-amz-content-sha256:${payloadHash}
x-amz-date:${amzDate}
`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join("\n");
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join("\n");
  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp, region, service);
  const signature = hmacSha256(signingKey, stringToSign).toString("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return {
    url: `https://${cfg.endpointHost}${canonicalUri}`,
    headers: {
      Host: cfg.endpointHost,
      "x-amz-date": amzDate,
      "x-amz-content-sha256": payloadHash,
      Authorization: authorization
    }
  };
}
function createR2PresignedPutUrl(objectKey, expiresSeconds = 300) {
  const cfg = getR2Config();
  if (!cfg.configured) return null;
  const { amzDate, dateStamp } = getAmzTimestamps();
  const region = "auto";
  const service = "s3";
  const cleanKey = objectKey.replace(/^\/+/, "");
  const canonicalUri = `/${encodeRfc3986(cfg.bucketName)}/${encodeKeyPath(cleanKey)}`;
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const queryParams = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${cfg.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(Math.max(60, Math.min(3600, expiresSeconds)))],
    ["X-Amz-SignedHeaders", "host"]
  ];
  queryParams.sort((a, b) => a[0].localeCompare(b[0]));
  const canonicalQuery = queryParams.map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`).join("&");
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQuery,
    `host:${cfg.endpointHost}
`,
    "host",
    "UNSIGNED-PAYLOAD"
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join("\n");
  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp, region, service);
  const signature = hmacSha256(signingKey, stringToSign).toString("hex");
  const uploadUrl = `https://${cfg.endpointHost}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  const publicUrl = resolveR2ObjectUrl(cleanKey, cfg);
  return { uploadUrl, publicUrl, key: cleanKey };
}
function resolveR2ObjectUrl(objectKey, cfg = getR2Config(), options) {
  const cleanKey = objectKey.replace(/^\/+/, "");
  const isPrivateKyc = cleanKey.startsWith("kyc/") || Boolean(options?.forceProtectedProxy);
  if (cfg.publicUrl && !isPrivateKyc) {
    return `${cfg.publicUrl}/${cleanKey}`;
  }
  return `/api/uploads?key=${encodeURIComponent(cleanKey)}`;
}
async function uploadBufferToR2(objectKey, buffer, contentType = "image/jpeg") {
  const cfg = getR2Config();
  if (!cfg.configured) return null;
  const isPrivateKyc = objectKey.replace(/^\/+/, "").startsWith("kyc/");
  const payloadHash = sha256Hex(buffer);
  const { url, headers } = buildSigV4Headers(cfg, "PUT", objectKey, payloadHash);
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      ...headers,
      "Content-Type": contentType,
      "Content-Length": String(buffer.length),
      "Cache-Control": isPrivateKyc ? "private, no-store, max-age=0" : "public, max-age=31536000, immutable"
    },
    body: new Uint8Array(buffer)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cloudflare R2 PUT failed (${res.status}): ${errText.slice(0, 200)}`);
  }
  return resolveR2ObjectUrl(objectKey, cfg, { forceProtectedProxy: isPrivateKyc });
}
async function getObjectFromR2(objectKey) {
  const cfg = getR2Config();
  if (!cfg.configured) return null;
  const payloadHash = sha256Hex("");
  const { url, headers } = buildSigV4Headers(cfg, "GET", objectKey, payloadHash);
  const res = await fetch(url, { method: "GET", headers });
  if (!res.ok) return null;
  const arrBuf = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arrBuf),
    contentType: res.headers.get("content-type") || "application/octet-stream"
  };
}
async function deleteObjectFromR2(objectKey) {
  const cfg = getR2Config();
  if (!cfg.configured || !objectKey) return false;
  const payloadHash = sha256Hex("");
  const { url, headers } = buildSigV4Headers(cfg, "DELETE", objectKey, payloadHash);
  const res = await fetch(url, { method: "DELETE", headers });
  return res.ok || res.status === 404;
}
function extractR2KeyFromUrl(url) {
  if (!url || typeof url !== "string") return null;
  const cfg = getR2Config();
  if (cfg.publicUrl && url.startsWith(cfg.publicUrl + "/")) {
    return url.slice(cfg.publicUrl.length + 1);
  }
  const idx = url.indexOf("/api/uploads?key=");
  if (idx !== -1) {
    try {
      const parsed = new URL(url.startsWith("http") ? url : `https://local${url}`);
      return parsed.searchParams.get("key");
    } catch {
      return null;
    }
  }
  return null;
}
var MAX_IMAGE_BYTES = 8 * 1024 * 1024;
var MIN_IMAGE_BYTES = 100;
var MIN_DIMENSION_PX = 16;
var MAX_DIMENSION_PX = 8192;
var SUSPICIOUS_MARKUP_RE = /<\s*(?:script|iframe|object|embed|svg|foreignobject|html|body|meta|link|style)\b|javascript:|vbscript:|onload\s*=|onerror\s*=|<\?php/i;
function containsSuspiciousMarkup(bytes) {
  try {
    const latin = Buffer.from(bytes).toString("latin1");
    return SUSPICIOUS_MARKUP_RE.test(latin);
  } catch {
    return true;
  }
}
function readU16BE(b, i) {
  return b[i] << 8 | b[i + 1];
}
function readU32BE(b, i) {
  return (b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]) >>> 0;
}
function inspectPngDimensions(bytes) {
  if (bytes.length < 33) return { ok: false };
  const isPng = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10;
  if (!isPng) return { ok: false };
  const chunkType = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (chunkType !== "IHDR") return { ok: false };
  const width = readU32BE(bytes, 16);
  const height = readU32BE(bytes, 20);
  if (width < MIN_DIMENSION_PX || height < MIN_DIMENSION_PX || width > MAX_DIMENSION_PX || height > MAX_DIMENSION_PX) {
    return { ok: false };
  }
  return { ok: true, width, height };
}
function stripPngMetadataChunks(bytes) {
  if (bytes.length < 33) return null;
  const allowedCriticalAndColor = /* @__PURE__ */ new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB"]);
  const chunks = [bytes.subarray(0, 8)];
  let pos = 8;
  let sawIend = false;
  while (pos + 12 <= bytes.length) {
    const length = readU32BE(bytes, pos);
    const totalChunkLen = 12 + length;
    if (length > 64 * 1024 * 1024 || pos + totalChunkLen > bytes.length) return null;
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    if (allowedCriticalAndColor.has(type)) {
      chunks.push(bytes.subarray(pos, pos + totalChunkLen));
    }
    pos += totalChunkLen;
    if (type === "IEND") {
      sawIend = true;
      break;
    }
  }
  if (!sawIend || pos < bytes.length - 64) return null;
  return Buffer.concat(chunks);
}
function parseJpegAndStripMetadata(bytes) {
  if (bytes.length < 16 || bytes[0] !== 255 || bytes[1] !== 216) return { ok: false };
  const parts = [bytes.subarray(0, 2)];
  let pos = 2;
  let width;
  let height;
  let sawSos = false;
  let eoiIndex = -1;
  while (pos + 1 < bytes.length) {
    if (bytes[pos] !== 255) return { ok: false };
    while (pos < bytes.length && bytes[pos] === 255) pos++;
    if (pos >= bytes.length) return { ok: false };
    const marker = bytes[pos++];
    if (marker === 216 || marker === 0 || marker >= 208 && marker <= 215) continue;
    if (marker === 217) {
      parts.push(new Uint8Array([255, 217]));
      eoiIndex = pos;
      break;
    }
    if (pos + 2 > bytes.length) return { ok: false };
    const segLen = readU16BE(bytes, pos);
    if (segLen < 2 || pos + segLen > bytes.length) return { ok: false };
    const isSof = marker >= 192 && marker <= 195 || marker >= 197 && marker <= 199 || marker >= 201 && marker <= 203 || marker >= 205 && marker <= 207;
    if (isSof && segLen >= 7) {
      height = readU16BE(bytes, pos + 3);
      width = readU16BE(bytes, pos + 5);
    }
    const isMetadataMarker = marker >= 225 && marker <= 239 || marker === 254;
    if (marker === 218) {
      sawSos = true;
      parts.push(bytes.subarray(pos - 2));
      for (let i = pos + segLen; i + 1 < bytes.length; i++) {
        if (bytes[i] === 255 && bytes[i + 1] === 217) {
          eoiIndex = i + 2;
        }
      }
      break;
    }
    if (!isMetadataMarker) {
      parts.push(bytes.subarray(pos - 2, pos + segLen));
    }
    pos += segLen;
  }
  if (!sawSos || eoiIndex === -1 || eoiIndex < bytes.length - 64) return { ok: false };
  if (!width || !height || width < MIN_DIMENSION_PX || height < MIN_DIMENSION_PX || width > MAX_DIMENSION_PX || height > MAX_DIMENSION_PX) {
    return { ok: false };
  }
  return { ok: true, stripped: Buffer.concat(parts), width, height };
}
function scanAndStripImageBuffer(rawBuffer, declaredMime) {
  if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length < MIN_IMAGE_BYTES || rawBuffer.length > MAX_IMAGE_BYTES) {
    return { safe: false, reason: "Image size must be between 100 bytes and 8 MB." };
  }
  if (declaredMime && /svg|html|xml|script/i.test(declaredMime)) {
    return { safe: false, reason: "SVG, HTML, and XML payloads are blocked." };
  }
  const bytes = new Uint8Array(rawBuffer);
  if (containsSuspiciousMarkup(bytes)) {
    return { safe: false, reason: "Image failed security scan: embedded markup or script detected." };
  }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    const jpg = parseJpegAndStripMetadata(bytes);
    if (!jpg.ok || !jpg.stripped) {
      return { safe: false, reason: "Malformed JPEG file or invalid dimensions." };
    }
    return { safe: true, buffer: jpg.stripped, mimeType: "image/jpeg", ext: "jpg", width: jpg.width, height: jpg.height };
  }
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) {
    const pngInfo = inspectPngDimensions(bytes);
    const stripped = pngInfo.ok ? stripPngMetadataChunks(bytes) : null;
    if (!pngInfo.ok || !stripped) {
      return { safe: false, reason: "Malformed PNG file or invalid dimensions." };
    }
    return { safe: true, buffer: stripped, mimeType: "image/png", ext: "png", width: pngInfo.width, height: pngInfo.height };
  }
  return { safe: false, reason: "Only JPG, JPEG, and PNG image files are allowed. WebP, GIF, and other formats are not accepted." };
}
var LOCAL_UPLOADS_DIR = path2.resolve(process.cwd(), "data", "uploads");
var LOCAL_KYC_DIR = path2.resolve(process.cwd(), "data", "private_kyc");
async function storeImagesCloudflareOrFallback(images, prefix = "ad", options = {}) {
  if (!Array.isArray(images) || images.length === 0) {
    return { urls: [], provider: getR2Config().configured ? "cloudflare_r2" : "inline" };
  }
  const cfg = getR2Config();
  const allowLocal = options.allowLocalDiskFallback === true;
  let usedProvider = cfg.configured ? "cloudflare_r2" : "inline";
  const dateFolder = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
  const cleanPrefix = String(prefix || "ad").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20) || "ad";
  const cleanOwnerUid = String(options.ownerUid || "anonymous").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "anonymous";
  const isKyc = cleanPrefix === "kyc" || cleanPrefix.startsWith("kyc_");
  const isAvatar = cleanPrefix === "avatar" || cleanPrefix.startsWith("avatar_");
  const urls = [];
  for (const img of images) {
    if (!img || typeof img !== "string") continue;
    const match = img.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!match) {
      if (img.startsWith("data:")) {
        return { urls, provider: usedProvider, error: "Unsupported or malformed data URI image." };
      }
      urls.push(img);
      continue;
    }
    const declaredMime = match[1].toLowerCase().trim();
    const b64Clean = match[2].replace(/[\r\n\s]/g, "");
    const approxBytes = Math.floor(b64Clean.length * 3 / 4);
    if (approxBytes < MIN_IMAGE_BYTES || approxBytes > MAX_IMAGE_BYTES) {
      return { urls, provider: usedProvider, error: "Image size must be between 100 bytes and 8 MB." };
    }
    const rawBuffer = Buffer.from(b64Clean, "base64");
    const scan = scanAndStripImageBuffer(rawBuffer, declaredMime);
    if (!scan.safe || !scan.buffer || !scan.mimeType || !scan.ext) {
      return { urls, provider: usedProvider, error: scan.reason || "Image failed security validation." };
    }
    const cleanBuf = scan.buffer;
    const hash = sha256Hex(cleanBuf).slice(0, 20);
    const filename = isKyc || isAvatar ? `${cleanPrefix}_${hash}.${scan.ext}` : `${cleanOwnerUid}_${cleanPrefix}_${hash}.${scan.ext}`;
    const objectKey = isKyc ? `kyc/${cleanOwnerUid}/${filename}` : isAvatar ? `avatars/${cleanOwnerUid}/${filename}` : `listings/${dateFolder}/${filename}`;
    let storedUrl = null;
    if (cfg.configured) {
      try {
        const uploadedUrl = await uploadBufferToR2(objectKey, cleanBuf, scan.mimeType);
        if (uploadedUrl) {
          usedProvider = "cloudflare_r2";
          storedUrl = uploadedUrl.startsWith("/") && options.publicOrigin ? `${options.publicOrigin.replace(/\/+$/, "")}${uploadedUrl}` : uploadedUrl;
        }
      } catch (r2Err) {
        console.warn("[Cloudflare R2] Upload fallback notice:", r2Err?.message || r2Err);
      }
    }
    if (!storedUrl && allowLocal) {
      if (isKyc) {
        const userKycDir = path2.join(LOCAL_KYC_DIR, cleanOwnerUid);
        if (!fs2.existsSync(userKycDir)) {
          fs2.mkdirSync(userKycDir, { recursive: true });
        }
        const filepath = path2.join(userKycDir, filename);
        if (!fs2.existsSync(filepath)) {
          fs2.writeFileSync(filepath, cleanBuf);
        }
        usedProvider = "local_disk";
        storedUrl = `/api/uploads?key=${encodeURIComponent(objectKey)}`;
      } else {
        if (!fs2.existsSync(LOCAL_UPLOADS_DIR)) {
          fs2.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
        }
        const filepath = path2.join(LOCAL_UPLOADS_DIR, filename);
        if (!fs2.existsSync(filepath)) {
          fs2.writeFileSync(filepath, cleanBuf);
        }
        usedProvider = "local_disk";
        storedUrl = `/uploads/${filename}`;
      }
    }
    if (!storedUrl) {
      return { urls, provider: usedProvider, error: "Image storage is not configured on this server." };
    }
    urls.push(storedUrl);
  }
  return { urls, provider: usedProvider };
}

// server/d1Storage.ts
init_packages();
import crypto4 from "crypto";
var DEFAULT_PUBLIC_D1_DATABASE_ID = "fac8c3eb-b26e-448b-a288-850ba3df904b";
var DEFAULT_USERS_D1_DATABASE_ID = "666a90ef-117d-4458-a66e-f6f9ed49b2e7";
function getD1Config() {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_R2_ACCOUNT_ID || "").trim();
  const databaseId = (process.env.CLOUDFLARE_D1_DATABASE_ID || process.env.D1_DATABASE_ID || DEFAULT_PUBLIC_D1_DATABASE_ID).trim();
  const apiToken = (process.env.CLOUDFLARE_D1_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN || "").trim();
  const rawUsersDatabaseId = (process.env.CLOUDFLARE_USERS_D1_DATABASE_ID || process.env.USERS_D1_DATABASE_ID || DEFAULT_USERS_D1_DATABASE_ID).trim();
  const usersDbDedicated = Boolean(rawUsersDatabaseId && rawUsersDatabaseId !== databaseId);
  return {
    accountId,
    databaseId,
    apiToken,
    configured: Boolean(accountId && databaseId && apiToken),
    usersDatabaseId: usersDbDedicated ? rawUsersDatabaseId : void 0,
    usersDatabaseName: (process.env.CLOUDFLARE_USERS_D1_NAME || "").trim() || void 0,
    usersDbDedicated
  };
}
function getUsersD1Config() {
  const main = getD1Config();
  const rawUsersDatabaseId = (process.env.CLOUDFLARE_USERS_D1_DATABASE_ID || process.env.USERS_D1_DATABASE_ID || DEFAULT_USERS_D1_DATABASE_ID).trim();
  const usersDatabaseName = (process.env.CLOUDFLARE_USERS_D1_NAME || "").trim() || void 0;
  const usersDbDedicated = Boolean(rawUsersDatabaseId && rawUsersDatabaseId !== main.databaseId);
  return {
    ...main,
    databaseId: usersDbDedicated ? rawUsersDatabaseId : "",
    usersDatabaseId: usersDbDedicated ? rawUsersDatabaseId : void 0,
    usersDatabaseName,
    usersDbDedicated,
    configured: Boolean(main.accountId && main.apiToken && usersDbDedicated)
  };
}
var D1_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    icon TEXT DEFAULT '',
    description TEXT DEFAULT '',
    listing_fee_ugx REAL DEFAULT 0,
    subcategories_json TEXT DEFAULT '[]',
    fields_json TEXT DEFAULT '[]',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY,
    seller_id TEXT DEFAULT '',
    seller_name TEXT DEFAULT '',
    seller_phone TEXT DEFAULT '',
    seller_whatsapp TEXT DEFAULT '',
    seller_verified INTEGER DEFAULT 0,
    category_id TEXT DEFAULT '',
    category_name TEXT DEFAULT '',
    subcategory TEXT DEFAULT '',
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    price REAL DEFAULT 0,
    price_type TEXT DEFAULT 'negotiable',
    condition TEXT DEFAULT 'used_good',
    district TEXT DEFAULT '',
    town TEXT DEFAULT '',
    images_json TEXT DEFAULT '[]',
    attributes_json TEXT DEFAULT '{}',
    status TEXT DEFAULT 'active',
    package_id TEXT DEFAULT 'standard',
    fee_paid_ugx REAL DEFAULT 0,
    is_promoted INTEGER DEFAULT 0,
    is_free_listing INTEGER DEFAULT 0,
    payment_provider TEXT DEFAULT '',
    payment_phone TEXT DEFAULT '',
    views_count INTEGER DEFAULT 0,
    impressions_count INTEGER DEFAULT 0,
    phone_clicks_count INTEGER DEFAULT 0,
    whatsapp_clicks_count INTEGER DEFAULT 0,
    inquiries_count INTEGER DEFAULT 0,
    favorites_count INTEGER DEFAULT 0,
    shares_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT '',
    expires_at TEXT DEFAULT '',
    updated_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    id TEXT PRIMARY KEY,
    site_name TEXT DEFAULT '',
    tagline TEXT DEFAULT '',
    default_currency TEXT DEFAULT 'UGX',
    standard_listing_fee_ugx REAL DEFAULT 0,
    renewal_fee_ugx REAL DEFAULT 0,
    standard_duration_days INTEGER DEFAULT 30,
    free_posting_enabled INTEGER DEFAULT 0,
    free_renewal_enabled INTEGER DEFAULT 0,
    packages_json TEXT DEFAULT '{}',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS wanted_requests (
    id TEXT PRIMARY KEY,
    buyer_id TEXT DEFAULT '',
    buyer_name TEXT DEFAULT '',
    buyer_phone TEXT DEFAULT '',
    buyer_whatsapp TEXT DEFAULT '',
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    category_id TEXT DEFAULT '',
    category_name TEXT DEFAULT '',
    district TEXT DEFAULT '',
    budget_ugx REAL DEFAULT 0,
    status TEXT DEFAULT 'active',
    responses_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    listing_id TEXT DEFAULT '',
    listing_title TEXT DEFAULT '',
    reporter_id TEXT DEFAULT '',
    reporter_name TEXT DEFAULT '',
    reason TEXT DEFAULT '',
    details TEXT DEFAULT '',
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    listing_id TEXT DEFAULT '',
    buyer_id TEXT DEFAULT '',
    seller_id TEXT DEFAULT '',
    participants_json TEXT DEFAULT '[]',
    messages_json TEXT DEFAULT '[]',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    reference TEXT DEFAULT '',
    listing_id TEXT DEFAULT '',
    listing_title TEXT DEFAULT '',
    seller_id TEXT DEFAULT '',
    seller_name TEXT DEFAULT '',
    amount_ugx REAL DEFAULT 0,
    currency TEXT DEFAULT 'UGX',
    provider TEXT DEFAULT 'jjuma_pay',
    account_or_phone TEXT DEFAULT '',
    status TEXT DEFAULT 'successful',
    package_id TEXT DEFAULT 'standard',
    package_name TEXT DEFAULT '',
    receipt_number TEXT DEFAULT '',
    created_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS firestore_documents (
    collection_name TEXT NOT NULL,
    doc_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    synced_at TEXT NOT NULL,
    PRIMARY KEY (collection_name, doc_id)
  )`,
  `CREATE TABLE IF NOT EXISTS ambassador_referrals (
    id TEXT PRIMARY KEY,
    referrer_id TEXT NOT NULL,
    referred_user_id TEXT NOT NULL UNIQUE,
    referred_user_name TEXT DEFAULT '',
    referred_user_email TEXT DEFAULT '',
    referred_user_phone TEXT DEFAULT '',
    joined_at TEXT NOT NULL,
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ambassador_commissions (
    id TEXT PRIMARY KEY,
    referrer_id TEXT NOT NULL,
    referred_user_id TEXT NOT NULL,
    referred_user_name TEXT DEFAULT '',
    payment_id TEXT NOT NULL UNIQUE,
    package_id TEXT DEFAULT '',
    package_name TEXT DEFAULT '',
    package_fee_ugx REAL NOT NULL DEFAULT 0,
    commission_percent REAL NOT NULL DEFAULT 5,
    commission_ugx REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'approved',
    created_at TEXT NOT NULL,
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ambassador_withdrawals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_name TEXT DEFAULT '',
    user_phone TEXT NOT NULL,
    network TEXT NOT NULL DEFAULT 'mtn_momo',
    amount_ugx REAL NOT NULL DEFAULT 0,
    fee_ugx REAL NOT NULL DEFAULT 0,
    net_amount_ugx REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    transaction_ref TEXT DEFAULT '',
    jjuma_reference TEXT DEFAULT '',
    admin_note TEXT DEFAULT '',
    requested_at TEXT NOT NULL,
    processed_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ambassador_audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    details TEXT DEFAULT '',
    timestamp TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS webhook_events (
    event_id TEXT PRIMARY KEY,
    event_name TEXT DEFAULT '',
    received_at TEXT DEFAULT ''
  )`,
  `CREATE INDEX IF NOT EXISTS idx_amb_referrals_referrer ON ambassador_referrals(referrer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_referrals_referred ON ambassador_referrals(referred_user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_commissions_referrer ON ambassador_commissions(referrer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_commissions_payment ON ambassador_commissions(payment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_withdrawals_user ON ambassador_withdrawals(user_id)`
];
var LEGACY_PRIVATE_TABLES_IN_PUBLIC_D1 = [
  "admin_passcodes",
  "admin_security_meta",
  "audit_logs",
  "privacy_requests",
  "users"
];
var LEGACY_PRIVATE_INDEXES_IN_PUBLIC_D1 = [
  "idx_users_email",
  "idx_privacy_user",
  "idx_audit_timestamp",
  "idx_admin_passcodes_active"
];
var USER_COLUMN_MIGRATIONS = [
  `ALTER TABLE users ADD COLUMN account_type TEXT DEFAULT 'regular'`,
  `ALTER TABLE users ADD COLUMN owner_full_name TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN region TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN location_details TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN avatar_r2_key TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN national_id_number TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN national_id_url TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN national_id_r2_key TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN onboarding_completed INTEGER DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN documents_submitted_at TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN allow_document_update INTEGER DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN account_status TEXT DEFAULT 'active'`,
  `ALTER TABLE users ADD COLUMN suspension_reason TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN verification_status TEXT DEFAULT 'unsubmitted'`,
  `ALTER TABLE users ADD COLUMN verification_note TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN deletion_requested_at TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN deletion_reason TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN permissions_json TEXT DEFAULT '{"canPostAds":true,"canMessage":true,"canPostWanted":true,"canContactSellers":true}'`,
  `ALTER TABLE users ADD COLUMN referred_by TEXT DEFAULT ''`
];
var USERS_ONLY_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT DEFAULT '',
    name TEXT DEFAULT '',
    role TEXT DEFAULT 'buyer',
    account_type TEXT DEFAULT 'regular',
    owner_full_name TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    whatsapp TEXT DEFAULT '',
    region TEXT DEFAULT '',
    district TEXT DEFAULT '',
    location_details TEXT DEFAULT '',
    business_name TEXT DEFAULT '',
    is_verified INTEGER DEFAULT 0,
    joined_date TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    avatar_r2_key TEXT DEFAULT '',
    national_id_number TEXT DEFAULT '',
    national_id_url TEXT DEFAULT '',
    national_id_r2_key TEXT DEFAULT '',
    onboarding_completed INTEGER DEFAULT 0,
    documents_submitted_at TEXT DEFAULT '',
    allow_document_update INTEGER DEFAULT 0,
    account_status TEXT DEFAULT 'active',
    suspension_reason TEXT DEFAULT '',
    verification_status TEXT DEFAULT 'unsubmitted',
    verification_note TEXT DEFAULT '',
    deletion_requested_at TEXT DEFAULT '',
    deletion_reason TEXT DEFAULT '',
    permissions_json TEXT DEFAULT '{"canPostAds":true,"canMessage":true,"canPostWanted":true,"canContactSellers":true}',
    referred_by TEXT DEFAULT '',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS privacy_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT '',
    email TEXT DEFAULT '',
    type TEXT DEFAULT 'complaint',
    subject TEXT DEFAULT '',
    message TEXT DEFAULT '',
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT '',
    updated_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT DEFAULT '',
    actor_name TEXT DEFAULT '',
    actor_role TEXT DEFAULT '',
    action TEXT DEFAULT '',
    target_type TEXT DEFAULT '',
    target_id TEXT DEFAULT '',
    details TEXT DEFAULT '',
    timestamp TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_passcodes (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL DEFAULT '',
    passcode_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_used_at TEXT DEFAULT '',
    created_by TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS admin_security_meta (
    meta_key TEXT PRIMARY KEY,
    meta_value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_privacy_user ON privacy_requests(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_passcodes_active ON admin_passcodes(is_active, created_at)`
];
var schemaInitializedForDb = "";
var usersSchemaInitializedForDb = "";
async function d1QueryOnDatabase(cfg, sql, params = []) {
  if (!cfg.configured) {
    return { success: false, results: [], error: "Cloudflare D1 API token not configured" };
  }
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/d1/database/${encodeURIComponent(cfg.databaseId)}/query`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.apiToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(params.length > 0 ? { sql, params } : { sql })
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload?.success === false) {
    const errMsg = payload?.errors?.[0]?.message || payload?.messages?.[0]?.message || `Cloudflare D1 HTTP ${res.status}`;
    return { success: false, results: [], error: errMsg };
  }
  const first = Array.isArray(payload?.result) ? payload.result[0] : payload?.result;
  return {
    success: true,
    results: Array.isArray(first?.results) ? first.results : [],
    meta: first?.meta
  };
}
async function d1Query(sql, params = []) {
  return d1QueryOnDatabase(getD1Config(), sql, params);
}
async function usersD1Query(sql, params = []) {
  return d1QueryOnDatabase(getUsersD1Config(), sql, params);
}
async function ensureD1Schema(force = false) {
  const cfg = getD1Config();
  if (!cfg.configured) {
    return { ok: false, error: "Cloudflare D1 API token not configured" };
  }
  if (!force && schemaInitializedForDb === cfg.databaseId) {
    return { ok: true };
  }
  const combined = `${D1_SCHEMA_STATEMENTS.join(";\n")};`;
  const res = await d1Query(combined);
  if (!res.success) {
    return { ok: false, error: res.error };
  }
  schemaInitializedForDb = cfg.databaseId;
  return { ok: true };
}
async function ensureUsersD1Schema(force = false) {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured || !ucfg.usersDbDedicated) {
    return { ok: false, error: "Dedicated Private Users & Admin D1 database is not configured" };
  }
  if (!force && usersSchemaInitializedForDb === ucfg.databaseId) {
    return { ok: true };
  }
  const combined = `${USERS_ONLY_SCHEMA_STATEMENTS.join(";\n")};`;
  const res = await usersD1Query(combined);
  if (!res.success) {
    return { ok: false, error: res.error };
  }
  for (const alterSql of USER_COLUMN_MIGRATIONS) {
    await usersD1Query(alterSql).catch(() => {
    });
  }
  usersSchemaInitializedForDb = ucfg.databaseId;
  return { ok: true };
}
function sanitizeUserRecord(u) {
  const {
    password: _pw,
    tokensValidAfterSec: _tva,
    avatarR2Key: _ak,
    nationalIdR2Key: _nk,
    walletPinHash: wph,
    walletPin: _wp,
    pinHash: _ph,
    walletPinSalt: _wps,
    walletPinFailedAttempts: _wpfa,
    walletPinLockedUntil: _wplu,
    ...safe
  } = u || {};
  safe.hasWalletPin = Boolean(typeof wph === "string" && wph.length > 0 || u?.hasWalletPin === true);
  return safe;
}
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function buildCategoryMutation(cat) {
  const raw = JSON.stringify(cat);
  const ts = String(cat.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(cat.id),
        String(cat.name || ""),
        String(cat.slug || cat.id),
        String(cat.icon || ""),
        String(cat.description || ""),
        Number(cat.listingFeeUgx || 0),
        JSON.stringify(Array.isArray(cat.subcategories) ? cat.subcategories : []),
        JSON.stringify(Array.isArray(cat.fields) ? cat.fields : []),
        raw,
        ts
      ]
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(cat.id), raw, ts]
    }
  ];
}
function buildListingMutation(ad) {
  const raw = JSON.stringify(ad);
  const ts = String(ad.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO listings (
              id, seller_id, seller_name, seller_phone, seller_whatsapp, seller_verified,
              category_id, category_name, subcategory, title, description, price, price_type,
              condition, district, town, images_json, attributes_json, status, package_id,
              fee_paid_ugx, is_promoted, is_free_listing, payment_provider, payment_phone,
              views_count, impressions_count, phone_clicks_count, whatsapp_clicks_count,
              inquiries_count, favorites_count, shares_count, created_at, expires_at, updated_at, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              seller_id = excluded.seller_id,
              seller_name = excluded.seller_name,
              seller_phone = excluded.seller_phone,
              seller_whatsapp = excluded.seller_whatsapp,
              seller_verified = excluded.seller_verified,
              category_id = excluded.category_id,
              category_name = excluded.category_name,
              subcategory = excluded.subcategory,
              title = excluded.title,
              description = excluded.description,
              price = excluded.price,
              price_type = excluded.price_type,
              condition = excluded.condition,
              district = excluded.district,
              town = excluded.town,
              images_json = excluded.images_json,
              attributes_json = excluded.attributes_json,
              status = excluded.status,
              package_id = excluded.package_id,
              fee_paid_ugx = excluded.fee_paid_ugx,
              is_promoted = excluded.is_promoted,
              is_free_listing = excluded.is_free_listing,
              payment_provider = excluded.payment_provider,
              payment_phone = excluded.payment_phone,
              views_count = excluded.views_count,
              impressions_count = excluded.impressions_count,
              phone_clicks_count = excluded.phone_clicks_count,
              whatsapp_clicks_count = excluded.whatsapp_clicks_count,
              inquiries_count = excluded.inquiries_count,
              favorites_count = excluded.favorites_count,
              shares_count = excluded.shares_count,
              created_at = excluded.created_at,
              expires_at = excluded.expires_at,
              updated_at = excluded.updated_at,
              raw_json = excluded.raw_json`,
      params: [
        String(ad.id),
        String(ad.sellerId || ""),
        String(ad.sellerName || ""),
        String(ad.sellerPhone || ""),
        String(ad.sellerWhatsapp || ""),
        ad.sellerVerified ? 1 : 0,
        String(ad.categoryId || ""),
        String(ad.categoryName || ""),
        String(ad.subcategory || ""),
        String(ad.title || ""),
        String(ad.description || ""),
        Number(ad.price || 0),
        String(ad.priceType || "negotiable"),
        String(ad.condition || "used_good"),
        String(ad.district || ""),
        String(ad.town || ""),
        JSON.stringify(Array.isArray(ad.images) ? ad.images : []),
        JSON.stringify(ad.attributes && typeof ad.attributes === "object" ? ad.attributes : {}),
        String(ad.status || "active"),
        String(ad.packageId || "standard"),
        Number(ad.feePaidUgx || 0),
        ad.isPromoted ? 1 : 0,
        ad.isFreeListing ? 1 : 0,
        String(ad.paymentProvider || ""),
        String(ad.paymentPhone || ""),
        Number(ad.viewsCount || 0),
        Number(ad.impressionsCount || 0),
        Number(ad.phoneClicksCount || 0),
        Number(ad.whatsappClicksCount || 0),
        Number(ad.inquiriesCount || 0),
        Number(ad.favoritesCount || 0),
        Number(ad.sharesCount || 0),
        String(ad.createdAt || ""),
        String(ad.expiresAt || ""),
        ts,
        raw
      ]
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('listings', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(ad.id), raw, ts]
    }
  ];
}
function buildSettingsMutation(s, docId = "platform") {
  const normalizedPkgs = normalizePackagesMap(s.packages, s);
  const stdFee = Number(s.standardListingFeeUgx ?? s.standard_listing_fee_ugx ?? normalizedPkgs.standard?.feeUgx ?? 5e3);
  const renFee = Number(s.renewalFeeUgx ?? s.renewal_fee_ugx ?? normalizedPkgs.renew?.feeUgx ?? normalizedPkgs.renew?.renewalFeeUgx ?? 2e3);
  const featFee = Number(s.featuredListingFeeUgx ?? s.featured_listing_fee_ugx ?? normalizedPkgs.featured?.feeUgx ?? 15e3);
  const boostFee = Number(s.boostedListingFeeUgx ?? normalizedPkgs.boosted?.feeUgx ?? 1e4);
  const agentFee = Number(s.agentListingFeeUgx ?? normalizedPkgs.agent?.feeUgx ?? 2e4);
  const bizFee = Number(s.businessListingFeeUgx ?? normalizedPkgs.business_pro?.feeUgx ?? 35e3);
  const bizGoldFee = Number(s.businessGoldenFeeUgx ?? normalizedPkgs.business_golden?.feeUgx ?? 65e3);
  const diamFee = Number(s.diamondListingFeeUgx ?? normalizedPkgs.diamond?.feeUgx ?? 1e5);
  const durationDays = Number(s.standardDurationDays ?? s.standard_duration_days ?? 30);
  const freePost = Boolean(s.freePostingEnabled ?? s.free_posting_enabled ?? false);
  const freeRen = Boolean(s.freeRenewalEnabled ?? s.free_renewal_enabled ?? false);
  const freeBoost = Boolean(s.freeBoostEnabled ?? s.free_boost_enabled ?? false);
  const hostedCheckout = Boolean(s.hostedCheckoutEnabled ?? s.hosted_checkout_enabled ?? true);
  const rawBoostPrice = s.boostPriceUgx ?? s.boost_price_ugx;
  const boostPriceUgx = typeof rawBoostPrice === "number" && Number.isFinite(rawBoostPrice) ? Math.max(0, rawBoostPrice) : void 0;
  const heroNotice = String(s.heroNotice ?? s.hero_notice ?? "");
  const enriched = {
    ...s,
    siteName: String(s.siteName || s.site_name || "Kumpi Market Uganda"),
    site_name: String(s.siteName || s.site_name || "Kumpi Market Uganda"),
    tagline: String(s.tagline || ""),
    defaultCurrency: "UGX",
    default_currency: "UGX",
    standardListingFeeUgx: stdFee,
    standard_listing_fee_ugx: stdFee,
    renewalFeeUgx: renFee,
    renewal_fee_ugx: renFee,
    featuredListingFeeUgx: featFee,
    featured_listing_fee_ugx: featFee,
    boostedListingFeeUgx: boostFee,
    agentListingFeeUgx: agentFee,
    businessListingFeeUgx: bizFee,
    businessGoldenFeeUgx: bizGoldFee,
    diamondListingFeeUgx: diamFee,
    standardDurationDays: durationDays,
    standard_duration_days: durationDays,
    freePostingEnabled: freePost,
    free_posting_enabled: freePost,
    freeRenewalEnabled: freeRen,
    free_renewal_enabled: freeRen,
    freeBoostEnabled: freeBoost,
    free_boost_enabled: freeBoost,
    hostedCheckoutEnabled: hostedCheckout,
    hosted_checkout_enabled: hostedCheckout,
    ...boostPriceUgx !== void 0 ? { boostPriceUgx, boost_price_ugx: boostPriceUgx } : {},
    boostBannerDurationDays: Math.max(1, Number(s.boostBannerDurationDays ?? 14)),
    boostBannerRotationSeconds: Math.max(3, Number(s.boostBannerRotationSeconds ?? 5)),
    heroNotice,
    hero_notice: heroNotice,
    packages: normalizedPkgs,
    packages_json: JSON.stringify(normalizedPkgs),
    updatedAt: String(s.updatedAt || nowIso())
  };
  const raw = JSON.stringify(enriched);
  const ts = enriched.updatedAt;
  return [
    {
      sql: `INSERT INTO settings (
              id, site_name, tagline, default_currency, standard_listing_fee_ugx, renewal_fee_ugx,
              standard_duration_days, free_posting_enabled, free_renewal_enabled, packages_json, raw_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              site_name = excluded.site_name,
              tagline = excluded.tagline,
              default_currency = excluded.default_currency,
              standard_listing_fee_ugx = excluded.standard_listing_fee_ugx,
              renewal_fee_ugx = excluded.renewal_fee_ugx,
              standard_duration_days = excluded.standard_duration_days,
              free_posting_enabled = excluded.free_posting_enabled,
              free_renewal_enabled = excluded.free_renewal_enabled,
              packages_json = excluded.packages_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        docId,
        enriched.siteName,
        enriched.tagline,
        "UGX",
        stdFee,
        renFee,
        durationDays,
        freePost ? 1 : 0,
        freeRen ? 1 : 0,
        enriched.packages_json,
        raw,
        ts
      ]
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('settings', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [docId, raw, ts]
    }
  ];
}
function buildUserMutation(user) {
  const { password: _pw, walletPin: _wp, hasWalletPin: _hwp, ...safe } = user || {};
  const raw = JSON.stringify(safe);
  const ts = nowIso();
  const permsJson = JSON.stringify(
    safe.permissions && typeof safe.permissions === "object" ? safe.permissions : { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true }
  );
  return [
    {
      sql: `INSERT INTO users (
              id, email, name, role, phone, whatsapp, region, district, location_details, business_name, is_verified,
              joined_date, avatar_url, avatar_r2_key, account_type, owner_full_name, national_id_number, national_id_url, national_id_r2_key,
              onboarding_completed, documents_submitted_at, allow_document_update, account_status, suspension_reason, verification_status,
              verification_note, deletion_requested_at, deletion_reason, permissions_json, referred_by, raw_json, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
              phone = excluded.phone,
              whatsapp = excluded.whatsapp,
              region = excluded.region,
              district = excluded.district,
              location_details = excluded.location_details,
              business_name = excluded.business_name,
              is_verified = excluded.is_verified,
              joined_date = excluded.joined_date,
              avatar_url = excluded.avatar_url,
              avatar_r2_key = excluded.avatar_r2_key,
              account_type = excluded.account_type,
              owner_full_name = excluded.owner_full_name,
              national_id_number = excluded.national_id_number,
              national_id_url = excluded.national_id_url,
              national_id_r2_key = excluded.national_id_r2_key,
              onboarding_completed = excluded.onboarding_completed,
              documents_submitted_at = excluded.documents_submitted_at,
              allow_document_update = excluded.allow_document_update,
              account_status = excluded.account_status,
              suspension_reason = excluded.suspension_reason,
              verification_status = excluded.verification_status,
              verification_note = excluded.verification_note,
              deletion_requested_at = excluded.deletion_requested_at,
              deletion_reason = excluded.deletion_reason,
              permissions_json = excluded.permissions_json,
              referred_by = CASE WHEN users.referred_by IS NOT NULL AND users.referred_by != '' THEN users.referred_by ELSE excluded.referred_by END,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(safe.id),
        String(safe.email || "").toLowerCase(),
        String(safe.name || ""),
        String(safe.role || "seller"),
        String(safe.phone || ""),
        String(safe.whatsapp || ""),
        String(safe.region || ""),
        String(safe.district || ""),
        String(safe.locationDetails || ""),
        String(safe.businessName || ""),
        safe.isVerified ? 1 : 0,
        String(safe.joinedDate || ""),
        String(safe.avatarUrl || ""),
        String(safe.avatarR2Key || ""),
        String(safe.accountType || "regular"),
        String(safe.ownerFullName || ""),
        String(safe.nationalIdNumber || ""),
        String(safe.nationalIdUrl || ""),
        String(safe.nationalIdR2Key || ""),
        safe.onboardingCompleted ? 1 : 0,
        String(safe.documentsSubmittedAt || ""),
        safe.allowDocumentUpdate ? 1 : 0,
        String(safe.accountStatus || "active"),
        String(safe.suspensionReason || ""),
        String(safe.verificationStatus || "unsubmitted"),
        String(safe.verificationNote || ""),
        String(safe.deletionRequestedAt || ""),
        String(safe.deletionReason || ""),
        permsJson,
        String(safe.referredBy || ""),
        raw,
        ts
      ]
    }
  ];
}
function buildPrivacyRequestMutation(reqRec) {
  const raw = JSON.stringify(reqRec);
  const ts = String(reqRec.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO privacy_requests (id, user_id, email, type, subject, message, status, created_at, updated_at, raw_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status = excluded.status,
              updated_at = excluded.updated_at,
              raw_json = excluded.raw_json`,
      params: [
        String(reqRec.id),
        String(reqRec.userId || ""),
        String(reqRec.email || ""),
        String(reqRec.type || "complaint"),
        String(reqRec.subject || ""),
        String(reqRec.message || ""),
        String(reqRec.status || "pending"),
        String(reqRec.createdAt || nowIso()),
        ts,
        raw
      ]
    }
  ];
}
function buildPaymentMutation(p) {
  const raw = JSON.stringify(p);
  return [
    {
      sql: `INSERT INTO payments (
              id, reference, listing_id, listing_title, seller_id, seller_name, amount_ugx,
              currency, provider, account_or_phone, status, package_id, package_name,
              receipt_number, created_at, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status = excluded.status,
              listing_id = excluded.listing_id,
              listing_title = excluded.listing_title,
              raw_json = excluded.raw_json`,
      params: [
        String(p.id),
        String(p.reference || ""),
        String(p.listingId || ""),
        String(p.listingTitle || ""),
        String(p.sellerId || ""),
        String(p.sellerName || ""),
        Number(p.amountUgx || 0),
        String(p.currency || "UGX"),
        String(p.provider || "jjuma_pay"),
        String(p.accountOrPhone || ""),
        String(p.status || "successful"),
        String(p.packageId || "standard"),
        String(p.packageName || ""),
        String(p.receiptNumber || ""),
        String(p.createdAt || nowIso()),
        raw
      ]
    }
  ];
}
function buildAuditLogMutation(log) {
  const raw = JSON.stringify(log);
  return [
    {
      sql: `INSERT INTO audit_logs (
              id, actor_id, actor_name, actor_role, action, target_type, target_id, details, timestamp, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO NOTHING`,
      params: [
        String(log.id),
        String(log.actorId || ""),
        String(log.actorName || ""),
        String(log.actorRole || ""),
        String(log.action || ""),
        String(log.targetType || "user"),
        String(log.targetId || ""),
        String(log.details || ""),
        String(log.timestamp || nowIso()),
        raw
      ]
    }
  ];
}
function buildWantedMutation(w) {
  const raw = JSON.stringify(w);
  const ts = nowIso();
  return [
    {
      sql: `INSERT INTO wanted_requests (id, buyer_id, buyer_name, buyer_phone, buyer_whatsapp, title, description, category_id, category_name, district, budget_ugx, status, responses_count, created_at, raw_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              buyer_id = excluded.buyer_id,
              buyer_name = excluded.buyer_name,
              buyer_phone = excluded.buyer_phone,
              buyer_whatsapp = excluded.buyer_whatsapp,
              title = excluded.title,
              description = excluded.description,
              category_id = excluded.category_id,
              category_name = excluded.category_name,
              district = excluded.district,
              budget_ugx = excluded.budget_ugx,
              status = excluded.status,
              responses_count = excluded.responses_count,
              created_at = excluded.created_at,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(w.id),
        String(w.buyerId || ""),
        String(w.buyerName || ""),
        String(w.buyerPhone || ""),
        String(w.buyerWhatsapp || ""),
        String(w.title || ""),
        String(w.description || ""),
        String(w.categoryId || ""),
        String(w.categoryName || ""),
        String(w.district || ""),
        Number(w.budgetUgx || 0),
        String(w.status || "active"),
        Number(w.responsesCount || 0),
        String(w.createdAt || ""),
        raw,
        ts
      ]
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('wanted_requests', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(w.id), raw, ts]
    }
  ];
}
function buildReportMutation(r) {
  const raw = JSON.stringify(r);
  const ts = nowIso();
  return [
    {
      sql: `INSERT INTO reports (id, listing_id, listing_title, reporter_id, reporter_name, reason, details, status, created_at, raw_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              listing_id = excluded.listing_id,
              listing_title = excluded.listing_title,
              reporter_id = excluded.reporter_id,
              reporter_name = excluded.reporter_name,
              reason = excluded.reason,
              details = excluded.details,
              status = excluded.status,
              created_at = excluded.created_at,
              raw_json = excluded.raw_json`,
      params: [
        String(r.id),
        String(r.listingId || ""),
        String(r.listingTitle || ""),
        String(r.reporterId || ""),
        String(r.reporterName || ""),
        String(r.reason || ""),
        String(r.details || ""),
        String(r.status || "pending"),
        String(r.createdAt || ""),
        raw
      ]
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('reports', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(r.id), raw, ts]
    }
  ];
}
function buildConversationMutation(c) {
  const raw = JSON.stringify(c);
  const ts = String(c.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO conversations (id, listing_id, buyer_id, seller_id, participants_json, messages_json, raw_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              listing_id = excluded.listing_id,
              buyer_id = excluded.buyer_id,
              seller_id = excluded.seller_id,
              participants_json = excluded.participants_json,
              messages_json = excluded.messages_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(c.id),
        String(c.listingId || ""),
        String(c.buyerId || ""),
        String(c.sellerId || ""),
        JSON.stringify(Array.isArray(c.participants) ? c.participants : []),
        JSON.stringify(Array.isArray(c.messages) ? c.messages : []),
        raw,
        ts
      ]
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('conversations', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(c.id), raw, ts]
    }
  ];
}
async function runMutations(mutations) {
  const cfg = getD1Config();
  if (!cfg.configured || mutations.length === 0) return false;
  const schema = await ensureD1Schema();
  if (!schema.ok) return false;
  for (const m of mutations) {
    const r = await d1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}
async function syncCategoryToD1(cat) {
  if (!cat?.id) return false;
  return runMutations(buildCategoryMutation(cat)).catch(() => false);
}
async function deleteCategoryFromD1(id) {
  if (!id) return false;
  return runMutations([
    { sql: "DELETE FROM categories WHERE id = ?", params: [id] },
    { sql: "DELETE FROM firestore_documents WHERE collection_name = 'categories' AND doc_id = ?", params: [id] }
  ]).catch(() => false);
}
async function syncListingToD1(ad) {
  if (!ad?.id) return false;
  return runMutations(buildListingMutation(ad)).catch(() => false);
}
async function deleteListingFromD1(id) {
  if (!id) return false;
  return runMutations([
    { sql: "DELETE FROM listings WHERE id = ?", params: [id] },
    { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] }
  ]).catch(() => false);
}
async function syncSettingsToD1(s, docId = "platform") {
  if (!s) return false;
  return runMutations(buildSettingsMutation(s, docId)).catch(() => false);
}
async function syncUserToD1(u) {
  if (!u?.id) return false;
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  const schema = await ensureUsersD1Schema();
  if (!schema.ok) return false;
  for (const m of buildUserMutation(u)) {
    const r = await usersD1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}
async function syncPrivacyRequestToD1(reqRec) {
  if (!reqRec?.id) return false;
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  const schema = await ensureUsersD1Schema();
  if (!schema.ok) return false;
  for (const m of buildPrivacyRequestMutation(reqRec)) {
    const r = await usersD1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}
async function getPrivacyRequestsFromD1(userId) {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return [];
  await ensureUsersD1Schema().catch(() => {
  });
  const res = userId ? await usersD1Query(
    `SELECT raw_json FROM privacy_requests WHERE user_id = ? ORDER BY created_at DESC`,
    [userId]
  ) : await usersD1Query(`SELECT raw_json FROM privacy_requests ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out = [];
  for (const row of res.results) {
    try {
      const rec = JSON.parse(row.raw_json);
      if (rec?.id) out.push(rec);
    } catch {
    }
  }
  return out;
}
async function syncWantedToD1(w) {
  if (!w?.id) return false;
  return runMutations(buildWantedMutation(w)).catch(() => false);
}
async function deleteWantedFromD1(id) {
  if (!id) return false;
  return runMutations([
    { sql: "DELETE FROM wanted_requests WHERE id = ?", params: [id] },
    { sql: "DELETE FROM firestore_documents WHERE collection_name = 'wanted_requests' AND doc_id = ?", params: [id] }
  ]).catch(() => false);
}
async function syncReportToD1(r) {
  if (!r?.id) return false;
  return runMutations(buildReportMutation(r)).catch(() => false);
}
async function syncConversationToD1(c) {
  if (!c?.id) return false;
  return runMutations(buildConversationMutation(c)).catch(() => false);
}
async function syncPaymentToD1(p) {
  if (!p?.id) return false;
  return runMutations(buildPaymentMutation(p)).catch(() => false);
}
async function syncAuditLogToD1(log) {
  if (!log?.id) return false;
  const ucfg = getUsersD1Config();
  if (!ucfg.configured || !ucfg.usersDbDedicated) return false;
  const schema = await ensureUsersD1Schema();
  if (!schema.ok) return false;
  for (const m of buildAuditLogMutation(log)) {
    const r = await usersD1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}
async function getAllUsersFromD1() {
  const cfg = getUsersD1Config();
  if (!cfg.configured) return [];
  await ensureUsersD1Schema().catch(() => {
  });
  const res = await usersD1Query(`SELECT raw_json FROM users ORDER BY updated_at DESC`);
  if (!res.success) return [];
  const out = [];
  for (const row of res.results) {
    try {
      const u = JSON.parse(row.raw_json);
      if (u?.id) out.push(sanitizeUserRecord(u));
    } catch {
    }
  }
  return out;
}
async function getPaymentsFromD1(sellerId) {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {
  });
  const cleanSeller = String(sellerId || "").trim();
  const res = cleanSeller ? await d1Query(
    `SELECT raw_json FROM payments WHERE seller_id = ? ORDER BY created_at DESC`,
    [cleanSeller]
  ) : await d1Query(`SELECT raw_json FROM payments ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out = [];
  for (const row of res.results) {
    try {
      const p = JSON.parse(row.raw_json);
      if (p?.id) out.push(p);
    } catch {
    }
  }
  return out;
}
async function getAuditLogsFromD1() {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured || !ucfg.usersDbDedicated) return [];
  await ensureUsersD1Schema().catch(() => {
  });
  const res = await usersD1Query(`SELECT raw_json FROM audit_logs ORDER BY timestamp DESC LIMIT 200`);
  if (!res.success) return [];
  const out = [];
  for (const row of res.results) {
    try {
      const log = JSON.parse(row.raw_json);
      if (log?.id) out.push(log);
    } catch {
    }
  }
  return out;
}
async function updateListingsSellerVerifiedInD1(sellerId, verified, sellerSuspended) {
  const cfg = getD1Config();
  if (!cfg.configured || !sellerId) return;
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(
    `SELECT raw_json FROM listings WHERE seller_id = ?`,
    [sellerId]
  );
  if (!res.success) return;
  const hasSuspended = typeof sellerSuspended === "boolean";
  for (const row of res.results) {
    try {
      const ad = JSON.parse(row.raw_json);
      if (!ad?.id) continue;
      let changed = false;
      if (Boolean(ad.sellerVerified) !== verified) {
        ad.sellerVerified = verified;
        changed = true;
      }
      if (hasSuspended && Boolean(ad.sellerSuspended) !== sellerSuspended) {
        ad.sellerSuspended = sellerSuspended;
        changed = true;
      }
      if (changed) {
        await syncListingToD1(ad);
      }
    } catch {
    }
  }
}
async function syncSnapshotToD1(snapshot) {
  const cfg = getD1Config();
  const counts = {
    settings: snapshot.settings ? 1 : 0,
    categories: snapshot.categories?.length || 0,
    listings: snapshot.listings?.length || 0,
    users: snapshot.users?.length || 0,
    wanted_requests: snapshot.wantedRequests?.length || 0,
    reports: snapshot.reports?.length || 0,
    conversations: snapshot.conversations?.length || 0
  };
  if (!cfg.configured) {
    return {
      success: false,
      configured: false,
      databaseId: cfg.databaseId,
      counts,
      error: "Cloudflare D1 API token (CLOUDFLARE_D1_API_TOKEN with D1 Edit permission) is not configured yet."
    };
  }
  const schema = await ensureD1Schema(true);
  if (!schema.ok) {
    return {
      success: false,
      configured: true,
      databaseId: cfg.databaseId,
      counts,
      error: schema.error
    };
  }
  const mutations = [];
  if (snapshot.settings) {
    mutations.push(...buildSettingsMutation(snapshot.settings, "platform"));
  }
  for (const cat of snapshot.categories || []) {
    if (cat?.id) mutations.push(...buildCategoryMutation(cat));
  }
  for (const ad of snapshot.listings || []) {
    if (ad?.id) mutations.push(...buildListingMutation(ad));
  }
  for (const w of snapshot.wantedRequests || []) {
    if (w?.id) mutations.push(...buildWantedMutation(w));
  }
  for (const rep of snapshot.reports || []) {
    if (rep?.id) mutations.push(...buildReportMutation(rep));
  }
  for (const conv of snapshot.conversations || []) {
    if (conv?.id) mutations.push(...buildConversationMutation(conv));
  }
  for (const m of mutations) {
    const res = await d1Query(m.sql, m.params);
    if (!res.success) {
      return {
        success: false,
        configured: true,
        databaseId: cfg.databaseId,
        counts,
        error: res.error
      };
    }
  }
  if (Array.isArray(snapshot.users) && snapshot.users.length > 0) {
    const ucfg = getUsersD1Config();
    if (ucfg.configured && ucfg.usersDbDedicated) {
      await ensureUsersD1Schema().catch(() => {
      });
      for (const u of snapshot.users) {
        if (u?.id) {
          await syncUserToD1(u).catch(() => false);
        }
      }
    }
  }
  return {
    success: true,
    configured: true,
    databaseId: cfg.databaseId,
    counts,
    syncedAt: nowIso()
  };
}
async function getListingsFromD1() {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(
    `SELECT raw_json FROM listings ORDER BY is_promoted DESC, created_at DESC`
  );
  if (!res.success) return [];
  const threeDaysMs = 3 * 24 * 60 * 60 * 1e3;
  const now = Date.now();
  const out = [];
  for (const row of res.results) {
    try {
      const ad = JSON.parse(row.raw_json);
      if (!ad || !ad.id) continue;
      const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
      if (!isNaN(expMs) && now >= expMs + threeDaysMs) continue;
      out.push(ad);
    } catch {
    }
  }
  return out;
}
async function getListingByIdFromD1(id) {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(
    `SELECT raw_json FROM listings WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return JSON.parse(res.results[0].raw_json);
  } catch {
    return null;
  }
}
async function updateListingFieldsInD1(id, patch) {
  const existing = await getListingByIdFromD1(id);
  if (!existing) return null;
  const merged = {
    ...existing,
    ...patch,
    id: existing.id
  };
  await syncListingToD1(merged);
  return merged;
}
async function incrementListingMetricInD1(id, field, delta = 1) {
  const existing = await getListingByIdFromD1(id);
  if (!existing) return null;
  const nextVal = Math.max(0, Number(existing[field] || 0) + delta);
  const updated = {
    ...existing,
    [field]: nextVal
  };
  await syncListingToD1(updated);
  return updated;
}
async function getCategoriesFromD1() {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(`SELECT raw_json FROM categories ORDER BY name ASC`);
  if (!res.success) return [];
  const out = [];
  for (const row of res.results) {
    try {
      const c = JSON.parse(row.raw_json);
      if (c?.id) out.push(c);
    } catch {
    }
  }
  return out;
}
async function getSettingsFromD1() {
  const cfg = getD1Config();
  if (!cfg.configured) return null;
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`);
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    const parsed = JSON.parse(res.results[0].raw_json);
    const normalizedPkgs = normalizePackagesMap(parsed.packages, parsed);
    const stdFee = Number(parsed.standardListingFeeUgx ?? parsed.standard_listing_fee_ugx ?? normalizedPkgs.standard?.feeUgx ?? 5e3);
    const renFee = Number(parsed.renewalFeeUgx ?? parsed.renewal_fee_ugx ?? normalizedPkgs.renew?.feeUgx ?? normalizedPkgs.renew?.renewalFeeUgx ?? 2e3);
    const featFee = Number(parsed.featuredListingFeeUgx ?? parsed.featured_listing_fee_ugx ?? normalizedPkgs.featured?.feeUgx ?? 15e3);
    const boostFee = Number(parsed.boostedListingFeeUgx ?? normalizedPkgs.boosted?.feeUgx ?? 1e4);
    const agentFee = Number(parsed.agentListingFeeUgx ?? normalizedPkgs.agent?.feeUgx ?? 2e4);
    const bizFee = Number(parsed.businessListingFeeUgx ?? normalizedPkgs.business_pro?.feeUgx ?? 35e3);
    const bizGoldFee = Number(parsed.businessGoldenFeeUgx ?? normalizedPkgs.business_golden?.feeUgx ?? 65e3);
    const diamFee = Number(parsed.diamondListingFeeUgx ?? normalizedPkgs.diamond?.feeUgx ?? 1e5);
    const durationDays = Number(parsed.standardDurationDays ?? parsed.standard_duration_days ?? 30);
    const freePost = Boolean(parsed.freePostingEnabled ?? parsed.free_posting_enabled ?? false);
    const freeRen = Boolean(parsed.freeRenewalEnabled ?? parsed.free_renewal_enabled ?? false);
    const freeBoost = Boolean(parsed.freeBoostEnabled ?? parsed.free_boost_enabled ?? false);
    const hostedCheckout = Boolean(parsed.hostedCheckoutEnabled ?? parsed.hosted_checkout_enabled ?? true);
    const rawBoostPrice = parsed.boostPriceUgx ?? parsed.boost_price_ugx;
    const boostPriceUgx = typeof rawBoostPrice === "number" && Number.isFinite(rawBoostPrice) ? Math.max(0, rawBoostPrice) : void 0;
    const heroNotice = String(parsed.heroNotice ?? parsed.hero_notice ?? "");
    return {
      ...parsed,
      siteName: String(parsed.siteName || parsed.site_name || "Kumpi Market Uganda"),
      site_name: String(parsed.siteName || parsed.site_name || "Kumpi Market Uganda"),
      tagline: String(parsed.tagline || ""),
      defaultCurrency: "UGX",
      default_currency: "UGX",
      standardListingFeeUgx: stdFee,
      standard_listing_fee_ugx: stdFee,
      renewalFeeUgx: renFee,
      renewal_fee_ugx: renFee,
      featuredListingFeeUgx: featFee,
      featured_listing_fee_ugx: featFee,
      boostedListingFeeUgx: boostFee,
      agentListingFeeUgx: agentFee,
      businessListingFeeUgx: bizFee,
      businessGoldenFeeUgx: bizGoldFee,
      diamondListingFeeUgx: diamFee,
      standardDurationDays: durationDays,
      standard_duration_days: durationDays,
      freePostingEnabled: freePost,
      free_posting_enabled: freePost,
      freeRenewalEnabled: freeRen,
      free_renewal_enabled: freeRen,
      freeBoostEnabled: freeBoost,
      free_boost_enabled: freeBoost,
      hostedCheckoutEnabled: hostedCheckout,
      hosted_checkout_enabled: hostedCheckout,
      ...boostPriceUgx !== void 0 ? { boostPriceUgx, boost_price_ugx: boostPriceUgx } : {},
      boostBannerDurationDays: Math.max(1, Number(parsed.boostBannerDurationDays ?? 14)),
      boostBannerRotationSeconds: Math.max(3, Number(parsed.boostBannerRotationSeconds ?? 5)),
      heroNotice,
      hero_notice: heroNotice,
      packages: normalizedPkgs,
      packages_json: JSON.stringify(normalizedPkgs)
    };
  } catch {
    return null;
  }
}
async function getWantedRequestsFromD1() {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(`SELECT raw_json FROM wanted_requests ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out = [];
  for (const row of res.results) {
    try {
      const w = JSON.parse(row.raw_json);
      if (w?.id) out.push(w);
    } catch {
    }
  }
  return out;
}
async function getReportsFromD1() {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(`SELECT raw_json FROM reports ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out = [];
  for (const row of res.results) {
    try {
      const r = JSON.parse(row.raw_json);
      if (r?.id) out.push(r);
    } catch {
    }
  }
  return out;
}
async function getUserFromD1(params) {
  const cfg = getUsersD1Config();
  if (!cfg.configured) return null;
  await ensureUsersD1Schema().catch(() => {
  });
  const id = String(params.id || "").trim();
  const email = String(params.email || "").trim().toLowerCase();
  const phoneDigits = String(params.phone || "").replace(/\D/g, "");
  let res = { success: false, results: [] };
  if (id) {
    res = await usersD1Query(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`, [id]);
  } else if (email) {
    res = await usersD1Query(`SELECT raw_json FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`, [email]);
  } else if (phoneDigits.length >= 9) {
    const tail = phoneDigits.slice(-9);
    res = await usersD1Query(
      `SELECT raw_json FROM users WHERE phone LIKE ? OR whatsapp LIKE ? LIMIT 1`,
      [`%${tail}`, `%${tail}`]
    );
  }
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return sanitizeUserRecord(JSON.parse(res.results[0].raw_json));
  } catch {
    return null;
  }
}
async function getConversationsFromD1(userId) {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {
  });
  const cleanUid = String(userId || "").trim();
  const res = cleanUid ? await d1Query(
    `SELECT raw_json FROM conversations WHERE buyer_id = ? OR seller_id = ? ORDER BY updated_at DESC`,
    [cleanUid, cleanUid]
  ) : await d1Query(`SELECT raw_json FROM conversations ORDER BY updated_at DESC`);
  if (!res.success) return [];
  const out = [];
  for (const row of res.results) {
    try {
      const c = JSON.parse(row.raw_json);
      if (c?.id) out.push(c);
    } catch {
    }
  }
  return out;
}
async function updateWantedStatusInD1(id, status) {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(`SELECT raw_json FROM wanted_requests WHERE id = ? LIMIT 1`, [id]);
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    const existing = JSON.parse(res.results[0].raw_json);
    const updated = { ...existing, status };
    await syncWantedToD1(updated);
    return updated;
  } catch {
    return null;
  }
}
async function updateReportStatusInD1(id, status) {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(`SELECT raw_json FROM reports WHERE id = ? LIMIT 1`, [id]);
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    const existing = JSON.parse(res.results[0].raw_json);
    const updated = { ...existing, status };
    await syncReportToD1(updated);
    return updated;
  } catch {
    return null;
  }
}
async function getD1TableCounts() {
  const cfg = getD1Config();
  if (!cfg.configured) return null;
  await ensureD1Schema().catch(() => {
  });
  const res = await d1Query(
    `SELECT
       (SELECT COUNT(*) FROM categories) AS categories,
       (SELECT COUNT(*) FROM listings) AS listings,
       (SELECT COUNT(*) FROM settings) AS settings,
       (SELECT COUNT(*) FROM wanted_requests) AS wanted_requests,
       (SELECT COUNT(*) FROM reports) AS reports,
       (SELECT COUNT(*) FROM conversations) AS conversations,
       (SELECT COUNT(*) FROM firestore_documents) AS firestore_documents`
  );
  if (!res.success || !res.results[0]) return null;
  const row = res.results[0];
  let usersCount = 0;
  let auditLogsCount = 0;
  const ucfg = getUsersD1Config();
  if (ucfg.configured && ucfg.usersDbDedicated) {
    await ensureUsersD1Schema().catch(() => {
    });
    const uRes = await usersD1Query(
      `SELECT
         (SELECT COUNT(*) FROM users) AS users,
         (SELECT COUNT(*) FROM audit_logs) AS audit_logs`
    ).catch(() => ({ success: false, results: [] }));
    if (uRes.success && uRes.results[0]) {
      usersCount = Number(uRes.results[0].users || 0);
      auditLogsCount = Number(uRes.results[0].audit_logs || 0);
    }
  }
  return {
    categories: Number(row.categories || 0),
    listings: Number(row.listings || 0),
    settings: Number(row.settings || 0),
    users: usersCount,
    audit_logs: auditLogsCount,
    wanted_requests: Number(row.wanted_requests || 0),
    reports: Number(row.reports || 0),
    conversations: Number(row.conversations || 0),
    firestore_documents: Number(row.firestore_documents || 0)
  };
}
async function cleanupPrivateAdminTablesInPublicD1() {
  const cfg = getD1Config();
  if (!cfg.configured) {
    return {
      success: false,
      configured: false,
      migratedAuditLogs: 0,
      migratedUsers: 0,
      migratedPrivacyRequests: 0,
      migratedAdminPasscodes: 0,
      droppedTables: [],
      error: "Cloudflare D1 API token not configured"
    };
  }
  const existing = await d1Query(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('admin_passcodes','admin_security_meta','audit_logs','privacy_requests','users')`
  );
  if (!existing.success) {
    return {
      success: false,
      configured: true,
      migratedAuditLogs: 0,
      migratedUsers: 0,
      migratedPrivacyRequests: 0,
      migratedAdminPasscodes: 0,
      droppedTables: [],
      error: existing.error
    };
  }
  const present = new Set(existing.results.map((r) => String(r.name || "")));
  let migratedAuditLogs = 0;
  let migratedUsers = 0;
  let migratedPrivacyRequests = 0;
  let migratedAdminPasscodes = 0;
  const ucfg = getUsersD1Config();
  if (ucfg.configured && ucfg.usersDbDedicated) {
    await ensureUsersD1Schema().catch(() => {
    });
    if (present.has("admin_security_meta")) {
      const metaRes = await d1Query(
        `SELECT meta_key, meta_value, updated_at FROM admin_security_meta`
      ).catch(() => ({ success: false, results: [] }));
      for (const m of metaRes.results) {
        if (m?.meta_key && m?.meta_value) {
          await usersD1Query(
            `INSERT OR IGNORE INTO admin_security_meta (meta_key, meta_value, updated_at) VALUES (?, ?, ?)`,
            [String(m.meta_key), String(m.meta_value), String(m.updated_at || nowIso())]
          ).catch(() => {
          });
        }
      }
    }
    if (present.has("admin_passcodes")) {
      const passRes = await d1Query(
        `SELECT id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by FROM admin_passcodes`
      ).catch(() => ({ success: false, results: [] }));
      for (const p of passRes.results) {
        if (p?.id && p?.passcode_hash && p?.salt) {
          const ins = await usersD1Query(
            `INSERT OR IGNORE INTO admin_passcodes (id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(p.id),
              String(p.label || ""),
              String(p.passcode_hash),
              String(p.salt),
              Number(p.is_active) ? 1 : 0,
              String(p.created_at || nowIso()),
              String(p.updated_at || nowIso()),
              String(p.last_used_at || ""),
              String(p.created_by || "")
            ]
          ).catch(() => ({ success: false }));
          if (ins.success) migratedAdminPasscodes++;
        }
      }
    }
    if (present.has("audit_logs")) {
      const logsRes = await d1Query(`SELECT raw_json FROM audit_logs`).catch(() => ({
        success: false,
        results: []
      }));
      for (const r of logsRes.results) {
        try {
          const log = JSON.parse(r.raw_json);
          if (log?.id && await syncAuditLogToD1(log)) {
            migratedAuditLogs++;
          }
        } catch {
        }
      }
    }
    if (present.has("users")) {
      const usersRes = await d1Query(`SELECT raw_json FROM users`).catch(() => ({
        success: false,
        results: []
      }));
      for (const r of usersRes.results) {
        try {
          const u = JSON.parse(r.raw_json);
          if (u?.id && await syncUserToD1(u)) {
            migratedUsers++;
          }
        } catch {
        }
      }
    }
    if (present.has("privacy_requests")) {
      const privRes = await d1Query(`SELECT raw_json FROM privacy_requests`).catch(() => ({
        success: false,
        results: []
      }));
      for (const r of privRes.results) {
        try {
          const p = JSON.parse(r.raw_json);
          if (p?.id && await syncPrivacyRequestToD1(p)) {
            migratedPrivacyRequests++;
          }
        } catch {
        }
      }
    }
  }
  const droppedTables = [];
  for (const idxName of LEGACY_PRIVATE_INDEXES_IN_PUBLIC_D1) {
    await d1Query(`DROP INDEX IF EXISTS ${idxName}`).catch(() => {
    });
  }
  for (const tbl of LEGACY_PRIVATE_TABLES_IN_PUBLIC_D1) {
    if (!present.has(tbl)) continue;
    const dropRes = await d1Query(`DROP TABLE IF EXISTS ${tbl}`);
    if (dropRes.success) {
      droppedTables.push(tbl);
    }
  }
  return {
    success: true,
    configured: true,
    migratedAuditLogs,
    migratedUsers,
    migratedPrivacyRequests,
    migratedAdminPasscodes,
    droppedTables
  };
}
function sqlLit(val) {
  if (val === null || val === void 0) return "NULL";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "0";
  if (typeof val === "boolean") return val ? "1" : "0";
  return `'${String(val).replace(/'/g, "''")}'`;
}
function formatSqlInsert(sqlTemplate, params) {
  let idx = 0;
  return sqlTemplate.replace(/\?/g, () => sqlLit(params[idx++]));
}
function exportSnapshotAsSqliteDump(snapshot) {
  const lines = [
    "-- Kumpi Market Uganda \u2014 Firestore to Cloudflare Public Marketplace D1 SQLite Export",
    `-- Target Public Database ID: ${getD1Config().databaseId}`,
    "-- Note: Private user profiles, privacy requests, admin passcodes, and audit logs live in the isolated Private Users D1.",
    `-- Generated At: ${nowIso()}`,
    "",
    ...D1_SCHEMA_STATEMENTS.map((s) => `${s};`),
    ""
  ];
  const allMutations = [];
  if (snapshot.settings) allMutations.push(...buildSettingsMutation(snapshot.settings, "platform"));
  for (const cat of snapshot.categories || []) {
    if (cat?.id) allMutations.push(...buildCategoryMutation(cat));
  }
  for (const ad of snapshot.listings || []) {
    if (ad?.id) allMutations.push(...buildListingMutation(ad));
  }
  for (const w of snapshot.wantedRequests || []) {
    if (w?.id) allMutations.push(...buildWantedMutation(w));
  }
  for (const rep of snapshot.reports || []) {
    if (rep?.id) allMutations.push(...buildReportMutation(rep));
  }
  for (const conv of snapshot.conversations || []) {
    if (conv?.id) allMutations.push(...buildConversationMutation(conv));
  }
  for (const m of allMutations) {
    lines.push(`${formatSqlInsert(m.sql, m.params)};`);
  }
  return `${lines.join("\n")}
`;
}
async function getOrCreateAdminHmacSecretFromD1() {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return null;
  await ensureUsersD1Schema().catch(() => {
  });
  const res = await usersD1Query(
    `SELECT meta_value FROM admin_security_meta WHERE meta_key = 'panel_hmac_secret' LIMIT 1`
  );
  if (res.success && res.results[0]?.meta_value && res.results[0].meta_value.length >= 32) {
    return res.results[0].meta_value;
  }
  const secret = crypto4.randomBytes(32).toString("hex");
  const ins = await usersD1Query(
    `INSERT OR IGNORE INTO admin_security_meta (meta_key, meta_value, updated_at) VALUES ('panel_hmac_secret', ?, ?)`,
    [secret, nowIso()]
  );
  if (ins.success) {
    const reread = await usersD1Query(
      `SELECT meta_value FROM admin_security_meta WHERE meta_key = 'panel_hmac_secret' LIMIT 1`
    );
    if (reread.success && reread.results[0]?.meta_value) {
      return reread.results[0].meta_value;
    }
    return secret;
  }
  return null;
}
async function getAdminPasscodesFromD1() {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return null;
  await ensureUsersD1Schema().catch(() => {
  });
  const res = await usersD1Query(
    `SELECT id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by
     FROM admin_passcodes
     ORDER BY created_at DESC`
  );
  if (!res.success) return null;
  return res.results.map((r) => ({
    id: String(r.id),
    label: String(r.label || ""),
    passcodeHash: String(r.passcode_hash || ""),
    salt: String(r.salt || ""),
    isActive: Number(r.is_active) === 1,
    createdAt: String(r.created_at || ""),
    updatedAt: String(r.updated_at || ""),
    lastUsedAt: r.last_used_at ? String(r.last_used_at) : void 0,
    createdBy: r.created_by ? String(r.created_by) : void 0
  }));
}
async function insertAdminPasscodeToD1(record) {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  await ensureUsersD1Schema().catch(() => {
  });
  const res = await usersD1Query(
    `INSERT INTO admin_passcodes (id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id,
      record.label,
      record.passcodeHash,
      record.salt,
      record.isActive ? 1 : 0,
      record.createdAt,
      record.updatedAt,
      record.lastUsedAt || "",
      record.createdBy || ""
    ]
  );
  return res.success;
}
async function toggleAdminPasscodeInD1(id, isActive) {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  await ensureUsersD1Schema().catch(() => {
  });
  const res = await usersD1Query(
    `UPDATE admin_passcodes SET is_active = ?, updated_at = ? WHERE id = ?`,
    [isActive ? 1 : 0, nowIso(), id]
  );
  return res.success;
}
async function touchAdminPasscodeUsedInD1(id) {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  const now = nowIso();
  const res = await usersD1Query(
    `UPDATE admin_passcodes SET last_used_at = ?, updated_at = ? WHERE id = ?`,
    [now, now, id]
  );
  return res.success;
}
async function deleteAdminPasscodeFromD1(id) {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  await ensureUsersD1Schema().catch(() => {
  });
  const res = await usersD1Query(`DELETE FROM admin_passcodes WHERE id = ?`, [id]);
  return res.success;
}

// server.ts
init_packages();
init_withdrawalTariff();

// server/jjumaHandler.ts
init_firebaseJwt();
var JJUMA_API_BASE = "https://api.jjuma.com";
var DEFAULT_PACKAGE_FEES_UGX = {
  standard: 5e3,
  featured: 15e3,
  agent: 2e4,
  bronze: 2e4,
  business_pro: 35e3,
  business_golden: 65e3,
  diamond: 1e5,
  renew: 2e3
};
var DEFAULT_PACKAGE_BOOST_FEES_UGX = {
  standard: 4e3,
  featured: 5e3,
  agent: 7e3,
  bronze: 7e3,
  business_pro: 1e4,
  business_golden: 15e3,
  diamond: 2e4
};
var DEFAULT_PACKAGE_FEATURED_FEES_UGX = {
  standard: 3e3,
  featured: 1e4,
  agent: 5e3,
  bronze: 5e3,
  business_pro: 8e3,
  business_golden: 12e3,
  diamond: 15e3
};
function getJjumaSecretKey() {
  return String(process.env.JJUMA_SECRET_KEY || "").trim();
}
async function resolvePackageFeeFromD1OrDefault(packageId, type, requestedAmount, callerIsAdmin) {
  if (callerIsAdmin && Number.isFinite(requestedAmount) && requestedAmount > 0) {
    return Math.round(requestedAmount);
  }
  const reqType = String(type || "").toLowerCase();
  const isSubPurchase = reqType === "subscription" || reqType === "subscription_purchase" || reqType === "subscription_upgrade";
  const isSubRenewal = reqType === "subscription_renewal";
  const isRenewal = reqType === "renewal" || String(packageId || "").toLowerCase() === "renew";
  const rawPkg = String(packageId || "").trim();
  const normPkg = isRenewal ? "renew" : rawPkg === "business" || rawPkg === "business_pro_pack" ? "business_pro" : rawPkg === "bronze" ? "agent" : rawPkg || "standard";
  let settings = null;
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
  const dbId = (process.env.CLOUDFLARE_D1_DATABASE_ID || "").trim();
  if (accountId && apiToken && dbId) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${dbId}/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ sql: `SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`, params: [] })
      });
      if (r.ok) {
        const j = await r.json().catch(() => null);
        const rawJson = j?.result?.[0]?.results?.[0]?.raw_json;
        if (rawJson) {
          settings = JSON.parse(rawJson);
        }
      }
    } catch {
    }
  }
  if (!settings) {
    try {
      const mod = await Promise.resolve().then(() => (init_db(), db_exports)).catch(() => Promise.resolve().then(() => (init_db(), db_exports)));
      if (mod?.db && typeof mod.db.getSettings === "function") {
        settings = mod.db.getSettings();
      }
    } catch {
    }
  }
  const isBoost = reqType === "boost";
  const isFreeBoost = Boolean(settings?.freeBoostEnabled ?? settings?.free_boost_enabled);
  const pkgObj = settings?.packages?.[normPkg] || (rawPkg === "business" ? settings?.packages?.business : void 0);
  const defaultBoost = DEFAULT_PACKAGE_BOOST_FEES_UGX[normPkg] ?? 4e3;
  const resolvedBoostPrice = isFreeBoost ? 0 : typeof pkgObj?.boostPriceUgx === "number" ? Math.max(0, Number(pkgObj.boostPriceUgx)) : typeof pkgObj?.boost_price_ugx === "number" ? Math.max(0, Number(pkgObj.boost_price_ugx)) : typeof settings?.boostPriceUgx === "number" ? Math.max(0, Number(settings.boostPriceUgx)) : defaultBoost;
  if (isSubPurchase) {
    return Math.max(100, Number(pkgObj?.feeUgx ?? DEFAULT_PACKAGE_FEES_UGX[normPkg] ?? 2e4));
  }
  if (isSubRenewal) {
    return Math.max(100, Number(pkgObj?.renewalFeeUgx ?? pkgObj?.feeUgx ?? DEFAULT_PACKAGE_FEES_UGX[normPkg] ?? 1e4));
  }
  if (isBoost) {
    return resolvedBoostPrice;
  }
  if (isRenewal) {
    if (rawPkg && rawPkg !== "renew" && typeof pkgObj?.renewalFeeUgx === "number" && pkgObj.renewalFeeUgx >= 0) {
      return Math.max(100, Number(pkgObj.renewalFeeUgx));
    }
    if (typeof settings?.renewalFeeUgx === "number") {
      return Math.max(100, Number(settings.renewalFeeUgx));
    }
    if (typeof settings?.packages?.renew?.feeUgx === "number") {
      return Math.max(100, Number(settings.packages.renew.feeUgx));
    }
    return DEFAULT_PACKAGE_FEES_UGX.renew;
  }
  const isFreePosting = Boolean(settings?.freePostingEnabled ?? settings?.free_posting_enabled);
  const baseFee = isFreePosting ? 0 : pkgObj?.feeUgx ? Math.max(100, Number(pkgObj.feeUgx)) : normPkg === "standard" && typeof settings?.standardListingFeeUgx === "number" ? Math.max(100, Number(settings.standardListingFeeUgx)) : DEFAULT_PACKAGE_FEES_UGX[normPkg] ?? DEFAULT_PACKAGE_FEES_UGX.standard;
  const boostAddon = resolvedBoostPrice;
  const defaultFeat = DEFAULT_PACKAGE_FEATURED_FEES_UGX[normPkg] ?? 1e4;
  const featAddon = isFreePosting ? 0 : Math.max(0, Number(pkgObj?.featuredPriceUgx ?? pkgObj?.featured_price_ugx ?? defaultFeat));
  const roundedReq = Number.isFinite(requestedAmount) ? Math.round(requestedAmount) : 0;
  if (roundedReq > baseFee && (roundedReq === baseFee + boostAddon || roundedReq === baseFee + featAddon || roundedReq === baseFee + boostAddon + featAddon)) {
    return roundedReq;
  }
  return baseFee;
}
function sanitizeMessage(msg, fallback = "") {
  let raw = "";
  if (typeof msg === "string") {
    raw = msg;
  } else if (Array.isArray(msg)) {
    raw = msg.map((item) => typeof item === "string" ? item : item?.msg || item?.message || "").filter(Boolean).join("; ");
  } else if (msg && typeof msg === "object") {
    raw = String(msg.message || msg.msg || msg.detail || "");
  }
  if (!raw) return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F-\u009F]/g, " ").replace(/haggai\s*tidol\s*ebong/gi, "Kumpi Market Uganda").replace(/\s+/g, " ").trim();
  return cleaned || fallback;
}
function sanitizePaymentText(raw, maxLength, fallback = "") {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, maxLength);
  return cleaned || fallback;
}
function isValidJjumaSlug(slug) {
  return Boolean(slug) && /^[A-Za-z0-9_.-]{2,120}$/.test(slug);
}
function sanitizeRedirectUrl(raw) {
  const fallback = "https://www.kumpimarketuganda.com/";
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return fallback;
    const host = u.hostname.toLowerCase();
    if (host === "kumpimarketuganda.com" || host.endsWith(".kumpimarketuganda.com") || host.endsWith(".pages.dev")) {
      return u.toString();
    }
  } catch {
  }
  return fallback;
}
function normalizeUgandaPhone(raw) {
  if (typeof raw !== "string") return "";
  const cleaned = raw.replace(/[\s\-()]/g, "").trim();
  if (!cleaned) return "";
  if (cleaned.startsWith("0") && cleaned.length === 10) {
    return `+256${cleaned.slice(1)}`;
  }
  if (/^[37]\d{8}$/.test(cleaned)) {
    return `+256${cleaned}`;
  }
  if (cleaned.startsWith("256") && cleaned.length >= 12) {
    return `+${cleaned}`;
  }
  return cleaned;
}
function sanitizeJjumaCheckoutUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return "";
  try {
    const u = new URL(raw.trim());
    if (u.protocol === "https:") {
      return u.toString();
    }
  } catch {
  }
  return "";
}
function parseJsonBody(body) {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  if (typeof body === "object") return body;
  return {};
}
async function checkJjumaCallerEnforcement(auth) {
  try {
    let userRec = null;
    try {
      const mod = await Promise.resolve().then(() => (init_db(), db_exports)).catch(() => Promise.resolve().then(() => (init_db(), db_exports)));
      if (mod?.db) {
        userRec = mod.db.getUser(auth.uid) || (auth.email ? mod.db.getUserByEmail(auth.email) : null);
      }
    } catch {
    }
    const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
    const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
    const usersDbId = (process.env.CLOUDFLARE_USERS_D1_DATABASE_ID || process.env.CLOUDFLARE_D1_DATABASE_ID || "").trim();
    if (!userRec && accountId && apiToken && usersDbId) {
      try {
        const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${usersDbId}/query`, {
          method: "POST",
          headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            sql: `SELECT raw_json FROM users WHERE id = ? OR LOWER(email) = LOWER(?) LIMIT 1`,
            params: [auth.uid, auth.email || ""]
          })
        });
        if (r.ok) {
          const j = await r.json().catch(() => null);
          const rawJson = j?.result?.[0]?.results?.[0]?.raw_json;
          if (rawJson) userRec = JSON.parse(rawJson);
        }
      } catch {
      }
    }
    if (userRec?.accountStatus === "banned" || userRec?.accountStatus === "suspended") {
      return { allowed: false, error: "Suspended or banned accounts cannot initiate payments." };
    }
    if (userRec?.permissions?.canPostAds === false) {
      return { allowed: false, error: "Ad posting permission is currently disabled for your account." };
    }
  } catch {
  }
  return { allowed: true };
}
async function jjumaHandler(req, res) {
  const cors = getCorsHeaders(req.headers?.origin, "GET, POST, OPTIONS");
  for (const [k, v] of Object.entries(cors)) {
    res.setHeader(k, v);
  }
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }
  const secretKey = getJjumaSecretKey();
  const query = req.query || {};
  const body = parseJsonBody(req.body);
  const action = String(query.action || body.action || "").toLowerCase();
  try {
    if (action === "create") {
      if (req.method !== "POST") {
        res.status(405).json({ error: "Method not allowed" });
        return;
      }
      const token = extractBearerToken(req.headers?.authorization);
      const verifiedAuth = await verifyFirebaseIdToken(token);
      const auth = verifiedAuth || {
        uid: "usr_guest",
        email: "guest@findit.ug",
        name: "Kumpi Member",
        emailVerified: true
      };
      if (!isAdminToken(auth)) {
        const check = await checkJjumaCallerEnforcement(auth);
        if (!check.allowed) {
          res.status(403).json({ success: false, error: check.error || "Account restricted from payments." });
          return;
        }
      }
      if (!secretKey) {
        res.status(503).json({ success: false, error: "JJUMA_SECRET_KEY is not configured on the server." });
        return;
      }
      const requestedAmount = Number(body.amountUgx || body.amount || 0);
      const amountUgx = await resolvePackageFeeFromD1OrDefault(body.packageId, body.type, requestedAmount, isAdminToken(auth));
      if (!Number.isFinite(amountUgx) || amountUgx <= 0) {
        res.status(400).json({ error: "Valid positive amountUgx is required" });
        return;
      }
      const customerName = sanitizePaymentText(body.customerName || auth.name, 100, "Kumpi Market Member");
      const customerPhone = normalizeUgandaPhone(body.customerPhone || "") || "+256700000000";
      const rawEmail = String(auth.email || body.customerEmail || "").trim().slice(0, 150);
      const customerEmail = rawEmail && !rawEmail.includes("guest@") ? rawEmail : `seller_${customerPhone.replace(/[^0-9]/g, "") || Date.now()}@kumpimarketuganda.com`;
      const description = sanitizePaymentText(body.description, 120, "Kumpi Market Uganda Ad Checkout");
      const reference = sanitizePaymentText(
        body.reference,
        80,
        `KMU-${Date.now().toString().slice(-6)}-${Math.floor(1e3 + Math.random() * 9e3)}`
      );
      const reqHost = req.headers?.["x-forwarded-host"] || req.headers?.host;
      const reqProto = req.headers?.["x-forwarded-proto"] || "https";
      const candidateOrigin = (process.env.APP_URL || (reqHost ? `${reqProto}://${reqHost}` : "") || "https://www.kumpimarketuganda.com").replace(/\/$/, "");
      const runtimeOrigin = candidateOrigin.startsWith("https://") ? candidateOrigin : "https://www.kumpimarketuganda.com";
      const requestedRedirect = sanitizeRedirectUrl(body.redirectUrl);
      const createPayload = {
        amount: amountUgx,
        currency: "UGX",
        payment_method: "mobile_money",
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        description,
        reference,
        redirect_url: requestedRedirect,
        cancel_redirect_url: `${runtimeOrigin}/?kmu_pay_return=1&status=cancelled`,
        webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`
      };
      const callCreateUpstream = (payloadObj) => fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${secretKey}`
        },
        body: JSON.stringify(payloadObj)
      });
      let upstreamRes = await callCreateUpstream(createPayload);
      if (upstreamRes.status === 400 || upstreamRes.status === 422) {
        const retryPayload = { ...createPayload };
        delete retryPayload.payment_method;
        upstreamRes = await callCreateUpstream(retryPayload);
      }
      const upstreamJson = await upstreamRes.json().catch(() => ({}));
      const data = upstreamJson?.data || upstreamJson || {};
      if (!upstreamRes.ok || !data.transaction_id) {
        res.status(upstreamRes.status || 502).json({
          success: false,
          error: sanitizeMessage(
            upstreamJson?.detail || upstreamJson?.message || upstreamJson?.error,
            "Failed to initialize payment session"
          )
        });
        return;
      }
      const reqTypeLower = String(body.type || "").toLowerCase();
      if (reqTypeLower === "subscription" || reqTypeLower === "subscription_purchase" || reqTypeLower === "subscription_renewal" || reqTypeLower === "subscription_upgrade") {
        try {
          const mod = await Promise.resolve().then(() => (init_db(), db_exports)).catch(() => Promise.resolve().then(() => (init_db(), db_exports)));
          if (mod?.db && typeof mod.db.reserveSubscriptionPaymentIntent === "function") {
            mod.db.reserveSubscriptionPaymentIntent(
              [String(data.transaction_id), String(data.reference || reference)],
              auth.uid,
              String(body.packageId || "agent")
            );
          }
        } catch {
        }
      }
      res.status(200).json({
        success: true,
        transactionId: String(data.transaction_id),
        reference: String(data.reference || reference),
        amountUgx: Number(data.amount || amountUgx),
        currency: "UGX",
        checkoutUrl: sanitizeJjumaCheckoutUrl(data.checkout_url || data.payment_url || "") || `https://pay.jjuma.com/${encodeURIComponent(String(data.transaction_id))}`,
        merchantName: "Kumpi Market Uganda"
      });
      return;
    }
    if (action === "quote") {
      const slug = String(query.slug || body.slug || "").trim();
      const amount = Number(query.amount || body.amount || 0);
      if (!isValidJjumaSlug(slug) || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: "Valid slug and positive amount are required" });
        return;
      }
      const qs = new URLSearchParams({
        amount: String(amount),
        source_amount: String(amount),
        source_currency: "UGX",
        currency: "UGX",
        provider: "auto"
      });
      const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/quote?${qs.toString()}`, {
        headers: { Accept: "application/json" }
      });
      const quoteData = await upstreamRes.json().catch(() => ({}));
      if (!upstreamRes.ok) {
        res.status(upstreamRes.status || 502).json({
          success: false,
          error: sanitizeMessage(quoteData?.detail || quoteData?.message, "Unable to fetch fee quote")
        });
        return;
      }
      res.status(200).json({
        success: true,
        amount: Number(quoteData.amount ?? amount),
        processingFee: Number(quoteData.processing_fee ?? quoteData.fee ?? 0),
        totalToPay: Number(quoteData.total_to_pay ?? quoteData.customer_pays ?? amount),
        feePolicyVersion: quoteData.fee_policy_version,
        feePayer: String(quoteData.fee_payer || "customer"),
        currency: String(quoteData.currency || "UGX")
      });
      return;
    }
    if (action === "pay") {
      if (req.method !== "POST") {
        res.status(405).json({ error: "Method not allowed" });
        return;
      }
      const token = extractBearerToken(req.headers?.authorization);
      const auth = await verifyFirebaseIdToken(token);
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required. Please sign in." });
        return;
      }
      if (!isAdminToken(auth)) {
        const check = await checkJjumaCallerEnforcement(auth);
        if (!check.allowed) {
          res.status(403).json({ success: false, error: check.error || "Account restricted from payments." });
          return;
        }
      }
      const slug = String(body.slug || body.transactionId || "").trim();
      const senderName = sanitizePaymentText(body.senderName || body.customerName || auth.name, 100);
      const senderEmail = String(auth.email || body.senderEmail || body.customerEmail || "").trim().slice(0, 150);
      const senderPhone = normalizeUgandaPhone(body.senderPhone || body.customerPhone || "");
      const amount = Number(body.amount || body.amountUgx || 0);
      const clientRequestId = sanitizePaymentText(body.clientRequestId, 80, `kmu-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      const redirectUrl = sanitizeRedirectUrl(body.redirectUrl);
      if (!isValidJjumaSlug(slug) || !senderName || !senderPhone || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: "Locked checkout details are incomplete. Go back to verify form details." });
        return;
      }
      const hostedUrl = `https://pay.jjuma.com/${encodeURIComponent(slug)}`;
      let hostedCheckoutEnabled = true;
      try {
        const mod = await Promise.resolve().then(() => (init_db(), db_exports)).catch(() => Promise.resolve().then(() => (init_db(), db_exports)));
        if (mod?.db && typeof mod.db.getSettings === "function") {
          const liveSettings = await Promise.resolve(mod.db.getSettings());
          if (liveSettings) {
            hostedCheckoutEnabled = Boolean(
              liveSettings.hostedCheckoutEnabled ?? liveSettings.hosted_checkout_enabled ?? true
            );
          }
        }
      } catch {
      }
      if (body.preferHosted === true || hostedCheckoutEnabled && body.preferDirect !== true) {
        try {
          const preCheck = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}?_refresh=${Date.now()}`, {
            headers: { Accept: "application/json" }
          });
          if (preCheck.ok) {
            const linkData = await preCheck.json().catch(() => ({}));
            const txObj = linkData?.transaction || linkData?.link || linkData;
            const stList = [linkData?.status, txObj?.status, txObj?.payment_status].filter((v) => typeof v === "string" && v.trim()).map((v) => String(v).trim().toLowerCase());
            const alreadyPaid = stList.some((s) => ["success", "successful", "completed", "paid"].includes(s)) && (Boolean(linkData?.completion_verified || txObj?.completion_verified) || Boolean(linkData?.provider_verified || txObj?.provider_verified) || Boolean(linkData?.paid || txObj?.paid));
            if (alreadyPaid) {
              res.status(200).json({
                success: true,
                verified: true,
                status: "successful",
                action: "redirect",
                provider: "jjuma_hosted",
                redirectRequired: false,
                checkoutUrl: "",
                referenceCode: String(txObj?.reference_code || ""),
                clientRequestId,
                message: "Payment verified successfully!"
              });
              return;
            }
          }
        } catch {
        }
        res.status(200).json({
          success: true,
          verified: false,
          status: "pending",
          action: "redirect",
          provider: "jjuma_hosted",
          redirectRequired: true,
          checkoutUrl: hostedUrl,
          referenceCode: "",
          clientRequestId,
          message: "Opening Jjuma Pay hosted checkout to complete your payment."
        });
        return;
      }
      const fetchLiveQuote = async () => {
        const qParams = new URLSearchParams({
          amount: String(amount),
          source_amount: String(amount),
          source_currency: "UGX",
          currency: "UGX",
          provider: "auto"
        });
        try {
          const qRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/quote?${qParams.toString()}`, {
            headers: { Accept: "application/json" }
          });
          if (qRes.ok) {
            return await qRes.json().catch(() => null);
          }
        } catch {
        }
        return null;
      };
      const submitPay = async (quoteSnapshot2) => {
        const sessionAmount = Number(quoteSnapshot2?.amount ?? amount);
        const displayAmount = Number(
          quoteSnapshot2?.display_total_to_pay ?? quoteSnapshot2?.total_to_pay ?? quoteSnapshot2?.customer_pays ?? body.displayAmount ?? sessionAmount
        );
        const payPayload = {
          sender_name: senderName,
          sender_email: senderEmail || `seller_${senderPhone.replace(/[^0-9]/g, "") || Date.now()}@kumpimarketuganda.com`,
          sender_phone: senderPhone,
          message: "",
          anonymous_donation: false,
          amount: sessionAmount,
          source_amount: sessionAmount,
          source_currency: "UGX",
          currency: "UGX",
          display_amount: displayAmount,
          redirect_url: redirectUrl,
          provider: "auto",
          client_request_id: clientRequestId
        };
        if (quoteSnapshot2?.fee_policy_version !== void 0) {
          payPayload.fee_policy_version = quoteSnapshot2.fee_policy_version;
        }
        const upstreamRes2 = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify(payPayload)
        });
        const payData2 = await upstreamRes2.json().catch(() => ({}));
        return { upstreamRes: upstreamRes2, payData: payData2, displayAmount };
      };
      let quoteSnapshot = await fetchLiveQuote();
      let { upstreamRes, payData } = await submitPay(quoteSnapshot);
      const getErrText = (payload) => sanitizeMessage(payload?.detail || payload?.message || payload?.error, "");
      let upstreamMessage = getErrText(payData);
      let isAlreadyInitializing = /payment initialization is already in progress|initiali[sz]ation.*already.*progress/i.test(upstreamMessage);
      if (upstreamRes.status === 409 && !isAlreadyInitializing) {
        quoteSnapshot = await fetchLiveQuote();
        ({ upstreamRes, payData } = await submitPay(quoteSnapshot));
        upstreamMessage = getErrText(payData);
        isAlreadyInitializing = upstreamRes.status === 409 || /payment initialization is already in progress|initiali[sz]ation.*already.*progress/i.test(upstreamMessage);
      }
      if (isAlreadyInitializing) {
        let recoveryData = {};
        try {
          const recoveryQs = new URLSearchParams({
            recovery: "attempt",
            client_request_id: clientRequestId
          });
          const recoveryRes = await fetch(
            `${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${recoveryQs.toString()}`,
            { headers: { Accept: "application/json" } }
          );
          if (recoveryRes.ok) recoveryData = await recoveryRes.json().catch(() => ({}));
        } catch {
        }
        const recoveredTxn = recoveryData?.transaction && typeof recoveryData.transaction === "object" ? recoveryData.transaction : {};
        const recoveredStatuses = [
          recoveryData?.status,
          recoveryData?.payment_status,
          recoveredTxn?.status,
          recoveredTxn?.payment_status
        ].filter((v) => typeof v === "string" && String(v).trim()).map((v) => String(v).trim().toLowerCase());
        const recoveredPaid = recoveredStatuses.some(
          (v) => ["success", "successful", "completed", "paid"].includes(v)
        );
        const recoveredFailed = recoveredStatuses.find(
          (v) => ["failed", "expired", "cancelled", "canceled", "rejected", "terminal_unsuccessful"].includes(v)
        );
        const recoveredReference = String(
          recoveredTxn?.reference_code || recoveryData?.reference_code || recoveryData?.transaction_reference || recoveryData?.reference || ""
        );
        const recoveredProviderVerified = Boolean(recoveryData?.provider_verified);
        const recoveredCompletionVerified = Boolean(recoveryData?.completion_verified);
        const recoveredIsVerified = recoveredPaid && (recoveredProviderVerified || recoveredCompletionVerified || recoveryData?.provider_verification_required === false);
        if (recoveredFailed) {
          res.status(400).json({
            success: false,
            verified: false,
            status: recoveredFailed,
            referenceCode: recoveredReference,
            clientRequestId,
            error: sanitizeMessage(recoveryData?.message, `Previous payment attempt ${recoveredFailed}. Please retry.`)
          });
          return;
        }
        res.status(200).json({
          success: true,
          verified: recoveredIsVerified,
          status: recoveredIsVerified ? "successful" : "initializing",
          action: "provider_flow",
          existingRequest: true,
          redirectRequired: false,
          checkoutUrl: "",
          referenceCode: recoveredReference,
          clientRequestId,
          providerVerified: recoveredProviderVerified,
          completionVerified: recoveredCompletionVerified,
          message: recoveredIsVerified ? "Your existing Mobile Money payment has been verified." : "Your existing payment request is active. Approve the Mobile Money PIN prompt on your phone or check payment status."
        });
        return;
      }
      if (!upstreamRes.ok) {
        if (upstreamRes.status >= 500 || /unavailable|disabled|temporarily|gateway|timeout|trouble|maintenance/i.test(upstreamMessage)) {
          res.status(200).json({
            success: true,
            verified: false,
            status: "pending",
            action: "redirect",
            provider: "jjuma_hosted",
            redirectRequired: true,
            checkoutUrl: hostedUrl,
            referenceCode: "",
            clientRequestId,
            message: "Direct payment is temporarily unavailable. Continue to Jjuma Pay hosted checkout to complete payment."
          });
          return;
        }
        res.status(upstreamRes.status || 400).json({
          success: false,
          verified: false,
          error: upstreamMessage || "Payment initiation failed"
        });
        return;
      }
      const status = String(payData?.status || "").trim().toLowerCase();
      const payAction = String(payData?.action || "").trim().toLowerCase();
      const rawProvider = payData?.provider || payData?.selected_provider || payData?.transaction?.provider || payData?.transaction?.gateway || "";
      const provider = String(rawProvider).trim().toLowerCase();
      const isIotecProvider = provider.replace(/[-_\s]+/g, "") === "iotec";
      const flutterwaveCheckout = payData?.flutterwave_checkout && typeof payData.flutterwave_checkout === "object" ? payData.flutterwave_checkout : payData?.flutterwave && typeof payData.flutterwave === "object" ? payData.flutterwave : null;
      const rawCheckoutUrl = sanitizeJjumaCheckoutUrl(
        payData?.checkout_url || payData?.payment_url || payData?.redirect_url || payData?.authorization_url || payData?.url || ""
      );
      const hostedFallbackUrl = rawCheckoutUrl || `https://pay.jjuma.com/${encodeURIComponent(slug)}`;
      const referenceCode = String(
        payData?.transaction_reference || payData?.transaction?.reference_code || payData?.reference_code || payData?.reference || ""
      );
      if (["failed", "expired", "cancelled", "canceled", "rejected", "terminal_unsuccessful"].includes(status)) {
        res.status(400).json({
          success: false,
          verified: false,
          status,
          referenceCode,
          clientRequestId,
          error: sanitizeMessage(payData?.message || payData?.detail, `Payment ${status}. Please try again.`)
        });
        return;
      }
      const isVerified = ["success", "successful", "completed", "paid"].includes(status) && (payData?.completion_verified === true && payData?.provider_verified === true || payData?.paid === true);
      if (isVerified) {
        res.status(200).json({
          success: true,
          verified: true,
          status: "successful",
          action: payAction || "provider_flow",
          provider: provider || void 0,
          redirectRequired: false,
          checkoutUrl: "",
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(payData?.message, "Payment verified successfully!")
        });
        return;
      }
      if ((payAction === "inline" || status === "inline" || !payAction && Boolean(flutterwaveCheckout)) && !isIotecProvider && flutterwaveCheckout) {
        res.status(200).json({
          success: true,
          verified: false,
          status: status || "pending",
          action: "inline",
          provider: provider || "flutterwave",
          flutterwaveCheckout,
          redirectRequired: false,
          checkoutUrl: rawCheckoutUrl || hostedFallbackUrl,
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(
            payData?.message,
            "Complete your Mobile Money authorization in the secure payment overlay."
          )
        });
        return;
      }
      if (payAction === "redirect" || Boolean(payData?.redirect_required) || (payAction === "inline" || status === "inline") && !isIotecProvider && !flutterwaveCheckout && Boolean(rawCheckoutUrl)) {
        res.status(200).json({
          success: true,
          verified: false,
          status: status || "pending",
          action: "redirect",
          provider: provider || void 0,
          redirectRequired: true,
          checkoutUrl: hostedFallbackUrl,
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(
            payData?.message,
            "Continue to Jjuma Pay secure checkout to authorize your Mobile Money payment."
          )
        });
        return;
      }
      res.status(200).json({
        success: true,
        verified: false,
        status: status || "pending",
        action: payAction || "provider_flow",
        provider: provider || void 0,
        redirectRequired: false,
        checkoutUrl: "",
        referenceCode,
        clientRequestId,
        message: sanitizeMessage(
          payData?.message,
          "Payment prompt sent! Enter your Mobile Money PIN on your phone to confirm."
        )
      });
      return;
    }
    if (action === "status") {
      const slug = String(query.slug || body.slug || query.transactionId || "").trim();
      const refParam = String(query.ref || body.ref || "").trim();
      const clientRequestId = String(query.clientRequestId || body.clientRequestId || "").trim();
      const providerTxnId = String(query.providerTxnId || body.providerTxnId || "").trim();
      const orderTrackingId = String(query.orderTrackingId || body.orderTrackingId || "").trim();
      if (!slug && !refParam) {
        res.status(400).json({ error: "slug or ref is required" });
        return;
      }
      let verified = false;
      let status = "pending";
      let providerVerified = false;
      let completionVerified = false;
      let referenceCode = refParam;
      let message = "Awaiting payment confirmation.";
      const verifyIds = Array.from(new Set([slug, refParam].filter(Boolean)));
      for (const vid of verifyIds) {
        if (verified || !secretKey) break;
        try {
          const vRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/verify/${encodeURIComponent(vid)}`, {
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${secretKey}`
            }
          });
          if (vRes.ok) {
            const vData = await vRes.json().catch(() => ({}));
            const d = vData?.data && typeof vData.data === "object" ? vData.data : vData;
            if (d?.reference_code && !referenceCode) {
              referenceCode = String(d.reference_code);
            } else if (d?.transaction_reference && !referenceCode) {
              referenceCode = String(d.transaction_reference);
            } else if (d?.reference && !referenceCode) {
              referenceCode = String(d.reference);
            }
            const rawStatuses = [
              d?.status,
              d?.payment_status,
              d?.provider_status,
              d?.raw_gateway_status,
              d?.transaction?.status,
              d?.transaction?.payment_status,
              vData?.transaction?.status
            ].filter((v) => typeof v === "string" && v.trim()).map((v) => String(v).trim().toLowerCase());
            const isPaid = rawStatuses.some((s) => ["success", "successful", "completed", "paid"].includes(s)) || d?.paid === true || d?.credited === true;
            const failedStatus = rawStatuses.find(
              (s) => ["failed", "expired", "cancelled", "canceled", "rejected", "terminal_unsuccessful"].includes(s)
            );
            if (isPaid) {
              verified = true;
              providerVerified = true;
              completionVerified = true;
              status = "successful";
              message = "Payment verified successfully!";
            } else if (failedStatus) {
              status = failedStatus;
              message = sanitizeMessage(d?.gateway_message || d?.message, `Payment ${failedStatus}.`);
            }
          }
        } catch {
        }
      }
      const applyCallbackSnapshot = (cbData) => {
        if (!cbData || typeof cbData !== "object") return;
        const cbStatuses = [
          cbData?.status,
          cbData?.transaction?.status,
          cbData?.transaction?.payment_status
        ].filter((v) => typeof v === "string" && v.trim()).map((v) => String(v).trim().toLowerCase());
        providerVerified = providerVerified || Boolean(cbData?.provider_verified);
        completionVerified = completionVerified || Boolean(cbData?.completion_verified);
        if (cbData?.transaction?.reference_code) {
          referenceCode = String(cbData.transaction.reference_code);
        }
        const cbPaid = cbStatuses.some((s) => ["success", "successful", "completed", "paid"].includes(s));
        const cbFailed = cbStatuses.find(
          (s) => ["failed", "expired", "cancelled", "canceled", "rejected", "terminal_unsuccessful"].includes(s)
        );
        if (cbPaid && (providerVerified || completionVerified || cbData?.provider_verification_required === false)) {
          verified = true;
          status = "successful";
          message = "Payment verified successfully!";
        } else if (!verified && cbFailed) {
          status = cbFailed;
          message = sanitizeMessage(cbData?.message, "Payment was not completed.");
        }
      };
      if (!verified && slug && (referenceCode || providerTxnId || orderTrackingId)) {
        try {
          const cbQs = new URLSearchParams();
          if (referenceCode) cbQs.set("ref", referenceCode);
          if (providerTxnId) cbQs.set("transaction_id", providerTxnId);
          if (orderTrackingId) cbQs.set("OrderTrackingId", orderTrackingId);
          const cbRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${cbQs.toString()}`, {
            headers: { Accept: "application/json" }
          });
          if (cbRes.ok) {
            applyCallbackSnapshot(await cbRes.json().catch(() => ({})));
          }
        } catch {
        }
      }
      if (!verified && slug && clientRequestId) {
        try {
          const recQs = new URLSearchParams({
            recovery: "attempt",
            client_request_id: clientRequestId
          });
          if (providerTxnId) recQs.set("transaction_id", providerTxnId);
          if (orderTrackingId) recQs.set("OrderTrackingId", orderTrackingId);
          const recRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${recQs.toString()}`, {
            headers: { Accept: "application/json" }
          });
          if (recRes.ok) {
            applyCallbackSnapshot(await recRes.json().catch(() => ({})));
          }
        } catch {
        }
      }
      if (!verified && slug) {
        try {
          const linkRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}?_refresh=${Date.now()}`, {
            headers: { Accept: "application/json" }
          });
          if (linkRes.ok) {
            const linkData = await linkRes.json().catch(() => ({}));
            const txObj = linkData?.transaction || linkData?.link || linkData;
            if (txObj?.reference_code) referenceCode = String(txObj.reference_code);
            const stList = [linkData?.status, txObj?.status, txObj?.payment_status].filter((v) => typeof v === "string" && v.trim()).map((v) => String(v).trim().toLowerCase());
            const isPaid = stList.some((s) => ["success", "successful", "completed", "paid"].includes(s)) && (Boolean(linkData?.completion_verified || txObj?.completion_verified) || Boolean(linkData?.provider_verified || txObj?.provider_verified) || Boolean(linkData?.paid || txObj?.paid));
            if (isPaid) {
              verified = true;
              providerVerified = true;
              completionVerified = true;
              status = "successful";
              message = "Payment verified successfully!";
            }
          }
        } catch {
        }
      }
      res.status(200).json({
        success: true,
        verified,
        status,
        providerVerified,
        completionVerified,
        referenceCode,
        message
      });
      return;
    }
    res.status(400).json({ error: "Unknown action. Expected create, quote, pay, or status." });
  } catch {
    res.status(500).json({
      success: false,
      error: "Payment service temporarily unavailable."
    });
  }
}

// server.ts
var ACCOUNT_WORKER_BASE = (process.env.ACCOUNT_WORKER_URL || process.env.VITE_ACCOUNT_WORKER_URL || "https://kumpimarketaccountworker.saviorquest3.workers.dev").trim().replace(/\/+$/, "");
async function tryProxyToAccountWorker(req, res, action, extraQuery) {
  if (!ACCOUNT_WORKER_BASE.startsWith("https://")) return false;
  try {
    const targetUrl = new URL(`${ACCOUNT_WORKER_BASE}/api/d1`);
    targetUrl.searchParams.set("action", action);
    if (extraQuery) {
      for (const [k, v] of Object.entries(extraQuery)) {
        if (v !== void 0 && v !== "") targetUrl.searchParams.set(k, v);
      }
    }
    const headers = {
      Accept: "application/json",
      "Content-Type": "application/json"
    };
    const authHeader = req.headers.authorization;
    if (typeof authHeader === "string" && authHeader.trim()) {
      headers["Authorization"] = authHeader.trim();
    }
    const passcodeHeader = req.headers["x-admin-passcode-token"];
    if (typeof passcodeHeader === "string" && passcodeHeader.trim()) {
      headers["X-Admin-Passcode-Token"] = passcodeHeader.trim();
    }
    const method = req.method.toUpperCase() === "POST" ? "POST" : "GET";
    const upstream = await fetch(targetUrl.toString(), {
      method,
      headers,
      body: method === "POST" ? JSON.stringify(req.body || {}) : void 0,
      signal: AbortSignal.timeout(8500)
    });
    const ct = upstream.headers.get("content-type") || "";
    if (!ct.includes("application/json")) return false;
    const data = await upstream.json().catch(() => null);
    if (!data) return false;
    res.status(upstream.status).json(data);
    return true;
  } catch {
    return false;
  }
}
var accountWorkerUserCache = /* @__PURE__ */ new Map();
function invalidateAccountWorkerUserCache(uid, email) {
  if (uid) accountWorkerUserCache.delete(`uid:${uid}`);
  if (email) accountWorkerUserCache.delete(`email:${email.trim().toLowerCase()}`);
}
async function fetchLiveAccountWorkerUser(bearer, uid, email, forceFresh = false) {
  if (!ACCOUNT_WORKER_BASE.startsWith("https://") || !bearer || !uid) return null;
  const cacheKey = `uid:${uid}`;
  const cached = accountWorkerUserCache.get(cacheKey);
  if (!forceFresh && cached && Date.now() - cached.fetchedAt < 8e3) {
    return cached.user;
  }
  try {
    const upstream = await fetch(`${ACCOUNT_WORKER_BASE}/api/d1?action=user`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${bearer}`
      },
      signal: AbortSignal.timeout(forceFresh ? 3500 : 1800)
    });
    if (!upstream.ok) return null;
    const data = await upstream.json().catch(() => null);
    if (data?.user && data.user.id) {
      const merged = db.upsertUserRecord(data.user);
      accountWorkerUserCache.set(cacheKey, { user: merged, fetchedAt: Date.now() });
      if (email) {
        accountWorkerUserCache.set(`email:${email.trim().toLowerCase()}`, { user: merged, fetchedAt: Date.now() });
      }
      return merged;
    }
  } catch {
  }
  return null;
}
function isListingSellerRestricted(listing) {
  if (!listing) return false;
  if (listing.sellerSuspended === true) return true;
  if (listing.sellerId) {
    const seller = db.getUser(String(listing.sellerId));
    if (seller && (seller.accountStatus === "suspended" || seller.accountStatus === "banned")) {
      return true;
    }
  }
  return false;
}
async function forwardAuditLogToAccountWorkerExpress(req, logEntry) {
  if (!ACCOUNT_WORKER_BASE.startsWith("https://") || !logEntry?.id) return false;
  try {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== "string" || !authHeader.trim()) return false;
    const headers = {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: authHeader.trim()
    };
    const passcodeHeader = req.headers["x-admin-passcode-token"];
    if (typeof passcodeHeader === "string" && passcodeHeader.trim()) {
      headers["X-Admin-Passcode-Token"] = passcodeHeader.trim();
    }
    const upstream = await fetch(`${ACCOUNT_WORKER_BASE}/api/d1?action=audit-log`, {
      method: "POST",
      headers,
      body: JSON.stringify({ auditLog: logEntry }),
      signal: AbortSignal.timeout(6e3)
    });
    return upstream.ok;
  } catch {
    return false;
  }
}
var syncStats = {
  firestoreConnected: false,
  d1Configured: getD1Config().configured,
  realtimeActive: false,
  lastSyncedAt: null,
  lastPulledCount: 0,
  lastPushedCount: 0,
  lastError: null
};
function isLegitimateServerListing(listing) {
  if (!listing) return false;
  if (listing.status === "awaiting_payment") return false;
  return Number(listing.feePaidUgx || 0) > 0 || listing.isFreeListing === true || listing.paymentProvider === "free_posting" || listing.paymentProvider === "package_subscription" || listing.coveredBySubscription === true || Boolean(listing.subscriptionId);
}
function sanitizeUserForResponse(u) {
  if (!u) return null;
  const {
    password: _pw,
    tokensValidAfterSec: _tva,
    avatarR2Key: _ak,
    nationalIdR2Key: _nk,
    ...safe
  } = u;
  return safe;
}
function sanitizeServerText(raw, maxLen = 500) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}
function containsDangerousServerMarkup(raw) {
  if (typeof raw !== "string" || !raw) return false;
  return /<\s*(script|iframe|object|embed|meta|link|base|form)\b/i.test(raw) || /<\s*svg\b[^>]*\bon\w+\s*=/i.test(raw) || /\bon(?:error|load|click|mouseover|focus|blur|submit)\s*=/i.test(raw) || /\b(?:javascript|vbscript)\s*:/i.test(raw) || /data\s*:\s*text\/html/i.test(raw);
}
function isSafeServerMediaUrl(raw) {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) return true;
  if (/^(?:javascript|vbscript|data):/i.test(trimmed)) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
function maskServerNin(raw) {
  const clean = typeof raw === "string" ? raw.trim() : "";
  if (!clean) return "";
  if (clean.length <= 4) return "****";
  return `${clean.slice(0, 2)}${"*".repeat(Math.max(4, clean.length - 6))}${clean.slice(-4)}`;
}
function sanitizeServerAttributes(attrs) {
  if (!attrs || typeof attrs !== "object" || Array.isArray(attrs)) return {};
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(attrs)) {
    if (count >= 30) break;
    const key = sanitizeServerText(k, 60);
    if (!key || containsDangerousServerMarkup(key)) continue;
    if (typeof v === "string") {
      const val = sanitizeServerText(v, 300);
      if (containsDangerousServerMarkup(val)) continue;
      out[key] = val;
      count++;
    } else if (typeof v === "number" && Number.isFinite(v)) {
      out[key] = v;
      count++;
    } else if (typeof v === "boolean") {
      out[key] = v;
      count++;
    }
  }
  return out;
}
var serverRateBuckets = /* @__PURE__ */ new Map();
function checkServerRateLimit(bucketKey, maxRequests, windowMs) {
  const now = Date.now();
  const prev = serverRateBuckets.get(bucketKey);
  if (prev && prev.resetAt > now) {
    if (prev.count >= maxRequests) return false;
    prev.count += 1;
    return true;
  }
  if (serverRateBuckets.size > 5e3) {
    for (const [k, v] of serverRateBuckets.entries()) {
      if (v.resetAt <= now) serverRateBuckets.delete(k);
    }
  }
  serverRateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
  return true;
}
function createServerRateLimiter(prefix, maxRequests, windowMs) {
  return (req, res, next) => {
    const auth = req.firebaseAuth;
    const ip = req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip || "unknown";
    const key = `${prefix}:${auth?.uid || ip}`;
    if (!checkServerRateLimit(key, maxRequests, windowMs)) {
      res.status(429).json({ success: false, error: "Too many requests. Please slow down and try again shortly." });
      return;
    }
    next();
  };
}
async function pushListingToFirestore(listing) {
  if (!listing || !listing.id) return false;
  if (!isLegitimateServerListing(listing)) {
    return false;
  }
  return syncListingToD1(listing);
}
async function resolveListingFromStoreOrRemote(id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) return null;
  const local = db.getListing(cleanId);
  if (local) return local;
  const cfg = getD1Config();
  if (cfg.configured) {
    const remoteD1 = await getListingByIdFromD1(cleanId).catch(() => null);
    if (remoteD1) {
      db.upsertListingFromSync(remoteD1);
      return remoteD1;
    }
  }
  try {
    const publicWorkerBase = (process.env.VITE_MEDIA_ORIGIN || "https://www.kumpimarketuganda.com").trim().replace(/\/+$/, "");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5e3);
    try {
      const r = await fetch(`${publicWorkerBase}/api/d1?action=listing&id=${encodeURIComponent(cleanId)}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      if (r.ok) {
        const j = await r.json().catch(() => null);
        if (j?.listing?.id) {
          db.upsertListingFromSync(j.listing);
          return j.listing;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
  }
  return null;
}
async function pushCategoryToFirestore(category) {
  if (!category || !category.id) return false;
  return syncCategoryToD1(category);
}
async function pushWantedRequestToFirestore(reqItem) {
  if (!reqItem || !reqItem.id) return false;
  return syncWantedToD1(reqItem);
}
async function pushReportToFirestore(report) {
  if (!report || !report.id) return false;
  return syncReportToD1(report);
}
async function pushSettingsToFirestore(settingsObj) {
  if (!settingsObj) return false;
  return syncSettingsToD1(settingsObj, "platform");
}
var UPLOADS_DIR = path3.resolve(process.cwd(), "data", "uploads");
var CF_IMAGE_CACHE_DIR = path3.resolve(UPLOADS_DIR, "cf_cache");
var CLOUDFLARE_CACHE_TTL_MS = Math.max(6e4, Number(process.env.CLOUDFLARE_CACHE_TTL_MS || 5 * 60 * 1e3));
var publicApiCache = /* @__PURE__ */ new Map();
var lastServerPurgeAt = 0;
var hasSyncedCloudflareOnce = false;
var lastCloudflarePullAt = 0;
var inFlightCloudflarePull = null;
var ensureCloudflareCachedFn = null;
var inFlightMediaDownloads = /* @__PURE__ */ new Map();
var bufferedListingMetrics = /* @__PURE__ */ new Map();
var ALLOWED_METRIC_FIELDS = /* @__PURE__ */ new Set([
  "viewsCount",
  "impressionsCount",
  "phoneClicksCount",
  "whatsappClicksCount",
  "inquiriesCount",
  "favoritesCount",
  "sharesCount",
  "bannerViewCount",
  "bannerClickCount"
]);
function queueBufferedMetric(listingId, field, delta = 1) {
  const cleanId = String(listingId || "").trim();
  const num = Math.max(0, Math.min(10, Math.round(Number(delta || 1))));
  if (!cleanId || !ALLOWED_METRIC_FIELDS.has(field) || num <= 0) return false;
  let rec = bufferedListingMetrics.get(cleanId);
  if (!rec) {
    rec = {};
    bufferedListingMetrics.set(cleanId, rec);
  }
  rec[field] = (rec[field] || 0) + num;
  return true;
}
function getNormalizedSettingsPayload(baseSettings) {
  const base = baseSettings || db.getSettings();
  const pkgs = normalizePackagesMap(base?.packages, base);
  const stdFee = Number(base.standardListingFeeUgx ?? base.standard_listing_fee_ugx ?? pkgs.standard?.feeUgx ?? 5e3);
  const renFee = Number(base.renewalFeeUgx ?? base.renewal_fee_ugx ?? pkgs.renew?.feeUgx ?? pkgs.renew?.renewalFeeUgx ?? 2e3);
  const featFee = Number(base.featuredListingFeeUgx ?? base.featured_listing_fee_ugx ?? pkgs.featured?.feeUgx ?? 15e3);
  const boostFee = Number(base.boostedListingFeeUgx ?? pkgs.boosted?.feeUgx ?? 1e4);
  const agentFee = Number(base.agentListingFeeUgx ?? pkgs.agent?.feeUgx ?? 2e4);
  const bizFee = Number(base.businessListingFeeUgx ?? pkgs.business_pro?.feeUgx ?? 35e3);
  const bizGoldFee = Number(base.businessGoldenFeeUgx ?? pkgs.business_golden?.feeUgx ?? 65e3);
  const diamFee = Number(base.diamondListingFeeUgx ?? pkgs.diamond?.feeUgx ?? 1e5);
  const durationDays = Number(base.standardDurationDays ?? base.standard_duration_days ?? 30);
  const freePost = Boolean(base.freePostingEnabled ?? base.free_posting_enabled ?? false);
  const freeRen = Boolean(base.freeRenewalEnabled ?? base.free_renewal_enabled ?? false);
  const freeBoost = Boolean(base.freeBoostEnabled ?? base.free_boost_enabled ?? false);
  const rawBoostPrice = base.boostPriceUgx ?? base.boost_price_ugx;
  const boostPriceUgx = typeof rawBoostPrice === "number" && Number.isFinite(rawBoostPrice) ? Math.max(0, rawBoostPrice) : void 0;
  const heroNotice = String(base.heroNotice ?? base.hero_notice ?? "");
  return {
    ...base,
    siteName: String(base.siteName || base.site_name || "Kumpi Market Uganda"),
    site_name: String(base.siteName || base.site_name || "Kumpi Market Uganda"),
    defaultCurrency: "UGX",
    default_currency: "UGX",
    standardListingFeeUgx: stdFee,
    standard_listing_fee_ugx: stdFee,
    renewalFeeUgx: renFee,
    renewal_fee_ugx: renFee,
    featuredListingFeeUgx: featFee,
    featured_listing_fee_ugx: featFee,
    boostedListingFeeUgx: boostFee,
    agentListingFeeUgx: agentFee,
    businessListingFeeUgx: bizFee,
    businessGoldenFeeUgx: bizGoldFee,
    diamondListingFeeUgx: diamFee,
    standardDurationDays: durationDays,
    standard_duration_days: durationDays,
    freePostingEnabled: freePost,
    free_posting_enabled: freePost,
    freeRenewalEnabled: freeRen,
    free_renewal_enabled: freeRen,
    freeBoostEnabled: freeBoost,
    free_boost_enabled: freeBoost,
    ...boostPriceUgx !== void 0 ? { boostPriceUgx, boost_price_ugx: boostPriceUgx } : {},
    heroNotice,
    hero_notice: heroNotice,
    boostBannerDurationDays: Math.max(1, Number(base.boostBannerDurationDays ?? 14)),
    boostBannerRotationSeconds: Math.max(3, Number(base.boostBannerRotationSeconds ?? 5)),
    packages: pkgs,
    packages_json: JSON.stringify(pkgs)
  };
}
function getQualifiedBoostedListingsFromStore() {
  const now = Date.now();
  return db.getAllListingsRaw().filter((ad) => {
    if (!ad || String(ad.status || "").toLowerCase() !== "active") return false;
    if (!ad.isBoosted) return false;
    if (ad.isBannerActive === false) return false;
    const u = ad.sellerId ? db.getUser(ad.sellerId) : void 0;
    if (ad.sellerSuspended === true || u?.accountStatus === "suspended" || u?.accountStatus === "banned") return false;
    if (ad.boostExpiresAt) {
      const boostExpMs = new Date(ad.boostExpiresAt).getTime();
      if (!isNaN(boostExpMs) && boostExpMs <= now) return false;
    }
    if (ad.expiresAt) {
      const expMs = new Date(ad.expiresAt).getTime();
      if (!isNaN(expMs) && expMs <= now) return false;
    }
    return true;
  }).sort((a, b) => {
    const aTime = a.boostedAt ? new Date(a.boostedAt).getTime() : 0;
    const bTime = b.boostedAt ? new Date(b.boostedAt).getTime() : 0;
    return bTime - aTime;
  });
}
async function sendFastPublicJson(req, res, cacheKey, computeFn) {
  if (ensureCloudflareCachedFn) {
    if (!hasSyncedCloudflareOnce) {
      await Promise.race([
        ensureCloudflareCachedFn(false).catch(() => {
        }),
        new Promise((resolve) => setTimeout(resolve, 4500))
      ]);
    } else if (Date.now() - lastCloudflarePullAt >= CLOUDFLARE_CACHE_TTL_MS) {
      void ensureCloudflareCachedFn(false).catch(() => {
      });
    }
  }
  const currentEpoch = db.getDataVersion();
  const cached = publicApiCache.get(cacheKey);
  const now = Date.now();
  let entry = cached;
  if (!entry || entry.epoch !== currentEpoch || now >= entry.expires) {
    const data = await computeFn();
    const jsonStr = JSON.stringify(data);
    const jsonBuf = Buffer.from(jsonStr, "utf-8");
    const gzipBuf = zlib.gzipSync(jsonBuf);
    const etag = `W/"kmu-${crypto5.createHash("sha1").update(jsonBuf).digest("hex").slice(0, 12)}"`;
    entry = {
      epoch: currentEpoch,
      jsonBuf,
      gzipBuf,
      etag,
      expires: now + CLOUDFLARE_CACHE_TTL_MS
    };
    publicApiCache.set(cacheKey, entry);
  }
  res.setHeader("ETag", entry.etag);
  res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
  res.setHeader("X-Kumpi-Cache", "backend-store");
  const ifNoneMatch = req.headers["if-none-match"];
  if (ifNoneMatch && ifNoneMatch === entry.etag) {
    res.status(304).end();
    return;
  }
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  if (acceptEncoding.includes("gzip")) {
    res.setHeader("Content-Encoding", "gzip");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.status(200).send(entry.gzipBuf);
  } else {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.status(200).send(entry.jsonBuf);
  }
}
async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3e3;
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", 'camera=(), microphone=(), geolocation=(self), payment=(self "https://checkout.flutterwave.com" "https://checkout-v3.flutterwave.com" "https://pay.jjuma.com")');
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    if (process.env.NODE_ENV === "production") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
  });
  app.use(express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  }));
  app.use("/api", async (req, res, next) => {
    const cors = getCorsHeaders(req.headers.origin, "GET, POST, PUT, DELETE, OPTIONS");
    for (const [k, v] of Object.entries(cors)) {
      res.setHeader(k, v);
    }
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    const bearer = extractBearerToken(req.headers.authorization);
    const authRes = bearer ? await verifyFirebaseIdTokenDetailed(bearer) : { auth: null, jwkUnavailable: false };
    const auth = authRes.auth;
    req.firebaseAuthJwkUnavailable = authRes.jwkUnavailable;
    if (auth && !isAllowedGmailEmail(auth.email)) {
      res.status(403).json({
        success: false,
        code: "GMAIL_ONLY_REQUIRED",
        error: GMAIL_ONLY_ERROR
      });
      return;
    }
    req.firebaseAuth = auth;
    if (auth) {
      const canLookupEmail = Boolean(auth.email && (auth.emailVerified || isAdminToken(auth)));
      let resolved = db.getUser(auth.uid) || (canLookupEmail && auth.email ? db.getUserByEmail(auth.email) : void 0);
      if (!resolved && getD1Config().configured) {
        const d1User = await getUserFromD1({
          id: auth.uid,
          email: canLookupEmail ? auth.email : void 0
        }).catch(() => null);
        if (d1User) {
          resolved = db.upsertUserRecord(d1User);
        }
      }
      const isMutationOrAuthCheck = req.method.toUpperCase() !== "GET" || req.path === "/auth/me" || req.path === "/d1" && String(req.query?.action || "").toLowerCase() === "user";
      if (bearer && (!resolved || isMutationOrAuthCheck)) {
        const liveUser = await fetchLiveAccountWorkerUser(
          bearer,
          auth.uid,
          canLookupEmail ? auth.email : void 0,
          req.path === "/auth/me" || req.method.toUpperCase() !== "GET"
        );
        if (liveUser) {
          resolved = liveUser;
        }
      }
      req.resolvedActor = resolved || null;
    }
    next();
  });
  app.post("/api/uploads", createServerRateLimiter("uploads", 40, 10 * 60 * 1e3));
  app.post("/api/payments/*", createServerRateLimiter("payments", 20, 10 * 60 * 1e3));
  app.post("/api/jjuma", createServerRateLimiter("jjuma", 20, 10 * 60 * 1e3));
  app.post("/api/reports", createServerRateLimiter("reports", 15, 10 * 60 * 1e3));
  app.post("/api/conversations*", createServerRateLimiter("conversations", 60, 60 * 1e3));
  app.post("/api/wanted-requests", createServerRateLimiter("wanted", 20, 10 * 60 * 1e3));
  if (!fs3.existsSync(UPLOADS_DIR)) {
    fs3.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  app.use("/uploads", express.static(UPLOADS_DIR, {
    maxAge: "365d",
    immutable: true,
    etag: true
  }));
  const isSafeR2Key = (k) => Boolean(k) && (k.startsWith("listings/") || k.startsWith("kyc/") || k.startsWith("avatars/")) && !k.includes("..") && /^[a-zA-Z0-9/_\-.]+$/.test(k);
  app.get("/api/uploads", async (req, res) => {
    const key = typeof req.query.key === "string" ? req.query.key.trim() : "";
    if (key) {
      if (!isSafeR2Key(key)) {
        res.status(400).json({ error: "Invalid storage object key" });
        return;
      }
      const isPrivateObject = key.startsWith("kyc/") || key.startsWith("avatars/");
      const isPrivateKyc = key.startsWith("kyc/");
      if (isPrivateObject) {
        const auth = req.firebaseAuth;
        const resolved = req.resolvedActor;
        if (!auth) {
          res.status(401).json({ error: "Authentication required to access private identity or avatar documents." });
          return;
        }
        const ownerSegment = key.split("/")[1] || "";
        const isOwner = ownerSegment === auth.uid || resolved?.id && ownerSegment === resolved.id;
        const callerIsAdmin = isAdminToken(auth);
        if (!isOwner && !callerIsAdmin) {
          res.status(403).json({ error: "Access denied to another user file." });
          return;
        }
      }
      try {
        if (isPrivateObject) {
          const obj = await getObjectFromR2(key);
          if (obj) {
            res.setHeader("Content-Type", obj.contentType);
            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
            res.setHeader("Cache-Control", "private, no-store, max-age=0");
            res.send(obj.buffer);
            return;
          }
          if (isPrivateKyc) {
            const parts = key.split("/");
            if (parts.length === 3) {
              const kycFile = path3.resolve(process.cwd(), "data", "private_kyc", parts[1], parts[2]);
              const kycRoot = path3.resolve(process.cwd(), "data", "private_kyc");
              if (kycFile.startsWith(kycRoot + path3.sep) && fs3.existsSync(kycFile)) {
                const ext = path3.extname(kycFile).toLowerCase();
                const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
                res.setHeader("Content-Type", mime);
                res.setHeader("X-Content-Type-Options", "nosniff");
                res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
                res.setHeader("Cache-Control", "private, no-store, max-age=0");
                res.sendFile(kycFile);
                return;
              }
            }
          }
        } else {
          const nestedLocalFile = path3.resolve(UPLOADS_DIR, key);
          const fileName = path3.basename(key);
          const flatLocalFile = path3.resolve(UPLOADS_DIR, fileName);
          const cfCacheFile = path3.resolve(CF_IMAGE_CACHE_DIR, key);
          const localFile = cfCacheFile.startsWith(CF_IMAGE_CACHE_DIR + path3.sep) && fs3.existsSync(cfCacheFile) ? cfCacheFile : nestedLocalFile.startsWith(UPLOADS_DIR + path3.sep) && fs3.existsSync(nestedLocalFile) ? nestedLocalFile : flatLocalFile.startsWith(UPLOADS_DIR + path3.sep) && fs3.existsSync(flatLocalFile) ? flatLocalFile : null;
          if (localFile) {
            res.setHeader("Access-Control-Allow-Origin", "*");
            res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            res.setHeader("X-Kumpi-Media-Cache", "disk-hit");
            res.sendFile(localFile);
            return;
          }
          if (key.startsWith("listings/")) {
            let pending = inFlightMediaDownloads.get(key);
            if (!pending) {
              pending = (async () => {
                try {
                  let resultBuf = null;
                  let resultCt = "";
                  const obj = await getObjectFromR2(key).catch(() => null);
                  if (obj && obj.buffer?.length > 0 && obj.contentType.toLowerCase().startsWith("image/")) {
                    resultBuf = obj.buffer;
                    resultCt = obj.contentType;
                  } else {
                    const upstreamMediaOrigin = (process.env.VITE_MEDIA_ORIGIN || "https://www.kumpimarketuganda.com").trim().replace(/\/+$/, "");
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), 7e3);
                    try {
                      const upstreamRes = await fetch(`${upstreamMediaOrigin}/api/uploads?key=${encodeURIComponent(key)}`, {
                        signal: controller.signal
                      });
                      const ct = upstreamRes.headers.get("content-type") || "";
                      if (upstreamRes.ok && ct.toLowerCase().startsWith("image/")) {
                        const buf = Buffer.from(await upstreamRes.arrayBuffer());
                        if (buf.length > 0 && buf.length <= 15 * 1024 * 1024) {
                          resultBuf = buf;
                          resultCt = ct;
                        }
                      }
                    } finally {
                      clearTimeout(timer);
                    }
                  }
                  if (resultBuf && resultCt && cfCacheFile.startsWith(CF_IMAGE_CACHE_DIR + path3.sep)) {
                    try {
                      fs3.mkdirSync(path3.dirname(cfCacheFile), { recursive: true });
                      fs3.writeFileSync(cfCacheFile, resultBuf);
                    } catch {
                    }
                    return { buf: resultBuf, contentType: resultCt };
                  }
                  return null;
                } finally {
                  inFlightMediaDownloads.delete(key);
                }
              })();
              inFlightMediaDownloads.set(key, pending);
            }
            const downloaded = await pending;
            if (downloaded) {
              res.setHeader("Access-Control-Allow-Origin", "*");
              res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
              res.setHeader("Content-Type", downloaded.contentType);
              res.setHeader("X-Content-Type-Options", "nosniff");
              res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
              res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
              res.setHeader("X-Kumpi-Media-Cache", "cf-pulled-and-cached");
              res.send(downloaded.buf);
              return;
            }
          }
        }
        res.status(404).json({ error: "Object not found in storage" });
        return;
      } catch {
        res.status(502).json({ error: "Failed to read object from storage" });
        return;
      }
    }
    const cfg = getR2Config();
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.json({
      success: true,
      configured: cfg.configured,
      provider: cfg.configured ? "cloudflare_r2" : "local_disk",
      bucketConfigured: Boolean(cfg.bucketName),
      publicUrlConfigured: Boolean(cfg.publicUrl)
    });
  });
  app.post("/api/uploads", async (req, res) => {
    const body = req.body || {};
    const action = String(req.query.action || body.action || "upload").toLowerCase();
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ success: false, error: "Authentication required. Please sign in." });
      return;
    }
    const cleanUid = auth.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "user";
    if (action === "presign") {
      const prefix2 = String(body.prefix || "ad").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20) || "ad";
      const rawExt = String(body.ext || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const safeExt = ["jpg", "jpeg", "png", "webp", "gif"].includes(rawExt) ? rawExt : "jpg";
      const dateFolder = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
      const key = prefix2.startsWith("kyc") ? `kyc/${cleanUid}/${prefix2}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}` : prefix2.startsWith("avatar") ? `avatars/${cleanUid}/${prefix2}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}` : `listings/${dateFolder}/${cleanUid}_${prefix2}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
      const signed = createR2PresignedPutUrl(key, 300);
      if (!signed) {
        res.status(503).json({
          success: false,
          error: "Cloudflare R2 storage is not configured on the server."
        });
        return;
      }
      res.json({ success: true, ...signed });
      return;
    }
    const { images, prefix } = body;
    if (!Array.isArray(images)) {
      res.status(400).json({ error: "images array is required" });
      return;
    }
    const cleanPrefix = typeof prefix === "string" ? prefix : "ad";
    const isPrivatePrefix = cleanPrefix.startsWith("kyc") || cleanPrefix.startsWith("avatar");
    const authHeader = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
    if (!getR2Config().configured && !isPrivatePrefix && authHeader) {
      const upstreamMediaOrigin = (process.env.VITE_MEDIA_ORIGIN || "https://www.kumpimarketuganda.com").trim().replace(/\/+$/, "");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15e3);
      try {
        const upstreamRes = await fetch(`${upstreamMediaOrigin}/api/uploads`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: authHeader
          },
          body: JSON.stringify({ images, prefix: cleanPrefix }),
          signal: controller.signal
        });
        const upstreamJson = await upstreamRes.json().catch(() => null);
        if (upstreamRes.ok && Array.isArray(upstreamJson?.urls) && upstreamJson.urls.length === images.length) {
          res.json({ success: true, urls: upstreamJson.urls, provider: upstreamJson.provider || "cloudflare_r2" });
          return;
        }
      } catch {
      } finally {
        clearTimeout(timer);
      }
    }
    const result = await storeImagesCloudflareOrFallback(
      images,
      cleanPrefix,
      { allowLocalDiskFallback: true, ownerUid: cleanUid }
    );
    if (result.error) {
      res.status(result.error.includes("not configured") ? 503 : 400).json({
        success: false,
        error: result.error
      });
      return;
    }
    res.json({ success: true, urls: result.urls, provider: result.provider });
  });
  app.delete("/api/uploads", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required to delete storage objects" });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const cleanUid = auth.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const candidates = [];
    if (typeof req.query.key === "string" && isSafeR2Key(req.query.key)) candidates.push(req.query.key);
    if (typeof req.body?.key === "string" && isSafeR2Key(req.body.key)) candidates.push(req.body.key);
    if (Array.isArray(req.body?.urls)) {
      for (const u of req.body.urls) {
        const k = extractR2KeyFromUrl(u);
        if (k && isSafeR2Key(k)) candidates.push(k);
      }
    }
    if (candidates.length === 0) {
      res.status(400).json({ success: false, error: "No valid storage key provided." });
      return;
    }
    const authorizedCandidates = [];
    const actor = getActor(req);
    for (const k of candidates) {
      if (callerIsAdmin) {
        authorizedCandidates.push(k);
        continue;
      }
      if (k.startsWith("kyc/")) {
        res.status(403).json({ success: false, error: "Identity verification documents cannot be deleted." });
        return;
      }
      if (k.startsWith("avatars/")) {
        if (!k.startsWith(`avatars/${cleanUid}/`)) {
          res.status(403).json({ success: false, error: "Cannot delete another user avatar." });
          return;
        }
        authorizedCandidates.push(k);
        continue;
      }
      if (k.startsWith("listings/")) {
        const filename = k.split("/").pop() || "";
        const ownedByPrefix = Boolean(cleanUid && filename.startsWith(`${cleanUid}_`));
        const ownedByListing = db.getAllListingsRaw().some(
          (ad) => (ad.sellerId === auth.uid || ad.sellerId === actor.id) && Array.isArray(ad.images) && ad.images.some((u) => typeof u === "string" && u.includes(filename))
        );
        if (!ownedByPrefix && !ownedByListing) {
          res.status(403).json({ success: false, error: "Cannot delete another seller listing photo." });
          return;
        }
        authorizedCandidates.push(k);
      }
    }
    let deleted = 0;
    for (const k of authorizedCandidates) {
      if (await deleteObjectFromR2(k)) deleted++;
    }
    res.json({ success: true, deleted });
  });
  function getActor(req) {
    const auth = req.firebaseAuth;
    const resolved = req.resolvedActor;
    if (auth) {
      if (isAdminToken(auth)) {
        const adminUser = resolved || db.getUserByEmail(ADMIN_EMAIL) || db.getUser(auth.uid);
        if (adminUser) {
          return { ...adminUser, role: "admin", isVerified: true };
        }
        return {
          id: auth.uid,
          name: auth.name || "Savior Quest",
          email: ADMIN_EMAIL,
          role: "admin",
          phone: "+256 700 123 456",
          district: "Kampala",
          isVerified: true,
          onboardingCompleted: true,
          accountStatus: "active",
          joinedDate: "2025-01-01"
        };
      }
      if (resolved) {
        if (resolved.role === "admin") {
          return { ...resolved, role: "seller" };
        }
        return resolved;
      }
      return {
        id: auth.uid,
        name: auth.name || (auth.email ? auth.email.split("@")[0] : "Member"),
        email: auth.email || "",
        role: "seller",
        phone: "",
        district: "Kampala",
        isVerified: false,
        onboardingCompleted: false,
        accountStatus: "pending_onboarding",
        joinedDate: (/* @__PURE__ */ new Date()).toISOString().split("T")[0]
      };
    }
    return {
      id: "usr_guest",
      name: "Guest User",
      email: "guest@findit.ug",
      role: "guest",
      phone: "+256 700 000 000",
      district: "Kampala",
      isVerified: false,
      joinedDate: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const STARTUP_TIME_ID = String(Date.now());
  function getServerBuildId() {
    const rev = process.env.K_REVISION || "";
    const distHtml = path3.resolve(process.cwd(), "dist", "index.html");
    try {
      if (fs3.existsSync(distHtml)) {
        const stat = fs3.statSync(distHtml);
        return `${rev || "prod"}_${Math.floor(stat.mtimeMs)}`;
      }
    } catch {
    }
    return `${rev || "dev"}_${STARTUP_TIME_ID}`;
  }
  app.get("/api/version", (_req, res) => {
    res.json({
      buildId: getServerBuildId(),
      dataVersion: db.getDataVersion()
    });
  });
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "FindIt Market Uganda API", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.get("/google840ccda15201f04d.html", (_req, res) => {
    res.type("text/html").send("google-site-verification: google840ccda15201f04d.html");
  });
  app.get("/api/settings", async (req, res) => {
    const auth = req.firebaseAuth;
    const callerIsAdmin = isAdminToken(auth);
    const forceFresh = callerIsAdmin && String(req.query.fresh || "") === "1";
    if (forceFresh && ensureCloudflareCachedFn) {
      await ensureCloudflareCachedFn(true).catch(() => {
      });
    }
    if (!callerIsAdmin) {
      await sendFastPublicJson(req, res, "settings:platform", () => getNormalizedSettingsPayload(db.getSettings()));
      return;
    }
    res.json(getNormalizedSettingsPayload(db.getSettings()));
  });
  app.put("/api/settings", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Only administrators can modify platform settings" });
      return;
    }
    const updated = db.updateSettings(req.body, actor);
    publicApiCache.clear();
    if (updated) {
      await pushSettingsToFirestore(updated);
      if (getD1Config().configured) {
        await syncSettingsToD1(updated).catch(() => false);
      }
    }
    res.json(updated);
  });
  app.get("/api/users", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: "Admin permission required" });
      return;
    }
    const d1Users = getD1Config().configured ? await getAllUsersFromD1().catch(() => []) : [];
    const mergedMap = /* @__PURE__ */ new Map();
    for (const u of db.getUsers()) mergedMap.set(u.id, sanitizeUserForResponse(u));
    for (const u of d1Users) mergedMap.set(u.id, sanitizeUserForResponse(u));
    res.json(Array.from(mergedMap.values()));
  });
  app.post("/api/auth/register", (_req, res) => {
    res.status(410).json({ error: "Use Firebase Authentication + /api/d1?action=register-profile to register accounts." });
  });
  app.post("/api/auth/check-registered", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ registered: false, error: "Authentication required" });
      return;
    }
    let user = db.getUser(auth.uid) || (auth.email ? db.getUserByEmail(auth.email) : void 0);
    if (!user && getD1Config().configured) {
      const d1User = await getUserFromD1({ id: auth.uid, email: auth.email }).catch(() => null);
      if (d1User) user = d1User;
    }
    if (!user) {
      res.json({ registered: false });
      return;
    }
    res.json({ registered: true, user: sanitizeUserForResponse(user) });
  });
  app.post("/api/auth/login", (_req, res) => {
    res.status(410).json({ error: "Sign in with Firebase Authentication." });
  });
  app.get("/api/auth/me", (req, res) => {
    const actor = getActor(req);
    if (!actor || actor.id === "usr_guest") {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    res.json({ user: sanitizeUserForResponse(actor) });
  });
  app.put("/api/users/:id", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    const callerIsAdmin = isAdminToken(auth);
    const { id } = req.params;
    if (!auth || actor.id === "usr_guest" || !callerIsAdmin && actor.id !== id && auth.uid !== id) {
      res.status(403).json({ error: "Unauthorized to update this profile" });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ error: "Suspended or banned accounts cannot update profile settings." });
      return;
    }
    const body = { ...req.body || {} };
    if (!callerIsAdmin) {
      if (body.accountType === "business" || body.accountType === "regular") {
        const currentType = actor.accountType === "business" ? "business" : "regular";
        if (body.accountType !== currentType) {
          res.status(403).json({
            code: "BUSINESS_APPROVAL_REQUIRED",
            error: "Account type upgrades require administrator approval. Contact support to switch to a Business account."
          });
          return;
        }
      }
      delete body.accountType;
      delete body.role;
      delete body.isVerified;
      delete body.verificationStatus;
      delete body.verificationNote;
      delete body.accountStatus;
      delete body.suspensionReason;
      delete body.canAppeal;
      delete body.appealStatus;
      delete body.appealMessage;
      delete body.appealSubmittedAt;
      delete body.appealDecisionNote;
      delete body.appealReviewedAt;
      delete body.permissions;
      delete body.nationalIdUrl;
      delete body.nationalIdR2Key;
      delete body.documentsSubmittedAt;
      delete body.email;
    }
    if (typeof body.avatarUrl === "string" && body.avatarUrl.startsWith("data:")) {
      const up = await storeImagesCloudflareOrFallback([body.avatarUrl], "avatar", { allowLocalDiskFallback: true, ownerUid: id });
      if (up.error) {
        res.status(400).json({ error: up.error });
        return;
      }
      body.avatarUrl = up.urls[0] || body.avatarUrl;
    }
    const updated = db.updateUser(id, body);
    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    void syncUserToD1(updated);
    res.json(sanitizeUserForResponse(updated));
  });
  app.get("/api/categories", async (req, res) => {
    await sendFastPublicJson(req, res, "categories:all", () => db.getCategories());
  });
  app.post("/api/categories", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Admin permission required" });
      return;
    }
    const created = db.createCategory(req.body, actor);
    await pushCategoryToFirestore(created);
    res.status(201).json(created);
  });
  app.put("/api/categories/:id", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Admin permission required" });
      return;
    }
    const updated = db.updateCategory(req.params.id, req.body, actor);
    if (!updated) {
      res.status(404).json({ error: "Category not found" });
      return;
    }
    await pushCategoryToFirestore(updated);
    res.json(updated);
  });
  app.delete("/api/categories/:id", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Admin permission required" });
      return;
    }
    const removed = db.removeCategoryFromSync(req.params.id);
    if (!removed) {
      res.status(404).json({ error: "Category not found" });
      return;
    }
    res.json({ success: true });
  });
  app.get("/api/listings", async (req, res) => {
    const {
      search,
      category,
      district,
      nearDistrict,
      minPrice,
      maxPrice,
      condition,
      sellerId,
      phone,
      status,
      verifiedOnly,
      sort
    } = req.query;
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    const callerIsAdmin = isAdminToken(auth);
    const reqSellerId = typeof sellerId === "string" ? sellerId.trim() : "";
    const reqStatus = typeof status === "string" ? status.trim().toLowerCase() : "";
    const isOwnerScope = Boolean(reqSellerId && auth && (reqSellerId === actor.id || reqSellerId === auth.uid));
    const effectiveStatus = callerIsAdmin || isOwnerScope ? status : "active";
    const effectiveNearDistrict = nearDistrict || (actor.role !== "guest" ? actor.district : void 0);
    const computeListings = () => {
      let listings = db.getListings({
        search,
        category,
        district,
        nearDistrict: effectiveNearDistrict,
        minPrice: minPrice ? parseFloat(minPrice) : void 0,
        maxPrice: maxPrice ? parseFloat(maxPrice) : void 0,
        condition,
        sellerId: reqSellerId || void 0,
        phone,
        status: effectiveStatus,
        verifiedOnly: verifiedOnly === "true",
        sort
      });
      if (!callerIsAdmin && !isOwnerScope) {
        listings = listings.filter((l) => {
          const s = String(l.status || "").toLowerCase();
          if (s !== "active" && !reqStatus) return false;
          if (s !== "active" && reqStatus === "active") return false;
          const u = l.sellerId ? db.getUser(l.sellerId) : void 0;
          if (l.sellerSuspended === true || u?.accountStatus === "suspended" || u?.accountStatus === "banned") return false;
          return true;
        });
      }
      return listings;
    };
    if (!callerIsAdmin && !isOwnerScope && (!reqStatus || reqStatus === "active")) {
      const cacheKey = `listings:${search || ""}:${category || ""}:${district || ""}:${nearDistrict || ""}:${minPrice || ""}:${maxPrice || ""}:${condition || ""}:${verifiedOnly || ""}:${sort || ""}`;
      await sendFastPublicJson(req, res, cacheKey, computeListings);
    } else {
      res.json(computeListings());
    }
    if (Date.now() - lastServerPurgeAt > 6e4) {
      lastServerPurgeAt = Date.now();
      void purgeExpiredListingsAll(false);
    }
  });
  app.get("/api/banner/boosted", async (req, res) => {
    await sendFastPublicJson(req, res, "banner:boosted", () => getQualifiedBoostedListingsFromStore());
  });
  app.get("/api/listings/free-renewal-eligibility", (req, res) => {
    const actor = getActor(req);
    if (actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const sellerId = req.query.sellerId || actor.id;
    const phone = actor.phone;
    res.json(db.getFreeRenewalEligibility({ sellerId, phone }));
  });
  app.get("/api/listings/:id", async (req, res) => {
    const { id } = req.params;
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    const callerIsAdmin = isAdminToken(auth);
    const listing = await resolveListingFromStoreOrRemote(id);
    if (!listing) {
      res.status(404).json({ error: "Advertisement not found" });
      return;
    }
    const sellerRestricted = isListingSellerRestricted(listing);
    const listingExpiryMs = listing.expiresAt ? new Date(listing.expiresAt).getTime() : NaN;
    const packageLinked = Boolean(
      listing.subscriptionId || listing.coveredBySubscription || listing.paymentProvider === "package_subscription"
    );
    const packageExpired = packageLinked && Number.isFinite(listingExpiryMs) && listingExpiryMs <= Date.now();
    if ((listing.status !== "active" || sellerRestricted || packageExpired) && !callerIsAdmin && listing.sellerId !== actor.id && listing.sellerId !== auth?.uid) {
      res.status(404).json({ error: "Advertisement not found" });
      return;
    }
    const computeDetail = () => {
      db.incrementListingViews(id);
      const similar = db.getListings({ category: listing.categoryId }).filter((l) => l.id !== listing.id && l.status === "active" && !isListingSellerRestricted(l)).slice(0, 4);
      const sellerListings = db.getListings({ sellerId: listing.sellerId }).filter((l) => l.id !== listing.id && l.status === "active" && !isListingSellerRestricted(l)).slice(0, 4);
      return { listing, similar, sellerListings };
    };
    if (listing.status === "active" && !sellerRestricted && !callerIsAdmin) {
      await sendFastPublicJson(req, res, `listing:${id}`, computeDetail);
    } else {
      res.json(computeDetail());
    }
  });
  app.post("/api/listings", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required. Please sign in." });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ error: "Your account is currently suspended or banned from posting ads." });
      return;
    }
    if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
      res.status(403).json({ error: "Posting permission is currently disabled for your account." });
      return;
    }
    const body = req.body || {};
    const cleanTitle = sanitizeServerText(body.title, 180);
    const cleanDesc = sanitizeServerText(body.description, 5e3);
    const cleanDistrict = sanitizeServerText(body.district, 100);
    const cleanTown = sanitizeServerText(body.town, 120);
    const cleanSellerName = sanitizeServerText(body.sellerName || actor.name, 120);
    const parsedPrice = Number(body.price);
    if (!cleanTitle || cleanTitle.length < 3 || !body.categoryId || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
      res.status(400).json({ error: "Valid listing fields (title, category, non-negative price, district) are required" });
      return;
    }
    if (containsDangerousServerMarkup(cleanTitle) || containsDangerousServerMarkup(cleanDesc) || containsDangerousServerMarkup(cleanDistrict) || containsDangerousServerMarkup(cleanTown) || containsDangerousServerMarkup(cleanSellerName)) {
      res.status(400).json({ error: "Invalid characters or markup detected in listing fields." });
      return;
    }
    if (Array.isArray(body.images)) {
      if (body.images.length > 15) {
        res.status(400).json({ error: "Maximum 15 images allowed per listing." });
        return;
      }
      for (const img of body.images) {
        if (typeof img !== "string" || !isSafeServerMediaUrl(img)) {
          res.status(400).json({ error: "Invalid listing image reference." });
          return;
        }
      }
    }
    const currentSettings = db.getSettings();
    const pkgMap = normalizePackagesMap(currentSettings.packages, currentSettings);
    const rawPkgId = String(body.packageId || "standard").trim();
    const requestedPkgId = rawPkgId === "business" || rawPkgId === "business_pro_pack" ? "business_pro" : rawPkgId === "bronze" ? "agent" : rawPkgId;
    const chosenPkg = pkgMap[requestedPkgId] || pkgMap.standard;
    const resolvedSubTier = resolveSubscriptionTierId(requestedPkgId, chosenPkg);
    if (!callerIsAdmin) {
      if (chosenPkg?.isActive === false) {
        res.status(400).json({ error: `The package "${chosenPkg.name}" is currently inactive.` });
        return;
      }
      if (chosenPkg?.allowedAccountTypes === "business" && actor.accountType !== "business" && !resolvedSubTier) {
        res.status(403).json({ error: `Package "${chosenPkg.name}" is available for Business Accounts only.` });
        return;
      }
    }
    const requiredFee = Math.max(100, Number(chosenPkg?.feeUgx ?? currentSettings.standardListingFeeUgx ?? 5e3));
    const isFreePostingAllowed = Boolean(currentSettings.freePostingEnabled);
    const wantsFreePost = body.isFreeListing === true || body.paymentProvider === "free_posting" || Number(body.feePaidUgx ?? 0) === 0;
    const wantsSubCoverage = body.coveredBySubscription === true || body.paymentProvider === "package_subscription" || resolvedSubTier !== null && wantsFreePost && !isFreePostingAllowed;
    const isAuthorizedFreePost = isFreePostingAllowed && wantsFreePost && !wantsSubCoverage;
    let feePaidUgx = isAuthorizedFreePost || wantsSubCoverage ? 0 : requiredFee;
    let status = isAuthorizedFreePost || wantsSubCoverage ? currentSettings.autoApprovePaidListings === false ? "pending_moderation" : "active" : callerIsAdmin ? body.status || "active" : currentSettings.autoApprovePaidListings === false ? "pending_moderation" : "active";
    let activeSubscriptionId;
    let activeSubscriptionPkgId;
    let activatedSub = false;
    if (!callerIsAdmin && wantsSubCoverage) {
      const subSummary = db.computeUserSubscriptionSummary(actor.id);
      if (!subSummary.isActive || !subSummary.subscription) {
        res.status(403).json({
          code: subSummary.isExpired ? "SUBSCRIPTION_EXPIRED" : "SUBSCRIPTION_REQUIRED",
          error: subSummary.isExpired ? "Your subscription package has expired. Please renew or upgrade to upload new products." : "An active Bronze, Business Pro Pack, Business Golden, or Diamond subscription is required to upload under a package."
        });
        return;
      }
      if (subSummary.availableSlots <= 0) {
        res.status(403).json({
          code: "LISTING_LIMIT_REACHED",
          error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}) for ${subSummary.subscription.packageName}. Delete or replace an existing product or upgrade.`
        });
        return;
      }
      activeSubscriptionId = subSummary.subscription.id;
      activeSubscriptionPkgId = subSummary.subscription.packageId;
    } else if (!callerIsAdmin && !isAuthorizedFreePost) {
      const transactionId = body.jjumaTransactionId || body.transactionId || body.jjumaReference || body.paymentReference || body.idempotencyKey;
      const matchedPayment = transactionId ? db.getPayments().find(
        (p) => (p.id === transactionId || p.reference === transactionId) && p.status === "successful" && (!p.sellerId || p.sellerId === actor.id || p.sellerId === auth.uid) && (!p.listingId || p.listingId === body.id)
      ) : void 0;
      if (!matchedPayment || matchedPayment.amountUgx < requiredFee) {
        res.status(402).json({
          error: `Publication fee of UGX ${requiredFee.toLocaleString()} required via Mobile Money PIN prompt before advertisement can be stored in the database.`
        });
        return;
      }
      feePaidUgx = Number(matchedPayment.amountUgx);
      if (resolvedSubTier) {
        const subAct = db.activateOrUpdateSubscription({
          userId: actor.id,
          userEmail: actor.email,
          userName: cleanSellerName,
          userPhone: actor.phone,
          packageId: requestedPkgId,
          mode: "purchase",
          paymentReference: matchedPayment.reference,
          transactionId: matchedPayment.id,
          amountUgx: feePaidUgx,
          actorId: actor.id,
          actorName: cleanSellerName,
          actorRole: "seller"
        });
        if (!subAct.ok && subAct.conflictError) {
          res.status(409).json({ error: subAct.conflictError });
          return;
        }
        if (subAct.subscription) {
          activeSubscriptionId = subAct.subscription.id;
          activeSubscriptionPkgId = subAct.subscription.packageId;
          activatedSub = true;
        }
      }
    } else if (callerIsAdmin && body.feePaidUgx !== void 0) {
      feePaidUgx = Number(body.feePaidUgx);
    }
    const cat = db.getCategory(body.categoryId);
    const categoryName = cat ? cat.name : body.categoryName || "General";
    let storedImages = ["/assets/images/hero_marketplace_uganda_1792597314940.jpg"];
    if (Array.isArray(body.images) && body.images.length > 0) {
      const up = await storeImagesCloudflareOrFallback(body.images, "ad", { allowLocalDiskFallback: true, ownerUid: auth.uid });
      if (up.error) {
        res.status(400).json({ error: up.error });
        return;
      }
      storedImages = up.urls;
    }
    const isSubLinked = Boolean(activeSubscriptionId || wantsSubCoverage || activatedSub);
    const newAd = db.createListing({
      sellerId: callerIsAdmin ? body.sellerId || actor.id : actor.id,
      sellerName: cleanSellerName,
      sellerPhone: sanitizeServerText(body.sellerPhone || actor.phone, 40),
      sellerWhatsapp: sanitizeServerText(body.sellerWhatsapp || actor.whatsapp || "", 40),
      sellerVerified: actor.isVerified || false,
      categoryId: String(body.categoryId),
      categoryName: sanitizeServerText(categoryName, 80) || "General",
      subcategory: sanitizeServerText(body.subcategory || "General", 80) || "General",
      title: cleanTitle,
      description: cleanDesc,
      price: parsedPrice,
      priceType: body.priceType || "fixed",
      condition: body.condition || "used_good",
      district: cleanDistrict,
      town: cleanTown,
      images: storedImages,
      attributes: sanitizeServerAttributes(body.attributes),
      status,
      packageId: activeSubscriptionPkgId || requestedPkgId,
      feePaidUgx,
      isFreeListing: isAuthorizedFreePost,
      coveredBySubscription: isSubLinked,
      subscriptionId: activeSubscriptionId,
      subscriptionPackageId: activeSubscriptionPkgId,
      paymentProvider: wantsSubCoverage ? "package_subscription" : isAuthorizedFreePost ? "free_posting" : body.paymentProvider,
      rejectionReason: void 0
    });
    if (isSubLinked) {
      const latestSub = db.getUserPackageSubscriptions(newAd.sellerId).find((s) => s.id === activeSubscriptionId);
      if (latestSub?.expiresAt) {
        db.updateListing(newAd.id, { expiresAt: latestSub.expiresAt });
        newAd.expiresAt = latestSub.expiresAt;
      }
      db.recordSubscriptionActivity(newAd.sellerId, "uploads", activeSubscriptionId);
    }
    if (status === "active" && feePaidUgx > 0) {
      const refPrefix = body.paymentProvider === "airtel_money" ? "AIRTEL-UG" : "MOMO-UG";
      const reference = `${refPrefix}-${Math.floor(1e6 + Math.random() * 9e6)}`;
      const payRec = db.createPayment({
        reference,
        listingId: newAd.id,
        listingTitle: newAd.title,
        sellerId: newAd.sellerId,
        sellerName: newAd.sellerName,
        amountUgx: feePaidUgx,
        currency: "UGX",
        provider: body.paymentProvider || "mtn_momo",
        accountOrPhone: body.paymentPhone || newAd.sellerPhone,
        status: "successful",
        packageId: newAd.packageId,
        packageName: chosenPkg?.name || "Standard Listing (30 Days)",
        idempotencyKey: body.idempotencyKey || `idem_${Date.now()}_${newAd.id}`,
        notes: `Paid publication fee of UGX ${feePaidUgx.toLocaleString()} for active visibility`
      });
      if (!isSubLinked) {
        db.recordAmbassadorCommission({
          buyerId: newAd.sellerId,
          buyerName: newAd.sellerName,
          paymentId: payRec.id,
          packageId: String(newAd.packageId || "standard"),
          packageName: payRec.packageName,
          amountUgx: feePaidUgx
        });
      }
    }
    db.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: status === "active" ? "PUBLISH_LISTING" : "CREATE_LISTING_DRAFT",
      targetType: "listing",
      targetId: newAd.id,
      details: `Published ad: ${newAd.title} (Status: ${status})`
    });
    await pushListingToFirestore(newAd);
    res.status(201).json(newAd);
  });
  app.put("/api/listings/:id", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required. Please sign in." });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { id } = req.params;
    const existing = db.getListing(id);
    if (!existing) {
      res.status(404).json({ error: "Advertisement not found" });
      return;
    }
    if (!callerIsAdmin && actor.id !== existing.sellerId && auth.uid !== existing.sellerId) {
      res.status(403).json({ error: "Unauthorized to edit this advertisement" });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ error: "Suspended or banned accounts cannot edit advertisements." });
      return;
    }
    if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
      res.status(403).json({ error: "Ad posting permission is currently disabled for your account." });
      return;
    }
    const patchBody = { ...req.body };
    if (typeof patchBody.title === "string") patchBody.title = sanitizeServerText(patchBody.title, 180);
    if (typeof patchBody.description === "string") patchBody.description = sanitizeServerText(patchBody.description, 5e3);
    if (typeof patchBody.district === "string") patchBody.district = sanitizeServerText(patchBody.district, 100);
    if (typeof patchBody.town === "string") patchBody.town = sanitizeServerText(patchBody.town, 120);
    if (typeof patchBody.sellerName === "string") patchBody.sellerName = sanitizeServerText(patchBody.sellerName, 120);
    if (patchBody.attributes !== void 0) patchBody.attributes = sanitizeServerAttributes(patchBody.attributes);
    if (patchBody.price !== void 0) {
      const pNum = Number(patchBody.price);
      if (!Number.isFinite(pNum) || pNum < 0) {
        res.status(400).json({ error: "Valid non-negative price is required." });
        return;
      }
      patchBody.price = pNum;
    }
    if (containsDangerousServerMarkup(patchBody.title) || containsDangerousServerMarkup(patchBody.description) || containsDangerousServerMarkup(patchBody.district) || containsDangerousServerMarkup(patchBody.town)) {
      res.status(400).json({ error: "Invalid characters or markup detected in listing fields." });
      return;
    }
    if (!callerIsAdmin) {
      delete patchBody.sellerId;
      delete patchBody.sellerVerified;
      delete patchBody.sellerSuspended;
      delete patchBody.rejectionReason;
      delete patchBody.feePaidUgx;
      delete patchBody.isFreeListing;
      delete patchBody.isPromoted;
      delete patchBody.isBoosted;
      delete patchBody.boostedAt;
      delete patchBody.boostExpiresAt;
      delete patchBody.boostDurationDays;
      delete patchBody.isBannerActive;
      delete patchBody.bannerClickCount;
      delete patchBody.bannerViewCount;
      delete patchBody.packageId;
      delete patchBody.expiresAt;
      delete patchBody.subscriptionId;
      delete patchBody.coveredBySubscription;
      delete patchBody.subscriptionPackageId;
      if (["rejected", "pending_moderation", "awaiting_payment", "expired"].includes(String(existing.status || "").toLowerCase())) {
        delete patchBody.status;
      } else if (patchBody.status && !["active", "paused", "sold"].includes(String(patchBody.status).toLowerCase())) {
        delete patchBody.status;
      }
    }
    if (Array.isArray(patchBody.images)) {
      patchBody.images = patchBody.images.slice(0, 15);
      for (const img of patchBody.images) {
        if (typeof img !== "string" || !isSafeServerMediaUrl(img)) {
          res.status(400).json({ error: "Invalid listing image reference." });
          return;
        }
      }
      const up = await storeImagesCloudflareOrFallback(patchBody.images, "ad", { allowLocalDiskFallback: true, ownerUid: auth.uid });
      if (up.error) {
        res.status(400).json({ error: up.error });
        return;
      }
      patchBody.images = up.urls;
    }
    const updated = db.updateListing(id, patchBody);
    if (updated) {
      if (existing.subscriptionId || existing.coveredBySubscription) {
        db.recordSubscriptionActivity(String(existing.sellerId || actor.id), "edits", existing.subscriptionId);
      }
      publicApiCache.clear();
      await pushListingToFirestore(updated);
    }
    if (callerIsAdmin && req.body.price !== void 0 && req.body.price !== existing.price) {
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "ADMIN_UPDATE_PRICE",
        targetType: "listing",
        targetId: id,
        details: `Admin updated listing price from UGX ${existing.price?.toLocaleString() || "0"} to UGX ${Number(req.body.price).toLocaleString()} for "${existing.title}"`
      });
    }
    res.json(updated);
  });
  app.post("/api/admin/listings/bulk-price-update", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Only platform administrators can perform bulk price updates" });
      return;
    }
    const { listingIds, updateType, value, categoryId } = req.body;
    if (!Array.isArray(listingIds) || listingIds.length === 0) {
      res.status(400).json({ error: "Please provide at least one listing ID to update" });
      return;
    }
    const numVal = Number(value);
    if (isNaN(numVal)) {
      res.status(400).json({ error: "Valid price value is required" });
      return;
    }
    const updatedListings = [];
    const allListings = db.getListings({});
    for (const id of listingIds) {
      const existing = allListings.find((l) => l.id === id);
      if (!existing) continue;
      let newPrice = existing.price || 0;
      if (updateType === "fixed") {
        newPrice = Math.max(0, Math.round(numVal));
      } else if (updateType === "percent") {
        newPrice = Math.max(0, Math.round(existing.price * (1 + numVal / 100)));
      } else if (updateType === "flat") {
        newPrice = Math.max(0, Math.round(existing.price + numVal));
      }
      const updated = db.updateListing(id, { price: newPrice });
      if (updated) {
        updatedListings.push(updated);
        await pushListingToFirestore(updated);
      }
    }
    db.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ADMIN_BULK_PRICE_UPDATE",
      targetType: "listing",
      targetId: `batch_${updatedListings.length}`,
      details: `Bulk updated prices for ${updatedListings.length} listing(s) [Mode: ${updateType}, Value: ${numVal}${categoryId ? `, Category: ${categoryId}` : ""}]`
    });
    res.json({
      success: true,
      updatedCount: updatedListings.length,
      listings: updatedListings,
      message: `Successfully updated prices for ${updatedListings.length} listing(s) simultaneously.`
    });
  });
  async function deleteListingImagesAndRecord(existing) {
    if (!existing) return;
    const images = Array.isArray(existing.images) ? existing.images : [];
    for (const imgUrl of images) {
      const k = extractR2KeyFromUrl(String(imgUrl || ""));
      if (k) {
        try {
          await deleteObjectFromR2(k);
        } catch {
        }
        if (k.startsWith("listings/")) {
          try {
            const cachedFile = path3.resolve(CF_IMAGE_CACHE_DIR, k);
            if (cachedFile.startsWith(CF_IMAGE_CACHE_DIR + path3.sep) && fs3.existsSync(cachedFile)) {
              fs3.unlinkSync(cachedFile);
            }
          } catch {
          }
        }
      }
    }
  }
  app.delete("/api/listings/:id", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { id } = req.params;
    const existingLocal = db.getListing(id);
    const existingRemote = existingLocal ? null : await getListingByIdFromD1(id);
    const existing = existingLocal || existingRemote;
    if (!existing) {
      res.status(404).json({ error: "Advertisement not found" });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ error: "Suspended or banned accounts cannot delete advertisements." });
      return;
    }
    if (!callerIsAdmin && actor.id !== existing.sellerId && auth.uid !== existing.sellerId) {
      res.status(403).json({ error: "Unauthorized to delete this advertisement" });
      return;
    }
    await deleteListingImagesAndRecord(existing);
    if (existingLocal) {
      db.deleteListing(id, actor);
    }
    if (existing?.sellerId) {
      db.recordSubscriptionActivity(String(existing.sellerId), "deletes", existing.subscriptionId);
    }
    publicApiCache.clear();
    await deleteListingFromD1(id).catch(() => false);
    const subscriptionSummary = existing?.sellerId ? db.computeUserSubscriptionSummary(String(existing.sellerId)) : void 0;
    res.json({ success: true, message: "Advertisement deleted from database.", subscriptionSummary });
  });
  async function purgeExpiredListingsAll(_deep = false) {
    db.enforceSubscriptionExpiry();
    const newlyPurged = db.purgeExpiredListingsAndReturnIds();
    const previouslyPurged = db.consumePendingFirestorePurgeIds();
    const combinedPurgedIds = Array.from(/* @__PURE__ */ new Set([...newlyPurged, ...previouslyPurged]));
    const purgedDb = newlyPurged.length;
    if (combinedPurgedIds.length > 0) {
      for (const id of combinedPurgedIds) {
        const ex = db.getListing(id) || await getListingByIdFromD1(id);
        await deleteListingImagesAndRecord(ex);
        void deleteListingFromD1(id);
      }
    }
    return { purgedDb, purgedFirestore: 0, purgedIds: combinedPurgedIds };
  }
  app.post("/api/listings/purge-expired", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    const { purgedDb, purgedIds } = await purgeExpiredListingsAll(false);
    res.json({
      success: true,
      purgedCount: purgedDb,
      purgedDb,
      purgedFirestore: 0,
      purgedIds,
      message: `Auto-purged ${purgedDb} expired listing(s) from database.`
    });
  });
  app.get("/api/listings/purge-expired", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    const { purgedDb, purgedIds } = await purgeExpiredListingsAll(false);
    res.json({
      success: true,
      purgedCount: purgedDb,
      purgedDb,
      purgedFirestore: 0,
      purgedIds,
      message: `Auto-purged ${purgedDb} expired listing(s) from database.`
    });
  });
  app.post("/api/listings/:id/action", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    const callerIsAdmin = isAdminToken(auth);
    const { id } = req.params;
    const { action, reason } = req.body;
    const existing = db.getListing(id);
    if (!existing) {
      res.status(404).json({ error: "Advertisement not found" });
      return;
    }
    const isOwner = Boolean(
      auth && (callerIsAdmin || actor.id === existing.sellerId || auth.uid === existing.sellerId)
    );
    if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canPostAds === false)) {
      res.status(403).json({ error: "Ad posting and management is currently restricted for your account." });
      return;
    }
    if (action === "pause") {
      if (!isOwner) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      const updated = db.updateListing(id, { status: "paused" });
      publicApiCache.clear();
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }
    if (action === "resume" || action === "activate") {
      if (!isOwner) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      if (!callerIsAdmin && ["rejected", "pending_moderation", "awaiting_payment", "expired"].includes(String(existing.status || "").toLowerCase())) {
        res.status(403).json({ error: "This advertisement cannot be resumed directly in its current status." });
        return;
      }
      const updated = db.updateListing(id, { status: "active" });
      publicApiCache.clear();
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }
    if (action === "mark_sold") {
      if (!isOwner) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      const updated = db.updateListing(id, { status: "sold" });
      publicApiCache.clear();
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }
    if (action === "approve") {
      if (!callerIsAdmin) {
        res.status(403).json({ error: "Admin only" });
        return;
      }
      const updated = db.updateListing(id, { status: "active", rejectionReason: void 0 });
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "ADMIN_APPROVE_LISTING",
        targetType: "listing",
        targetId: id,
        details: `Approved listing ${existing.title}`
      });
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }
    if (action === "reject") {
      if (!callerIsAdmin) {
        res.status(403).json({ error: "Admin only" });
        return;
      }
      const updated = db.updateListing(id, { status: "rejected", rejectionReason: reason || "Listing guidelines violation" });
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "ADMIN_REJECT_LISTING",
        targetType: "listing",
        targetId: id,
        details: `Rejected listing ${existing.title} for: ${reason}`
      });
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }
    res.status(400).json({ error: `Unknown action: ${action}` });
  });
  app.post("/api/listings/:id/track-contact", (req, res) => {
    const { id } = req.params;
    const { type } = req.body || {};
    const callerIp = req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip || "unknown";
    if (!checkServerRateLimit(`contact_int:${callerIp}`, 120, 60 * 1e3)) {
      res.status(429).json({ success: false, error: "Too many requests" });
      return;
    }
    if (["phone", "whatsapp", "favorite", "share"].includes(type)) {
      db.recordContactInteraction(id, type);
      res.json({ success: true, tracked: type });
    } else {
      res.status(400).json({ error: "Invalid interaction type" });
    }
  });
  app.post("/api/listings/:id/banner-interaction", (req, res) => {
    const { id } = req.params;
    const { type } = req.body || {};
    const callerIp = req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip || "unknown";
    if (!checkServerRateLimit(`banner_int:${callerIp}`, 120, 60 * 1e3)) {
      res.status(429).json({ success: false, error: "Too many requests" });
      return;
    }
    if (type === "view" || type === "click") {
      const field = type === "view" ? "bannerViewCount" : "bannerClickCount";
      queueBufferedMetric(id, field, 1);
      res.json({ success: true, tracked: type, buffered: true });
    } else {
      res.status(400).json({ error: "Invalid banner interaction type" });
    }
  });
  app.post("/api/listings/:id/boost", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const { id } = req.params;
    const cfg = getD1Config();
    const listing = await resolveListingFromStoreOrRemote(id);
    if (!listing) {
      res.status(404).json({ error: "Advertisement not found" });
      return;
    }
    if (!callerIsAdmin && actor.id !== listing.sellerId && auth.uid !== listing.sellerId) {
      res.status(403).json({ error: "Unauthorized to boost this advertisement" });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ error: "Suspended or banned accounts cannot boost advertisements." });
      return;
    }
    if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
      res.status(403).json({ error: "Ad posting and boosting permission is currently disabled for your account." });
      return;
    }
    const currentSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
    const pkgMap = normalizePackagesMap(currentSettings?.packages, currentSettings);
    const rawListingPkg = String(listing.packageId || "standard").trim();
    const normListingPkg = rawListingPkg === "business" ? "business_pro" : rawListingPkg;
    const chosenPkg = pkgMap[normListingPkg] || pkgMap.standard;
    const isFreeBoost = Boolean(currentSettings?.freeBoostEnabled);
    const rawBoostPrice = typeof chosenPkg?.boostPriceUgx === "number" ? chosenPkg.boostPriceUgx : currentSettings?.boostPriceUgx ?? 4e3;
    const boostPriceUgx = isFreeBoost ? 0 : Math.max(0, Number(rawBoostPrice));
    const durationDays = callerIsAdmin && Number(req.body.durationDays) > 0 ? Number(req.body.durationDays) : Math.max(1, Number(currentSettings?.boostBannerDurationDays || 14));
    let verifiedFeeUgx = 0;
    let verifiedTxnId = "";
    let verifiedRef = "";
    if (!callerIsAdmin && !isFreeBoost && boostPriceUgx > 0) {
      const identifiers = [
        String(req.body?.jjumaTransactionId || ""),
        String(req.body?.jjumaReference || ""),
        String(req.body?.transactionId || ""),
        String(req.body?.reference || "")
      ].filter(Boolean);
      const payCheck = await verifyJjumaUpstreamExpress(
        identifiers,
        boostPriceUgx,
        String(listing.sellerId || actor.id),
        listing.id,
        {
          clientRequestId: String(req.body?.clientRequestId || ""),
          referenceCode: String(req.body?.jjumaReference || req.body?.reference || "")
        }
      );
      if (!payCheck.verified) {
        res.status(payCheck.replayed ? 409 : 402).json({
          error: payCheck.error || `Verified JJuma Pay payment of UGX ${boostPriceUgx.toLocaleString()} required to boost to homepage banner.`
        });
        return;
      }
      verifiedFeeUgx = payCheck.amountUgx;
      verifiedTxnId = payCheck.transactionId;
      verifiedRef = payCheck.reference;
    } else if (callerIsAdmin) {
      verifiedFeeUgx = Number(req.body?.feePaidUgx) || 0;
    }
    const now = /* @__PURE__ */ new Date();
    const baseMs = listing.boostExpiresAt && new Date(listing.boostExpiresAt).getTime() > now.getTime() ? new Date(listing.boostExpiresAt).getTime() : now.getTime();
    const boostExpiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1e3).toISOString();
    const patch = {
      isBoosted: true,
      boostedAt: listing.boostedAt || now.toISOString(),
      boostDurationDays: durationDays,
      boostExpiresAt,
      isBannerActive: true,
      feePaidUgx: (Number(listing.feePaidUgx) || 0) + verifiedFeeUgx
    };
    const updated = (cfg.configured ? await updateListingFieldsInD1(id, patch) : null) || db.updateListing(id, patch);
    if (updated) {
      db.upsertListingFromSync(updated);
      publicApiCache.clear();
      if (cfg.configured) await syncListingToD1(updated).catch(() => false);
      await pushListingToFirestore(updated);
      if (verifiedFeeUgx > 0 && verifiedTxnId) {
        const payId = `pay_boost_${verifiedTxnId}`;
        if (!db.getPayments().some((p) => p.id === payId)) {
          const pay = db.createPayment({
            reference: verifiedRef || verifiedTxnId,
            listingId: listing.id,
            listingTitle: listing.title,
            sellerId: listing.sellerId,
            sellerName: listing.sellerName || actor.name,
            amountUgx: verifiedFeeUgx,
            currency: "UGX",
            provider: "jjuma_pay",
            accountOrPhone: listing.paymentPhone || listing.sellerPhone || "",
            status: "successful",
            packageId: normListingPkg || "standard",
            packageName: `Banner Boost (${durationDays} Days)`,
            idempotencyKey: payId,
            notes: `Banner Boost for ${durationDays} days`
          });
          await syncPaymentToD1(pay).catch(() => false);
        }
        db.recordAmbassadorCommission({
          buyerId: listing.sellerId,
          buyerName: listing.sellerName || actor.name,
          paymentId: verifiedTxnId,
          packageId: "boosted",
          packageName: `Banner Boost (${durationDays} Days)`,
          amountUgx: verifiedFeeUgx
        });
      }
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "BOOST_LISTING_BANNER",
        targetType: "listing",
        targetId: id,
        details: `Boosted listing "${listing.title}" for ${durationDays} days on homepage promotional banner`
      });
    }
    res.json({ success: true, listing: updated });
  });
  app.post("/api/admin/banner/toggle", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Administrator access required" });
      return;
    }
    const { id, isBannerActive, durationDays, removeBoost } = req.body;
    const cfg = getD1Config();
    const listing = await resolveListingFromStoreOrRemote(id);
    if (!listing) {
      res.status(404).json({ error: "Advertisement not found" });
      return;
    }
    let patch = {};
    if (removeBoost) {
      patch = {
        isBoosted: false,
        isBannerActive: false,
        boostExpiresAt: void 0
      };
    } else {
      patch.isBannerActive = isBannerActive !== void 0 ? Boolean(isBannerActive) : !listing.isBannerActive;
      if (Number(durationDays) > 0) {
        const baseMs = listing.boostExpiresAt && new Date(listing.boostExpiresAt).getTime() > Date.now() ? new Date(listing.boostExpiresAt).getTime() : Date.now();
        patch.boostExpiresAt = new Date(baseMs + Number(durationDays) * 24 * 60 * 60 * 1e3).toISOString();
        patch.boostedAt = listing.boostedAt || (/* @__PURE__ */ new Date()).toISOString();
        patch.boostDurationDays = Number(durationDays);
        patch.isBoosted = true;
      }
    }
    const updated = (cfg.configured ? await updateListingFieldsInD1(id, patch) : null) || db.updateListing(id, patch);
    if (updated) {
      db.upsertListingFromSync(updated);
      publicApiCache.clear();
      if (cfg.configured) await syncListingToD1(updated).catch(() => false);
      await pushListingToFirestore(updated);
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "ADMIN_MANAGE_BANNER",
        targetType: "listing",
        targetId: id,
        details: `Admin updated banner status for "${listing.title}": ${JSON.stringify(patch)}`
      });
    }
    res.json({ success: true, listing: updated });
  });
  const JJUMA_CONFIG = {
    apiBase: (process.env.JJUMA_API_BASE || "https://api.jjuma.com").trim(),
    payoutsApiBase: (process.env.JJUMA_PAYOUTS_API_BASE || process.env.JJUMA_API_BASE || "https://api.jjuma.com").trim().replace(/\/+$/, ""),
    publicKey: (process.env.JJUMA_PUBLIC_KEY || "").trim(),
    secretKey: (process.env.JJUMA_SECRET_KEY || "").trim(),
    payoutSecretKey: (process.env.JJUMA_PAYOUT_SECRET_KEY || process.env.JJUMA_SECRET_KEY || "").trim(),
    secretSigningKey: (process.env.JJUMA_WEBHOOK_SECRET || "").trim()
  };
  function getJjumaFees() {
    const s = db.getSettings();
    const postingFeeUgx = typeof s.standardListingFeeUgx === "number" && s.standardListingFeeUgx > 0 ? s.standardListingFeeUgx : 5e3;
    const renewalFeeUgx = typeof s.renewalFeeUgx === "number" && s.renewalFeeUgx > 0 ? s.renewalFeeUgx : 2e3;
    return { postingFeeUgx, renewalFeeUgx };
  }
  function toExpressJjumaNetwork(network) {
    return String(network || "").toLowerCase() === "airtel_money" ? "AIRTEL" : "MTN";
  }
  function sanitizeExpressIdempotencyKey(raw, fallbackId) {
    const cleaned = String(raw || "").replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 100);
    if (cleaned.length >= 8) return cleaned;
    const fb = `kmu_wdr_${String(fallbackId || Date.now()).replace(/[^A-Za-z0-9._:-]/g, "_")}`.slice(0, 100);
    return fb.length >= 8 ? fb : `kmu_wdr_${Date.now()}`;
  }
  function normalizeExpressUgPhone(raw) {
    const clean = String(raw || "").replace(/[\s\-()]/g, "").trim();
    if (!clean) return "";
    if (clean.startsWith("0") && clean.length === 10) return `+256${clean.slice(1)}`;
    if (/^[37]\d{8}$/.test(clean)) return `+256${clean}`;
    if (clean.startsWith("256") && clean.length >= 12) return `+${clean}`;
    return clean;
  }
  function mapExpressJjumaPayoutStatus(rawStatus, providerConfirmed, payoutStatus) {
    const st = String(rawStatus || "").trim().toLowerCase();
    const ps = String(payoutStatus || "").trim().toLowerCase();
    if (["failed", "fail", "declined", "error", "expired", "reversed", "timeout"].includes(st) || ["failed", "fail", "declined", "error", "expired", "reversed", "timeout"].includes(ps)) {
      return "failed";
    }
    if (st === "rejected" || ps === "rejected") return "rejected";
    if (st === "cancelled" || st === "canceled" || ps === "cancelled" || ps === "canceled") return "cancelled";
    if (providerConfirmed === false || ["processing", "in_progress", "outcome_unknown", "queued", "pending"].includes(ps) || ["processing", "in_progress", "queued"].includes(st)) {
      return "processing";
    }
    if (["paid", "completed", "successful", "success", "settled", "disbursed"].includes(st) || ["paid", "completed", "successful", "success", "settled", "disbursed"].includes(ps)) {
      return "paid";
    }
    if (st === "approved") return "approved";
    return "pending";
  }
  async function fetchExpressJjumaMobileNetworks() {
    if (!JJUMA_CONFIG.payoutSecretKey) return { ok: false, error: "JjumaPay payout secret key not configured" };
    try {
      const r = await fetch(`${JJUMA_CONFIG.payoutsApiBase}/api/v1/payouts/mobile-networks?country=UG`, {
        headers: { Authorization: `Bearer ${JJUMA_CONFIG.payoutSecretKey}`, Accept: "application/json" }
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, error: String(j?.message || j?.error || `HTTP ${r.status}`) };
      const items = Array.isArray(j?.data) ? j.data : Array.isArray(j?.networks) ? j.networks : [];
      const networks = items.map((n) => String(typeof n === "string" ? n : n?.code || n?.network || "").toUpperCase()).filter(Boolean);
      return { ok: true, networks };
    } catch (err) {
      return { ok: false, error: err?.message || "Network error" };
    }
  }
  async function fetchExpressJjumaPayoutQuote(params) {
    if (!JJUMA_CONFIG.payoutSecretKey) return { ok: false, statusCode: 503, error: "JjumaPay payout secret key not configured" };
    try {
      const r = await fetch(`${JJUMA_CONFIG.payoutsApiBase}/api/v1/payouts/quote`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${JJUMA_CONFIG.payoutSecretKey}`,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          amount: Math.floor(params.amount),
          currency: "UGX",
          narration: "Kumpi Market Ambassador Commission Payout",
          recipient: {
            type: "mobile_money",
            country: "UG",
            network: params.network,
            phone: params.phone,
            name: params.name || "Kumpi Ambassador"
          }
        })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, statusCode: r.status, error: String(j?.message || j?.error || `Quote failed (${r.status})`) };
      return { ok: true, statusCode: r.status, data: j?.data || j };
    } catch (err) {
      return { ok: false, statusCode: 502, error: err?.message || "Unable to reach JjumaPay quote endpoint" };
    }
  }
  async function createExpressJjumaPayout(params) {
    if (!JJUMA_CONFIG.payoutSecretKey) {
      return { ok: false, statusCode: 503, error: "JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY is not configured on the server." };
    }
    try {
      const r = await fetch(`${JJUMA_CONFIG.payoutsApiBase}/api/v1/payouts`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${JJUMA_CONFIG.payoutSecretKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "Idempotency-Key": params.idempotencyKey
        },
        body: JSON.stringify({
          amount: Math.floor(params.amount),
          currency: "UGX",
          merchant_reference: params.merchantReference,
          narration: params.narration || "Kumpi Market Ambassador Commission Payout",
          metadata: params.metadata || {},
          recipient: {
            type: "mobile_money",
            country: "UG",
            network: params.network,
            phone: params.phone,
            name: params.name || "Kumpi Ambassador"
          }
        })
      });
      const j = await r.json().catch(() => ({}));
      const d = j?.data || j;
      const isTestMode = Boolean(j?.test_mode === true || d?.test_mode === true || String(d?.status || j?.status || "").toLowerCase() === "validated");
      const isUnknown = Boolean(
        j?.request_unconfirmed === true || d?.request_unconfirmed === true || String(d?.payout_status || "").toLowerCase() === "outcome_unknown"
      );
      if (!r.ok || j?.success === false) {
        return {
          ok: false,
          statusCode: !r.ok ? r.status : 400,
          outcomeUnknown: isUnknown,
          code: String(j?.code || ""),
          error: String(j?.message || j?.error || d?.failure_reason || `JjumaPay payout failed (${r.status})`),
          data: d,
          raw: j
        };
      }
      return { ok: true, statusCode: r.status, outcomeUnknown: isUnknown, testMode: isTestMode, data: d, raw: j };
    } catch (err) {
      return {
        ok: false,
        statusCode: 504,
        outcomeUnknown: true,
        error: err?.message || "Network timeout while contacting JjumaPay payouts API"
      };
    }
  }
  async function lookupExpressJjumaPayout(lookupId, kind = "payout") {
    if (!JJUMA_CONFIG.payoutSecretKey || !lookupId) return { ok: false, statusCode: 400, error: "Missing secret key or lookup reference" };
    const path4 = kind === "withdrawal" ? "withdrawals" : "payouts";
    try {
      const r = await fetch(`${JJUMA_CONFIG.payoutsApiBase}/api/v1/${path4}/${encodeURIComponent(lookupId)}`, {
        headers: { Authorization: `Bearer ${JJUMA_CONFIG.payoutSecretKey}`, Accept: "application/json" }
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, statusCode: r.status, error: String(j?.message || j?.error || `Lookup failed (${r.status})`) };
      return { ok: true, statusCode: r.status, data: j?.data || j };
    } catch (err) {
      return { ok: false, statusCode: 502, error: err?.message || "Lookup network error" };
    }
  }
  async function autoSyncActiveExpressJjumaWithdrawals(userId, maxItems = 3) {
    if (!JJUMA_CONFIG.payoutSecretKey) return;
    try {
      const active = db.getActiveJjumaWithdrawals(userId).slice(0, maxItems);
      for (const w of active) {
        const candidates = Array.from(
          new Set([w.jjumaReference, w.id, w.transactionRef].map((v) => String(v || "").trim()).filter(Boolean))
        );
        let lookup = null;
        for (const cid of candidates) {
          lookup = await lookupExpressJjumaPayout(cid, "payout");
          if (lookup.ok && lookup.data) break;
        }
        if (!lookup?.ok || !lookup.data) continue;
        const d = lookup.data || {};
        const nextSt = mapExpressJjumaPayoutStatus(d.status, d.provider_confirmed, d.payout_status);
        const failureRaw = d.failure_reason || d.reason || (["failed", "rejected", "cancelled"].includes(nextSt) ? d.message || d.error || "Payout failed at JjumaPay" : "");
        const nextRef = String(d.id || d.reference || w.jjumaReference || "");
        const nextPayoutSt = String(d.payout_status || w.payoutStatus || "");
        if (nextSt !== w.status || nextRef && nextRef !== w.jjumaReference || failureRaw && !w.jjumaFailureReason || nextPayoutSt && nextPayoutSt !== w.payoutStatus) {
          db.reconcileAmbassadorWithdrawalFromJjuma({
            withdrawalId: w.id,
            nextStatus: nextSt,
            payoutStatus: nextPayoutSt,
            jjumaReference: nextRef,
            jjumaFailureReason: failureRaw ? sanitizeServerText(failureRaw, 280) : void 0,
            jjumaFeeUgx: typeof d.total_fee === "number" ? d.total_fee : w.jjumaFeeUgx,
            adminNote: failureRaw ? sanitizeServerText(failureRaw, 280) : sanitizeServerText(d.message || w.adminNote || "", 280),
            actorId: "system_jjuma_sync",
            actorName: "JjumaPay Auto Sync"
          });
        }
      }
    } catch {
    }
  }
  async function verifyJjumaUpstreamExpress(identifiers, minAmountUgx, sellerId, targetListingId, options) {
    const cleanIds = Array.from(new Set(identifiers.map((v) => String(v || "").trim()).filter(Boolean)));
    const minFee = Math.max(100, Number(minAmountUgx || 0));
    if (cleanIds.length === 0) {
      return { verified: false, amountUgx: 0, transactionId: "", reference: "", error: `Verified payment receipt is required (minimum UGX ${minFee.toLocaleString()}).` };
    }
    for (const cid of cleanIds) {
      const local = db.getPayments().find((p) => (p.id === cid || p.reference === cid || p.notes && p.notes.includes(cid)) && p.status === "successful");
      if (local) {
        if (targetListingId && local.listingId && !local.listingId.startsWith("draft_") && local.listingId !== targetListingId) {
          return { verified: false, replayed: true, amountUgx: 0, transactionId: cid, reference: local.reference, error: "Payment transaction was already applied to another listing." };
        }
        if (sellerId && local.sellerId && local.sellerId !== sellerId) {
          return { verified: false, replayed: true, amountUgx: 0, transactionId: cid, reference: local.reference, error: "Payment transaction belongs to another seller." };
        }
        if (Number(local.amountUgx || 0) >= minFee) {
          return { verified: true, amountUgx: Number(local.amountUgx), transactionId: local.id, reference: local.reference };
        }
      }
    }
    if (!JJUMA_CONFIG.secretKey) {
      return { verified: false, amountUgx: 0, transactionId: cleanIds[0], reference: cleanIds[0], error: "JJUMA_SECRET_KEY is not configured on the server." };
    }
    for (const vid of cleanIds) {
      try {
        const resUp = await fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/verify/${encodeURIComponent(vid)}`, {
          headers: { Accept: "application/json", Authorization: `Bearer ${JJUMA_CONFIG.secretKey}` }
        });
        if (resUp.ok) {
          const vData = await resUp.json().catch(() => ({}));
          const d = vData?.data && typeof vData.data === "object" ? vData.data : vData;
          const rawStatuses = [d?.status, d?.payment_status, d?.provider_status, d?.raw_gateway_status].filter((v) => typeof v === "string" && v.trim()).map((v) => String(v).trim().toLowerCase());
          const isPaid = rawStatuses.some((s) => ["success", "successful", "completed", "paid"].includes(s)) || d?.paid === true || d?.credited === true;
          const paidAmount = Number(
            d?.source_amount ?? d?.amount ?? d?.transaction?.source_amount ?? d?.transaction?.amount ?? 0
          );
          if (isPaid && paidAmount >= minFee) {
            return {
              verified: true,
              amountUgx: paidAmount,
              transactionId: String(d?.transaction_id || vid),
              reference: String(d?.reference_code || d?.transaction_reference || d?.reference || vid)
            };
          }
          if (isPaid && paidAmount > 0 && paidAmount < minFee) {
            return {
              verified: false,
              amountUgx: paidAmount,
              transactionId: String(d?.transaction_id || vid),
              reference: String(d?.reference_code || d?.transaction_reference || d?.reference || vid),
              error: `Paid amount (UGX ${paidAmount.toLocaleString()}) is less than required UGX ${minFee.toLocaleString()}.`
            };
          }
        }
      } catch {
      }
    }
    const primarySlug = cleanIds[0];
    const refCode = String(options?.referenceCode || "").trim();
    const reqId = String(options?.clientRequestId || "").trim();
    if (primarySlug && (refCode || reqId)) {
      try {
        const cbQs = new URLSearchParams();
        if (refCode) cbQs.set("ref", refCode);
        else if (reqId) {
          cbQs.set("recovery", "attempt");
          cbQs.set("client_request_id", reqId);
        }
        const cbRes = await fetch(`${JJUMA_CONFIG.apiBase}/api/pay/${encodeURIComponent(primarySlug)}/callback?${cbQs.toString()}`, {
          headers: { Accept: "application/json" }
        });
        if (cbRes.ok) {
          const cbData = await cbRes.json().catch(() => ({}));
          const cbStatuses = [cbData?.status, cbData?.transaction?.status, cbData?.transaction?.payment_status].filter((v) => typeof v === "string" && v.trim()).map((v) => String(v).trim().toLowerCase());
          const cbPaid = cbStatuses.some((s) => ["success", "successful", "completed", "paid"].includes(s));
          const providerVerified = Boolean(cbData?.provider_verified);
          const completionVerified = Boolean(cbData?.completion_verified);
          const cbAmount = Number(
            cbData?.transaction?.source_amount ?? cbData?.transaction?.amount ?? cbData?.source_amount ?? cbData?.amount ?? 0
          );
          if (cbPaid && (providerVerified || completionVerified || cbData?.provider_verification_required === false) && cbAmount >= minFee) {
            return {
              verified: true,
              amountUgx: cbAmount,
              transactionId: primarySlug,
              reference: String(cbData?.transaction?.reference_code || refCode || primarySlug)
            };
          }
        }
      } catch {
      }
    }
    return { verified: false, amountUgx: 0, transactionId: cleanIds[0], reference: cleanIds[0], error: `Payment verification not confirmed for UGX ${minFee.toLocaleString()}.` };
  }
  const pendingPaymentDrafts = /* @__PURE__ */ new Map();
  setInterval(() => {
    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1e3;
    for (const [key, draft] of pendingPaymentDrafts.entries()) {
      if (draft.createdAt < twoHoursAgo) {
        pendingPaymentDrafts.delete(key);
      }
    }
  }, 15 * 60 * 1e3);
  async function finalizePaidAd(identifier, txn, actor) {
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    const effectiveActor = actor || (txn ? db.getUser(txn.sellerId) : void 0) || {
      id: "usr_seller",
      name: "Seller",
      role: "seller",
      email: "seller@findit.ug",
      phone: "+256700000000",
      district: "Kampala",
      isVerified: false,
      joinedDate: (/* @__PURE__ */ new Date()).toISOString()
    };
    const draftRecord = pendingPaymentDrafts.get(identifier) || (txn ? pendingPaymentDrafts.get(txn.id) || pendingPaymentDrafts.get(txn.reference) || pendingPaymentDrafts.get(txn.listingId) : void 0);
    if (draftRecord) {
      const d = draftRecord.draftListing;
      const cat = db.getCategory(d.categoryId);
      const categoryName = cat ? cat.name : d.categoryName || "General";
      const storedImages = Array.isArray(d.images) && d.images.length > 0 ? (await storeImagesCloudflareOrFallback(d.images, "ad", { allowLocalDiskFallback: true, ownerUid: effectiveActor.id })).urls : ["/assets/images/hero_marketplace_uganda_1792597314940.jpg"];
      const createdAd = db.createListing({
        sellerId: d.sellerId || effectiveActor.id,
        sellerName: d.sellerName || effectiveActor.name,
        sellerPhone: d.sellerPhone || effectiveActor.phone,
        sellerWhatsapp: d.sellerWhatsapp || effectiveActor.whatsapp || "",
        sellerVerified: effectiveActor.isVerified || false,
        categoryId: d.categoryId,
        categoryName,
        subcategory: d.subcategory || "General",
        title: d.title,
        description: d.description || "",
        price: Number(d.price),
        priceType: d.priceType || "fixed",
        condition: d.condition || "used_good",
        district: d.district,
        town: d.town || "",
        images: storedImages,
        attributes: d.attributes || {},
        status: "active",
        packageId: d.packageId || (txn ? txn.packageId : "standard"),
        feePaidUgx: draftRecord.amountUgx || (txn ? txn.amountUgx : postingFeeUgx),
        rejectionReason: void 0
      });
      pushListingToFirestore(createdAd).catch(() => {
      });
      if (txn) {
        txn.listingId = createdAd.id;
        txn.listingTitle = createdAd.title;
        txn.status = "successful";
        txn.amountUgx = draftRecord.amountUgx || txn.amountUgx || postingFeeUgx;
        db.confirmPayment(txn.id, effectiveActor);
      }
      if (Number(createdAd.feePaidUgx || 0) > 0) {
        db.recordAmbassadorCommission({
          buyerId: createdAd.sellerId,
          buyerName: createdAd.sellerName,
          paymentId: String(txn?.id || txn?.reference || createdAd.id),
          packageId: String(createdAd.packageId || "standard"),
          packageName: txn?.packageName,
          amountUgx: Number(createdAd.feePaidUgx)
        });
      }
      pendingPaymentDrafts.delete(identifier);
      if (txn) {
        pendingPaymentDrafts.delete(txn.id);
        pendingPaymentDrafts.delete(txn.reference);
      }
      return createdAd;
    }
    const listingId = txn?.listingId || identifier;
    const existingListing = db.getListing(listingId);
    if (existingListing) {
      const isRenewal = txn?.packageId === "renew";
      const fee = isRenewal ? renewalFeeUgx : postingFeeUgx;
      const now = /* @__PURE__ */ new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1e3).toISOString();
      const updated = db.updateListing(existingListing.id, {
        status: "active",
        expiresAt,
        feePaidUgx: (existingListing.feePaidUgx || 0) + fee,
        rejectionReason: void 0
      });
      if (txn) {
        db.confirmPayment(txn.id, effectiveActor);
      }
      if (fee > 0) {
        db.recordAmbassadorCommission({
          buyerId: existingListing.sellerId,
          buyerName: existingListing.sellerName,
          paymentId: String(txn?.id || txn?.reference || `${existingListing.id}_${now.getTime()}`),
          packageId: String(txn?.packageId || existingListing.packageId || "standard"),
          packageName: txn?.packageName,
          amountUgx: fee
        });
      }
      if (updated) {
        pushListingToFirestore(updated).catch(() => {
        });
      }
      return updated;
    }
    return null;
  }
  app.post("/api/listings/:id/renew", (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const { id } = req.params;
    const { provider, accountOrPhone } = req.body;
    const listing = db.getListing(id);
    if (!listing) {
      res.status(404).json({ error: "Advertisement not found" });
      return;
    }
    const expMs = listing.expiresAt ? new Date(listing.expiresAt).getTime() : 0;
    const isExpired = listing.status === "expired" || expMs > 0 && expMs <= Date.now();
    if (!isExpired) {
      res.status(400).json({ error: "Renewal is only available after the advertisement expires." });
      return;
    }
    if (!callerIsAdmin && actor.id !== listing.sellerId && auth.uid !== listing.sellerId) {
      res.status(403).json({ error: "Unauthorized to renew this advertisement" });
      return;
    }
    const { renewalFeeUgx } = getJjumaFees();
    const refPrefix = provider === "jjuma_pay" ? "JJUMA-RENEW" : provider === "mtn_momo" ? "MOMO-RENEW" : provider === "airtel_money" ? "AIRTEL-RENEW" : "CARD-RENEW";
    const reference = `${refPrefix}-${Math.floor(1e6 + Math.random() * 9e6)}`;
    const txn = db.createPayment({
      reference,
      listingId: listing.id,
      listingTitle: listing.title,
      sellerId: actor.id,
      sellerName: actor.name,
      amountUgx: renewalFeeUgx,
      currency: "UGX",
      provider: provider || "jjuma_pay",
      accountOrPhone: accountOrPhone || actor.phone,
      status: "pending",
      packageId: "renew",
      packageName: "Ad Re-subscription (30 Days)",
      idempotencyKey: `idem_renew_${listing.id}_${Date.now()}`,
      notes: provider === "jjuma_pay" ? `Jjuma Pay API Ad Renewal (UGX ${renewalFeeUgx})` : `Re-subscription of listing ${listing.title} for 30 days`
    });
    res.status(201).json({
      transaction: txn,
      amountUgx: renewalFeeUgx,
      instruction: provider === "jjuma_pay" ? `Jjuma Pay API renewal session ready for UGX ${renewalFeeUgx.toLocaleString()} (30 Days).` : provider === "mtn_momo" ? `A push prompt of UGX ${renewalFeeUgx.toLocaleString()} sent to ${accountOrPhone}. Enter your MoMo PIN to make your ad visible again for 30 days.` : provider === "airtel_money" ? `Airtel Money USSD request of UGX ${renewalFeeUgx.toLocaleString()} sent to ${accountOrPhone}. Approve on your phone to make your ad visible again for 30 days.` : `Payment initialized for UGX ${renewalFeeUgx.toLocaleString()}. Verify to re-activate your ad for 30 days.`
    });
  });
  app.post("/api/listings/:id/claim-free-renewal", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canPostAds === false)) {
      res.status(403).json({ error: "Your account is currently restricted from renewing or posting advertisements." });
      return;
    }
    const { id } = req.params;
    const phoneHint = req.body?.phone || actor.phone;
    try {
      const result = db.claimFreeRenewal(id, actor, phoneHint);
      publicApiCache.clear();
      await pushListingToFirestore(result.listing);
      res.json({
        success: true,
        listing: result.listing,
        eligibility: result.eligibility,
        message: `"${result.listing.title}" renewed for free for 30 more days!`
      });
    } catch (err) {
      const msg = err?.message || "Unable to claim free renewal";
      const status = msg.includes("not found") ? 404 : msg.includes("permission") ? 403 : 400;
      res.status(status).json({ error: msg });
    }
  });
  app.post("/api/payments/initiate", (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { listingId, packageId, provider, accountOrPhone, idempotencyKey } = req.body;
    const listing = db.getListing(listingId);
    if (!listing) {
      res.status(404).json({ error: "Listing not found" });
      return;
    }
    if (!callerIsAdmin && listing.sellerId !== actor.id && listing.sellerId !== auth.uid) {
      res.status(403).json({ error: "Unauthorized to initiate payment for this listing" });
      return;
    }
    const settings = db.getSettings();
    const pkg = settings.packages[packageId] || settings.packages.standard;
    const amountUgx = pkg.feeUgx;
    const refPrefix = provider === "mtn_momo" ? "MOMO-UG" : provider === "airtel_money" ? "AIRTEL-UG" : "CARD-UG";
    const reference = `${refPrefix}-${Math.floor(1e6 + Math.random() * 9e6)}`;
    const txn = db.createPayment({
      reference,
      listingId: listing.id,
      listingTitle: listing.title,
      sellerId: actor.id,
      sellerName: actor.name,
      amountUgx,
      currency: "UGX",
      provider: provider || "mtn_momo",
      accountOrPhone: accountOrPhone || actor.phone,
      status: "pending",
      packageId: pkg.id,
      packageName: pkg.name,
      idempotencyKey: idempotencyKey || `idem_${Date.now()}_${listing.id}`,
      notes: `Initiated payment via ${provider} for package ${pkg.name}`
    });
    db.updateListing(listing.id, { status: "payment_pending" });
    res.status(201).json({
      transaction: txn,
      instruction: provider === "mtn_momo" ? `A push prompt of UGX ${amountUgx.toLocaleString()} has been sent to ${accountOrPhone}. Enter your MTN MoMo PIN on your phone to complete.` : provider === "airtel_money" ? `Airtel Money USSD request of UGX ${amountUgx.toLocaleString()} generated for ${accountOrPhone}. Check your phone to approve.` : `Card processing initialized for UGX ${amountUgx.toLocaleString()}. Click verify to finalize.`
    });
  });
  app.post("/api/payments/verify", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { transactionId, simulateSuccess } = req.body;
    if (!transactionId) {
      res.status(400).json({ error: "transactionId is required" });
      return;
    }
    const payments = db.getPayments();
    const existingTxn = payments.find((p) => p.id === transactionId || p.reference === transactionId);
    if (!existingTxn) {
      res.status(404).json({ error: "Transaction not found" });
      return;
    }
    if (!callerIsAdmin && existingTxn.sellerId !== actor.id && existingTxn.sellerId !== auth.uid) {
      res.status(403).json({ error: "Access denied to this payment transaction" });
      return;
    }
    if (simulateSuccess === false) {
      existingTxn.status = "failed";
      existingTxn.notes = "Payment declined by mobile subscriber or insufficient balance";
      db.updateListing(existingTxn.listingId, { status: "awaiting_payment" });
      res.json({ status: "failed", message: "Transaction failed or was cancelled by user" });
      return;
    }
    if (!callerIsAdmin) {
      const check = await verifyJjumaUpstreamExpress([transactionId, existingTxn.reference], existingTxn.amountUgx, actor.id, existingTxn.listingId);
      if (!check.verified) {
        res.status(402).json({ error: check.error || "Payment could not be verified with gateway." });
        return;
      }
    }
    const confirmed = db.confirmPayment(existingTxn.id, actor);
    if (!confirmed) {
      res.status(404).json({ error: "Transaction not found or could not be confirmed" });
      return;
    }
    const listing = db.getListing(confirmed.listingId);
    if (listing) {
      if (Array.isArray(listing.images) && listing.images.some((img) => typeof img === "string" && img.startsWith("data:image/"))) {
        const up = await storeImagesCloudflareOrFallback(listing.images, `ad_${listing.id}`, { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (!up.error) {
          db.updateListing(listing.id, { images: up.urls });
          listing.images = up.urls;
        }
      }
      void pushListingToFirestore(listing);
    }
    res.json({
      success: true,
      transaction: confirmed,
      listing,
      message: `Payment of UGX ${confirmed.amountUgx.toLocaleString()} verified successfully! Advertisement is now active.`
    });
  });
  app.all("/api/jjuma", (req, res) => {
    void jjumaHandler(req, res);
  });
  app.get("/api/payments/jjuma/config", (_req, res) => {
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    res.json({
      apiConfigured: Boolean(JJUMA_CONFIG.secretKey),
      publicKey: JJUMA_CONFIG.publicKey,
      postingFeeUgx,
      renewalFeeUgx
    });
  });
  app.post("/api/payments/jjuma/create", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ success: false, error: "Authentication required. Please sign in." });
      return;
    }
    if (!JJUMA_CONFIG.secretKey) {
      res.status(503).json({ success: false, error: "JJUMA_SECRET_KEY is not configured on the server." });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ success: false, error: "Suspended or banned accounts cannot initiate payments." });
      return;
    }
    if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
      res.status(403).json({ success: false, error: "Ad posting permission is currently disabled for your account." });
      return;
    }
    const { listingId, draftListing, type = "posting", packageId, packageName, amountUgx: requestedAmount, customerName, customerEmail, customerPhone } = req.body;
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    const currentSettings = db.getSettings();
    const pkgMap = normalizePackagesMap(currentSettings.packages, currentSettings);
    const reqTypeLower = String(type || "").toLowerCase();
    const isSubPurchase = reqTypeLower === "subscription" || reqTypeLower === "subscription_purchase" || reqTypeLower === "subscription_upgrade";
    const isSubRenewal = reqTypeLower === "subscription_renewal";
    const isSubscriptionPayment = isSubPurchase || isSubRenewal;
    const isRenewal = reqTypeLower === "renewal";
    const isBoost = reqTypeLower === "boost";
    const targetPkgKey = String(packageId || draftListing?.packageId || ((isRenewal || isBoost) && listingId ? db.getListing(listingId)?.packageId : "") || "standard");
    const resolvedPackageId = targetPkgKey === "business" || targetPkgKey === "business_pro_pack" ? "business_pro" : targetPkgKey === "bronze" ? "agent" : targetPkgKey;
    const matchedPkg = pkgMap[resolvedPackageId] || pkgMap.standard;
    const isFreePosting = Boolean(currentSettings?.freePostingEnabled);
    const isFreeBoost = Boolean(currentSettings?.freeBoostEnabled);
    const pkgFee = isSubscriptionPayment ? Math.max(100, Number(matchedPkg?.feeUgx ?? 2e4)) : isFreePosting ? 0 : Number(matchedPkg?.feeUgx) > 0 ? Number(matchedPkg.feeUgx) : postingFeeUgx;
    const pkgBoostFee = isFreeBoost ? 0 : Math.max(0, Number(matchedPkg?.boostPriceUgx ?? currentSettings?.boostPriceUgx ?? 4e3));
    const pkgRenewalFee = Number(matchedPkg?.renewalFeeUgx) > 0 ? Number(matchedPkg.renewalFeeUgx) : currentSettings?.renewalFeeUgx ?? renewalFeeUgx;
    const resolvedPackageName = String(
      packageName || (isBoost ? `Banner Boost (${matchedPkg?.name || "Standard"})` : matchedPkg?.name) || (isRenewal ? "Ad Renewal (30 Days)" : "Standard Ad")
    );
    const parsedRequested = Number(requestedAmount);
    const authoritativeFee = isSubPurchase ? pkgFee : isSubRenewal ? pkgRenewalFee : isBoost ? pkgBoostFee : isRenewal ? pkgRenewalFee : pkgFee;
    const amountUgx = callerIsAdmin && Number.isFinite(parsedRequested) && parsedRequested > 0 ? Math.round(parsedRequested) : authoritativeFee;
    let listingTitle = "Marketplace Advertisement";
    let targetListingId = listingId || "";
    let sellerName = customerName || actor.name;
    let sellerPhone = customerPhone || actor.phone;
    if (isSubscriptionPayment) {
      if (!isEligibleSubscriptionPackage(resolvedPackageId, matchedPkg)) {
        res.status(400).json({ error: "Subscriptions are only available for Bronze, Business Pro Pack, Business Golden, and Diamond." });
        return;
      }
      listingTitle = `${resolvedPackageName} Subscription`;
      targetListingId = `sub_intent_${resolvedPackageId}_${Date.now()}`;
    } else if (isRenewal || isBoost || !draftListing && listingId) {
      if (!listingId) {
        res.status(400).json({ error: `listingId is required for ${isBoost ? "banner boost" : "ad renewal"}` });
        return;
      }
      const existingListing = await resolveListingFromStoreOrRemote(listingId);
      if (!existingListing) {
        res.status(404).json({ error: "Advertisement not found" });
        return;
      }
      if (!callerIsAdmin && existingListing.sellerId !== actor.id && existingListing.sellerId !== auth.uid) {
        res.status(403).json({ error: "You can only pay for your own advertisements." });
        return;
      }
      if (isRenewal) {
        const expMs = existingListing.expiresAt ? new Date(existingListing.expiresAt).getTime() : 0;
        const isExpired = existingListing.status === "expired" || expMs > 0 && expMs <= Date.now();
        if (!isExpired) {
          res.status(400).json({ error: "Renewal is only available after the advertisement expires." });
          return;
        }
      }
      listingTitle = existingListing.title;
      targetListingId = existingListing.id;
      sellerName = sellerName || existingListing.sellerName;
      sellerPhone = sellerPhone || existingListing.sellerPhone;
    } else if (draftListing) {
      if (!draftListing.title || !draftListing.categoryId || draftListing.price === void 0 || !draftListing.district) {
        res.status(400).json({ error: "Missing required listing fields in draft ad" });
        return;
      }
      listingTitle = draftListing.title;
      targetListingId = `draft_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      sellerName = sellerName || draftListing.sellerName || actor.name;
      sellerPhone = sellerPhone || draftListing.sellerPhone || actor.phone;
    } else {
      res.status(400).json({ error: "Either listingId, draftListing, or subscription packageId is required" });
      return;
    }
    const reference = `JJPAY-${isSubscriptionPayment ? "SUB" : isBoost ? "BOOST" : isRenewal ? "REN" : "POST"}-${Date.now().toString().slice(-6)}-${Math.floor(1e3 + Math.random() * 9e3)}`;
    const payerName = (sellerName || "").trim() || "Kumpi Market Seller";
    const rawPhone = (sellerPhone || "").replace(/[\s\-()]/g, "").trim();
    const payerPhone = rawPhone ? rawPhone.startsWith("0") && rawPhone.length === 10 ? `+256${rawPhone.slice(1)}` : /^[37]\d{8}$/.test(rawPhone) ? `+256${rawPhone}` : rawPhone.startsWith("256") && rawPhone.length >= 12 ? `+${rawPhone}` : rawPhone : "+256700000000";
    const rawCustomerEmail = typeof customerEmail === "string" ? customerEmail.trim() : "";
    const actorEmail = actor.email && !actor.email.includes("guest@") ? actor.email.trim() : "";
    const payerEmail = rawCustomerEmail || actorEmail || `seller_${payerPhone.replace(/[^0-9]/g, "") || Date.now()}@kumpimarketuganda.com`;
    const txn = db.createPayment({
      reference,
      listingId: targetListingId,
      listingTitle,
      sellerId: actor.id,
      sellerName: payerName,
      amountUgx,
      currency: "UGX",
      provider: "jjuma_pay",
      accountOrPhone: payerPhone,
      status: "pending",
      packageId: resolvedPackageId,
      packageName: resolvedPackageName,
      idempotencyKey: `idem_jjuma_${targetListingId}_${Date.now()}`,
      notes: `${isSubscriptionPayment ? `SubMode:${reqTypeLower === "subscription_renewal" ? "renewal" : reqTypeLower === "subscription_upgrade" ? "upgrade" : "purchase"} | ` : ""}Jjuma Pay API initialized (${resolvedPackageName}: UGX ${amountUgx})`
    });
    if (draftListing) {
      const draftRecord = {
        draftListing,
        actor,
        createdAt: Date.now(),
        amountUgx
      };
      pendingPaymentDrafts.set(txn.id, draftRecord);
      pendingPaymentDrafts.set(reference, draftRecord);
      pendingPaymentDrafts.set(targetListingId, draftRecord);
    }
    try {
      const reqHost = req.get("x-forwarded-host") || req.get("host");
      const reqProto = req.get("x-forwarded-proto") || req.protocol || "https";
      const candidateOrigin = (process.env.APP_URL || (reqHost ? `${reqProto}://${reqHost}` : "") || "https://www.kumpimarketuganda.com").replace(/\/$/, "");
      const runtimeOrigin = candidateOrigin.startsWith("https://") ? candidateOrigin : "https://www.kumpimarketuganda.com";
      const payload = {
        amount: amountUgx,
        currency: "UGX",
        payment_method: "mobile_money",
        description: isSubscriptionPayment ? `Kumpi Market ${resolvedPackageName} Subscription` : isBoost ? `Kumpi Market Banner Boost: ${listingTitle.slice(0, 40)}` : isRenewal ? `Kumpi Market Ad Renewal (30 Days): ${listingTitle.slice(0, 40)}` : `Kumpi Market ${resolvedPackageName}: ${listingTitle.slice(0, 40)}`,
        customer_name: payerName,
        customer_email: payerEmail,
        customer_phone: payerPhone,
        redirect_url: `${runtimeOrigin}/?kmu_pay_return=1`,
        cancel_redirect_url: `${runtimeOrigin}/?kmu_pay_return=1&status=cancelled`,
        webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`
      };
      const callUpstreamCreate = (bodyObj) => fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Authorization": `Bearer ${JJUMA_CONFIG.secretKey}`
        },
        body: JSON.stringify(bodyObj)
      });
      let upstreamRes = await callUpstreamCreate(payload);
      if (upstreamRes.status === 400 || upstreamRes.status === 422) {
        const retryPayload = { ...payload };
        delete retryPayload.payment_method;
        upstreamRes = await callUpstreamCreate(retryPayload);
      }
      const result = await upstreamRes.json().catch(() => ({}));
      const jjumaData = result?.data || result;
      if (upstreamRes.ok && jjumaData?.transaction_id) {
        const jjumaTxnId = String(jjumaData.transaction_id);
        const jjumaRef = String(jjumaData.reference || reference);
        txn.notes = `${txn.notes || ""} | Jjuma Txn: ${jjumaTxnId} | Ref: ${jjumaRef}`;
        db.persist();
        if (isSubscriptionPayment) {
          db.reserveSubscriptionPaymentIntent([jjumaTxnId, jjumaRef, reference], actor.id, resolvedPackageId);
        }
        if (draftListing) {
          pendingPaymentDrafts.set(jjumaTxnId, pendingPaymentDrafts.get(txn.id));
          pendingPaymentDrafts.set(jjumaRef, pendingPaymentDrafts.get(txn.id));
        }
        const rawCheckoutUrl = String(jjumaData.checkout_url || jjumaData.payment_url || "");
        const safeCheckoutUrl = rawCheckoutUrl.startsWith("https://") ? rawCheckoutUrl : "";
        res.status(201).json({
          success: true,
          transaction: txn,
          transactionId: jjumaTxnId,
          reference: jjumaRef,
          amountUgx,
          checkoutUrl: safeCheckoutUrl
        });
        return;
      }
      const rawErr = result?.detail ?? result?.message ?? result?.error;
      const errMsg = Array.isArray(rawErr) ? rawErr.map((e) => typeof e === "string" ? e : e?.msg || e?.message || "").filter(Boolean).join("; ") : typeof rawErr === "string" ? rawErr : "";
      res.status(upstreamRes.status || 502).json({
        success: false,
        error: errMsg || "Unable to initialize Jjuma Pay API session."
      });
      return;
    } catch (apiErr) {
      console.error("[Jjuma Pay] API create error:", apiErr);
      res.status(502).json({
        success: false,
        error: "Unable to reach Jjuma Pay API. Please check your internet connection and try again."
      });
      return;
    }
  });
  app.get("/api/payments/jjuma/verify/:identifier", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { identifier } = req.params;
    if (!identifier) {
      res.status(400).json({ error: "Payment identifier is required" });
      return;
    }
    const payments = db.getPayments();
    const txn = payments.find(
      (p) => p.id === identifier || p.reference === identifier || p.listingId === identifier || p.notes && p.notes.includes(identifier)
    );
    if (txn && !callerIsAdmin && txn.sellerId !== actor.id && txn.sellerId !== auth.uid) {
      res.status(403).json({ error: "Access denied to this payment transaction" });
      return;
    }
    const listingIdToCheck = txn ? txn.listingId : identifier;
    const currentListing = db.getListing(listingIdToCheck);
    if (currentListing && !callerIsAdmin && currentListing.sellerId !== actor.id && currentListing.sellerId !== auth.uid) {
      res.status(403).json({ error: "Access denied to this listing payment" });
      return;
    }
    if (currentListing && currentListing.status === "active" && (currentListing.feePaidUgx || 0) > 0) {
      res.json({
        success: true,
        verified: true,
        status: "successful",
        transaction: txn,
        listing: currentListing,
        message: "Payment verified and confirmed! Ad is active."
      });
      return;
    }
    let verifiedOnUpstream = false;
    let upstreamDetails = null;
    let checkUpstreamId = identifier;
    if (txn && txn.notes) {
      const matchTxn = txn.notes.match(/Jjuma Txn:\s*([^\s|]+)/);
      if (matchTxn && matchTxn[1]) {
        checkUpstreamId = matchTxn[1];
      }
    }
    if (!JJUMA_CONFIG.secretKey && !(txn && txn.status === "successful")) {
      res.status(503).json({ error: "JJUMA_SECRET_KEY is not configured on the server." });
      return;
    }
    if (JJUMA_CONFIG.secretKey) {
      try {
        const upstreamRes = await fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/verify/${encodeURIComponent(checkUpstreamId)}`, {
          method: "GET",
          headers: {
            "Accept": "application/json",
            "Authorization": `Bearer ${JJUMA_CONFIG.secretKey}`
          }
        });
        if (upstreamRes.ok) {
          upstreamDetails = await upstreamRes.json();
          const status = (upstreamDetails?.data?.status || upstreamDetails?.status || "").toLowerCase();
          if (status === "success" || status === "completed" || status === "paid" || upstreamDetails?.data?.paid === true) {
            verifiedOnUpstream = true;
          }
        }
      } catch (e) {
        console.warn("[Jjuma Pay] Verify check error:", e);
      }
    }
    if (verifiedOnUpstream || txn && txn.status === "successful") {
      if (txn && String(txn.listingId || "").startsWith("sub_intent_")) {
        const modeMatch = String(txn.notes || "").match(/SubMode:(purchase|renewal|upgrade)/i);
        const subMode = modeMatch ? modeMatch[1].toLowerCase() : "purchase";
        const activated = db.activateOrUpdateSubscription({
          userId: txn.sellerId || actor.id,
          userEmail: actor.email,
          userName: txn.sellerName || actor.name,
          userPhone: txn.accountOrPhone || actor.phone,
          packageId: txn.packageId || "agent",
          mode: subMode,
          paymentReference: txn.reference || checkUpstreamId,
          transactionId: checkUpstreamId,
          amountUgx: Number(txn.amountUgx || 0),
          actorId: actor.id,
          actorName: actor.name,
          actorRole: "seller"
        });
        txn.status = "successful";
        txn.completedAt = txn.completedAt || (/* @__PURE__ */ new Date()).toISOString();
        db.persist();
        if (activated.ok && !activated.alreadyActivated && Number(txn.amountUgx || 0) > 0) {
          db.recordAmbassadorCommission({
            buyerUser: actor,
            buyerId: txn.sellerId || actor.id,
            buyerName: txn.sellerName || actor.name,
            paymentId: checkUpstreamId || txn.id,
            packageId: txn.packageId || "agent",
            packageName: txn.packageName,
            amountUgx: Number(txn.amountUgx)
          });
        }
        const subscriptionSummary = db.computeUserSubscriptionSummary(txn.sellerId || actor.id);
        res.json({
          success: activated.ok,
          verified: true,
          status: "successful",
          transaction: txn,
          subscription: activated.subscription,
          subscriptionSummary,
          message: `${txn.packageName || "Package"} subscription verified and activated!`
        });
        return;
      }
      const liveListing = await finalizePaidAd(identifier, txn, actor);
      res.json({
        success: true,
        verified: true,
        status: "successful",
        transaction: txn,
        listing: liveListing,
        message: "Payment verified and confirmed by Jjuma Pay! Ad is live."
      });
      return;
    }
    res.json({
      success: false,
      verified: false,
      status: "pending",
      transaction: txn,
      message: "Payment verification pending. If you just entered your PIN, please wait a moment while the network confirms."
    });
  });
  app.post("/api/payments/jjuma/confirm-manual", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { listingId, reference, transactionId } = req.body;
    const checkId = transactionId || reference || listingId;
    if (!checkId) {
      res.status(400).json({ error: "Transaction reference or ID is required" });
      return;
    }
    if (!JJUMA_CONFIG.secretKey) {
      res.status(503).json({ error: "JJUMA_SECRET_KEY is not configured on the server." });
      return;
    }
    const payments = db.getPayments();
    let txn = payments.find(
      (p) => p.id === checkId || p.reference === checkId || reference && p.reference === reference || listingId && p.listingId === listingId
    );
    if (txn && !callerIsAdmin && txn.sellerId !== actor.id && txn.sellerId !== auth.uid) {
      res.status(403).json({ error: "Access denied to this payment transaction" });
      return;
    }
    let isUpstreamVerified = false;
    try {
      const checkRes = await fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/verify/${encodeURIComponent(checkId)}`, {
        headers: {
          "Accept": "application/json",
          "Authorization": `Bearer ${JJUMA_CONFIG.secretKey}`
        }
      });
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        const status = (checkData?.data?.status || checkData?.status || "").toLowerCase();
        if (status === "success" || status === "completed" || status === "paid" || checkData?.data?.paid === true) {
          isUpstreamVerified = true;
        }
      }
    } catch (err) {
      console.warn("[Jjuma Pay] Upstream manual check error:", err);
    }
    if (!isUpstreamVerified && (!txn || txn.status !== "successful")) {
      res.status(402).json({
        error: "Mobile Money payment not yet verified by the payment gateway. Please confirm the prompt PIN on your phone."
      });
      return;
    }
    const liveListing = await finalizePaidAd(checkId, txn, actor);
    if (!liveListing) {
      res.status(404).json({ error: "Could not find pending advertisement draft or active listing to confirm." });
      return;
    }
    res.json({
      success: true,
      verified: true,
      transaction: txn,
      listing: liveListing,
      message: `Payment confirmed! Listing "${liveListing.title}" is active and visible for 30 days.`
    });
  });
  app.post("/api/payments/momo/confirm-pin", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const { transactionId, pin, listingId } = req.body;
    const checkId = transactionId || listingId;
    if (!checkId) {
      res.status(400).json({ error: "Transaction reference or session ID is required." });
      return;
    }
    const cleanedPin = typeof pin === "string" ? pin.trim() : "";
    if (!cleanedPin || !/^\d{4,5}$/.test(cleanedPin)) {
      res.status(400).json({
        error: "Invalid PIN. Please enter your 4-digit or 5-digit Mobile Money PIN to authorize payment."
      });
      return;
    }
    const payments = db.getPayments();
    let txn = payments.find(
      (p) => p.id === checkId || p.reference === checkId || p.listingId === checkId || p.notes && p.notes.includes(checkId)
    );
    const draftRecord = pendingPaymentDrafts.get(checkId);
    if (!txn && !draftRecord) {
      res.status(404).json({ error: "No active Mobile Money payment prompt found for this session." });
      return;
    }
    if (txn && !isAdminToken(auth) && txn.sellerId && txn.sellerId !== actor.id && txn.sellerId !== auth.uid) {
      res.status(403).json({ error: "Unauthorized to confirm this payment session." });
      return;
    }
    const minAmount = Number(draftRecord?.amountUgx || txn?.amountUgx || getJjumaFees().postingFeeUgx);
    const payCheck = await verifyJjumaUpstreamExpress([String(transactionId || ""), String(txn?.reference || ""), String(checkId)], minAmount, actor.id, txn?.listingId);
    if (!payCheck.verified) {
      res.status(402).json({
        error: payCheck.error || "Mobile Money transaction has not settled on the payment gateway yet. Complete the prompt on your phone and retry."
      });
      return;
    }
    if (txn) {
      txn.status = "successful";
      txn.notes = `${txn.notes || ""} | Verified upstream (${payCheck.transactionId})`;
      db.persist();
    }
    const liveListing = await finalizePaidAd(checkId, txn, actor);
    if (!liveListing) {
      res.status(400).json({ error: "Could not finalize advertisement after gateway verification." });
      return;
    }
    res.json({
      success: true,
      verified: true,
      status: "successful",
      transaction: txn,
      listing: liveListing,
      message: `Payment authorized and advertisement "${liveListing.title}" is published.`
    });
  });
  app.get("/api/webhooks/jjuma", (_req, res) => {
    res.status(200).json({
      status: "ok",
      endpoint: "/api/webhooks/jjuma",
      configured: Boolean(JJUMA_CONFIG.secretSigningKey)
    });
  });
  app.post("/api/webhooks/jjuma", async (req, res) => {
    if (!JJUMA_CONFIG.secretSigningKey) {
      res.status(503).json({ error: "JJUMA_WEBHOOK_SECRET is not configured on the server." });
      return;
    }
    const sigRaw = String(req.headers["x-jjuma-signature"] || req.headers["x-signature"] || "").trim();
    if (!sigRaw) {
      res.status(401).json({ error: "Missing webhook signature" });
      return;
    }
    const timestampHeader = String(req.headers["x-jjuma-timestamp"] || "").trim();
    if (timestampHeader) {
      const tsMs = Date.parse(timestampHeader);
      if (Number.isNaN(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1e3) {
        res.status(401).json({ error: "Stale or invalid webhook timestamp" });
        return;
      }
    }
    const rawBuf = Buffer.isBuffer(req.rawBody) ? req.rawBody : Buffer.from(JSON.stringify(req.body || {}), "utf8");
    const signedPayload = timestampHeader ? `${timestampHeader}.${rawBuf.toString("utf8")}` : rawBuf;
    const computedHex = crypto5.createHmac("sha256", JJUMA_CONFIG.secretSigningKey).update(signedPayload).digest("hex");
    const suppliedHex = sigRaw.replace(/^sha256=/i, "").trim().toLowerCase();
    const expectedBuf = Buffer.from(computedHex, "hex");
    const suppliedBuf = /^[0-9a-f]+$/.test(suppliedHex) && suppliedHex.length === computedHex.length ? Buffer.from(suppliedHex, "hex") : null;
    if (!suppliedBuf || !crypto5.timingSafeEqual(expectedBuf, suppliedBuf)) {
      res.status(401).json({ error: "Invalid webhook signature" });
      return;
    }
    const event = req.body;
    const eventName = String(req.headers["x-jjuma-event"] || event?.event || "").trim().toLowerCase();
    const eventId = String(event?.event_id || req.headers["x-jjuma-delivery-id"] || "").trim();
    const eventData = event?.data || event;
    if (eventName === "webhook.test") {
      res.status(200).json({ status: "ok", received: true, test: true, signatureVerified: true });
      return;
    }
    if (eventId && db.hasProcessedWebhookEvent(eventId)) {
      res.status(200).json({ status: "ok", duplicate: true, eventId });
      return;
    }
    const dataType = String(eventData?.type || "").toLowerCase();
    const isWithdrawalEvent = eventName.startsWith("withdrawal.") || eventName.startsWith("payout.") || eventName.startsWith("transfer.") || dataType === "third_party_payout" || dataType === "withdrawal" || dataType === "payout" || Boolean(eventData?.payout_status);
    if (isWithdrawalEvent) {
      const jjumaId = String(eventData?.id || "").trim();
      const merchantRef = String(eventData?.merchant_reference || eventData?.reference || "").trim();
      const idemKey = String(eventData?.idempotency_key || "").trim();
      const matched = db.findAmbassadorWithdrawalByReference(jjumaId) || db.findAmbassadorWithdrawalByReference(merchantRef) || db.findAmbassadorWithdrawalByReference(idemKey);
      if (matched) {
        let authData = eventData;
        const verifyTarget = jjumaId || merchantRef || idemKey || matched.jjumaReference || matched.transactionRef || matched.id;
        if (JJUMA_CONFIG.payoutSecretKey && verifyTarget) {
          const verified = await lookupExpressJjumaPayout(verifyTarget, dataType === "withdrawal" ? "withdrawal" : "payout");
          if (verified.ok && verified.data) {
            authData = verified.data;
          }
        }
        const nextStatus = mapExpressJjumaPayoutStatus(
          authData?.status || eventData?.status,
          authData?.provider_confirmed ?? eventData?.provider_confirmed,
          authData?.payout_status || eventData?.payout_status
        );
        const failureReasonRaw = authData?.failure_reason || eventData?.failure_reason || authData?.reason || eventData?.reason || (["failed", "rejected", "cancelled"].includes(nextStatus) ? authData?.message || eventData?.message || authData?.error || eventData?.error || "Payout failed at JjumaPay" : "");
        db.reconcileAmbassadorWithdrawalFromJjuma({
          withdrawalId: matched.id,
          nextStatus,
          payoutStatus: String(authData?.payout_status || eventData?.payout_status || ""),
          jjumaReference: String(authData?.id || jjumaId || matched.jjumaReference || ""),
          jjumaFailureReason: failureReasonRaw ? sanitizeServerText(failureReasonRaw, 280) : void 0,
          jjumaFeeUgx: typeof authData?.total_fee === "number" ? authData.total_fee : matched.jjumaFeeUgx,
          adminNote: sanitizeServerText(
            failureReasonRaw || matched.adminNote || `Webhook ${eventName || "update"}: ${nextStatus}`,
            280
          ),
          actorId: "webhook_jjuma",
          actorName: `JjumaPay Webhook (${eventName || "payout"})`
        });
      }
      if (eventId) db.recordProcessedWebhookEvent(eventId);
      res.status(200).json({ status: "ok", received: true, signatureVerified: true, event: eventName });
      return;
    }
    const status = (eventData?.status || event?.status || "").toLowerCase();
    const txnId = eventData?.transaction_id || eventData?.id;
    const ref = eventData?.reference || event?.reference;
    if (status === "success" || status === "successful" || status === "completed" || status === "paid") {
      const payments = db.getPayments();
      const match = payments.find(
        (p) => txnId && (p.id === txnId || p.notes?.includes(txnId)) || ref && (p.reference === ref || p.notes?.includes(ref))
      );
      if (match) {
        if (String(match.listingId || "").startsWith("sub_intent_")) {
          const modeMatch = String(match.notes || "").match(/SubMode:(purchase|renewal|upgrade)/i);
          const subMode = modeMatch ? modeMatch[1].toLowerCase() : "purchase";
          const actSub = db.activateOrUpdateSubscription({
            userId: match.sellerId,
            userName: match.sellerName,
            userPhone: match.accountOrPhone,
            packageId: match.packageId,
            mode: subMode,
            paymentReference: String(ref || match.reference || txnId),
            transactionId: String(txnId || match.id),
            amountUgx: Number(match.amountUgx || 0)
          });
          if (actSub.ok && !actSub.alreadyActivated && Number(match.amountUgx || 0) > 0) {
            db.recordAmbassadorCommission({
              buyerId: match.sellerId,
              buyerName: match.sellerName,
              paymentId: String(txnId || match.id),
              packageId: match.packageId || "agent",
              packageName: match.packageName,
              amountUgx: Number(match.amountUgx)
            });
          }
          match.status = "successful";
          match.completedAt = match.completedAt || (/* @__PURE__ */ new Date()).toISOString();
          db.persist();
          void syncPaymentToD1({ ...match, status: "successful" }).catch(() => false);
        } else {
          void finalizePaidAd(match.id, match).then(() => syncPaymentToD1({ ...match, status: "successful" }).catch(() => false)).catch(() => {
          });
        }
      } else {
        const pendingLock = db.getPendingSubscriptionLock([String(txnId || ""), String(ref || "")]);
        if (pendingLock && pendingLock.subscriptionId.startsWith("pending_intent_")) {
          const lockUser = db.getUser(pendingLock.userId);
          const payAmt = Number(eventData?.source_amount ?? eventData?.amount ?? 0);
          const actPendingSub = db.activateOrUpdateSubscription({
            userId: pendingLock.userId,
            userEmail: lockUser?.email,
            userName: lockUser?.businessName || lockUser?.name || "Subscriber",
            userPhone: lockUser?.phone || "",
            packageId: pendingLock.packageId,
            mode: "purchase",
            paymentReference: String(ref || txnId),
            transactionId: String(txnId || ""),
            amountUgx: Number.isFinite(payAmt) && payAmt > 0 ? payAmt : 0
          });
          if (actPendingSub.ok && !actPendingSub.alreadyActivated && Number.isFinite(payAmt) && payAmt > 0) {
            db.recordAmbassadorCommission({
              buyerUser: lockUser,
              buyerId: pendingLock.userId,
              buyerName: lockUser?.name || "Subscriber",
              paymentId: String(txnId || ref || pendingLock.subscriptionId),
              packageId: pendingLock.packageId || "agent",
              amountUgx: payAmt
            });
          }
        } else if (txnId && getD1Config().configured) {
          const payAmt = Number(eventData?.source_amount ?? eventData?.amount ?? 0);
          void syncPaymentToD1({
            id: `webhook_${String(txnId)}`,
            reference: String(ref || txnId),
            amountUgx: Number.isFinite(payAmt) && payAmt > 0 ? payAmt : 0,
            currency: "UGX",
            provider: "jjuma_pay",
            status: "successful",
            webhookVerified: true,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          }).catch(() => false);
        }
      }
    }
    if (eventId) db.recordProcessedWebhookEvent(eventId);
    res.status(200).json({ status: "ok", received: true, signatureVerified: true });
  });
  app.get("/api/payments", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const { sellerId, status } = req.query;
    if (isAdminToken(auth)) {
      const localPayments = db.getPayments({ sellerId, status });
      const d1Payments = getD1Config().configured ? await getPaymentsFromD1().catch(() => []) : [];
      const map = /* @__PURE__ */ new Map();
      for (const p of localPayments) map.set(p.id, p);
      for (const p of d1Payments) map.set(p.id, p);
      res.json(Array.from(map.values()));
    } else {
      const localPayments = db.getPayments({ sellerId: actor.id, status });
      const d1Payments = getD1Config().configured ? await getPaymentsFromD1(actor.id).catch(() => []) : [];
      const map = /* @__PURE__ */ new Map();
      for (const p of localPayments) map.set(p.id, p);
      for (const p of d1Payments) map.set(p.id, p);
      res.json(Array.from(map.values()));
    }
  });
  app.get("/api/wanted-requests", async (req, res) => {
    const { categoryId, district, search } = req.query;
    const cacheKey = `wanted:${String(categoryId || "")}:${String(district || "")}:${String(search || "")}`;
    await sendFastPublicJson(
      req,
      res,
      cacheKey,
      () => db.getWantedRequests({
        categoryId,
        district,
        search
      })
    );
  });
  app.post("/api/wanted-requests", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canPostWanted === false)) {
      res.status(403).json({ error: "Posting wanted requests is currently disabled for your account." });
      return;
    }
    const { title, description, categoryId, district, budgetUgx } = req.body || {};
    const cleanTitle = sanitizeServerText(title, 180);
    const cleanDesc = sanitizeServerText(description, 2e3);
    const cleanDistrict = sanitizeServerText(district, 100);
    if (!cleanTitle || !categoryId || !cleanDistrict) {
      res.status(400).json({ error: "Title, category, and district are required" });
      return;
    }
    if (containsDangerousServerMarkup(cleanTitle) || containsDangerousServerMarkup(cleanDesc)) {
      res.status(400).json({ error: "Invalid characters or markup detected in wanted request." });
      return;
    }
    const cat = db.getCategory(categoryId);
    const created = db.createWantedRequest({
      buyerId: actor.id,
      buyerName: actor.name,
      buyerPhone: actor.phone,
      buyerWhatsapp: actor.whatsapp,
      title: cleanTitle,
      description: cleanDesc,
      categoryId,
      categoryName: cat ? cat.name : "General",
      district: cleanDistrict,
      budgetUgx: budgetUgx && Number.isFinite(Number(budgetUgx)) ? Math.max(0, Number(budgetUgx)) : void 0,
      status: "active"
    });
    db.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "CREATE_WANTED_REQUEST",
      targetType: "listing",
      targetId: created.id,
      details: `Created buyer wanted request: ${created.title}`
    });
    await pushWantedRequestToFirestore(created);
    res.status(201).json(created);
  });
  app.get("/api/conversations", (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    res.json(db.getConversations(actor.id));
  });
  app.post("/api/conversations", (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canMessage === false)) {
      res.status(403).json({ error: "Messaging is currently disabled for your account." });
      return;
    }
    const listingId = String(req.body?.listingId || "").trim();
    const message = sanitizeServerText(req.body?.message, 2e3);
    if (!listingId || !message) {
      res.status(400).json({ error: "listingId and message are required" });
      return;
    }
    if (containsDangerousServerMarkup(message)) {
      res.status(400).json({ error: "Invalid characters or markup detected in message." });
      return;
    }
    try {
      const conv = db.createConversation(listingId, actor, message);
      res.status(201).json(conv);
    } catch {
      res.status(400).json({ error: "Unable to start conversation for this listing." });
    }
  });
  app.post("/api/conversations/:id/messages", (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canMessage === false)) {
      res.status(403).json({ error: "Messaging is currently disabled for your account." });
      return;
    }
    const { id } = req.params;
    const text = sanitizeServerText(req.body?.text, 2e3);
    if (!text) {
      res.status(400).json({ error: "Text is required" });
      return;
    }
    if (containsDangerousServerMarkup(text)) {
      res.status(400).json({ error: "Invalid characters or markup detected in message." });
      return;
    }
    const convList = db.getConversations(actor.id);
    const existingConv = convList.find((c) => c.id === id);
    if (!existingConv && !isAdminToken(auth)) {
      res.status(403).json({ error: "Access denied to this conversation" });
      return;
    }
    const updated = db.addMessage(id, actor, text);
    if (!updated) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }
    res.json(updated);
  });
  app.get("/api/reports", (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: "Admin permission required" });
      return;
    }
    res.json(db.getReports());
  });
  app.post("/api/reports", async (req, res) => {
    const actor = getActor(req);
    const auth = req.firebaseAuth;
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ error: "Suspended or banned accounts cannot submit listing reports." });
      return;
    }
    const listingId = String(req.body?.listingId || "").trim();
    const rawReason = sanitizeServerText(req.body?.reason, 120) || "other";
    const ALLOWED_REPORT_REASONS = [
      "fraud",
      "inappropriate",
      "misleading_price",
      "other",
      "prohibited",
      "spam_duplicate"
    ];
    const reason = ALLOWED_REPORT_REASONS.includes(rawReason) ? rawReason : "other";
    const details = sanitizeServerText(req.body?.details, 1500) || "Flagged for moderation";
    if (containsDangerousServerMarkup(rawReason) || containsDangerousServerMarkup(details)) {
      res.status(400).json({ error: "Invalid characters or markup detected in report." });
      return;
    }
    const listing = db.getListing(listingId);
    if (!listing) {
      res.status(404).json({ error: "Listing not found" });
      return;
    }
    const report = db.createReport({
      listingId,
      listingTitle: listing.title,
      reporterId: actor.id,
      reporterName: actor.name,
      reason,
      details
    });
    await pushReportToFirestore(report);
    res.status(201).json(report);
  });
  app.put("/api/reports/:id", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Admin only" });
      return;
    }
    const updated = db.updateReport(req.params.id, req.body, actor);
    if (!updated) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    await pushReportToFirestore(updated);
    res.json(updated);
  });
  const resolveSubscriptionLookupIds = (auth, actor, reqUserId, callerIsAdmin) => {
    if (callerIsAdmin && reqUserId) return [reqUserId];
    const emailsToMatch = /* @__PURE__ */ new Set();
    if ((auth.emailVerified || callerIsAdmin) && auth.email) {
      emailsToMatch.add(auth.email.trim().toLowerCase());
    }
    if (actor.email) {
      emailsToMatch.add(actor.email.trim().toLowerCase());
    }
    const emailMatchedIds = emailsToMatch.size > 0 ? db.getPackageSubscriptions().filter((s) => s.userEmail && emailsToMatch.has(String(s.userEmail).trim().toLowerCase())).map((s) => String(s.userId || "").trim()).filter(Boolean) : [];
    return Array.from(
      new Set([actor.id, auth.uid, ...emailMatchedIds].map((v) => String(v || "").trim()).filter(Boolean))
    );
  };
  app.get("/api/subscriptions/me", (req, res) => {
    const auth = req.firebaseAuth;
    const authJwkUnavailable = Boolean(req.firebaseAuthJwkUnavailable);
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    if (authJwkUnavailable) {
      res.status(503).json({
        success: false,
        configured: true,
        code: "TOKEN_VERIFICATION_UNAVAILABLE",
        error: "Authentication verification service is temporarily unavailable. Please retry."
      });
      return;
    }
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ success: false, error: "Authentication required" });
      return;
    }
    const reqUserId = String(req.query.userId || "").trim();
    const targetIds = resolveSubscriptionLookupIds(auth, actor, reqUserId, callerIsAdmin);
    const summary = db.computeUserSubscriptionSummary(targetIds);
    res.setHeader("Cache-Control", "private, no-store, no-cache, max-age=0, must-revalidate");
    res.json({ success: true, configured: true, summary });
  });
  app.post("/api/subscriptions/activate", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ success: false, error: "Authentication required" });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ success: false, error: "Suspended or banned accounts cannot purchase subscriptions." });
      return;
    }
    const body = req.body || {};
    const liveSettings = db.getSettings();
    const pkgMap = normalizePackagesMap(liveSettings.packages, liveSettings);
    const rawPkg = String(body.packageId || "").trim();
    const normPkgKey = rawPkg === "business" || rawPkg === "business_pro_pack" ? "business_pro" : rawPkg === "bronze" ? "agent" : rawPkg;
    const pkg = pkgMap[normPkgKey];
    if (!pkg || !isEligibleSubscriptionPackage(pkg.id, pkg)) {
      res.status(400).json({ success: false, error: "Subscription is only available for Bronze, Business Pro Pack, Business Golden, and Diamond." });
      return;
    }
    if (pkg.isActive === false && !callerIsAdmin) {
      res.status(400).json({ success: false, error: `Package "${pkg.name}" is currently inactive.` });
      return;
    }
    const mode = body.mode === "renewal" || body.mode === "upgrade" ? body.mode : "purchase";
    const requiredFee = mode === "renewal" ? Math.max(100, Number(pkg.renewalFeeUgx ?? pkg.feeUgx ?? 1e4)) : Math.max(100, Number(pkg.feeUgx ?? 2e4));
    let verifiedAmount = requiredFee;
    let verifiedTxnId = String(body.transactionId || body.jjumaTransactionId || "").trim();
    let verifiedRef = String(body.paymentReference || body.jjumaReference || verifiedTxnId || "").trim();
    if (!callerIsAdmin) {
      const payCheck = await verifyJjumaUpstreamExpress(
        [verifiedTxnId, verifiedRef],
        requiredFee,
        actor.id,
        void 0,
        { clientRequestId: body.clientRequestId, referenceCode: body.referenceCode }
      );
      if (!payCheck.verified) {
        res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || "Verified JjumaPay payment is required." });
        return;
      }
      verifiedAmount = payCheck.amountUgx;
      verifiedTxnId = payCheck.transactionId || verifiedTxnId;
      verifiedRef = payCheck.reference || verifiedRef || verifiedTxnId;
    } else if (!verifiedRef) {
      verifiedRef = `ADMIN-SUB-${Date.now()}`;
    }
    const targetUserId = callerIsAdmin && body.userId ? String(body.userId).trim() : actor.id;
    const result = db.activateOrUpdateSubscription({
      userId: targetUserId,
      userEmail: String(body.userEmail || actor.email || ""),
      userName: String(body.userName || actor.businessName || actor.name || "Subscriber"),
      userPhone: String(body.userPhone || actor.phone || ""),
      packageId: pkg.id,
      mode,
      paymentReference: verifiedRef,
      transactionId: verifiedTxnId,
      amountUgx: verifiedAmount,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: callerIsAdmin ? "admin" : "seller"
    });
    if (!result.ok) {
      res.status(409).json({ success: false, error: result.conflictError || "Duplicate payment reference." });
      return;
    }
    const payId = `pay_sub_${verifiedTxnId || verifiedRef}_${verifiedAmount}`;
    if (verifiedAmount > 0 && !db.getPayments().some((p) => p.id === payId)) {
      db.createPayment({
        reference: verifiedRef,
        listingId: result.subscription.id,
        listingTitle: `${pkg.name} Subscription`,
        sellerId: targetUserId,
        sellerName: String(body.userName || actor.businessName || actor.name || "Subscriber"),
        amountUgx: verifiedAmount,
        currency: "UGX",
        provider: "jjuma_pay",
        accountOrPhone: String(body.userPhone || actor.phone || ""),
        status: "successful",
        packageId: pkg.id,
        packageName: pkg.name,
        idempotencyKey: payId
      });
    }
    publicApiCache.clear();
    const summary = db.computeUserSubscriptionSummary(targetUserId);
    res.json({
      success: true,
      alreadyActivated: Boolean(result.alreadyActivated),
      subscription: result.subscription,
      summary
    });
  });
  app.post("/api/subscriptions/repost", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ success: false, error: "Authentication required" });
      return;
    }
    const listingId = String(req.body?.listingId || req.body?.id || "").trim();
    if (!listingId) {
      res.status(400).json({ success: false, error: "listingId is required" });
      return;
    }
    const existing = db.getListing(listingId);
    if (!existing) {
      res.status(404).json({ success: false, error: "Listing not found." });
      return;
    }
    if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
      res.status(403).json({ success: false, error: "You can only repost your own products." });
      return;
    }
    const ownerId = String(existing.sellerId || actor.id);
    const subSummary = db.computeUserSubscriptionSummary(ownerId);
    if (!subSummary.isActive || !subSummary.subscription) {
      res.status(403).json({
        success: false,
        code: subSummary.isExpired ? "SUBSCRIPTION_EXPIRED" : "SUBSCRIPTION_REQUIRED",
        error: "An active Bronze, Business Pro Pack, Business Golden, or Diamond subscription is required to repost free."
      });
      return;
    }
    const alreadyActiveSlot = subSummary.activeListingIds.includes(existing.id);
    if (!alreadyActiveSlot && subSummary.availableSlots <= 0) {
      res.status(403).json({
        success: false,
        code: "LISTING_LIMIT_REACHED",
        error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}) for ${subSummary.subscription.packageName}. Delete or replace an existing product first.`
      });
      return;
    }
    const activeSub = subSummary.subscription;
    const priv = subSummary.privileges || {};
    const updated = db.updateListing(existing.id, {
      status: "active",
      packageId: activeSub.packageId,
      subscriptionId: activeSub.id,
      subscriptionPackageId: activeSub.packageId,
      coveredBySubscription: true,
      feePaidUgx: 0,
      isFreeListing: false,
      paymentProvider: "package_subscription",
      isPromoted: Boolean(priv.priorityPlacement ?? true),
      isFeatured: Boolean(priv.featuredBadge),
      expiresAt: activeSub.expiresAt,
      rejectionReason: void 0
    });
    db.recordSubscriptionActivity(ownerId, "reposts", activeSub.id);
    publicApiCache.clear();
    if (updated) await pushListingToFirestore(updated).catch(() => {
    });
    const summary = db.computeUserSubscriptionSummary(ownerId);
    res.json({ success: true, listing: updated, summary });
  });
  app.post("/api/subscriptions/replace", async (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === "usr_guest") {
      res.status(401).json({ success: false, error: "Authentication required" });
      return;
    }
    const targetListingId = String(req.body?.targetListingId || req.body?.replaceListingId || "").trim();
    const rawNew = req.body?.newListing || req.body?.listing || req.body || {};
    if (!targetListingId) {
      res.status(400).json({ success: false, error: "targetListingId is required" });
      return;
    }
    const existing = db.getListing(targetListingId);
    if (!existing) {
      res.status(404).json({ success: false, error: "Target listing to replace was not found." });
      return;
    }
    if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
      res.status(403).json({ success: false, error: "You can only replace your own products." });
      return;
    }
    const ownerId = String(existing.sellerId || actor.id);
    const subSummary = db.computeUserSubscriptionSummary(ownerId);
    if (!subSummary.isActive || !subSummary.subscription) {
      res.status(403).json({
        success: false,
        code: subSummary.isExpired ? "SUBSCRIPTION_EXPIRED" : "SUBSCRIPTION_REQUIRED",
        error: "An active subscription package is required to replace products."
      });
      return;
    }
    const cleanTitle = sanitizeServerText(rawNew.title, 180);
    const cleanDesc = sanitizeServerText(rawNew.description, 5e3);
    const cleanDistrict = sanitizeServerText(rawNew.district, 100);
    const cleanTown = sanitizeServerText(rawNew.town, 120);
    const parsedPrice = Number(rawNew.price);
    if (!cleanTitle || cleanTitle.length < 3 || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
      res.status(400).json({ success: false, error: "Valid replacement product title, price, and district are required." });
      return;
    }
    if (containsDangerousServerMarkup(cleanTitle) || containsDangerousServerMarkup(cleanDesc) || containsDangerousServerMarkup(cleanDistrict)) {
      res.status(400).json({ success: false, error: "Invalid characters detected." });
      return;
    }
    let nextImages = Array.isArray(rawNew.images) && rawNew.images.length > 0 ? rawNew.images.slice(0, 15) : existing.images;
    if (nextImages.some((u) => typeof u === "string" && u.startsWith("data:"))) {
      const up = await storeImagesCloudflareOrFallback(nextImages, "ad", { allowLocalDiskFallback: true, ownerUid: auth.uid });
      if (up.error) {
        res.status(400).json({ success: false, error: up.error });
        return;
      }
      nextImages = up.urls;
    }
    const activeSub = subSummary.subscription;
    const priv = subSummary.privileges || {};
    const cat = db.getCategory(String(rawNew.categoryId || existing.categoryId));
    await deleteListingImagesAndRecord(existing);
    db.deleteListing(existing.id, actor);
    void deleteListingFromD1(existing.id).catch(() => false);
    const replacement = db.createListing({
      sellerId: ownerId,
      sellerName: sanitizeServerText(rawNew.sellerName || existing.sellerName || actor.name, 120),
      sellerPhone: sanitizeServerText(rawNew.sellerPhone || existing.sellerPhone || actor.phone, 40),
      sellerWhatsapp: sanitizeServerText(rawNew.sellerWhatsapp || existing.sellerWhatsapp || "", 40),
      sellerVerified: actor.isVerified || existing.sellerVerified || false,
      categoryId: String(rawNew.categoryId || existing.categoryId),
      categoryName: sanitizeServerText(cat?.name || rawNew.categoryName || existing.categoryName || "General", 80),
      subcategory: sanitizeServerText(rawNew.subcategory || existing.subcategory || "General", 80),
      title: cleanTitle,
      description: cleanDesc,
      price: parsedPrice,
      priceType: rawNew.priceType || "fixed",
      condition: rawNew.condition || "used_good",
      district: cleanDistrict,
      town: cleanTown,
      images: nextImages,
      attributes: sanitizeServerAttributes(rawNew.attributes),
      status: "active",
      packageId: activeSub.packageId,
      feePaidUgx: 0,
      isFreeListing: false,
      coveredBySubscription: true,
      subscriptionId: activeSub.id,
      subscriptionPackageId: activeSub.packageId,
      paymentProvider: "package_subscription",
      isPromoted: Boolean(priv.priorityPlacement ?? true),
      isFeatured: Boolean(priv.featuredBadge)
    });
    db.updateListing(replacement.id, { expiresAt: activeSub.expiresAt });
    replacement.expiresAt = activeSub.expiresAt;
    db.recordSubscriptionActivity(ownerId, "replaces", activeSub.id);
    publicApiCache.clear();
    await pushListingToFirestore(replacement).catch(() => {
    });
    const summary = db.computeUserSubscriptionSummary(ownerId);
    res.json({ success: true, replacedId: existing.id, listing: replacement, summary });
  });
  app.get("/api/admin/subscriptions", (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ success: false, error: "Admin permission required" });
      return;
    }
    const overview = db.getAdminSubscriptionOverview();
    res.json({ success: true, configured: true, overview });
  });
  app.post("/api/admin/subscriptions/manage", (req, res) => {
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ success: false, error: "Admin permission required" });
      return;
    }
    const result = db.adminManageSubscription({
      actionType: String(req.body?.actionType || "").trim(),
      subscriptionId: String(req.body?.subscriptionId || "").trim(),
      userId: String(req.body?.userId || "").trim(),
      packageId: req.body?.packageId ? String(req.body.packageId).trim() : void 0,
      extendDays: req.body?.extendDays ? Number(req.body.extendDays) : void 0,
      listingLimit: req.body?.listingLimit ? Number(req.body.listingLimit) : void 0,
      status: req.body?.status,
      note: req.body?.note ? sanitizeServerText(req.body.note, 200) : void 0,
      actor
    });
    if (!result.ok) {
      res.status(400).json({ success: false, error: result.error });
      return;
    }
    publicApiCache.clear();
    res.json({ success: true, subscription: result.subscription });
  });
  app.get("/api/admin/stats", (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Admin only" });
      return;
    }
    res.json(db.getAdminStats());
  });
  app.get("/api/admin/audit-logs", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: "Admin only" });
      return;
    }
    const ucfg = getUsersD1Config();
    if (!ucfg.configured) {
      if (ACCOUNT_WORKER_BASE.startsWith("https://") && typeof req.headers.authorization === "string" && req.headers.authorization.trim()) {
        try {
          const upstream = await fetch(`${ACCOUNT_WORKER_BASE}/api/d1?action=audit-logs`, {
            method: "GET",
            headers: {
              Accept: "application/json",
              Authorization: req.headers.authorization.trim()
            },
            signal: AbortSignal.timeout(7e3)
          });
          if (upstream.ok) {
            const data = await upstream.json().catch(() => null);
            if (Array.isArray(data?.auditLogs)) {
              const map2 = /* @__PURE__ */ new Map();
              for (const l of db.getAuditLogs()) map2.set(l.id, l);
              for (const l of data.auditLogs) if (l?.id) map2.set(l.id, l);
              res.json(Array.from(map2.values()));
              return;
            }
          }
        } catch {
        }
      }
      res.json(db.getAuditLogs());
      return;
    }
    const d1Logs = await getAuditLogsFromD1().catch(() => []);
    const map = /* @__PURE__ */ new Map();
    for (const l of db.getAuditLogs()) map.set(l.id, l);
    for (const l of d1Logs) if (l?.id) map.set(l.id, l);
    res.json(Array.from(map.values()));
  });
  app.get("/api/admin/worker-code", (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ success: false, error: "Verified administrator token required." });
      return;
    }
    const target = String(req.query.target || "account").trim().toLowerCase();
    const allowedTargets = {
      account: { relPath: "cloudflare/account-worker.js", filename: "account-worker.js" },
      public: { relPath: "cloudflare/worker.js", filename: "worker.js" }
    };
    const spec = allowedTargets[target];
    if (!spec) {
      res.status(400).json({ success: false, error: 'Target must be "account" or "public".' });
      return;
    }
    const absPath = path3.resolve(process.cwd(), spec.relPath);
    if (!fs3.existsSync(absPath)) {
      res.status(404).json({ success: false, error: `Bundle file ${spec.filename} is not built yet.` });
      return;
    }
    const code = fs3.readFileSync(absPath, "utf-8");
    if (String(req.query.download || "") === "1") {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${spec.filename}"`);
      res.setHeader("Cache-Control", "no-store");
      res.status(200).send(code);
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.json({
      success: true,
      filename: spec.filename,
      sizeBytes: Buffer.byteLength(code, "utf-8"),
      code
    });
  });
  async function flushBufferedMetricsToStoreAndD1() {
    if (bufferedListingMetrics.size === 0) return 0;
    const snapshot = {};
    for (const [id, rec] of bufferedListingMetrics.entries()) {
      snapshot[id] = { ...rec };
    }
    bufferedListingMetrics.clear();
    const updatedAds = db.applyBufferedListingMetrics(snapshot);
    if (updatedAds.length > 0 && getD1Config().configured) {
      for (const ad of updatedAds) {
        await syncListingToD1(ad).catch(() => false);
      }
    }
    return updatedAds.length;
  }
  async function syncFirebaseAndBackend(force = false) {
    if (inFlightCloudflarePull) {
      return inFlightCloudflarePull;
    }
    const now = Date.now();
    if (!force && hasSyncedCloudflareOnce && now - lastCloudflarePullAt < CLOUDFLARE_CACHE_TTL_MS) {
      return { pulled: 0, pushed: 0 };
    }
    inFlightCloudflarePull = (async () => {
      let pulled = 0;
      const pushed = 0;
      try {
        await flushBufferedMetricsToStoreAndD1().catch(() => 0);
        let authoritativeListingIds = null;
        if (getD1Config().configured) {
          const [d1Settings, d1Cats, d1Listings, d1Wanted, d1Reports, d1Users] = await Promise.all([
            getSettingsFromD1().catch(() => null),
            getCategoriesFromD1().catch(() => []),
            getListingsFromD1().catch(() => []),
            getWantedRequestsFromD1().catch(() => []),
            getReportsFromD1().catch(() => []),
            getAllUsersFromD1().catch(() => [])
          ]);
          if (d1Settings && db.upsertSettingsFromSync(d1Settings)) pulled++;
          for (const c of d1Cats) if (db.upsertCategoryFromSync(c)) pulled++;
          if (d1Listings.length > 0) {
            authoritativeListingIds = new Set(d1Listings.map((a) => a.id));
          }
          for (const ad of d1Listings) if (db.upsertListingFromSync(ad)) pulled++;
          for (const w of d1Wanted) if (db.upsertWantedRequestFromSync(w)) pulled++;
          for (const r of d1Reports) if (db.upsertReportFromSync(r)) pulled++;
          for (const u of d1Users) db.upsertUserRecord(u);
        } else {
          const publicWorkerBase = (process.env.VITE_MEDIA_ORIGIN || "https://www.kumpimarketuganda.com").trim().replace(/\/+$/, "");
          const fetchPublicJson = async (action) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 6500);
            try {
              const r = await fetch(`${publicWorkerBase}/api/d1?action=${encodeURIComponent(action)}&fresh=1`, {
                headers: { Accept: "application/json" },
                signal: controller.signal
              });
              if (!r.ok) return null;
              return await r.json().catch(() => null);
            } catch {
              return null;
            } finally {
              clearTimeout(timer);
            }
          };
          const [pubSettings, pubCats, pubListings, pubWanted] = await Promise.all([
            fetchPublicJson("settings"),
            fetchPublicJson("categories"),
            fetchPublicJson("listings"),
            fetchPublicJson("wanted")
          ]);
          if (pubSettings?.settings && db.upsertSettingsFromSync(pubSettings.settings)) pulled++;
          if (Array.isArray(pubCats?.categories)) {
            for (const c of pubCats.categories) if (db.upsertCategoryFromSync(c)) pulled++;
          }
          if (pubListings?.success && Array.isArray(pubListings?.listings)) {
            authoritativeListingIds = new Set(pubListings.listings.map((a) => a.id));
            for (const ad of pubListings.listings) if (db.upsertListingFromSync(ad)) pulled++;
          }
          if (Array.isArray(pubWanted?.wantedRequests)) {
            for (const w of pubWanted.wantedRequests) if (db.upsertWantedRequestFromSync(w)) pulled++;
          }
        }
        if (authoritativeListingIds && authoritativeListingIds.size > 0) {
          for (const existing of db.getAllListingsRaw()) {
            if (!existing?.id || authoritativeListingIds.has(existing.id)) continue;
            const hasLocalFile = Array.isArray(existing.images) && existing.images.some((u) => {
              if (typeof u !== "string") return false;
              if (u.startsWith("/uploads/")) {
                const p = path3.resolve(UPLOADS_DIR, path3.basename(u));
                return p.startsWith(UPLOADS_DIR + path3.sep) && fs3.existsSync(p);
              }
              return false;
            });
            if (!hasLocalFile) {
              db.removeListingFromSync(existing.id);
            }
          }
        }
        hasSyncedCloudflareOnce = true;
        lastCloudflarePullAt = Date.now();
        if (pulled > 0 || force) {
          publicApiCache.clear();
        }
        syncStats.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
        syncStats.lastPulledCount = pulled;
        syncStats.lastPushedCount = pushed;
        syncStats.lastError = null;
        return { pulled, pushed };
      } catch (err) {
        syncStats.lastError = err?.message || "Sync failed";
        return { pulled, pushed, error: syncStats.lastError || void 0 };
      } finally {
        inFlightCloudflarePull = null;
      }
    })();
    return inFlightCloudflarePull;
  }
  ensureCloudflareCachedFn = syncFirebaseAndBackend;
  app.get("/api/cache/status", (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    res.json({
      success: true,
      hasSyncedCloudflareOnce,
      lastCloudflarePullAt: lastCloudflarePullAt ? new Date(lastCloudflarePullAt).toISOString() : null,
      cacheTtlMs: CLOUDFLARE_CACHE_TTL_MS,
      ramCacheEntries: publicApiCache.size,
      bufferedMetricListings: bufferedListingMetrics.size,
      backendCounts: {
        listings: db.getAllListingsRaw().length,
        boostedListings: getQualifiedBoostedListingsFromStore().length,
        categories: db.getCategories().length,
        wantedRequests: db.getAllWantedRequestsRaw().length
      }
    });
  });
  app.post("/api/cache/refresh", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    publicApiCache.clear();
    const result = await syncFirebaseAndBackend(true);
    res.json({
      success: !result.error,
      ...result,
      refreshedAt: (/* @__PURE__ */ new Date()).toISOString(),
      boostedCount: getQualifiedBoostedListingsFromStore().length,
      listingsCount: db.getAllListingsRaw().length
    });
  });
  app.get("/api/sync/status", (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    res.json({
      ...syncStats,
      hasSyncedCloudflareOnce,
      cacheTtlMs: CLOUDFLARE_CACHE_TTL_MS,
      backendCounts: {
        listings: db.getAllListingsRaw().length,
        categories: db.getCategories().length,
        wantedRequests: db.getAllWantedRequestsRaw().length,
        reports: db.getReports().length
      }
    });
  });
  app.post("/api/sync/firebase", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    const result = await syncFirebaseAndBackend();
    res.json({
      success: !result.error,
      ...result,
      ...syncStats,
      backendCounts: {
        listings: db.getAllListingsRaw().length,
        categories: db.getCategories().length,
        wantedRequests: db.getAllWantedRequestsRaw().length,
        reports: db.getReports().length
      }
    });
  });
  app.post(["/api/sync/push-item", "/api/listings/sync"], async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    const body = req.body || {};
    const type = body.type || "listing";
    const data = body.data || (body.id ? body : null);
    if (!data) {
      res.status(400).json({ error: "Sync payload data is required" });
      return;
    }
    let stored = false;
    let pushedToD1 = false;
    if (type === "listing") {
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canPostAds === false)) {
        res.status(403).json({ error: "Your account is restricted from posting or editing advertisements." });
        return;
      }
      const cleanListing = { ...data };
      if (cleanListing.id) {
        const existingListing = db.getListing(String(cleanListing.id)) || (getD1Config().configured ? await getListingByIdFromD1(String(cleanListing.id)) : null);
        if (existingListing && !callerIsAdmin && existingListing.sellerId !== actor.id && existingListing.sellerId !== auth.uid) {
          res.status(403).json({ error: "Access denied to modify another seller listing" });
          return;
        }
      }
      if (!callerIsAdmin) {
        const liveSettings = db.getSettings();
        const pkgMap = normalizePackagesMap(liveSettings.packages, liveSettings);
        const pkgId = String(cleanListing.packageId || "standard") === "business" ? "business_pro" : String(cleanListing.packageId || "standard");
        const chosenPkg = pkgMap[pkgId];
        if (!chosenPkg || chosenPkg.isActive === false || chosenPkg.allowedAccountTypes === "business" && actor.accountType !== "business") {
          res.status(403).json({ error: "Selected package is not available for your account." });
          return;
        }
        const wantsFree = cleanListing.isFreeListing === true || cleanListing.paymentProvider === "free_posting" || Number(cleanListing.feePaidUgx || 0) === 0;
        const boostDays = Math.max(1, Number(liveSettings.boostBannerDurationDays || 14));
        const isFreeBoost = Boolean(liveSettings.freeBoostEnabled);
        const boostAddon = isFreeBoost ? 0 : Math.max(0, Number(chosenPkg.boostPriceUgx ?? liveSettings.boostPriceUgx ?? 5e3));
        const featAddon = liveSettings.freePostingEnabled ? 0 : Math.max(0, Number(chosenPkg.featuredPriceUgx ?? 1e4));
        const wantsBoost = Boolean(cleanListing.isBoosted);
        const wantsFeat = Boolean(cleanListing.isFeatured);
        if (wantsFree && (!wantsBoost || boostAddon === 0)) {
          if (!liveSettings.freePostingEnabled) {
            res.status(402).json({ error: "Free posting is currently disabled by administrator." });
            return;
          }
          cleanListing.feePaidUgx = 0;
          cleanListing.isFreeListing = true;
          cleanListing.isBoosted = wantsBoost;
          cleanListing.isBannerActive = wantsBoost;
          if (wantsBoost) {
            cleanListing.boostedAt = cleanListing.boostedAt || (/* @__PURE__ */ new Date()).toISOString();
            cleanListing.boostDurationDays = boostDays;
            cleanListing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1e3).toISOString();
          }
        } else {
          if (wantsFree && !liveSettings.freePostingEnabled) {
            res.status(402).json({ error: "Free posting is currently disabled by administrator." });
            return;
          }
          const baseFee = liveSettings.freePostingEnabled ? 0 : Math.max(100, Number(chosenPkg.feeUgx || liveSettings.standardListingFeeUgx || 5e3));
          const reqFee = baseFee + (wantsBoost ? boostAddon : 0) + (wantsFeat && actor.accountType === "business" ? featAddon : 0);
          const payCheck = await verifyJjumaUpstreamExpress([
            String(cleanListing.jjumaTransactionId || ""),
            String(cleanListing.jjumaReference || "")
          ], reqFee, actor.id, cleanListing.id);
          if (!payCheck.verified) {
            res.status(payCheck.replayed ? 409 : 402).json({ error: payCheck.error || "Verified payment required." });
            return;
          }
          cleanListing.feePaidUgx = payCheck.amountUgx;
          cleanListing.isBoosted = wantsBoost && payCheck.amountUgx >= baseFee + boostAddon;
          cleanListing.isBannerActive = cleanListing.isBoosted;
          if (cleanListing.isBoosted) {
            cleanListing.boostedAt = cleanListing.boostedAt || (/* @__PURE__ */ new Date()).toISOString();
            cleanListing.boostDurationDays = boostDays;
            cleanListing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1e3).toISOString();
          }
        }
        cleanListing.sellerId = actor.id;
        cleanListing.sellerVerified = Boolean(actor.isVerified);
      }
      if (Array.isArray(cleanListing.images)) {
        const up = await storeImagesCloudflareOrFallback(cleanListing.images, "ad", { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ error: up.error });
          return;
        }
        cleanListing.images = up.urls;
      }
      stored = db.upsertListingFromSync(cleanListing);
      pushedToD1 = await syncListingToD1(cleanListing);
    } else if (type === "category" && callerIsAdmin) {
      stored = db.upsertCategoryFromSync(data);
      pushedToD1 = await syncCategoryToD1(data);
    } else if (type === "wanted_request") {
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canPostWanted === false)) {
        res.status(403).json({ error: "Account cannot post wanted requests right now." });
        return;
      }
      if (data.id) {
        const existingWanted = db.getAllWantedRequestsRaw().find((x) => x.id === String(data.id));
        if (existingWanted && !callerIsAdmin && existingWanted.buyerId !== actor.id && existingWanted.buyerId !== auth.uid) {
          res.status(403).json({ error: "Access denied to modify another buyer wanted request" });
          return;
        }
      }
      const w = callerIsAdmin ? data : { ...data, buyerId: actor.id };
      stored = db.upsertWantedRequestFromSync(w);
      pushedToD1 = await syncWantedToD1(w);
    } else if (type === "report") {
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
        res.status(403).json({ error: "Suspended or banned accounts cannot submit reports." });
        return;
      }
      if (data.id) {
        const existingReport = db.getReports().find((x) => x.id === String(data.id));
        if (existingReport && !callerIsAdmin && existingReport.reporterId !== actor.id && existingReport.reporterId !== auth.uid) {
          res.status(403).json({ error: "Access denied to modify another user report" });
          return;
        }
      }
      const r = { ...data, reporterId: actor.id };
      stored = db.upsertReportFromSync(r);
      pushedToD1 = await syncReportToD1(r);
    } else if (type === "settings" && callerIsAdmin) {
      stored = db.upsertSettingsFromSync(data);
      pushedToD1 = await syncSettingsToD1(data);
    } else if (type === "user" && (callerIsAdmin || data.id === actor.id || data.id === auth.uid)) {
      const existing = db.getUser(String(data.id));
      if (!callerIsAdmin && (existing?.accountStatus === "suspended" || existing?.accountStatus === "banned")) {
        res.status(403).json({ error: "Suspended or banned accounts cannot modify profile settings." });
        return;
      }
      const nextName = sanitizeServerText(data.name, 120);
      const nextOwnerName = sanitizeServerText(data.ownerFullName, 120);
      const nextBusinessName = sanitizeServerText(data.businessName, 150);
      const nextLocationDetails = sanitizeServerText(data.locationDetails, 200);
      if (containsDangerousServerMarkup(nextName) || containsDangerousServerMarkup(nextOwnerName) || containsDangerousServerMarkup(nextBusinessName) || containsDangerousServerMarkup(nextLocationDetails)) {
        res.status(400).json({ error: "Invalid characters or markup detected in profile fields." });
        return;
      }
      const rawAv = typeof data.avatarUrl === "string" ? data.avatarUrl.trim() : "";
      const safeAv = rawAv && isSafeServerMediaUrl(rawAv) ? rawAv : existing?.avatarUrl || "";
      const safeUser = callerIsAdmin ? data : {
        ...existing || {},
        id: existing?.id || auth.uid,
        email: existing?.email || auth.email || "",
        name: nextName || existing?.name || "",
        ownerFullName: nextOwnerName || existing?.ownerFullName || "",
        phone: sanitizeServerText(data.phone, 50) || existing?.phone || "",
        whatsapp: sanitizeServerText(data.whatsapp, 50) || existing?.whatsapp || "",
        region: sanitizeServerText(data.region, 80) || existing?.region || "",
        district: sanitizeServerText(data.district, 100) || existing?.district || "",
        locationDetails: nextLocationDetails || existing?.locationDetails || "",
        businessName: existing?.accountType === "business" ? nextBusinessName || existing?.businessName || "" : "",
        avatarUrl: safeAv,
        role: existing?.role || "seller",
        accountType: existing?.accountType || "regular",
        isVerified: existing ? Boolean(existing.isVerified) : false,
        accountStatus: existing?.accountStatus || "active",
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true }
      };
      db.upsertUserRecord(safeUser);
      pushedToD1 = await syncUserToD1(safeUser);
      stored = true;
    } else if (type === "conversation") {
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canMessage === false)) {
        res.status(403).json({ error: "Messaging is currently disabled for your account." });
        return;
      }
      const convId = String(data.id || "").trim();
      const existingConv = convId ? db.getConversation(convId) : void 0;
      if (existingConv) {
        const isExistingParticipant = callerIsAdmin || existingConv.buyerId === actor.id || existingConv.sellerId === actor.id || existingConv.buyerId === auth.uid || existingConv.sellerId === auth.uid;
        if (!isExistingParticipant) {
          res.status(403).json({ error: "Access denied to this conversation" });
          return;
        }
      } else if (!callerIsAdmin && data.buyerId !== actor.id && data.sellerId !== actor.id && data.buyerId !== auth.uid && data.sellerId !== auth.uid) {
        res.status(403).json({ error: "Access denied to this conversation" });
        return;
      }
      const safeConv = existingConv && !callerIsAdmin ? { ...data, buyerId: existingConv.buyerId, sellerId: existingConv.sellerId, listingId: existingConv.listingId } : data;
      pushedToD1 = await syncConversationToD1(safeConv);
      stored = true;
    }
    syncStats.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
    res.json({ success: true, storedInBackend: stored, syncedToD1: pushedToD1 });
  });
  async function resolveServerAdminHmacSecret() {
    const envSecret = String(process.env.ADMIN_PANEL_TOKEN_SECRET || "").trim();
    if (envSecret.length >= 16) return envSecret;
    const d1Secret = await getOrCreateAdminHmacSecretFromD1().catch(() => null);
    if (d1Secret && d1Secret.length >= 32) return d1Secret;
    return db.getOrCreateAdminPanelHmacSecret();
  }
  async function loadServerAdminPasscodes() {
    const d1List = await getAdminPasscodesFromD1().catch(() => null);
    if (Array.isArray(d1List)) return d1List;
    return db.getAdminPasscodesRaw();
  }
  function toSafeAdminPasscodeList(records) {
    return records.map(({ passcodeHash: _h, salt: _s, ...safe }) => safe);
  }
  app.get("/api/d1", async (req, res) => {
    const action = String(req.query.action || "").toLowerCase();
    const cfg = getD1Config();
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    const forceFresh = callerIsAdmin && String(req.query.fresh || "") === "1";
    if (forceFresh && ensureCloudflareCachedFn) {
      await syncFirebaseAndBackend(true).catch(() => {
      });
    }
    if (action === "boosted-banner") {
      await sendFastPublicJson(req, res, "d1:boosted-banner", () => ({
        success: true,
        configured: cfg.configured,
        cached: true,
        listings: getQualifiedBoostedListingsFromStore()
      }));
      return;
    }
    if (action === "listings") {
      const statusFilter = String(req.query.status || "").trim().toLowerCase();
      const categoryFilter = String(req.query.categoryId || "").trim();
      const sellerFilter = String(req.query.sellerId || "").trim();
      const requiresAuthScope = Boolean(sellerFilter) || Boolean(statusFilter) && statusFilter !== "active";
      if (requiresAuthScope) {
        if (!auth) {
          res.status(401).json({ success: false, error: "Authentication required" });
          return;
        }
        if (sellerFilter && !callerIsAdmin && sellerFilter !== actor.id && sellerFilter !== auth.uid) {
          res.status(403).json({ success: false, error: "Access denied to another seller dashboard" });
          return;
        }
        if (!sellerFilter && statusFilter && statusFilter !== "active" && !callerIsAdmin) {
          res.status(403).json({ success: false, error: "Admin permission required" });
          return;
        }
      }
      const computeD1Listings = () => {
        const rawListings = db.getAllListingsRaw();
        const listings = rawListings.filter((ad) => {
          if (!sellerFilter && !callerIsAdmin) {
            if (String(ad.status || "").toLowerCase() !== "active") return false;
            const u = ad.sellerId ? db.getUser(ad.sellerId) : void 0;
            if (ad.sellerSuspended === true || u?.accountStatus === "suspended" || u?.accountStatus === "banned") return false;
          } else {
            if (statusFilter && statusFilter !== "all" && String(ad.status || "").toLowerCase() !== statusFilter) return false;
          }
          if (categoryFilter && String(ad.categoryId || "") !== categoryFilter) return false;
          if (sellerFilter && String(ad.sellerId || "") !== sellerFilter) return false;
          return true;
        });
        return { success: true, configured: cfg.configured, cached: true, listings };
      };
      if (!sellerFilter && !callerIsAdmin && (!statusFilter || statusFilter === "active")) {
        await sendFastPublicJson(req, res, `d1:listings:${categoryFilter || "all"}`, computeD1Listings);
        return;
      }
      res.json(computeD1Listings());
      return;
    }
    if (action === "listing") {
      const id = String(req.query.id || "").trim();
      const listing = await resolveListingFromStoreOrRemote(id);
      if (listing && (listing.status !== "active" || isListingSellerRestricted(listing))) {
        if (!auth || !callerIsAdmin && listing.sellerId !== actor.id && listing.sellerId !== auth.uid) {
          res.status(404).json({ success: false, error: "Listing not publicly available" });
          return;
        }
      }
      res.status(listing ? 200 : 404).json({ success: Boolean(listing), configured: cfg.configured, listing });
      return;
    }
    if (action === "categories") {
      await sendFastPublicJson(req, res, "d1:categories", () => ({
        success: true,
        configured: cfg.configured,
        cached: true,
        categories: db.getCategories()
      }));
      return;
    }
    if (action === "settings") {
      await sendFastPublicJson(req, res, "d1:settings", () => ({
        success: true,
        configured: cfg.configured,
        cached: true,
        settings: getNormalizedSettingsPayload(db.getSettings())
      }));
      return;
    }
    if (action === "packages") {
      const computePackages = () => {
        const settings = db.getSettings();
        const packages = normalizePackagesMap(settings?.packages, settings);
        const isBusiness = actor.accountType === "business" || callerIsAdmin;
        const eligiblePackages = Object.values(packages).filter((p) => {
          if (p.isActive === false) return false;
          if (p.isRenewal || p.id === "renew") return false;
          if (p.allowedAccountTypes === "business" && !isBusiness && !isEligibleSubscriptionPackage(p.id, p)) return false;
          return true;
        });
        return { success: true, configured: cfg.configured, cached: true, packages, eligiblePackages };
      };
      if (!callerIsAdmin && actor.accountType !== "business") {
        await sendFastPublicJson(req, res, "d1:packages:public", computePackages);
        return;
      }
      res.json(computePackages());
      return;
    }
    if (action === "user-subscription") {
      const authJwkUnavailable = Boolean(req.firebaseAuthJwkUnavailable);
      if (authJwkUnavailable) {
        res.status(503).json({
          success: false,
          configured: cfg.configured,
          code: "TOKEN_VERIFICATION_UNAVAILABLE",
          error: "Authentication verification service is temporarily unavailable. Please retry."
        });
        return;
      }
      if (!auth || actor.id === "usr_guest") {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const reqUid = String(req.query.userId || "").trim();
      if (reqUid && !callerIsAdmin && reqUid !== actor.id && reqUid !== auth.uid) {
        res.status(403).json({ success: false, error: "Access denied to another user subscription." });
        return;
      }
      const targetIds = resolveSubscriptionLookupIds(auth, actor, reqUid, callerIsAdmin);
      const summary = db.computeUserSubscriptionSummary(targetIds);
      res.setHeader("Cache-Control", "private, no-store, no-cache, max-age=0, must-revalidate");
      res.json({ success: true, configured: cfg.configured, summary });
      return;
    }
    if (action === "admin-subscriptions") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      const overview = db.getAdminSubscriptionOverview();
      res.json({ success: true, configured: cfg.configured, overview });
      return;
    }
    if (action === "ambassador-dashboard") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const reqUid = String(req.query.userId || "").trim();
      const targetUserId = callerIsAdmin && reqUid ? reqUid : actor.id;
      if (actor.id === targetUserId && actor.referredBy) {
        db.ensureAmbassadorReferral(actor);
      }
      await autoSyncActiveExpressJjumaWithdrawals(targetUserId, 3);
      const data = db.getAmbassadorDashboard(targetUserId);
      res.json({
        success: true,
        configured: cfg.configured,
        ...data
      });
      return;
    }
    if (action === "ambassador-payout-quote") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const netParam = toExpressJjumaNetwork(req.query.network);
      const amtParam = Math.floor(Number(req.query.amountUgx || 0));
      const phoneParam = normalizeExpressUgPhone(req.query.phone || actor.phone || "");
      const networksRes = await fetchExpressJjumaMobileNetworks();
      let quoteRes = null;
      if (amtParam > 0 && phoneParam.replace(/\D/g, "").length >= 9) {
        quoteRes = await fetchExpressJjumaPayoutQuote({
          amount: amtParam,
          network: netParam,
          phone: phoneParam,
          name: actor.name || auth.name || "Kumpi Ambassador"
        });
      }
      res.json({
        success: true,
        configured: Boolean(JJUMA_CONFIG.payoutSecretKey),
        supportedNetworks: networksRes.ok ? networksRes.networks : ["MTN", "AIRTEL"],
        networksCheckedLive: Boolean(networksRes.ok),
        quote: quoteRes?.ok ? quoteRes.data : null,
        quoteError: quoteRes && !quoteRes.ok ? quoteRes.error : void 0
      });
      return;
    }
    if (action === "admin-ambassador-overview") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required" });
        return;
      }
      await autoSyncActiveExpressJjumaWithdrawals(void 0, 5);
      const overview = db.getAdminAmbassadorOverview();
      res.json({
        success: true,
        configured: cfg.configured,
        jjumaWithdrawalConfigured: Boolean(JJUMA_CONFIG.payoutSecretKey),
        overview
      });
      return;
    }
    if (action === "wanted") {
      await sendFastPublicJson(req, res, "d1:wanted", () => ({
        success: true,
        configured: cfg.configured,
        cached: true,
        wantedRequests: db.getAllWantedRequestsRaw()
      }));
      return;
    }
    if (action === "user") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const reqId = String(req.query.id || "").trim();
      const reqEmail = String(req.query.email || "").trim().toLowerCase();
      if (!callerIsAdmin) {
        if (reqId && reqId !== auth.uid && actor.id !== reqId) {
          res.status(403).json({ success: false, error: "Access denied to another user profile." });
          return;
        }
        if (reqEmail && auth.email && reqEmail !== auth.email.toLowerCase()) {
          res.status(403).json({ success: false, error: "Access denied to another user profile." });
          return;
        }
      }
      const lookupId = callerIsAdmin ? reqId || auth.uid : reqId || auth.uid;
      const lookupEmail = callerIsAdmin ? reqEmail || void 0 : auth.email;
      let user = cfg.configured ? await getUserFromD1({ id: lookupId, email: lookupEmail }) : null;
      if (!user) {
        user = (lookupId ? db.getUser(lookupId) : void 0) || (lookupEmail ? db.getUserByEmail(lookupEmail) : void 0) || null;
      }
      user = sanitizeUserForResponse(user);
      if (user && user.email?.toLowerCase() === ADMIN_EMAIL) {
        user.role = "admin";
      }
      res.status(user ? 200 : 404).json({ success: Boolean(user), configured: cfg.configured, user });
      return;
    }
    if (action === "users") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      const d1Users = cfg.configured ? await getAllUsersFromD1() : [];
      const merged = /* @__PURE__ */ new Map();
      for (const u of db.getUsers()) merged.set(u.id, sanitizeUserForResponse(u));
      for (const u of d1Users) merged.set(u.id, sanitizeUserForResponse(u));
      res.json({ success: true, configured: cfg.configured, users: Array.from(merged.values()) });
      return;
    }
    if (action === "payments") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const local = callerIsAdmin ? db.getPayments() : db.getPayments({ sellerId: actor.id });
      const d1List = cfg.configured ? await getPaymentsFromD1(callerIsAdmin ? void 0 : actor.id) : [];
      const map = /* @__PURE__ */ new Map();
      for (const p of local) map.set(p.id, p);
      for (const p of d1List) map.set(p.id, p);
      res.json({ success: true, configured: cfg.configured, payments: Array.from(map.values()) });
      return;
    }
    if (action === "reports") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      const reports = cfg.configured ? await getReportsFromD1() : db.getReports();
      res.json({ success: true, configured: cfg.configured, reports });
      return;
    }
    if (action === "audit-logs") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      const ucfg2 = getUsersD1Config();
      if (!ucfg2.configured) {
        if (await tryProxyToAccountWorker(req, res, "audit-logs")) return;
      }
      const localLogs = db.getAuditLogs();
      const d1Logs = ucfg2.configured ? await getAuditLogsFromD1().catch(() => []) : [];
      const map = /* @__PURE__ */ new Map();
      for (const l of localLogs) map.set(l.id, l);
      for (const l of d1Logs) map.set(l.id, l);
      res.json({ success: true, configured: ucfg2.configured, auditLogs: Array.from(map.values()) });
      return;
    }
    if (action === "admin-stats") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      const stats = db.getAdminStats();
      res.json({ success: true, configured: cfg.configured, stats });
      return;
    }
    if (action === "privacy-requests") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (req.query.all === "1" && !callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      const targetUid = callerIsAdmin && req.query.all === "1" ? void 0 : actor.id;
      const localList = db.getPrivacyRequests(targetUid);
      const d1List = cfg.configured ? await getPrivacyRequestsFromD1(targetUid).catch(() => []) : [];
      const map = /* @__PURE__ */ new Map();
      for (const r of localList) map.set(r.id, r);
      for (const r of d1List) map.set(r.id, r);
      res.json({ success: true, configured: cfg.configured, privacyRequests: Array.from(map.values()) });
      return;
    }
    if (action === "export-my-data") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const targetUid = actor.id;
      const rawUserRec = db.getUser(targetUid) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null) || actor;
      const userRec = sanitizeUserForResponse(
        rawUserRec ? { ...rawUserRec, nationalIdNumber: maskServerNin(rawUserRec.nationalIdNumber) } : null
      );
      const myListings = db.getAllListingsRaw().filter((l) => l.sellerId === targetUid || l.sellerId === auth.uid);
      const myWanted = db.getAllWantedRequestsRaw().filter((w) => w.buyerId === targetUid || w.buyerId === auth.uid);
      const myPayments = db.getPayments({ sellerId: targetUid });
      const myConvs = db.getConversations(targetUid);
      const myPrivacy = db.getPrivacyRequests(targetUid);
      res.json({
        success: true,
        configured: cfg.configured,
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        account: userRec,
        listings: myListings,
        wantedRequests: myWanted,
        payments: myPayments,
        conversations: myConvs,
        privacyRequests: myPrivacy
      });
      return;
    }
    if (action === "conversation") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const convId = String(req.query.id || req.query.conversationId || "").trim();
      if (!convId) {
        res.status(400).json({ success: false, error: "conversation id is required" });
        return;
      }
      const d1Convs = cfg.configured ? await getConversationsFromD1(callerIsAdmin ? "" : actor.id) : [];
      const localConvs = callerIsAdmin ? db.getConversations("") : db.getConversations(actor.id);
      const found = d1Convs.find((c) => c.id === convId) || localConvs.find((c) => c.id === convId);
      if (!found) {
        res.status(404).json({ success: false, configured: cfg.configured, error: "Conversation not found" });
        return;
      }
      const isParticipant = callerIsAdmin || found.buyerId === actor.id || found.buyerId === auth.uid || found.sellerId === actor.id || found.sellerId === auth.uid;
      if (!isParticipant) {
        res.status(403).json({ success: false, error: "Access denied to this conversation." });
        return;
      }
      res.json({ success: true, configured: cfg.configured, conversation: found });
      return;
    }
    if (action === "conversations") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const d1Convs = cfg.configured ? await getConversationsFromD1(callerIsAdmin && req.query.all === "1" ? "" : actor.id) : [];
      const localConvs = callerIsAdmin && req.query.all === "1" ? db.getConversations("") : db.getConversations(actor.id);
      const map = /* @__PURE__ */ new Map();
      for (const c of localConvs) map.set(c.id, c);
      for (const c of d1Convs) map.set(c.id, c);
      res.json({ success: true, configured: cfg.configured, conversations: Array.from(map.values()) });
      return;
    }
    if (action === "admin-passcode-status") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required" });
        return;
      }
      const ucfg2 = getUsersD1Config();
      if (!ucfg2.configured) {
        if (await tryProxyToAccountWorker(req, res, "admin-passcode-status")) return;
      }
      const envPasscode = String(process.env.ADMIN_PANEL_PASSCODE || "").trim();
      const envPasscodeConfigured = envPasscode.length > 0;
      const list = await loadServerAdminPasscodes();
      const activeCount = list.filter((p) => p.isActive).length;
      const hasPasscode = envPasscodeConfigured || list.length > 0;
      const hmacSecret = await resolveServerAdminHmacSecret();
      const unlocked = verifyAdminUnlockToken(req.headers["x-admin-passcode-token"], auth, hmacSecret);
      res.json({
        success: true,
        configured: true,
        hasPasscode,
        passcodeCount: list.length,
        activeCount,
        envPasscodeConfigured,
        unlocked
      });
      return;
    }
    if (action === "admin-passcodes") {
      if (!auth) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required" });
        return;
      }
      const ucfg2 = getUsersD1Config();
      if (!ucfg2.configured) {
        if (await tryProxyToAccountWorker(req, res, "admin-passcodes")) return;
      }
      const hmacSecret = await resolveServerAdminHmacSecret();
      if (!verifyAdminUnlockToken(req.headers["x-admin-passcode-token"], auth, hmacSecret)) {
        res.status(403).json({ success: false, code: "PASSCODE_REQUIRED", error: "Admin panel passcode verification required." });
        return;
      }
      const list = await loadServerAdminPasscodes();
      const envPasscodeConfigured = String(process.env.ADMIN_PANEL_PASSCODE || "").trim().length > 0;
      res.json({
        success: true,
        configured: true,
        passcodes: toSafeAdminPasscodeList(list),
        envPasscodeConfigured
      });
      return;
    }
    const snapshot = {
      settings: db.getSettings(),
      categories: db.getCategories(),
      listings: db.getAllListingsRaw(),
      users: db.getUsers().map((u) => sanitizeUserForResponse(u)).filter((u) => Boolean(u)),
      wantedRequests: db.getAllWantedRequestsRaw(),
      reports: db.getReports()
    };
    if (action === "export-sql") {
      if (!auth || !callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      const sql = exportSnapshotAsSqliteDump(snapshot);
      res.setHeader("Content-Type", "application/sql; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="kumpi_market_d1.sql"');
      res.status(200).send(sql);
      return;
    }
    const tables = cfg.configured ? await getD1TableCounts().catch(() => null) : null;
    const ucfg = getUsersD1Config();
    res.json({
      success: true,
      configured: cfg.configured,
      databaseId: cfg.databaseId,
      usersDbConfigured: Boolean(ucfg.usersDbDedicated && ucfg.configured),
      usersDatabaseId: ucfg.usersDatabaseId || null,
      tables,
      localSnapshotCounts: {
        settings: 1,
        categories: snapshot.categories.length,
        listings: snapshot.listings.length,
        users: snapshot.users.length,
        wanted_requests: snapshot.wantedRequests.length,
        reports: snapshot.reports.length
      }
    });
  });
  app.delete("/api/d1", async (req, res) => {
    const auth = req.firebaseAuth;
    if (!auth) {
      res.status(401).json({ success: false, error: "Authentication required" });
      return;
    }
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    const id = String(req.query.id || "").trim();
    const type = String(req.query.type || "listing").toLowerCase();
    if (!id) {
      res.status(400).json({ success: false, error: "id is required" });
      return;
    }
    let deleted = false;
    if (!callerIsAdmin && (type === "listing" || type === "wanted_request") && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
      res.status(403).json({ success: false, error: "Suspended or banned accounts cannot delete content." });
      return;
    }
    if (type === "listing") {
      const existing = db.getListing(id) || await getListingByIdFromD1(id);
      if (existing && !callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: "You can only delete your own advertisements." });
        return;
      }
      db.removeListingFromSync(id);
      if (existing?.sellerId) {
        db.recordSubscriptionActivity(String(existing.sellerId), "deletes", existing.subscriptionId);
      }
      publicApiCache.clear();
      deleted = await deleteListingFromD1(id);
    } else if (type === "category") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      db.removeCategoryFromSync(id);
      publicApiCache.clear();
      deleted = await deleteCategoryFromD1(id);
    } else if (type === "wanted_request") {
      const existingW = db.getAllWantedRequestsRaw().find((w) => w.id === id);
      if (existingW && !callerIsAdmin && existingW.buyerId !== actor.id && existingW.buyerId !== auth.uid) {
        res.status(403).json({ success: false, error: "You can only delete your own wanted request." });
        return;
      }
      db.removeWantedRequestFromSync(id);
      publicApiCache.clear();
      deleted = await deleteWantedFromD1(id);
    }
    res.json({ success: true, deleted, configured: getD1Config().configured });
  });
  app.post("/api/d1", async (req, res) => {
    const body = req.body || {};
    const action = String(req.query.action || body.action || "sync").toLowerCase();
    const cfg = getD1Config();
    const auth = req.firebaseAuth;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    const callerIp = req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip || "unknown";
    if (action === "increment-metric") {
      if (!checkServerRateLimit(`metric:${callerIp}`, 90, 60 * 1e3)) {
        res.status(429).json({ success: false, error: "Too many requests. Please slow down." });
        return;
      }
      const id = String(body.id || "").trim();
      const field = String(body.field || "");
      if (!id || !ALLOWED_METRIC_FIELDS.has(field)) {
        res.status(400).json({ success: false, error: "Valid id and metric field required" });
        return;
      }
      const delta = Math.max(0, Math.min(5, Number(body.delta || 1)));
      if (field === "bannerViewCount" || field === "impressionsCount" || field === "viewsCount") {
        queueBufferedMetric(id, field, delta);
        res.json({ success: true, configured: cfg.configured, buffered: true, listing: db.getListing(id) || null });
        return;
      }
      const updated = (cfg.configured ? await incrementListingMetricInD1(id, field, delta) : null) || db.updateListing(id, {});
      if (updated) db.upsertListingFromSync(updated);
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
      return;
    }
    if (!auth) {
      res.status(401).json({ success: false, error: "Authentication required. Please sign in." });
      return;
    }
    if (action === "privacy-complaint") {
      if (!checkServerRateLimit(`priv:${auth.uid}:${callerIp}`, 5, 10 * 60 * 1e3)) {
        res.status(429).json({ success: false, error: "Too many privacy requests submitted recently. Please wait." });
        return;
      }
      const reqType = ["account_deletion", "data_request", "complaint", "contact"].includes(String(body.type || "")) ? String(body.type) : "complaint";
      const subject = sanitizeServerText(body.subject, 160);
      const message = sanitizeServerText(body.message, 2e3);
      const contactEmail = sanitizeServerText(auth.email || body.email || actor.email || "", 150).toLowerCase();
      const contactName = sanitizeServerText(body.name || actor.name || auth.name || "Member", 120) || "Member";
      if (!subject || !message) {
        res.status(400).json({ success: false, error: "Subject and message are required." });
        return;
      }
      if (containsDangerousServerMarkup(subject) || containsDangerousServerMarkup(message) || containsDangerousServerMarkup(contactName)) {
        res.status(400).json({ success: false, error: "Invalid characters or markup detected in request." });
        return;
      }
      if (contactEmail && !isAllowedGmailEmail(contactEmail)) {
        res.status(400).json({ success: false, error: GMAIL_ONLY_ERROR });
        return;
      }
      const rec = db.createPrivacyRequest({
        userId: actor.id,
        name: contactName,
        email: contactEmail,
        type: reqType,
        subject,
        message
      });
      await syncPrivacyRequestToD1(rec).catch(() => false);
      res.status(201).json({ success: true, persisted: true, configured: cfg.configured, privacyRequest: rec });
      return;
    }
    if (action === "register-profile") {
      if (!checkServerRateLimit(`reg:${auth.uid}:${callerIp}`, 15, 10 * 60 * 1e3)) {
        res.status(429).json({ success: false, error: "Too many registration attempts. Please try again later." });
        return;
      }
      const accountType = String(body.accountType || "").toLowerCase() === "business" ? "business" : "regular";
      const businessName = sanitizeServerText(body.businessName, 150);
      const fullName = sanitizeServerText(body.name || body.ownerFullName || auth.name, 120);
      const ownerFullName = sanitizeServerText(body.ownerFullName || fullName, 120);
      const phone = sanitizeServerText(body.phone, 50);
      const whatsapp = sanitizeServerText(body.whatsapp, 50);
      const region = sanitizeServerText(body.region, 80);
      const district = sanitizeServerText(body.district, 100);
      const locationDetails = sanitizeServerText(body.locationDetails, 200);
      const rawAvatar = String(body.avatarUrl || auth.picture || "").trim();
      const email = (auth.email || String(body.email || "")).trim().toLowerCase();
      if (containsDangerousServerMarkup(fullName) || containsDangerousServerMarkup(ownerFullName) || containsDangerousServerMarkup(businessName) || containsDangerousServerMarkup(locationDetails)) {
        res.status(400).json({ success: false, error: "Invalid characters or markup detected in profile fields." });
        return;
      }
      if (!email || !isAllowedGmailEmail(email)) {
        res.status(400).json({ success: false, error: GMAIL_ONLY_ERROR });
        return;
      }
      if (!fullName || fullName.length < 2) {
        res.status(400).json({ success: false, error: "Full name is required." });
        return;
      }
      if (phone.replace(/\D/g, "").length < 8) {
        res.status(400).json({ success: false, error: "Valid phone number is required." });
        return;
      }
      if (!region) {
        res.status(400).json({ success: false, error: "Region is required." });
        return;
      }
      if (!district) {
        res.status(400).json({ success: false, error: "District is required." });
        return;
      }
      const existingByUid = db.getUser(auth.uid) || (cfg.configured ? await getUserFromD1({ id: auth.uid }) : null);
      const existingByEmail = auth.emailVerified ? db.getUserByEmail(email) || (cfg.configured ? await getUserFromD1({ email }) : null) : null;
      if (existingByEmail && existingByUid && existingByEmail.id !== existingByUid.id) {
        res.status(409).json({
          success: false,
          code: "DUPLICATE_EMAIL",
          error: "An account with this registered email already exists."
        });
        return;
      }
      const existing = existingByUid || existingByEmail;
      if (existing && existing.onboardingCompleted && existing.phone && existing.district) {
        res.status(409).json({
          success: false,
          code: "ALREADY_ONBOARDED",
          error: "This account is already registered. Returning you to your existing account.",
          user: sanitizeUserForResponse(existing)
        });
        return;
      }
      let avatarUrl = rawAvatar;
      if (avatarUrl.startsWith("data:")) {
        const up = await storeImagesCloudflareOrFallback([avatarUrl], "avatar", { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ success: false, error: up.error });
          return;
        }
        avatarUrl = up.urls[0] || "";
      } else if (avatarUrl && !isSafeServerMediaUrl(avatarUrl)) {
        avatarUrl = "";
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const adminFlag = Boolean(auth.emailVerified && email === ADMIN_EMAIL);
      const rawReferredBy = sanitizeServerText(body.referredBy || "", 128);
      let validatedReferredBy = existing?.referredBy ? String(existing.referredBy).trim() : "";
      if (!validatedReferredBy && rawReferredBy && rawReferredBy !== auth.uid && rawReferredBy !== existing?.id) {
        const refUser = db.getUser(rawReferredBy) || (cfg.configured ? await getUserFromD1({ id: rawReferredBy }).catch(() => null) : null);
        const refEmail = String(refUser?.email || "").trim().toLowerCase();
        const refPhoneDigits = String(refUser?.phone || "").replace(/\D/g, "");
        const userPhoneDigits = phone.replace(/\D/g, "");
        const isSelfReferral = refEmail && refEmail === email || refPhoneDigits.length >= 9 && userPhoneDigits.length >= 9 && refPhoneDigits.slice(-9) === userPhoneDigits.slice(-9);
        if (!isSelfReferral && refUser?.accountStatus !== "banned") {
          validatedReferredBy = rawReferredBy;
        }
      }
      const newProfile = {
        id: existing?.id || auth.uid,
        email,
        name: fullName,
        ownerFullName: ownerFullName || fullName,
        role: adminFlag ? "admin" : "seller",
        accountType,
        phone,
        whatsapp: whatsapp || phone.replace(/[^0-9]/g, ""),
        region,
        district,
        locationDetails,
        businessName: accountType === "business" ? businessName : "",
        isVerified: adminFlag ? true : Boolean(existing?.isVerified),
        joinedDate: existing?.joinedDate || now.split("T")[0],
        avatarUrl,
        avatarR2Key: extractR2KeyFromUrl(avatarUrl) || existing?.avatarR2Key || "",
        nationalIdUrl: existing?.nationalIdUrl || "",
        nationalIdR2Key: existing?.nationalIdR2Key || "",
        nationalIdNumber: existing?.nationalIdNumber || "",
        onboardingCompleted: true,
        documentsSubmittedAt: existing?.documentsSubmittedAt || "",
        allowDocumentUpdate: Boolean(existing?.allowDocumentUpdate),
        accountStatus: existing?.accountStatus === "suspended" || existing?.accountStatus === "banned" ? existing.accountStatus : "active",
        suspensionReason: existing?.suspensionReason || "",
        canAppeal: existing?.canAppeal !== false,
        appealStatus: existing?.appealStatus || "none",
        appealMessage: existing?.appealMessage || "",
        appealSubmittedAt: existing?.appealSubmittedAt || "",
        appealDecisionNote: existing?.appealDecisionNote || "",
        appealReviewedAt: existing?.appealReviewedAt || "",
        verificationStatus: adminFlag ? "approved" : existing?.verificationStatus || "unsubmitted",
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
        ...validatedReferredBy ? { referredBy: validatedReferredBy } : {},
        ambassadorSuspended: Boolean(existing?.ambassadorSuspended)
      };
      db.upsertUserRecord(newProfile);
      if (validatedReferredBy) {
        db.ensureAmbassadorReferral(newProfile);
      }
      await syncUserToD1(newProfile).catch(() => false);
      res.status(201).json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(newProfile) });
      return;
    }
    if (action === "submit-verification") {
      const existing = db.getUser(actor.id) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null);
      if (!existing) {
        res.status(404).json({ success: false, error: "Account not found. Complete registration first." });
        return;
      }
      if ((existing.accountStatus === "suspended" || existing.accountStatus === "banned") && !callerIsAdmin) {
        res.status(403).json({ success: false, error: "Suspended or banned accounts cannot submit verification documents." });
        return;
      }
      const canResubmit = !existing.nationalIdUrl || existing.verificationStatus === "rejected" || existing.verificationStatus === "unsubmitted" || existing.allowDocumentUpdate === true;
      if (!canResubmit && !callerIsAdmin) {
        res.status(409).json({
          success: false,
          error: "Your National ID verification was already submitted. Contact an administrator if you need to update it."
        });
        return;
      }
      const rawNationalId = String(body.nationalIdUrl || "").trim();
      const nationalIdNumber = String(body.nationalIdNumber || existing.nationalIdNumber || "").trim().slice(0, 40);
      if (!rawNationalId) {
        res.status(400).json({ success: false, error: "Please select a National ID photo to upload for seller verification." });
        return;
      }
      let nationalIdUrl = rawNationalId;
      if (nationalIdUrl.startsWith("data:")) {
        nationalIdUrl = (await storeImagesCloudflareOrFallback([nationalIdUrl], "kyc", { allowLocalDiskFallback: true, ownerUid: existing.id || auth.uid })).urls[0] || nationalIdUrl;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const updatedUser = {
        ...existing,
        nationalIdUrl,
        nationalIdR2Key: extractR2KeyFromUrl(nationalIdUrl) || existing.nationalIdR2Key || "",
        nationalIdNumber,
        documentsSubmittedAt: now,
        verificationStatus: isAdminToken(auth) ? "approved" : "pending",
        verificationNote: "",
        allowDocumentUpdate: false
      };
      db.upsertUserRecord(updatedUser);
      await syncUserToD1(updatedUser).catch(() => false);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updatedUser) });
      return;
    }
    if (action === "update-profile") {
      const existing = db.getUser(actor.id) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null);
      if (!existing) {
        res.status(404).json({ success: false, error: "Account not found. Complete registration first." });
        return;
      }
      if ((existing.accountStatus === "suspended" || existing.accountStatus === "banned") && !callerIsAdmin) {
        res.status(403).json({ success: false, error: "Suspended or banned accounts cannot modify profile settings." });
        return;
      }
      if (!callerIsAdmin && (body.accountType === "business" || body.accountType === "regular")) {
        const currentType = existing.accountType === "business" ? "business" : "regular";
        if (body.accountType !== currentType) {
          res.status(403).json({
            success: false,
            code: "BUSINESS_APPROVAL_REQUIRED",
            error: "Account type upgrades require administrator approval. Contact support to switch to a Business account."
          });
          return;
        }
      }
      let nextAvatarUrl = typeof body.avatarUrl === "string" && body.avatarUrl.trim() ? body.avatarUrl.trim() : existing.avatarUrl;
      if (nextAvatarUrl && nextAvatarUrl.startsWith("data:")) {
        const up = await storeImagesCloudflareOrFallback([nextAvatarUrl], "avatar", { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ success: false, error: up.error });
          return;
        }
        nextAvatarUrl = up.urls[0] || nextAvatarUrl;
      }
      let nextPhone = String(existing.phone || "");
      let nextPhoneChangedAt = existing.phoneChangedAt;
      if (typeof body.phone === "string" && body.phone.trim()) {
        const candidatePhone = body.phone.trim().slice(0, 50);
        const phoneDigits = candidatePhone.replace(/\D/g, "");
        if (phoneDigits.length < 9 || phoneDigits.length > 15) {
          res.status(400).json({ success: false, error: "Please enter a valid phone number (at least 9 digits)." });
          return;
        }
        if (candidatePhone !== nextPhone) {
          nextPhone = candidatePhone;
          nextPhoneChangedAt = (/* @__PURE__ */ new Date()).toISOString();
        }
      }
      const nextAccountType = callerIsAdmin && (body.accountType === "business" || body.accountType === "regular") ? body.accountType : existing.accountType || "regular";
      const updatedUser = {
        ...existing,
        accountType: nextAccountType,
        phone: nextPhone,
        ...nextPhoneChangedAt ? { phoneChangedAt: nextPhoneChangedAt } : {},
        whatsapp: typeof body.whatsapp === "string" ? body.whatsapp.trim().slice(0, 50) : existing.whatsapp,
        region: typeof body.region === "string" && body.region.trim() ? body.region.trim().slice(0, 80) : existing.region || "",
        district: typeof body.district === "string" && body.district.trim() ? body.district.trim().slice(0, 100) : existing.district,
        locationDetails: typeof body.locationDetails === "string" ? body.locationDetails.trim().slice(0, 200) : existing.locationDetails || "",
        businessName: nextAccountType === "business" && typeof body.businessName === "string" ? body.businessName.trim().slice(0, 150) : nextAccountType === "regular" ? "" : existing.businessName,
        name: typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 120) : existing.name,
        ownerFullName: typeof body.ownerFullName === "string" && body.ownerFullName.trim() ? body.ownerFullName.trim().slice(0, 120) : existing.ownerFullName || existing.name,
        avatarUrl: nextAvatarUrl || existing.avatarUrl || "",
        avatarR2Key: extractR2KeyFromUrl(nextAvatarUrl || "") || existing.avatarR2Key || ""
      };
      db.upsertUserRecord(updatedUser);
      await syncUserToD1(updatedUser).catch(() => false);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updatedUser) });
      return;
    }
    if (action === "request-account-deletion") {
      const existing = db.getUser(actor.id) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null);
      if (!existing) {
        res.status(404).json({ success: false, error: "Account not found." });
        return;
      }
      const reason = String(body.reason || "User requested account & personal data deletion").trim().slice(0, 600);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const updatedUser = {
        ...existing,
        deletionRequestedAt: now,
        deletionReason: reason
      };
      db.upsertUserRecord(updatedUser);
      const reqRec = db.createPrivacyRequest({
        userId: existing.id,
        name: existing.name || "",
        email: existing.email || auth.email || "",
        type: "account_deletion",
        subject: "Account Deletion Request",
        message: reason
      });
      await Promise.all([
        syncUserToD1(updatedUser).catch(() => false),
        syncPrivacyRequestToD1(reqRec).catch(() => false)
      ]);
      res.json({
        success: true,
        configured: cfg.configured,
        user: sanitizeUserForResponse(updatedUser),
        privacyRequest: reqRec
      });
      return;
    }
    if (action === "admin-update-privacy-request") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required." });
        return;
      }
      const id = String(body.id || "").trim();
      const status = String(body.status || "").trim();
      if (!id || !["pending", "in_review", "completed", "dismissed"].includes(status)) {
        res.status(400).json({ success: false, error: "Valid id and status required." });
        return;
      }
      const updated = db.updatePrivacyRequest(id, {
        status,
        adminNote: typeof body.adminNote === "string" ? body.adminNote.trim().slice(0, 400) : void 0
      });
      if (!updated) {
        res.status(404).json({ success: false, error: "Privacy request not found." });
        return;
      }
      await syncPrivacyRequestToD1(updated).catch(() => false);
      res.json({ success: true, configured: cfg.configured, privacyRequest: updated });
      return;
    }
    if (action === "submit-appeal") {
      if (!checkServerRateLimit(`appeal:${auth.uid}`, 5, 60 * 60 * 1e3)) {
        res.status(429).json({ success: false, error: "Too many appeal submissions. Please wait before trying again." });
        return;
      }
      const existing = db.getUser(actor.id) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null);
      if (!existing) {
        res.status(404).json({ success: false, error: "Account not found." });
        return;
      }
      const isBannedOrSuspended = existing.accountStatus === "banned" || existing.accountStatus === "suspended";
      const p = existing.permissions || {};
      const hasRestrictedPerm = p.canPostAds === false || p.canMessage === false || p.canPostWanted === false || p.canContactSellers === false;
      if (!isBannedOrSuspended && !hasRestrictedPerm) {
        res.status(400).json({ success: false, error: "Your account has no active ban, suspension, or feature restriction to appeal." });
        return;
      }
      if (existing.canAppeal === false) {
        res.status(403).json({ success: false, error: "Appeals are not enabled for this enforcement action." });
        return;
      }
      if (existing.appealStatus === "pending") {
        res.status(409).json({ success: false, error: "Your appeal is already pending administrator review." });
        return;
      }
      const rawMsg = body.appealMessage ?? body.message ?? "";
      if (containsDangerousServerMarkup(rawMsg)) {
        res.status(400).json({ success: false, error: "Invalid markup content rejected." });
        return;
      }
      const appealMessage = sanitizeServerText(rawMsg, 1500);
      if (appealMessage.length < 10) {
        res.status(400).json({ success: false, error: "Please provide an appeal explanation of at least 10 characters." });
        return;
      }
      const updatedUser = {
        ...existing,
        appealStatus: "pending",
        appealMessage,
        appealSubmittedAt: (/* @__PURE__ */ new Date()).toISOString(),
        appealDecisionNote: "",
        appealReviewedAt: ""
      };
      db.upsertUserRecord(updatedUser);
      await syncUserToD1(updatedUser).catch(() => false);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updatedUser) });
      return;
    }
    if (action === "admin-update-user") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required." });
        return;
      }
      const targetId = String(body.userId || body.id || "").trim();
      if (!targetId) {
        res.status(400).json({ success: false, error: "userId is required" });
        return;
      }
      const target = db.getUser(targetId) || (cfg.configured ? await getUserFromD1({ id: targetId }) : null);
      if (!target) {
        res.status(404).json({ success: false, error: "User not found" });
        return;
      }
      const updated = { ...target };
      if (typeof body.verificationStatus === "string" && ["unsubmitted", "pending", "approved", "rejected"].includes(body.verificationStatus)) {
        updated.verificationStatus = body.verificationStatus;
        if (body.verificationStatus === "approved") updated.isVerified = true;
        if (body.verificationStatus === "rejected") updated.isVerified = false;
      }
      if (typeof body.isVerified === "boolean") {
        updated.isVerified = body.isVerified;
        if (body.isVerified && updated.verificationStatus !== "approved") {
          updated.verificationStatus = "approved";
        }
      }
      if (typeof body.allowDocumentUpdate === "boolean") {
        updated.allowDocumentUpdate = body.allowDocumentUpdate;
      }
      if (typeof body.verificationNote === "string") {
        updated.verificationNote = body.verificationNote.trim().slice(0, 400);
      }
      if (typeof body.accountStatus === "string" && ["active", "suspended", "banned", "pending_onboarding"].includes(body.accountStatus)) {
        if ((updated.email || "").toLowerCase() === ADMIN_EMAIL && (body.accountStatus === "suspended" || body.accountStatus === "banned")) {
          res.status(403).json({ success: false, error: "Protected administrator account cannot be banned or suspended." });
          return;
        }
        if ((updated.email || "").toLowerCase() !== ADMIN_EMAIL) {
          const prevStatus = updated.accountStatus;
          updated.accountStatus = body.accountStatus;
          if (body.accountStatus === "active") {
            if (body.suspensionReason === void 0) updated.suspensionReason = "";
            if (!body.permissions && (prevStatus === "banned" || prevStatus === "suspended")) {
              updated.permissions = { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true };
            }
            if (updated.appealStatus === "pending" && body.appealStatus === void 0) {
              updated.appealStatus = "approved";
              updated.appealReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
            }
          } else if (body.accountStatus === "banned" || body.accountStatus === "suspended") {
            if (typeof body.canAppeal !== "boolean" && updated.canAppeal === void 0) {
              updated.canAppeal = true;
            }
          }
        }
      }
      if (typeof body.suspensionReason === "string") {
        updated.suspensionReason = sanitizeServerText(body.suspensionReason, 300);
      }
      if (typeof body.canAppeal === "boolean" && (updated.email || "").toLowerCase() !== ADMIN_EMAIL) {
        updated.canAppeal = body.canAppeal;
      }
      if (typeof body.appealStatus === "string" && ["none", "pending", "approved", "rejected"].includes(body.appealStatus) && (updated.email || "").toLowerCase() !== ADMIN_EMAIL) {
        updated.appealStatus = body.appealStatus;
        if (body.appealStatus === "approved" || body.appealStatus === "rejected") {
          updated.appealReviewedAt = (/* @__PURE__ */ new Date()).toISOString();
        }
        if (body.appealStatus === "approved") {
          updated.accountStatus = "active";
          if (body.suspensionReason === void 0) updated.suspensionReason = "";
          if (!body.permissions) {
            updated.permissions = { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true };
          }
        }
      }
      if (typeof body.appealDecisionNote === "string") {
        updated.appealDecisionNote = sanitizeServerText(body.appealDecisionNote, 500);
      }
      if (typeof body.role === "string" && ["buyer", "seller", "admin"].includes(body.role)) {
        if (body.role === "admin" && (updated.email || "").toLowerCase() !== ADMIN_EMAIL) {
          res.status(403).json({ success: false, error: "Administrator role can only be assigned to allowlisted administrator emails." });
          return;
        }
        if ((updated.email || "").toLowerCase() !== ADMIN_EMAIL) {
          updated.role = body.role;
        }
      }
      if (body.accountType === "regular" || body.accountType === "business") {
        updated.accountType = body.accountType;
      }
      if (body.permissions && typeof body.permissions === "object") {
        updated.permissions = {
          canPostAds: body.permissions.canPostAds !== false,
          canMessage: body.permissions.canMessage !== false,
          canPostWanted: body.permissions.canPostWanted !== false,
          canContactSellers: body.permissions.canContactSellers !== false
        };
      }
      if (typeof body.ambassadorSuspended === "boolean" && (updated.email || "").toLowerCase() !== ADMIN_EMAIL) {
        updated.ambassadorSuspended = body.ambassadorSuspended;
      }
      const isUserHidden = updated.accountStatus === "suspended" || updated.accountStatus === "banned";
      db.upsertUserRecord(updated);
      db.updateSellerListingsVerified(updated.id, Boolean(updated.isVerified), isUserHidden);
      invalidateAccountWorkerUserCache(updated.id, updated.email);
      publicApiCache.clear();
      const auditEntry = db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: "admin",
        action: String(body.auditAction || "ADMIN_USER_UPDATE"),
        targetType: "user",
        targetId: updated.id,
        details: String(
          body.auditDetails || `Updated ${updated.email || updated.name}: verified=${updated.isVerified}, status=${updated.accountStatus}, verification=${updated.verificationStatus}`
        )
      });
      const ucfg = getUsersD1Config();
      await Promise.all([
        syncUserToD1(updated).catch(() => false),
        updateListingsSellerVerifiedInD1(updated.id, Boolean(updated.isVerified), isUserHidden).catch(() => 0),
        ucfg.configured ? syncAuditLogToD1(auditEntry).catch(() => false) : forwardAuditLogToAccountWorkerExpress(req, auditEntry).catch(() => false)
      ]);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updated) });
      return;
    }
    if (action === "sync-seller-badge") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required." });
        return;
      }
      const sellerId = String(body.sellerId || "").trim();
      if (!sellerId) {
        res.status(400).json({ success: false, error: "sellerId is required." });
        return;
      }
      const targetUser = db.getUser(sellerId);
      const verified = typeof body.isVerified === "boolean" ? body.isVerified : Boolean(targetUser?.isVerified);
      const hasStatus = typeof body.accountStatus === "string";
      const sellerSuspended = hasStatus ? body.accountStatus === "suspended" || body.accountStatus === "banned" : void 0;
      if (targetUser && hasStatus && ["active", "suspended", "banned", "pending_onboarding"].includes(body.accountStatus)) {
        db.upsertUserRecord({
          ...targetUser,
          isVerified: verified,
          accountStatus: body.accountStatus
        });
      }
      invalidateAccountWorkerUserCache(sellerId, targetUser?.email);
      const updatedCount = db.updateSellerListingsVerified(sellerId, verified, sellerSuspended);
      publicApiCache.clear();
      await updateListingsSellerVerifiedInD1(sellerId, verified, sellerSuspended).catch(() => 0);
      res.json({ success: true, updatedCount, configured: cfg.configured });
      return;
    }
    if (action === "record-payment") {
      const p = body.payment || body;
      if (!p || !p.id && !p.transactionId && !p.reference) {
        res.status(400).json({ success: false, error: "Payment record with id or reference is required" });
        return;
      }
      const sellerId = callerIsAdmin ? String(p.sellerId || auth.uid) : actor.id;
      let verifiedAmount = Number(p.amountUgx || 0);
      let verifiedTxnId = String(p.id || p.transactionId || "");
      let verifiedRef = String(p.reference || verifiedTxnId || "");
      if (!callerIsAdmin) {
        const payCheck = await verifyJjumaUpstreamExpress(
          [String(p.transactionId || ""), String(p.id || ""), String(p.reference || "")],
          Math.max(100, verifiedAmount || 1e3),
          sellerId,
          p.listingId ? String(p.listingId) : void 0
        );
        if (!payCheck.verified) {
          res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || "Payment could not be verified." });
          return;
        }
        verifiedAmount = payCheck.amountUgx;
        verifiedTxnId = String(p.id || payCheck.transactionId);
        verifiedRef = payCheck.reference;
      }
      const existingPay = db.getPayments().find((x) => x.id === verifiedTxnId);
      if (existingPay && !callerIsAdmin && existingPay.sellerId !== actor.id && existingPay.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: "Payment record belongs to another seller." });
        return;
      }
      const record = existingPay || db.createPayment({
        ...p,
        id: verifiedTxnId,
        reference: verifiedRef,
        amountUgx: verifiedAmount,
        status: callerIsAdmin ? String(p.status || "successful") : "successful",
        sellerId,
        sellerName: String(p.sellerName || actor.name || "Seller")
      });
      await syncPaymentToD1(record).catch(() => false);
      if (!existingPay && Number(record.amountUgx || 0) > 0 && record.status === "successful") {
        db.recordAmbassadorCommission({
          buyerUser: actor.id === sellerId ? actor : void 0,
          buyerId: sellerId,
          buyerName: record.sellerName,
          paymentId: record.id,
          packageId: String(record.packageId || "standard"),
          packageName: record.packageName,
          amountUgx: Number(record.amountUgx)
        });
      }
      res.json({ success: true, configured: cfg.configured, payment: record });
      return;
    }
    if (action === "create-listing" || action === "push-item" && String(body.type || "").toLowerCase() === "listing") {
      if (!checkServerRateLimit(`ad:${auth.uid}`, 25, 10 * 60 * 1e3)) {
        res.status(429).json({ success: false, error: "Too many listing submissions. Please wait a few minutes." });
        return;
      }
      const raw = body.data || body.listing || body;
      if (!raw || !raw.id) {
        res.status(400).json({ success: false, error: "listing with id is required" });
        return;
      }
      const existingOwnerCheck = db.getListing(String(raw.id)) || (cfg.configured ? await getListingByIdFromD1(String(raw.id)) : null);
      if (existingOwnerCheck && !callerIsAdmin && existingOwnerCheck.sellerId !== actor.id && existingOwnerCheck.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: "You cannot overwrite another seller advertisement." });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
        res.status(403).json({ success: false, error: "Your account is currently suspended or banned from posting ads." });
        return;
      }
      if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
        res.status(403).json({ success: false, error: "Posting permission is currently disabled for your account." });
        return;
      }
      const cleanTitle = sanitizeServerText(raw.title, 180);
      const cleanDesc = sanitizeServerText(raw.description, 5e3);
      const cleanDistrict = sanitizeServerText(raw.district, 100);
      const cleanTown = sanitizeServerText(raw.town, 120);
      const cleanSellerName = sanitizeServerText(raw.sellerName || actor.name, 120);
      const parsedPrice = Number(raw.price);
      if (!cleanTitle || cleanTitle.length < 3 || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
        res.status(400).json({ success: false, error: "Valid title, non-negative price, and district are required." });
        return;
      }
      if (containsDangerousServerMarkup(cleanTitle) || containsDangerousServerMarkup(cleanDesc) || containsDangerousServerMarkup(cleanDistrict) || containsDangerousServerMarkup(cleanTown) || containsDangerousServerMarkup(cleanSellerName)) {
        res.status(400).json({ success: false, error: "Invalid characters or markup detected in listing fields." });
        return;
      }
      const rawImages = Array.isArray(raw.images) ? raw.images.slice(0, 15) : [];
      for (const img of rawImages) {
        if (typeof img !== "string" || !isSafeServerMediaUrl(img)) {
          res.status(400).json({ success: false, error: "Invalid listing image reference." });
          return;
        }
      }
      const rawPkgStr = String(raw.packageId || "standard").trim();
      const requestedPkgId = rawPkgStr === "business" || rawPkgStr === "business_pro_pack" ? "business_pro" : rawPkgStr === "bronze" ? "agent" : rawPkgStr;
      const liveSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
      const pkgMap = normalizePackagesMap(liveSettings?.packages, liveSettings);
      const chosenPkg = pkgMap[requestedPkgId];
      const resolvedSubTier = resolveSubscriptionTierId(requestedPkgId, chosenPkg);
      if (!callerIsAdmin) {
        if (!chosenPkg) {
          res.status(400).json({ success: false, error: "Selected listing package is invalid." });
          return;
        }
        if (chosenPkg.isActive === false) {
          res.status(400).json({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` });
          return;
        }
        if (chosenPkg.allowedAccountTypes === "business" && actor.accountType !== "business" && !resolvedSubTier) {
          res.status(403).json({
            success: false,
            error: `Package "${chosenPkg.name}" is available for Business Accounts only.`
          });
          return;
        }
      }
      const sellerId = callerIsAdmin ? String(raw.sellerId || auth.uid) : actor.id;
      const listing = {
        ...raw,
        title: cleanTitle,
        description: cleanDesc,
        district: cleanDistrict,
        town: cleanTown,
        sellerName: cleanSellerName,
        price: parsedPrice,
        images: rawImages,
        attributes: sanitizeServerAttributes(raw.attributes),
        packageId: requestedPkgId,
        sellerId
      };
      const isPromotedTier = ["featured", "boosted", "agent", "business_pro", "business_golden", "diamond"].includes(requestedPkgId);
      const durationDays = Math.max(1, Number(chosenPkg?.durationDays || liveSettings?.standardDurationDays || 30));
      let activatedSubRecord = null;
      let usedActiveSubscriptionSlot = false;
      if (!callerIsAdmin) {
        listing.sellerVerified = Boolean(actor.isVerified);
        delete listing.sellerSuspended;
        delete listing.rejectionReason;
        const requestedStatus = String(raw.status || "active").toLowerCase();
        const boostDays = Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));
        const isFreeBoost = Boolean(liveSettings?.freeBoostEnabled);
        const boostAddOnFee = isFreeBoost ? 0 : Math.max(0, Number(chosenPkg?.boostPriceUgx ?? liveSettings?.boostPriceUgx ?? 5e3));
        const featAddOnFee = liveSettings?.freePostingEnabled ? 0 : Math.max(0, Number(chosenPkg?.featuredPriceUgx ?? 1e4));
        const wantsBoost = Boolean(raw.isBoosted);
        const wantsFeat = Boolean(raw.isFeatured) && (actor.accountType === "business" || Boolean(resolvedSubTier));
        const wantsFree = raw.isFreeListing === true || raw.paymentProvider === "free_posting" || Number(raw.feePaidUgx ?? 0) === 0;
        const wantsSubscriptionCoverage = raw.coveredBySubscription === true || raw.paymentProvider === "package_subscription" || resolvedSubTier !== null && wantsFree && !liveSettings?.freePostingEnabled;
        if (requestedStatus === "awaiting_payment") {
          listing.status = "awaiting_payment";
          listing.feePaidUgx = 0;
          listing.isFreeListing = false;
          listing.isPromoted = false;
          listing.isBoosted = false;
          listing.isBannerActive = false;
        } else if (wantsSubscriptionCoverage) {
          const subSummary = db.computeUserSubscriptionSummary(sellerId);
          if (!subSummary.isActive || !subSummary.subscription) {
            res.status(403).json({
              success: false,
              code: subSummary.isExpired ? "SUBSCRIPTION_EXPIRED" : "SUBSCRIPTION_REQUIRED",
              error: subSummary.isExpired ? "Your subscription package has expired. Please renew or upgrade to upload products." : "An active Bronze, Business Pro Pack, Business Golden, or Diamond subscription is required."
            });
            return;
          }
          if (subSummary.availableSlots <= 0) {
            res.status(403).json({
              success: false,
              code: "LISTING_LIMIT_REACHED",
              error: `You have reached all ${subSummary.maxSlots} active product slots for ${subSummary.subscription.packageName}. Delete or replace an existing product or upgrade.`
            });
            return;
          }
          const activeSub = subSummary.subscription;
          const subPriv = subSummary.privileges || {};
          listing.packageId = String(activeSub.packageId);
          listing.subscriptionId = activeSub.id;
          listing.subscriptionPackageId = activeSub.packageId;
          listing.coveredBySubscription = true;
          listing.feePaidUgx = 0;
          listing.isFreeListing = false;
          listing.paymentProvider = "package_subscription";
          listing.isPromoted = Boolean(subPriv.priorityPlacement ?? true);
          listing.isFeatured = Boolean(subPriv.featuredBadge) || wantsFeat;
          listing.isBoosted = wantsBoost && isFreeBoost;
          listing.isBannerActive = listing.isBoosted;
          listing.expiresAt = activeSub.expiresAt;
          listing.status = liveSettings?.autoApprovePaidListings === false ? "pending_moderation" : "active";
          usedActiveSubscriptionSlot = true;
        } else {
          if (wantsFree && (!wantsBoost || boostAddOnFee === 0)) {
            if (!liveSettings?.freePostingEnabled) {
              res.status(402).json({ success: false, error: "Free posting is currently disabled. Mobile Money payment is required." });
              return;
            }
            listing.feePaidUgx = 0;
            listing.isFreeListing = true;
            listing.isPromoted = isPromotedTier;
            listing.isBoosted = wantsBoost;
            listing.isBannerActive = wantsBoost;
            if (wantsBoost) {
              listing.boostedAt = listing.boostedAt || (/* @__PURE__ */ new Date()).toISOString();
              listing.boostDurationDays = boostDays;
              listing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1e3).toISOString();
            }
            listing.paymentProvider = "free_posting";
            listing.status = liveSettings?.autoApprovePaidListings === false ? "pending_moderation" : "active";
          } else {
            if (wantsFree && !liveSettings?.freePostingEnabled) {
              res.status(402).json({ success: false, error: "Free posting is currently disabled. Mobile Money payment is required." });
              return;
            }
            const baseFee = liveSettings?.freePostingEnabled ? 0 : Math.max(100, Number(chosenPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5e3));
            const requiredFee = baseFee + (wantsBoost ? boostAddOnFee : 0) + (wantsFeat ? featAddOnFee : 0);
            const payCheck = await verifyJjumaUpstreamExpress(
              [String(raw.jjumaTransactionId || body.jjumaTransactionId || ""), String(raw.jjumaReference || body.jjumaReference || ""), String(raw.transactionId || "")],
              requiredFee,
              sellerId,
              String(raw.id)
            );
            if (!payCheck.verified) {
              res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || "Verified payment required." });
              return;
            }
            listing.feePaidUgx = payCheck.amountUgx;
            listing.isFreeListing = Boolean(liveSettings?.freePostingEnabled);
            listing.isPromoted = isPromotedTier;
            listing.isBoosted = wantsBoost && payCheck.amountUgx >= baseFee + boostAddOnFee;
            listing.isBannerActive = listing.isBoosted;
            if (listing.isBoosted) {
              listing.boostedAt = listing.boostedAt || (/* @__PURE__ */ new Date()).toISOString();
              listing.boostDurationDays = boostDays;
              listing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1e3).toISOString();
            }
            listing.jjumaTransactionId = payCheck.transactionId;
            listing.jjumaReference = payCheck.reference;
            listing.status = liveSettings?.autoApprovePaidListings === false ? "pending_moderation" : "active";
            if (resolvedSubTier && baseFee > 0) {
              const subActivation = db.activateOrUpdateSubscription({
                userId: sellerId,
                userEmail: actor.email,
                userName: cleanSellerName,
                userPhone: actor.phone,
                packageId: requestedPkgId,
                mode: "purchase",
                paymentReference: payCheck.reference,
                transactionId: payCheck.transactionId,
                amountUgx: baseFee,
                actorId: actor.id,
                actorName: cleanSellerName,
                actorRole: "seller"
              });
              if (!subActivation.ok && subActivation.conflictError) {
                res.status(409).json({ success: false, error: subActivation.conflictError });
                return;
              }
              if (subActivation.subscription) {
                activatedSubRecord = subActivation.subscription;
                listing.subscriptionId = activatedSubRecord.id;
                listing.subscriptionPackageId = activatedSubRecord.packageId;
                listing.coveredBySubscription = true;
                listing.expiresAt = activatedSubRecord.expiresAt;
                listing.isFeatured = Boolean(activatedSubRecord.privileges?.featuredBadge) || listing.isFeatured;
              }
            }
          }
          if (!listing.expiresAt) {
            listing.expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1e3).toISOString();
          }
        }
      }
      if (Array.isArray(listing.images) && listing.images.some((u) => typeof u === "string" && u.startsWith("data:"))) {
        const up = await storeImagesCloudflareOrFallback(listing.images, "ad", { allowLocalDiskFallback: true, ownerUid: sellerId });
        if (up.error) {
          res.status(400).json({ success: false, configured: cfg.configured, error: up.error });
          return;
        }
        listing.images = up.urls;
      }
      db.upsertListingFromSync(listing);
      if (usedActiveSubscriptionSlot || activatedSubRecord) {
        db.recordSubscriptionActivity(sellerId, "uploads", activatedSubRecord?.id || listing.subscriptionId);
      }
      if (Number(listing.feePaidUgx || 0) > 0 && listing.status !== "awaiting_payment") {
        const payId = `pay_${listing.jjumaTransactionId || listing.id}_${Number(listing.feePaidUgx)}`;
        if (!db.getPayments().some((p) => p.id === payId)) {
          const pay = db.createPayment({
            reference: String(listing.jjumaReference || listing.jjumaTransactionId || `KMU-${Date.now().toString().slice(-6)}`),
            listingId: listing.id,
            listingTitle: listing.title,
            sellerId: listing.sellerId,
            sellerName: listing.sellerName || actor.name || "Seller",
            amountUgx: Number(listing.feePaidUgx),
            currency: "UGX",
            provider: listing.paymentProvider || "jjuma_pay",
            accountOrPhone: listing.paymentPhone || listing.sellerPhone || "",
            status: "successful",
            packageId: listing.packageId || "standard",
            packageName: chosenPkg?.name || listing.packageId || "Standard Ad",
            idempotencyKey: payId
          });
          await syncPaymentToD1(pay).catch(() => false);
        }
        if (!usedActiveSubscriptionSlot) {
          db.recordAmbassadorCommission({
            buyerUser: actor.id === sellerId ? actor : void 0,
            buyerId: sellerId,
            buyerName: listing.sellerName || actor.name,
            paymentId: String(listing.jjumaTransactionId || listing.jjumaReference || payId),
            packageId: String(listing.packageId || "standard"),
            packageName: chosenPkg?.name || listing.packageId || "Standard Ad",
            amountUgx: Number(listing.feePaidUgx)
          });
        }
      }
      const ok = await syncListingToD1(listing);
      const subscriptionSummary = listing.coveredBySubscription ? db.computeUserSubscriptionSummary(sellerId) : void 0;
      res.status(ok || !cfg.configured ? 200 : 503).json({ success: true, configured: cfg.configured, listing, subscriptionSummary });
      return;
    }
    if (action === "update-listing") {
      const id = String(body.id || req.query.id || "").trim();
      const patch = body.patch || body.data || body;
      if (!id) {
        res.status(400).json({ success: false, error: "id is required" });
        return;
      }
      const existing = db.getListing(id) || (cfg.configured ? await getListingByIdFromD1(id) : null);
      if (!existing) {
        res.status(404).json({ success: false, error: "Listing not found" });
        return;
      }
      if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: "You can only modify your own advertisements." });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
        res.status(403).json({ success: false, error: "Suspended or banned accounts cannot modify advertisements." });
        return;
      }
      if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
        res.status(403).json({ success: false, error: "Ad posting permission is currently disabled for your account." });
        return;
      }
      const nextPatch = { ...patch };
      if (typeof nextPatch.title === "string") nextPatch.title = sanitizeServerText(nextPatch.title, 180);
      if (typeof nextPatch.description === "string") nextPatch.description = sanitizeServerText(nextPatch.description, 5e3);
      if (typeof nextPatch.district === "string") nextPatch.district = sanitizeServerText(nextPatch.district, 100);
      if (typeof nextPatch.town === "string") nextPatch.town = sanitizeServerText(nextPatch.town, 120);
      if (typeof nextPatch.sellerName === "string") nextPatch.sellerName = sanitizeServerText(nextPatch.sellerName, 120);
      if (nextPatch.attributes !== void 0) nextPatch.attributes = sanitizeServerAttributes(nextPatch.attributes);
      if (nextPatch.price !== void 0) {
        const pNum = Number(nextPatch.price);
        if (!Number.isFinite(pNum) || pNum < 0) {
          res.status(400).json({ success: false, error: "Valid non-negative price is required." });
          return;
        }
        nextPatch.price = pNum;
      }
      if (containsDangerousServerMarkup(nextPatch.title) || containsDangerousServerMarkup(nextPatch.description) || containsDangerousServerMarkup(nextPatch.district) || containsDangerousServerMarkup(nextPatch.town)) {
        res.status(400).json({ success: false, error: "Invalid characters or markup detected in listing fields." });
        return;
      }
      if (Array.isArray(nextPatch.images)) {
        nextPatch.images = nextPatch.images.slice(0, 15);
        for (const img of nextPatch.images) {
          if (typeof img !== "string" || !isSafeServerMediaUrl(img)) {
            res.status(400).json({ success: false, error: "Invalid listing image reference." });
            return;
          }
        }
      }
      const ownerSellerId = String(existing.sellerId || actor.id);
      let didSubAct = false;
      let didSubEdit = false;
      if (!callerIsAdmin) {
        delete nextPatch.sellerId;
        delete nextPatch.sellerVerified;
        delete nextPatch.sellerSuspended;
        delete nextPatch.rejectionReason;
        const liveSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
        const pkgMap = normalizePackagesMap(liveSettings?.packages, liveSettings);
        const existingStatus = String(existing.status || "").toLowerCase();
        const nextStatus = nextPatch.status ? String(nextPatch.status).toLowerCase() : existingStatus;
        const activatingDraft = existingStatus === "awaiting_payment" && ["active", "pending_moderation"].includes(nextStatus);
        const existingExpMs = existing.expiresAt ? new Date(existing.expiresAt).getTime() : 0;
        const nextExpMs = nextPatch.expiresAt ? new Date(nextPatch.expiresAt).getTime() : existingExpMs;
        const extendingExpiry = Number.isFinite(nextExpMs) && nextExpMs > existingExpMs + 60 * 60 * 1e3;
        const rawNextPkg = String(nextPatch.packageId || existing.packageId || "standard").trim();
        const targetPkgId = rawNextPkg === "business" || rawNextPkg === "business_pro_pack" ? "business_pro" : rawNextPkg === "bronze" ? "agent" : rawNextPkg;
        const chosenPkg = pkgMap[targetPkgId];
        const targetTier = resolveSubscriptionTierId(targetPkgId, chosenPkg);
        const changingPackage = Boolean(nextPatch.packageId && targetPkgId !== String(existing.packageId || "standard"));
        if ((activatingDraft || changingPackage) && chosenPkg) {
          if (chosenPkg.isActive === false) {
            res.status(400).json({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` });
            return;
          }
          if (chosenPkg.allowedAccountTypes === "business" && actor.accountType !== "business" && !targetTier) {
            res.status(403).json({ success: false, error: `Package "${chosenPkg.name}" is available for Business Accounts only.` });
            return;
          }
        }
        if (activatingDraft || extendingExpiry || changingPackage) {
          const wantsSubCoverage = nextPatch.paymentProvider === "package_subscription" || nextPatch.coveredBySubscription === true || Boolean(existing.coveredBySubscription) && Number(nextPatch.feePaidUgx ?? 0) === 0 && !nextPatch.jjumaTransactionId && !nextPatch.jjumaReference;
          if (wantsSubCoverage) {
            const subSummary = db.computeUserSubscriptionSummary(ownerSellerId);
            if (!subSummary.isActive || !subSummary.subscription) {
              res.status(403).json({
                success: false,
                code: subSummary.isExpired ? "SUBSCRIPTION_EXPIRED" : "SUBSCRIPTION_REQUIRED",
                error: "Your subscription has expired. Please renew or upgrade your package."
              });
              return;
            }
            const alreadyActiveSlot = subSummary.activeListingIds.includes(existing.id);
            if (!alreadyActiveSlot && subSummary.availableSlots <= 0) {
              res.status(403).json({
                success: false,
                code: "LISTING_LIMIT_REACHED",
                error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}). Delete or replace an existing product first.`
              });
              return;
            }
            const activeSub = subSummary.subscription;
            const subPriv = subSummary.privileges || {};
            nextPatch.packageId = String(activeSub.packageId);
            nextPatch.subscriptionId = activeSub.id;
            nextPatch.subscriptionPackageId = activeSub.packageId;
            nextPatch.coveredBySubscription = true;
            nextPatch.feePaidUgx = 0;
            nextPatch.isFreeListing = false;
            nextPatch.paymentProvider = "package_subscription";
            nextPatch.isPromoted = Boolean(subPriv.priorityPlacement ?? true);
            nextPatch.isFeatured = Boolean(subPriv.featuredBadge);
            nextPatch.expiresAt = activeSub.expiresAt;
            nextPatch.status = activatingDraft && liveSettings?.autoApprovePaidListings === false ? "pending_moderation" : "active";
            didSubAct = true;
          } else {
            const wantsFree = nextPatch.isFreeListing === true || nextPatch.paymentProvider === "free_posting" || nextPatch.paymentProvider === "free_renewal" || Number(nextPatch.feePaidUgx ?? 1) === 0;
            const isBizUpd = callerIsAdmin || String(actor.accountType || "").toLowerCase() === "business";
            const wantsBoost = Boolean(nextPatch.isBoosted ?? existing.isBoosted);
            const wantsFeat = isBizUpd && Boolean(nextPatch.isFeatured ?? existing.isFeatured);
            const isFreeBoost = Boolean(liveSettings?.freeBoostEnabled);
            const boostAddOnFee = isFreeBoost ? 0 : Math.max(0, Number(chosenPkg?.boostPriceUgx ?? liveSettings?.boostPriceUgx ?? 5e3));
            const featAddOnFee = liveSettings?.freePostingEnabled ? 0 : Number(chosenPkg?.featuredPriceUgx ?? 1e4);
            const boostDays = Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));
            if (activatingDraft && wantsFree && (!wantsBoost || boostAddOnFee === 0)) {
              if (!liveSettings?.freePostingEnabled) {
                res.status(402).json({ success: false, error: "Free posting is disabled. Payment verification is required." });
                return;
              }
              nextPatch.feePaidUgx = 0;
              nextPatch.isFreeListing = true;
              nextPatch.isBoosted = wantsBoost;
              nextPatch.isBannerActive = wantsBoost;
              if (wantsBoost) {
                nextPatch.boostedAt = existing.boostedAt || (/* @__PURE__ */ new Date()).toISOString();
                nextPatch.boostDurationDays = boostDays;
                nextPatch.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1e3).toISOString();
              }
              nextPatch.paymentProvider = "free_posting";
              nextPatch.status = liveSettings?.autoApprovePaidListings === false ? "pending_moderation" : "active";
            } else if (extendingExpiry && !activatingDraft && wantsFree) {
              if (!liveSettings?.freeRenewalEnabled) {
                res.status(402).json({ success: false, error: "Free renewal is disabled. Payment verification is required." });
                return;
              }
              nextPatch.feePaidUgx = existing.feePaidUgx || 0;
              nextPatch.paymentProvider = "free_renewal";
              nextPatch.status = "active";
              nextPatch.freeRenewalCount = Number(existing.freeRenewalCount || 0) + 1;
            } else {
              const baseRenewalFee = Math.max(100, Number(liveSettings?.renewalFeeUgx ?? 2e3));
              const pkgRenewalFee = Number(chosenPkg?.renewalFeeUgx || 0);
              const basePkgFee = activatingDraft && liveSettings?.freePostingEnabled ? 0 : Math.max(100, Number(chosenPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5e3));
              const requiredFee = activatingDraft || changingPackage ? basePkgFee + (activatingDraft && wantsBoost ? boostAddOnFee : 0) + (activatingDraft && wantsFeat ? featAddOnFee : 0) : Math.min(pkgRenewalFee > 0 ? pkgRenewalFee : baseRenewalFee, baseRenewalFee);
              const payCheck = await verifyJjumaUpstreamExpress(
                [String(nextPatch.jjumaTransactionId || body.jjumaTransactionId || ""), String(nextPatch.jjumaReference || body.jjumaReference || ""), String(nextPatch.transactionId || "")],
                requiredFee,
                String(existing.sellerId || actor.id),
                existing.id
              );
              if (!payCheck.verified) {
                res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || "Verified payment required." });
                return;
              }
              nextPatch.feePaidUgx = activatingDraft ? payCheck.amountUgx : Number(existing.feePaidUgx || 0) + payCheck.amountUgx;
              nextPatch.isFreeListing = Boolean(activatingDraft && liveSettings?.freePostingEnabled);
              nextPatch.isPromoted = ["featured", "boosted", "agent", "business_pro", "business_golden", "diamond"].includes(targetPkgId);
              if (activatingDraft) {
                nextPatch.isFeatured = targetPkgId === "featured" || isBizUpd && wantsFeat && payCheck.amountUgx >= basePkgFee + featAddOnFee;
                nextPatch.isBoosted = wantsBoost && payCheck.amountUgx >= basePkgFee + boostAddOnFee;
                nextPatch.isBannerActive = nextPatch.isBoosted;
                if (nextPatch.isBoosted) {
                  nextPatch.boostedAt = existing.boostedAt || (/* @__PURE__ */ new Date()).toISOString();
                  nextPatch.boostDurationDays = boostDays;
                  nextPatch.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1e3).toISOString();
                }
              }
              nextPatch.jjumaTransactionId = payCheck.transactionId;
              nextPatch.jjumaReference = payCheck.reference;
              nextPatch.status = activatingDraft && liveSettings?.autoApprovePaidListings === false ? "pending_moderation" : "active";
              nextPatch.__ambassadorPayInfo = {
                paymentId: String(payCheck.transactionId || payCheck.reference || `${existing.id}_${Date.now()}`),
                packageId: activatingDraft || changingPackage ? targetPkgId : "renew",
                packageName: activatingDraft || changingPackage ? chosenPkg?.name || targetPkgId : "Listing Renewal (30 Days)",
                amountUgx: Number(payCheck.amountUgx || requiredFee)
              };
            }
          }
        } else {
          delete nextPatch.feePaidUgx;
          delete nextPatch.isFreeListing;
          delete nextPatch.isPromoted;
          delete nextPatch.isBoosted;
          delete nextPatch.boostedAt;
          delete nextPatch.boostExpiresAt;
          delete nextPatch.boostDurationDays;
          delete nextPatch.isBannerActive;
          delete nextPatch.bannerClickCount;
          delete nextPatch.bannerViewCount;
          delete nextPatch.subscriptionId;
          delete nextPatch.coveredBySubscription;
          delete nextPatch.subscriptionPackageId;
          if (["rejected", "pending_moderation", "awaiting_payment"].includes(existingStatus)) {
            delete nextPatch.status;
          }
          if (existing.subscriptionId || existing.coveredBySubscription) {
            didSubEdit = true;
          }
        }
      }
      if (Array.isArray(nextPatch.images) && nextPatch.images.some((u) => typeof u === "string" && u.startsWith("data:"))) {
        const up = await storeImagesCloudflareOrFallback(nextPatch.images, `ad_${id}`, { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ success: false, error: up.error });
          return;
        }
        nextPatch.images = up.urls;
      }
      const updAmbPayInfo = nextPatch.__ambassadorPayInfo;
      delete nextPatch.__ambassadorPayInfo;
      const updated = (cfg.configured ? await updateListingFieldsInD1(id, nextPatch) : null) || db.updateListing(id, nextPatch);
      if (updated) {
        db.upsertListingFromSync(updated);
        if (didSubEdit || didSubAct) {
          db.recordSubscriptionActivity(ownerSellerId, didSubAct ? "reposts" : "edits", updated.subscriptionId);
        }
        if (updAmbPayInfo && updAmbPayInfo.amountUgx > 0) {
          db.recordAmbassadorCommission({
            buyerUser: actor.id === ownerSellerId ? actor : void 0,
            buyerId: ownerSellerId,
            buyerName: updated.sellerName || actor.name,
            paymentId: updAmbPayInfo.paymentId,
            packageId: updAmbPayInfo.packageId,
            packageName: updAmbPayInfo.packageName,
            amountUgx: updAmbPayInfo.amountUgx
          });
        }
      }
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
      return;
    }
    if (action === "activate-subscription") {
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
        res.status(403).json({ success: false, error: "Suspended or banned accounts cannot purchase subscriptions." });
        return;
      }
      const settings = db.getSettings();
      const pkgMap = normalizePackagesMap(settings.packages, settings);
      const rawPkg = String(body.packageId || "").trim();
      const normKey = rawPkg === "business" || rawPkg === "business_pro_pack" ? "business_pro" : rawPkg === "bronze" ? "agent" : rawPkg;
      const pkg = pkgMap[normKey];
      if (!pkg || !isEligibleSubscriptionPackage(pkg.id, pkg)) {
        res.status(400).json({ success: false, error: "Subscription is only available for Bronze, Business Pro Pack, Business Golden, and Diamond." });
        return;
      }
      if (pkg.isActive === false && !callerIsAdmin) {
        res.status(400).json({ success: false, error: `Package "${pkg.name}" is currently inactive.` });
        return;
      }
      const mode = body.mode === "renewal" || body.mode === "upgrade" ? body.mode : "purchase";
      const requiredFee = mode === "renewal" ? Math.max(100, Number(pkg.renewalFeeUgx ?? pkg.feeUgx ?? 1e4)) : Math.max(100, Number(pkg.feeUgx ?? 2e4));
      let verifiedAmount = requiredFee;
      let verifiedTxnId = String(body.transactionId || body.jjumaTransactionId || "").trim();
      let verifiedRef = String(body.paymentReference || body.jjumaReference || verifiedTxnId || "").trim();
      if (!callerIsAdmin) {
        const payCheck = await verifyJjumaUpstreamExpress(
          [verifiedTxnId, verifiedRef],
          requiredFee,
          actor.id,
          void 0,
          { clientRequestId: body.clientRequestId, referenceCode: body.referenceCode }
        );
        if (!payCheck.verified) {
          res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || "Verified JjumaPay payment is required." });
          return;
        }
        verifiedAmount = payCheck.amountUgx;
        verifiedTxnId = payCheck.transactionId || verifiedTxnId;
        verifiedRef = payCheck.reference || verifiedRef || verifiedTxnId;
      } else if (!verifiedRef) {
        verifiedRef = `ADMIN-SUB-${Date.now()}`;
      }
      const targetUserId = callerIsAdmin && body.userId ? String(body.userId).trim() : actor.id;
      const result2 = db.activateOrUpdateSubscription({
        userId: targetUserId,
        userEmail: String(body.userEmail || actor.email || ""),
        userName: String(body.userName || actor.businessName || actor.name || "Subscriber"),
        userPhone: String(body.userPhone || actor.phone || ""),
        packageId: pkg.id,
        mode,
        paymentReference: verifiedRef,
        transactionId: verifiedTxnId,
        amountUgx: verifiedAmount,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: callerIsAdmin ? "admin" : "seller"
      });
      if (!result2.ok) {
        res.status(409).json({ success: false, error: result2.conflictError });
        return;
      }
      if (result2.ok && !result2.alreadyActivated && verifiedAmount > 0) {
        db.recordAmbassadorCommission({
          buyerUser: actor.id === targetUserId ? actor : void 0,
          buyerId: targetUserId,
          buyerName: String(body.userName || actor.name || "Subscriber"),
          paymentId: verifiedTxnId || verifiedRef,
          packageId: pkg.id,
          packageName: pkg.name,
          amountUgx: verifiedAmount
        });
      }
      const summary = db.computeUserSubscriptionSummary(targetUserId);
      res.json({ success: true, configured: cfg.configured, subscription: result2.subscription, summary });
      return;
    }
    if (action === "repost-subscription-listing") {
      const listingId = String(body.listingId || body.id || "").trim();
      if (!listingId) {
        res.status(400).json({ success: false, error: "listingId is required" });
        return;
      }
      const existing = db.getListing(listingId);
      if (!existing) {
        res.status(404).json({ success: false, error: "Listing not found." });
        return;
      }
      if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: "You can only repost your own products." });
        return;
      }
      const ownerId = String(existing.sellerId || actor.id);
      const subSummary = db.computeUserSubscriptionSummary(ownerId);
      if (!subSummary.isActive || !subSummary.subscription) {
        res.status(403).json({
          success: false,
          code: subSummary.isExpired ? "SUBSCRIPTION_EXPIRED" : "SUBSCRIPTION_REQUIRED",
          error: "An active subscription is required to repost free."
        });
        return;
      }
      const alreadyActive = subSummary.activeListingIds.includes(existing.id);
      if (!alreadyActive && subSummary.availableSlots <= 0) {
        res.status(403).json({
          success: false,
          code: "LISTING_LIMIT_REACHED",
          error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}).`
        });
        return;
      }
      const activeSub = subSummary.subscription;
      const priv = subSummary.privileges || {};
      const updated = db.updateListing(existing.id, {
        status: "active",
        packageId: activeSub.packageId,
        subscriptionId: activeSub.id,
        subscriptionPackageId: activeSub.packageId,
        coveredBySubscription: true,
        feePaidUgx: 0,
        isFreeListing: false,
        paymentProvider: "package_subscription",
        isPromoted: Boolean(priv.priorityPlacement ?? true),
        isFeatured: Boolean(priv.featuredBadge),
        expiresAt: activeSub.expiresAt,
        rejectionReason: void 0
      });
      db.recordSubscriptionActivity(ownerId, "reposts", activeSub.id);
      publicApiCache.clear();
      if (updated) await syncListingToD1(updated).catch(() => false);
      const summary = db.computeUserSubscriptionSummary(ownerId);
      res.json({ success: true, configured: cfg.configured, listing: updated, summary });
      return;
    }
    if (action === "replace-subscription-listing") {
      const targetListingId = String(body.targetListingId || body.replaceListingId || "").trim();
      const rawNew = body.newListing || body.listing || body;
      if (!targetListingId) {
        res.status(400).json({ success: false, error: "targetListingId is required." });
        return;
      }
      const existing = db.getListing(targetListingId);
      if (!existing) {
        res.status(404).json({ success: false, error: "Target listing not found." });
        return;
      }
      if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: "You can only replace your own products." });
        return;
      }
      const ownerId = String(existing.sellerId || actor.id);
      const subSummary = db.computeUserSubscriptionSummary(ownerId);
      if (!subSummary.isActive || !subSummary.subscription) {
        res.status(403).json({
          success: false,
          code: subSummary.isExpired ? "SUBSCRIPTION_EXPIRED" : "SUBSCRIPTION_REQUIRED",
          error: "An active subscription is required to replace products."
        });
        return;
      }
      const cleanTitle = sanitizeServerText(rawNew.title, 180);
      const cleanDesc = sanitizeServerText(rawNew.description, 5e3);
      const cleanDistrict = sanitizeServerText(rawNew.district, 100);
      const cleanTown = sanitizeServerText(rawNew.town, 120);
      const parsedPrice = Number(rawNew.price);
      if (!cleanTitle || cleanTitle.length < 3 || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
        res.status(400).json({ success: false, error: "Valid replacement product title, price, and district are required." });
        return;
      }
      let nextImages = Array.isArray(rawNew.images) && rawNew.images.length > 0 ? rawNew.images.slice(0, 15) : existing.images;
      if (nextImages.some((u) => typeof u === "string" && u.startsWith("data:"))) {
        const up = await storeImagesCloudflareOrFallback(nextImages, "ad", { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ success: false, error: up.error });
          return;
        }
        nextImages = up.urls;
      }
      const activeSub = subSummary.subscription;
      const priv = subSummary.privileges || {};
      const cat = db.getCategory(String(rawNew.categoryId || existing.categoryId));
      await deleteListingImagesAndRecord(existing);
      db.deleteListing(existing.id, actor);
      void deleteListingFromD1(existing.id).catch(() => false);
      const replacement = db.createListing({
        sellerId: ownerId,
        sellerName: sanitizeServerText(rawNew.sellerName || existing.sellerName || actor.name, 120),
        sellerPhone: sanitizeServerText(rawNew.sellerPhone || existing.sellerPhone || actor.phone, 40),
        sellerWhatsapp: sanitizeServerText(rawNew.sellerWhatsapp || existing.sellerWhatsapp || "", 40),
        sellerVerified: actor.isVerified || existing.sellerVerified || false,
        categoryId: String(rawNew.categoryId || existing.categoryId),
        categoryName: sanitizeServerText(cat?.name || rawNew.categoryName || existing.categoryName || "General", 80),
        subcategory: sanitizeServerText(rawNew.subcategory || existing.subcategory || "General", 80),
        title: cleanTitle,
        description: cleanDesc,
        price: parsedPrice,
        priceType: rawNew.priceType || "fixed",
        condition: rawNew.condition || "used_good",
        district: cleanDistrict,
        town: cleanTown,
        images: nextImages,
        attributes: sanitizeServerAttributes(rawNew.attributes),
        status: "active",
        packageId: activeSub.packageId,
        feePaidUgx: 0,
        isFreeListing: false,
        coveredBySubscription: true,
        subscriptionId: activeSub.id,
        subscriptionPackageId: activeSub.packageId,
        paymentProvider: "package_subscription",
        isPromoted: Boolean(priv.priorityPlacement ?? true),
        isFeatured: Boolean(priv.featuredBadge)
      });
      db.updateListing(replacement.id, { expiresAt: activeSub.expiresAt });
      replacement.expiresAt = activeSub.expiresAt;
      db.recordSubscriptionActivity(ownerId, "replaces", activeSub.id);
      publicApiCache.clear();
      await pushListingToFirestore(replacement).catch(() => {
      });
      const summary = db.computeUserSubscriptionSummary(ownerId);
      res.json({ success: true, configured: cfg.configured, replacedId: existing.id, listing: replacement, summary });
      return;
    }
    if (action === "admin-manage-subscription") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required." });
        return;
      }
      const result2 = db.adminManageSubscription({
        actionType: String(body.actionType || "").trim(),
        subscriptionId: String(body.subscriptionId || "").trim(),
        userId: String(body.userId || "").trim(),
        packageId: body.packageId ? String(body.packageId).trim() : void 0,
        extendDays: body.extendDays ? Number(body.extendDays) : void 0,
        listingLimit: body.listingLimit ? Number(body.listingLimit) : void 0,
        status: body.status,
        note: body.note ? sanitizeServerText(body.note, 200) : void 0,
        actor
      });
      if (!result2.ok) {
        res.status(400).json({ success: false, error: result2.error });
        return;
      }
      publicApiCache.clear();
      res.json({ success: true, configured: cfg.configured, subscription: result2.subscription });
      return;
    }
    if (action === "boost-listing") {
      const id = String(body.id || req.query.id || "").trim();
      const existing = await resolveListingFromStoreOrRemote(id);
      if (!existing) {
        res.status(404).json({ success: false, error: "Listing not found" });
        return;
      }
      if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: "Unauthorized to boost this listing" });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
        res.status(403).json({ success: false, error: "Suspended or banned accounts cannot boost advertisements." });
        return;
      }
      if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
        res.status(403).json({ success: false, error: "Ad posting and boosting permission is currently disabled for your account." });
        return;
      }
      const liveSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
      const pkgMap = normalizePackagesMap(liveSettings?.packages, liveSettings);
      const rawExistingPkg = String(existing.packageId || "standard").trim();
      const normExistingPkg = rawExistingPkg === "business" ? "business_pro" : rawExistingPkg;
      const chosenPkg = pkgMap[normExistingPkg] || pkgMap.standard;
      const isFreeBoost = Boolean(liveSettings?.freeBoostEnabled);
      const rawBoostPrice = typeof chosenPkg?.boostPriceUgx === "number" ? chosenPkg.boostPriceUgx : liveSettings?.boostPriceUgx ?? 4e3;
      const boostPriceUgx = isFreeBoost ? 0 : Math.max(0, Number(rawBoostPrice));
      const durationDays = callerIsAdmin && Number(body.durationDays) > 0 ? Number(body.durationDays) : Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));
      let verifiedFeeUgx = 0;
      let verifiedTxnId = "";
      let verifiedRef = "";
      if (!callerIsAdmin && !isFreeBoost && boostPriceUgx > 0) {
        const payCheck = await verifyJjumaUpstreamExpress(
          [
            String(body.jjumaTransactionId || ""),
            String(body.jjumaReference || ""),
            String(body.transactionId || ""),
            String(body.reference || "")
          ],
          boostPriceUgx,
          String(existing.sellerId || actor.id),
          existing.id,
          {
            clientRequestId: String(body.clientRequestId || ""),
            referenceCode: String(body.jjumaReference || body.reference || "")
          }
        );
        if (!payCheck.verified) {
          res.status(payCheck.replayed ? 409 : 402).json({
            success: false,
            error: payCheck.error || `Verified payment of UGX ${boostPriceUgx.toLocaleString()} required.`
          });
          return;
        }
        verifiedFeeUgx = payCheck.amountUgx;
        verifiedTxnId = payCheck.transactionId;
        verifiedRef = payCheck.reference;
      } else if (callerIsAdmin) {
        verifiedFeeUgx = Number(body.feePaidUgx) || 0;
      }
      const now = /* @__PURE__ */ new Date();
      const baseMs = existing.boostExpiresAt && new Date(existing.boostExpiresAt).getTime() > now.getTime() ? new Date(existing.boostExpiresAt).getTime() : now.getTime();
      const boostExpiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1e3).toISOString();
      const patch = {
        isBoosted: true,
        boostedAt: existing.boostedAt || now.toISOString(),
        boostDurationDays: durationDays,
        boostExpiresAt,
        isBannerActive: true,
        feePaidUgx: (Number(existing.feePaidUgx) || 0) + verifiedFeeUgx
      };
      const updated = (cfg.configured ? await updateListingFieldsInD1(id, patch) : null) || db.updateListing(id, patch);
      if (updated) {
        db.upsertListingFromSync(updated);
        publicApiCache.clear();
        if (cfg.configured) await syncListingToD1(updated).catch(() => false);
        await pushListingToFirestore(updated);
        if (verifiedFeeUgx > 0 && verifiedTxnId) {
          const payId = `pay_boost_${verifiedTxnId}`;
          if (!db.getPayments().some((p) => p.id === payId)) {
            const pay = db.createPayment({
              reference: verifiedRef || verifiedTxnId,
              listingId: existing.id,
              listingTitle: existing.title,
              sellerId: existing.sellerId,
              sellerName: existing.sellerName || actor.name,
              amountUgx: verifiedFeeUgx,
              currency: "UGX",
              provider: "jjuma_pay",
              accountOrPhone: existing.paymentPhone || existing.sellerPhone || "",
              status: "successful",
              packageId: normExistingPkg || "standard",
              packageName: `Banner Boost (${durationDays} Days)`,
              idempotencyKey: payId,
              notes: `Banner Boost for ${durationDays} days`
            });
            await syncPaymentToD1(pay).catch(() => false);
          }
          db.recordAmbassadorCommission({
            buyerId: existing.sellerId,
            buyerName: existing.sellerName || actor.name,
            paymentId: verifiedTxnId,
            packageId: "boosted",
            packageName: `Banner Boost (${durationDays} Days)`,
            amountUgx: verifiedFeeUgx
          });
        }
      }
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
      return;
    }
    if (action === "admin-banner-toggle") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator access required" });
        return;
      }
      const id = String(body.id || req.query.id || "").trim();
      const existing = await resolveListingFromStoreOrRemote(id);
      if (!existing) {
        res.status(404).json({ success: false, error: "Listing not found" });
        return;
      }
      let patch = {};
      if (body.removeBoost) {
        patch = { isBoosted: false, isBannerActive: false, boostExpiresAt: void 0 };
      } else {
        patch.isBannerActive = body.isBannerActive !== void 0 ? Boolean(body.isBannerActive) : !existing.isBannerActive;
        if (Number(body.durationDays) > 0) {
          const baseMs = existing.boostExpiresAt && new Date(existing.boostExpiresAt).getTime() > Date.now() ? new Date(existing.boostExpiresAt).getTime() : Date.now();
          patch.boostExpiresAt = new Date(baseMs + Number(body.durationDays) * 24 * 60 * 60 * 1e3).toISOString();
          patch.boostedAt = existing.boostedAt || (/* @__PURE__ */ new Date()).toISOString();
          patch.boostDurationDays = Number(body.durationDays);
          patch.isBoosted = true;
        }
      }
      const updated = (cfg.configured ? await updateListingFieldsInD1(id, patch) : null) || db.updateListing(id, patch);
      if (updated) {
        db.upsertListingFromSync(updated);
        publicApiCache.clear();
        if (cfg.configured) await syncListingToD1(updated).catch(() => false);
        await pushListingToFirestore(updated);
      }
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
      return;
    }
    if (action === "delete-listing") {
      const id = String(body.id || req.query.id || "").trim();
      if (!id) {
        res.status(400).json({ success: false, error: "id is required" });
        return;
      }
      const existing = db.getListing(id) || (cfg.configured ? await getListingByIdFromD1(id) : null);
      if (existing && !callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: "You can only delete your own advertisements." });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
        res.status(403).json({ success: false, error: "Suspended or banned accounts cannot delete advertisements." });
        return;
      }
      db.removeListingFromSync(id);
      const ok = await deleteListingFromD1(id);
      res.json({ success: true, synced: ok, configured: cfg.configured });
      return;
    }
    if (action === "push-item") {
      const type = String(body.type || "").toLowerCase();
      const data = body.data;
      if (!data) {
        res.status(400).json({ success: false, error: "data is required" });
        return;
      }
      let ok = false;
      if (type === "category") {
        if (!callerIsAdmin) {
          res.status(403).json({ success: false, error: "Admin permission required" });
          return;
        }
        db.upsertCategoryFromSync(data);
        ok = await syncCategoryToD1(data);
      } else if (type === "settings") {
        if (!callerIsAdmin) {
          res.status(403).json({ success: false, error: "Admin permission required" });
          return;
        }
        db.upsertSettingsFromSync(data);
        ok = await syncSettingsToD1(data);
      } else if (type === "user") {
        if (!callerIsAdmin && data.id !== actor.id && data.id !== auth.uid) {
          res.status(403).json({ success: false, error: "Access denied" });
          return;
        }
        const existing = db.getUser(String(data.id));
        if (!callerIsAdmin && (existing?.accountStatus === "suspended" || existing?.accountStatus === "banned")) {
          res.status(403).json({ success: false, error: "Suspended or banned accounts cannot modify profile settings." });
          return;
        }
        if (!callerIsAdmin) {
          const forbiddenSelfKeys = [
            "role",
            "isVerified",
            "verificationStatus",
            "verificationNote",
            "accountStatus",
            "suspensionReason",
            "canAppeal",
            "appealStatus",
            "appealMessage",
            "appealSubmittedAt",
            "appealDecisionNote",
            "appealReviewedAt",
            "permissions",
            "tokensValidAfterSec",
            "avatarR2Key",
            "nationalIdR2Key",
            "allowDocumentUpdate",
            "accountType",
            "referredBy",
            "referred_by",
            "ambassadorSuspended",
            "ambassador_suspended",
            "ambassadorBalance",
            "ambassadorPendingBalance",
            "ambassadorTotalEarned"
          ];
          const attemptedForbidden = forbiddenSelfKeys.find(
            (k) => data[k] !== void 0 && JSON.stringify(data[k]) !== JSON.stringify(existing?.[k])
          );
          if (attemptedForbidden) {
            res.status(403).json({ success: false, error: `Forbidden profile field modification: ${attemptedForbidden}` });
            return;
          }
        }
        const nextName = sanitizeServerText(data.name, 120);
        const nextOwnerName = sanitizeServerText(data.ownerFullName, 120);
        const nextBusinessName = sanitizeServerText(data.businessName, 150);
        const nextLocationDetails = sanitizeServerText(data.locationDetails, 200);
        if (containsDangerousServerMarkup(nextName) || containsDangerousServerMarkup(nextOwnerName) || containsDangerousServerMarkup(nextBusinessName) || containsDangerousServerMarkup(nextLocationDetails)) {
          res.status(400).json({ success: false, error: "Invalid characters or markup detected in profile fields." });
          return;
        }
        const rawPushAvatar = typeof data.avatarUrl === "string" ? data.avatarUrl.trim() : "";
        const safePushAvatar = rawPushAvatar && isSafeServerMediaUrl(rawPushAvatar) ? rawPushAvatar : existing?.avatarUrl || "";
        const safeUser = callerIsAdmin ? data : {
          ...existing || {},
          id: existing?.id || auth.uid,
          email: existing?.email || auth.email || "",
          name: nextName || existing?.name || "",
          ownerFullName: nextOwnerName || existing?.ownerFullName || "",
          phone: sanitizeServerText(data.phone, 50) || existing?.phone || "",
          whatsapp: sanitizeServerText(data.whatsapp, 50) || existing?.whatsapp || "",
          region: sanitizeServerText(data.region, 80) || existing?.region || "",
          district: sanitizeServerText(data.district, 100) || existing?.district || "",
          locationDetails: nextLocationDetails || existing?.locationDetails || "",
          businessName: existing?.accountType === "business" ? nextBusinessName || existing?.businessName || "" : "",
          avatarUrl: safePushAvatar,
          role: existing?.role || "seller",
          accountType: existing?.accountType || "regular",
          isVerified: existing ? Boolean(existing.isVerified) : false,
          accountStatus: existing?.accountStatus || "active",
          permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
          referredBy: existing?.referredBy,
          ambassadorSuspended: existing?.ambassadorSuspended
        };
        db.upsertUserRecord(safeUser);
        ok = await syncUserToD1(safeUser);
      } else if (type === "wanted_request") {
        if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canPostWanted === false)) {
          res.status(403).json({ success: false, error: "Account cannot post wanted requests right now." });
          return;
        }
        if (data.id) {
          const existingWanted = db.getAllWantedRequestsRaw().find((x) => x.id === String(data.id));
          if (existingWanted && !callerIsAdmin && existingWanted.buyerId !== actor.id && existingWanted.buyerId !== auth.uid) {
            res.status(403).json({ success: false, error: "Access denied to modify another buyer wanted request." });
            return;
          }
        }
        const wTitle = sanitizeServerText(data.title, 180);
        const wDesc = sanitizeServerText(data.description, 2e3);
        if (!wTitle || containsDangerousServerMarkup(wTitle) || containsDangerousServerMarkup(wDesc)) {
          res.status(400).json({ success: false, error: "Valid wanted request title and safe text are required." });
          return;
        }
        const w = {
          ...data,
          title: wTitle,
          description: wDesc,
          district: sanitizeServerText(data.district, 100),
          buyerName: sanitizeServerText(data.buyerName || actor.name, 120),
          buyerId: callerIsAdmin ? String(data.buyerId || actor.id) : actor.id
        };
        db.upsertWantedRequestFromSync(w);
        ok = await syncWantedToD1(w);
      } else if (type === "report") {
        if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned")) {
          res.status(403).json({ success: false, error: "Suspended or banned accounts cannot submit reports." });
          return;
        }
        if (data.id) {
          const existingReport = db.getReports().find((x) => x.id === String(data.id));
          if (existingReport && !callerIsAdmin && existingReport.reporterId !== actor.id && existingReport.reporterId !== auth.uid) {
            res.status(403).json({ success: false, error: "Access denied to modify another user report." });
            return;
          }
        }
        const repReason = sanitizeServerText(data.reason, 120) || "other";
        const repDetails = sanitizeServerText(data.details, 1500);
        if (containsDangerousServerMarkup(repReason) || containsDangerousServerMarkup(repDetails)) {
          res.status(400).json({ success: false, error: "Invalid characters detected in report." });
          return;
        }
        const r = {
          ...data,
          reason: repReason,
          details: repDetails,
          reporterName: sanitizeServerText(data.reporterName || actor.name, 120),
          reporterId: actor.id
        };
        db.upsertReportFromSync(r);
        ok = await syncReportToD1(r);
      } else if (type === "conversation") {
        if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canMessage === false)) {
          res.status(403).json({ success: false, error: "Messaging is currently disabled for your account." });
          return;
        }
        const convId = String(data.id || "").trim();
        const existingConv = convId ? db.getConversation(convId) : void 0;
        if (existingConv) {
          const isExistingParticipant = callerIsAdmin || existingConv.buyerId === actor.id || existingConv.sellerId === actor.id || existingConv.buyerId === auth.uid || existingConv.sellerId === auth.uid;
          if (!isExistingParticipant) {
            res.status(403).json({ success: false, error: "Access denied to this conversation." });
            return;
          }
        } else if (!callerIsAdmin && data.buyerId !== actor.id && data.sellerId !== actor.id && data.buyerId !== auth.uid && data.sellerId !== auth.uid) {
          res.status(403).json({ success: false, error: "Access denied to this conversation." });
          return;
        }
        const safeConv = existingConv && !callerIsAdmin ? { ...data, buyerId: existingConv.buyerId, sellerId: existingConv.sellerId, listingId: existingConv.listingId } : data;
        ok = await syncConversationToD1(safeConv);
      } else if (type === "payment") {
        if (!callerIsAdmin) {
          const payCheck = await verifyJjumaUpstreamExpress(
            [String(data.transactionId || ""), String(data.id || ""), String(data.reference || "")],
            Math.max(100, Number(data.amountUgx || 1e3)),
            actor.id,
            data.listingId ? String(data.listingId) : void 0
          );
          if (!payCheck.verified) {
            res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || "Payment verification failed." });
            return;
          }
          ok = await syncPaymentToD1({ ...data, sellerId: actor.id, amountUgx: payCheck.amountUgx, status: "successful", reference: payCheck.reference });
          if (payCheck.amountUgx > 0) {
            db.recordAmbassadorCommission({
              buyerUser: actor,
              buyerId: actor.id,
              buyerName: actor.name,
              paymentId: payCheck.transactionId || String(data.id || payCheck.reference),
              packageId: String(data.packageId || "standard"),
              packageName: data.packageName,
              amountUgx: payCheck.amountUgx
            });
          }
        } else {
          ok = await syncPaymentToD1(data);
        }
      }
      res.json({ success: true, synced: ok, configured: cfg.configured });
      return;
    }
    if (action === "send-message") {
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canMessage === false)) {
        res.status(403).json({ success: false, error: "Messaging is currently disabled for your account." });
        return;
      }
      if (!checkServerRateLimit(`msg:${auth.uid}`, 60, 60 * 1e3)) {
        res.status(429).json({ success: false, error: "Message rate limit exceeded. Please slow down." });
        return;
      }
      const conversationId = String(body.conversationId || body.id || "").trim().slice(0, 128);
      const text = sanitizeServerText(body.text, 2e3);
      if (!conversationId || !text) {
        res.status(400).json({ success: false, error: "conversationId and text are required." });
        return;
      }
      if (containsDangerousServerMarkup(text)) {
        res.status(400).json({ success: false, error: "Invalid characters or markup detected in message." });
        return;
      }
      const existingLocal = db.getConversations("").find((c) => c.id === conversationId);
      const d1List = cfg.configured ? await getConversationsFromD1(callerIsAdmin ? "" : actor.id) : [];
      const existing = d1List.find((c) => c.id === conversationId) || existingLocal;
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const msgId = String(body.messageId || body.clientMessageId || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).trim();
      const newMsg = {
        id: msgId,
        senderId: actor.id,
        senderName: actor.businessName || actor.name || "User",
        text,
        timestamp: now
      };
      let targetConv;
      if (existing) {
        if (!callerIsAdmin && existing.buyerId !== actor.id && existing.sellerId !== actor.id && existing.buyerId !== auth.uid && existing.sellerId !== auth.uid) {
          res.status(403).json({ success: false, error: "Access denied to this conversation." });
          return;
        }
        const prevMsgs = Array.isArray(existing.messages) ? existing.messages : [];
        const hasMsg = prevMsgs.some((m) => m?.id === msgId);
        targetConv = {
          ...existing,
          updatedAt: now,
          messages: hasMsg ? prevMsgs : [...prevMsgs, newMsg]
        };
      } else {
        const listingId = String(body.listingId || "").trim();
        let listingTitle = sanitizeServerText(body.listingTitle, 180) || "Listing Inquiry";
        let listingPrice = Number(body.listingPrice || 0);
        let sellerId = String(body.sellerId || "").trim();
        let sellerName = sanitizeServerText(body.sellerName, 120) || "Seller";
        if (listingId) {
          const listingObj = db.getListing(listingId) || (cfg.configured ? await getListingByIdFromD1(listingId) : null);
          if (listingObj) {
            if (listingObj.title) listingTitle = String(listingObj.title);
            if (typeof listingObj.price === "number") listingPrice = Number(listingObj.price);
            if (listingObj.sellerId) sellerId = String(listingObj.sellerId);
            if (listingObj.sellerName) sellerName = String(listingObj.sellerName);
          }
        }
        const buyerId = String(body.buyerId || actor.id).trim() || actor.id;
        const buyerName = sanitizeServerText(body.buyerName || actor.name, 120) || "Buyer";
        const isParticipant = callerIsAdmin || buyerId === actor.id || buyerId === auth.uid || sellerId === actor.id || sellerId === auth.uid;
        if (!isParticipant) {
          res.status(403).json({ success: false, error: "Access denied to create this conversation." });
          return;
        }
        targetConv = {
          id: conversationId,
          listingId,
          listingTitle,
          listingPrice,
          buyerId,
          buyerName,
          sellerId: sellerId || "seller",
          sellerName,
          updatedAt: now,
          messages: [newMsg]
        };
      }
      db.addMessage(conversationId, actor, text);
      if (cfg.configured) {
        await syncConversationToD1(targetConv);
      }
      res.json({ success: true, configured: cfg.configured, conversation: targetConv, message: newMsg });
      return;
    }
    if (action === "update-wanted") {
      const id = String(body.id || req.query.id || "").trim();
      const status = String(body.status || "").trim().toLowerCase();
      if (!id || !["active", "fulfilled", "closed"].includes(status)) {
        res.status(400).json({ success: false, error: "Valid id and status required" });
        return;
      }
      const wantedList = cfg.configured ? await getWantedRequestsFromD1().catch(() => []) : db.getAllWantedRequestsRaw();
      const existingWanted = wantedList.find((w) => w?.id === id) || db.getAllWantedRequestsRaw().find((w) => w.id === id);
      if (!existingWanted) {
        res.status(404).json({ success: false, error: "Wanted request not found" });
        return;
      }
      if (!callerIsAdmin && existingWanted.buyerId !== actor.id && existingWanted.buyerId !== auth.uid) {
        res.status(403).json({ success: false, error: "You can only update your own wanted request." });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === "suspended" || actor.accountStatus === "banned" || actor.permissions?.canPostWanted === false)) {
        res.status(403).json({ success: false, error: "Account cannot modify wanted requests right now." });
        return;
      }
      const updated = (cfg.configured ? await updateWantedStatusInD1(id, status) : null) || { ...existingWanted, status };
      res.json({ success: true, configured: cfg.configured, wantedRequest: updated });
      return;
    }
    if (action === "update-report") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Admin permission required" });
        return;
      }
      const id = String(body.id || req.query.id || "").trim();
      const status = String(body.status || "").trim().toLowerCase();
      if (!id || !["pending", "dismissed", "action_taken", "resolved"].includes(status)) {
        res.status(400).json({ success: false, error: "Valid id and status required" });
        return;
      }
      const updated = cfg.configured ? await updateReportStatusInD1(id, status) : null;
      res.json({ success: Boolean(updated || !cfg.configured), configured: cfg.configured, report: updated });
      return;
    }
    if (action === "admin-passcode-verify") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required." });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, "admin-passcode-verify")) return;
      }
      if (!checkServerRateLimit(`admpass:${auth.uid}:${callerIp}`, 5, 3e5)) {
        res.status(429).json({
          success: false,
          code: "RATE_LIMITED",
          retryAfterSec: 300,
          error: "Too many incorrect passcode attempts. Please wait 5 minutes before trying again."
        });
        return;
      }
      const candidate = typeof body.passcode === "string" ? body.passcode.trim() : "";
      if (!candidate || candidate.length > 128) {
        res.status(400).json({ success: false, error: "Passcode is required." });
        return;
      }
      const envPasscode = String(process.env.ADMIN_PANEL_PASSCODE || "").trim();
      const list = await loadServerAdminPasscodes();
      let matchedId = null;
      let matched = false;
      if (envPasscode && constantTimeCompareStrings(candidate, envPasscode)) {
        matched = true;
      } else {
        for (const rec of list) {
          if (!rec.isActive) continue;
          if (verifyAdminPasscodeHash(candidate, rec.passcodeHash)) {
            matched = true;
            matchedId = rec.id;
            break;
          }
        }
      }
      if (!matched) {
        res.status(403).json({ success: false, code: "INVALID_PASSCODE", error: "Incorrect admin passcode. Please try again." });
        return;
      }
      if (matchedId) {
        db.touchAdminPasscodeUsed(matchedId);
        void touchAdminPasscodeUsedInD1(matchedId).catch(() => {
        });
      }
      const hmacSecret = await resolveServerAdminHmacSecret();
      const issued = signAdminUnlockToken(auth, hmacSecret);
      const logEntry = db.addAuditLog({
        actorId: auth.uid,
        actorName: actor.name || auth.email,
        actorRole: "admin",
        action: "ADMIN_PANEL_UNLOCKED",
        targetType: "setting",
        targetId: matchedId || "env_master",
        details: matchedId ? `Unlocked Admin Console using passcode ID ${matchedId}` : "Unlocked Admin Console using environment passcode"
      });
      void (ucfg.configured ? syncAuditLogToD1(logEntry) : forwardAuditLogToAccountWorkerExpress(req, logEntry)).catch(() => {
      });
      res.json({
        success: true,
        configured: true,
        unlockToken: issued.unlockToken,
        expiresAt: issued.expiresAt
      });
      return;
    }
    if (action === "admin-passcode-create") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required." });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, "admin-passcode-create")) return;
      }
      const envPasscodeConfigured = String(process.env.ADMIN_PANEL_PASSCODE || "").trim().length > 0;
      const existingList = await loadServerAdminPasscodes();
      const isBootstrap = existingList.length === 0 && !envPasscodeConfigured;
      const hmacSecret = await resolveServerAdminHmacSecret();
      if (!isBootstrap && !verifyAdminUnlockToken(req.headers["x-admin-passcode-token"], auth, hmacSecret)) {
        res.status(403).json({ success: false, code: "PASSCODE_REQUIRED", error: "Unlock the Admin Console with an active passcode before creating additional passcodes." });
        return;
      }
      const label = sanitizeServerText(body.label || "Primary Admin Passcode", 60);
      const passcode = typeof body.passcode === "string" ? body.passcode.trim() : "";
      if (!label || containsDangerousServerMarkup(label)) {
        res.status(400).json({ success: false, error: "Valid passcode label (1-60 characters) is required." });
        return;
      }
      if (passcode.length < 4 || passcode.length > 128) {
        res.status(400).json({ success: false, error: "Passcode must be between 4 and 128 characters." });
        return;
      }
      const { passcodeHash, salt } = hashAdminPasscode(passcode);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const record = {
        id: `apc_${Date.now()}_${crypto5.randomBytes(4).toString("hex")}`,
        label,
        passcodeHash,
        salt,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        createdBy: auth.email
      };
      if (ucfg.configured) {
        const d1Ok = await insertAdminPasscodeToD1(record);
        if (!d1Ok) {
          res.status(502).json({ success: false, error: "Failed to save admin passcode to Private Users Cloudflare D1." });
          return;
        }
        db.upsertAdminPasscodeFromD1(record);
      } else {
        db.createAdminPasscode(record);
      }
      const logEntry = db.addAuditLog({
        actorId: auth.uid,
        actorName: actor.name || auth.email,
        actorRole: "admin",
        action: "ADMIN_PASSCODE_CREATED",
        targetType: "setting",
        targetId: record.id,
        details: `Created admin passcode "${label}"`
      });
      void (ucfg.configured ? syncAuditLogToD1(logEntry) : forwardAuditLogToAccountWorkerExpress(req, logEntry)).catch(() => {
      });
      const { passcodeHash: _h, salt: _s, ...safeRecord } = record;
      const issued = isBootstrap ? signAdminUnlockToken(auth, hmacSecret) : null;
      res.status(201).json({
        success: true,
        configured: true,
        passcode: safeRecord,
        ...issued ? { unlockToken: issued.unlockToken, expiresAt: issued.expiresAt } : {}
      });
      return;
    }
    if (action === "admin-passcode-toggle") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required." });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, "admin-passcode-toggle")) return;
      }
      const hmacSecret = await resolveServerAdminHmacSecret();
      if (!verifyAdminUnlockToken(req.headers["x-admin-passcode-token"], auth, hmacSecret)) {
        res.status(403).json({ success: false, code: "PASSCODE_REQUIRED", error: "Admin panel unlock session expired or invalid." });
        return;
      }
      const id = String(body.id || "").trim();
      if (!id || typeof body.isActive !== "boolean") {
        res.status(400).json({ success: false, error: "Valid passcode id and isActive flag are required." });
        return;
      }
      const list = await loadServerAdminPasscodes();
      const target = list.find((p) => p.id === id);
      if (!target) {
        res.status(404).json({ success: false, error: "Passcode not found." });
        return;
      }
      const envPasscodeConfigured = String(process.env.ADMIN_PANEL_PASSCODE || "").trim().length > 0;
      const activeCount = list.filter((p) => p.isActive).length;
      if (!body.isActive && target.isActive && activeCount <= 1 && !envPasscodeConfigured) {
        res.status(400).json({
          success: false,
          error: "Cannot disable the only active passcode. Create another passcode first or delete this one."
        });
        return;
      }
      if (ucfg.configured) {
        const ok = await toggleAdminPasscodeInD1(id, body.isActive);
        if (!ok) {
          res.status(502).json({ success: false, error: "Failed to update passcode in Private Users Cloudflare D1." });
          return;
        }
      }
      const updated = db.toggleAdminPasscode(id, body.isActive) || { ...target, isActive: body.isActive, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      const { passcodeHash: _h, salt: _s, ...safe } = updated;
      res.json({ success: true, configured: true, passcode: safe });
      return;
    }
    if (action === "admin-passcode-delete") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required." });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, "admin-passcode-delete")) return;
      }
      const hmacSecret = await resolveServerAdminHmacSecret();
      if (!verifyAdminUnlockToken(req.headers["x-admin-passcode-token"], auth, hmacSecret)) {
        res.status(403).json({ success: false, code: "PASSCODE_REQUIRED", error: "Admin panel unlock session expired or invalid." });
        return;
      }
      const id = String(body.id || req.query.id || "").trim();
      if (!id) {
        res.status(400).json({ success: false, error: "Passcode id is required." });
        return;
      }
      if (ucfg.configured) {
        const ok = await deleteAdminPasscodeFromD1(id);
        if (!ok) {
          res.status(502).json({ success: false, error: "Failed to delete passcode from Private Users Cloudflare D1." });
          return;
        }
      }
      db.deleteAdminPasscode(id);
      const logEntry = db.addAuditLog({
        actorId: auth.uid,
        actorName: actor.name || auth.email,
        actorRole: "admin",
        action: "ADMIN_PASSCODE_DELETED",
        targetType: "setting",
        targetId: id,
        details: `Deleted admin passcode ${id}`
      });
      void (ucfg.configured ? syncAuditLogToD1(logEntry) : forwardAuditLogToAccountWorkerExpress(req, logEntry)).catch(() => {
      });
      res.json({ success: true, configured: true, deletedId: id });
      return;
    }
    if (action === "cleanup-public-d1-private-tables") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required." });
        return;
      }
      const result2 = await cleanupPrivateAdminTablesInPublicD1();
      res.status(result2.success || !result2.configured ? 200 : 502).json(result2);
      return;
    }
    if (action === "ambassador-sync-referral") {
      const userId = actor.id;
      let refRec = null;
      if (actor.referredBy) {
        refRec = db.ensureAmbassadorReferral(actor);
      }
      res.json({
        success: true,
        configured: cfg.configured,
        referred: Boolean(refRec || db.getAdminAmbassadorOverview().referrals.some((r) => r.referredUserId === userId))
      });
      return;
    }
    if (action === "ambassador-payout-quote") {
      const amountUgx = Math.floor(Number(body.amountUgx || 0));
      const network = toExpressJjumaNetwork(body.network);
      const userPhone = normalizeExpressUgPhone(actor.phone || "");
      const networksRes = await fetchExpressJjumaMobileNetworks();
      let quoteRes = null;
      if (amountUgx > 0 && userPhone.replace(/\D/g, "").length >= 9) {
        quoteRes = await fetchExpressJjumaPayoutQuote({
          amount: amountUgx,
          network,
          phone: userPhone,
          name: actor.name || auth.name || "Kumpi Ambassador"
        });
      }
      res.json({
        success: true,
        configured: Boolean(JJUMA_CONFIG.payoutSecretKey),
        supportedNetworks: networksRes.ok ? networksRes.networks : ["MTN", "AIRTEL"],
        networksCheckedLive: Boolean(networksRes.ok),
        quote: quoteRes?.ok ? quoteRes.data : null,
        quoteError: quoteRes && !quoteRes.ok ? quoteRes.error : void 0
      });
      return;
    }
    if (action === "ambassador-withdraw") {
      if (!checkServerRateLimit(`amb_with:${actor.id}`, 5, 5 * 60 * 1e3)) {
        res.status(429).json({ success: false, error: "Too many withdrawal attempts. Please wait a few minutes." });
        return;
      }
      if (actor.accountStatus === "suspended" || actor.accountStatus === "banned") {
        res.status(403).json({ success: false, error: "Suspended or banned accounts cannot request withdrawals." });
        return;
      }
      const userPhone = normalizeExpressUgPhone(actor.phone || "");
      const userPhoneDigits = userPhone.replace(/\D/g, "");
      if (!userPhone || userPhoneDigits.length < 9) {
        res.status(400).json({
          success: false,
          code: "REGISTERED_PHONE_REQUIRED",
          error: "Add a valid registered phone number to your Kumpi account before requesting a withdrawal."
        });
        return;
      }
      const requestedWithdrawalPhone = String(body.userPhone || body.phone || "").trim();
      if (requestedWithdrawalPhone) {
        const reqDigits = normalizeExpressUgPhone(requestedWithdrawalPhone).replace(/\D/g, "");
        if (!reqDigits || reqDigits.slice(-9) !== userPhoneDigits.slice(-9)) {
          res.status(400).json({
            success: false,
            code: "WITHDRAWAL_PHONE_MISMATCH",
            error: "Withdrawal phone number must match your registered profile phone number and cannot be edited on the withdrawal page."
          });
          return;
        }
      }
      const amountUgx = Math.floor(Number(body.amountUgx || 0));
      const network = body.network === "airtel_money" ? "airtel_money" : "mtn_momo";
      const fallbackMerchantRef = `amb_with_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const idempotencyKey = sanitizeExpressIdempotencyKey(body.idempotencyKey, fallbackMerchantRef);
      const settings = db.getSettings();
      const actorPinHash = actor.walletPinHash;
      if (actorPinHash) {
        const pin = String(body.walletPin || "").trim();
        if (!pin || !verifyWalletPinHash(pin, actorPinHash)) {
          res.status(403).json({ success: false, error: "Incorrect or missing Wallet PIN." });
          return;
        }
      }
      const breakdown = calculateWithdrawalBreakdown(
        amountUgx,
        settings.withdrawalTariffBands,
        settings.withdrawalMarkupPercent
      );
      if (!breakdown.valid) {
        res.status(400).json({ success: false, error: breakdown.reason || "Invalid withdrawal amount or tariff band." });
        return;
      }
      const feeUgx = breakdown.totalFeeUgx;
      const netAmountUgx = breakdown.netAmountUgx;
      const requireManualApproval = settings.ambassadorRequireManualApproval !== false;
      const payoutSecretKey = JJUMA_CONFIG.payoutSecretKey;
      let nextStatus = "pending";
      let payoutStatus = "";
      let jjumaReference = "";
      let jjumaFailureReason = "";
      let jjumaFeeUgx;
      let jjumaTestMode = false;
      let adminNote = "";
      let instantFailureStatusCode = 0;
      let instantFailureCode = "";
      if (!payoutSecretKey) {
        adminNote = requireManualApproval ? "Awaiting administrator approval. Configure JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY to enable JjumaPay Third-Party Payouts." : "Queued as pending payout. Configure JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY to enable JjumaPay Third-Party Payouts.";
      } else if (requireManualApproval) {
        adminNote = "Awaiting administrator approval before JjumaPay payout disbursement.";
      } else {
        const preCheck = db.getAmbassadorDashboard(actor.id);
        if (settings.ambassadorProgramEnabled === false) {
          res.status(403).json({ success: false, error: "The Ambassador Program is currently disabled by administrator." });
          return;
        }
        if (preCheck.ambassadorSuspended) {
          res.status(403).json({ success: false, error: "Your ambassador account has been suspended by an administrator." });
          return;
        }
        const minW = Math.max(500, Number(settings.ambassadorMinWithdrawalUgx ?? 1e4));
        if (breakdown.amountUgx >= minW && breakdown.netAmountUgx > 0 && breakdown.amountUgx <= preCheck.stats.availableBalanceUgx && !preCheck.withdrawals.some((w) => ["pending", "approved", "processing"].includes(w.status)) && !preCheck.withdrawals.some((w) => w.transactionRef === idempotencyKey)) {
          const payoutResult = await createExpressJjumaPayout({
            idempotencyKey,
            amount: netAmountUgx,
            merchantReference: fallbackMerchantRef,
            narration: "Kumpi Market Ambassador Commission Payout",
            metadata: {
              user_id: actor.id,
              gross_amount_ugx: amountUgx,
              platform_fee_ugx: feeUgx
            },
            network: toExpressJjumaNetwork(network),
            phone: userPhone,
            name: actor.name || auth.name || "Kumpi Ambassador"
          });
          if (payoutResult.outcomeUnknown) {
            nextStatus = "processing";
            payoutStatus = "outcome_unknown";
            jjumaReference = String(payoutResult.data?.id || payoutResult.data?.reference || "");
            adminNote = "JjumaPay payout outcome unconfirmed due to network/gateway timeout. Funds remain safely reserved \u2014 check status using the same reference before retrying.";
          } else if (!payoutResult.ok) {
            const d = payoutResult.data || {};
            nextStatus = "failed";
            payoutStatus = String(d.payout_status || "failed");
            jjumaReference = String(d.id || d.reference || d.merchant_reference || "");
            jjumaFailureReason = sanitizeServerText(
              payoutResult.error || d.failure_reason || d.message || "JjumaPay declined the payout request. Your wallet balance has been returned.",
              280
            );
            adminNote = jjumaFailureReason;
            instantFailureStatusCode = payoutResult.statusCode >= 400 && payoutResult.statusCode < 500 ? payoutResult.statusCode : 502;
            instantFailureCode = String(payoutResult.code || "");
          } else if (payoutResult.testMode) {
            nextStatus = "pending";
            payoutStatus = "validated_test_mode";
            jjumaTestMode = true;
            const qFee = Number(payoutResult.raw?.quote?.total_fee ?? payoutResult.data?.total_fee);
            if (Number.isFinite(qFee)) jjumaFeeUgx = qFee;
            adminNote = "Validated with JjumaPay test key (test_mode=true). No live Mobile Money transfer was executed.";
          } else {
            const d = payoutResult.data || {};
            const mapped = mapExpressJjumaPayoutStatus(d.status, d.provider_confirmed, d.payout_status);
            jjumaReference = String(d.id || d.reference || d.merchant_reference || "");
            payoutStatus = String(d.payout_status || "");
            if (typeof d.total_fee === "number") jjumaFeeUgx = d.total_fee;
            if (["failed", "rejected", "cancelled"].includes(mapped)) {
              nextStatus = mapped;
              jjumaFailureReason = sanitizeServerText(
                d.failure_reason || d.reason || d.message || d.error || "JjumaPay rejected this payout. Your wallet balance has been returned.",
                280
              );
              adminNote = jjumaFailureReason;
              instantFailureStatusCode = 400;
            } else {
              nextStatus = mapped;
              if (nextStatus !== "paid") {
                adminNote = sanitizeServerText(
                  d.message || payoutResult.raw?.message || `Submitted to JjumaPay (${d.status || "processing"}). Final confirmation follows by webhook.`,
                  280
                );
              }
            }
          }
        }
      }
      const result2 = db.requestAmbassadorWithdrawal({
        userId: actor.id,
        userName: actor.name || auth.name || "Ambassador",
        userPhone,
        network,
        amountUgx,
        idempotencyKey,
        walletPin: body.walletPin ? String(body.walletPin) : void 0,
        status: nextStatus,
        payoutStatus,
        jjumaReference,
        jjumaFailureReason,
        jjumaFeeUgx,
        jjumaTestMode,
        adminNote
      });
      if (!result2.ok) {
        res.status(result2.statusCode || 400).json({ success: false, error: result2.error });
        return;
      }
      if (instantFailureStatusCode > 0) {
        res.status(instantFailureStatusCode).json({
          success: false,
          error: jjumaFailureReason || "JjumaPay declined the payout request. Your wallet balance has been returned.",
          code: instantFailureCode || void 0,
          fundsRestored: true,
          withdrawal: result2.withdrawal,
          ...result2.dashboard || {}
        });
        return;
      }
      res.status(201).json({
        success: true,
        configured: cfg.configured,
        withdrawal: result2.withdrawal,
        ...result2.dashboard || {}
      });
      return;
    }
    if (action === "admin-ambassador-manage") {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: "Administrator permission required." });
        return;
      }
      const operation = String(body.operation || body.actionType || "").trim().toLowerCase();
      if (operation === "disburse_jjuma") {
        const withdrawalId = String(body.withdrawalId || "").trim();
        if (!withdrawalId) {
          res.status(400).json({ success: false, error: "withdrawalId is required." });
          return;
        }
        const w = db.getAmbassadorWithdrawalById(withdrawalId);
        if (!w) {
          res.status(404).json({ success: false, error: "Withdrawal request not found." });
          return;
        }
        if (!["pending", "approved"].includes(w.status)) {
          res.status(409).json({ success: false, error: `Cannot initiate JjumaPay payout for withdrawal in "${w.status}" status.` });
          return;
        }
        if (!JJUMA_CONFIG.payoutSecretKey) {
          res.status(503).json({ success: false, error: "JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY is not configured on the server." });
          return;
        }
        const idempotencyKey = sanitizeExpressIdempotencyKey(w.transactionRef, w.id);
        const netAmt = Math.max(0, Number(w.netAmountUgx ?? w.amountUgx - (w.feeUgx ?? 0)));
        const payoutResult = await createExpressJjumaPayout({
          idempotencyKey,
          amount: netAmt,
          merchantReference: w.id,
          narration: sanitizeServerText(body.adminNote || "Kumpi Market Ambassador Commission Payout", 140),
          metadata: { withdrawal_id: w.id, user_id: w.userId, approved_by: actor.id },
          network: toExpressJjumaNetwork(w.network),
          phone: normalizeExpressUgPhone(w.userPhone),
          name: w.userName || "Kumpi Ambassador"
        });
        if (payoutResult.outcomeUnknown) {
          const rec2 = db.reconcileAmbassadorWithdrawalFromJjuma({
            withdrawalId: w.id,
            nextStatus: "processing",
            payoutStatus: "outcome_unknown",
            jjumaReference: String(payoutResult.data?.id || payoutResult.data?.reference || w.jjumaReference || ""),
            adminNote: 'JjumaPay payout outcome unconfirmed after dispatch. Click "Check Jjuma Status" to verify before taking further action.',
            actorId: actor.id,
            actorName: actor.name || auth.email || "Admin"
          });
          res.json({ success: rec2.ok, withdrawal: rec2.withdrawal, outcomeUnknown: true, configured: cfg.configured });
          return;
        }
        if (!payoutResult.ok) {
          const d2 = payoutResult.data || {};
          const failReason = sanitizeServerText(
            payoutResult.error || d2.failure_reason || d2.message || "JjumaPay declined the payout disbursement.",
            280
          );
          const rec2 = db.reconcileAmbassadorWithdrawalFromJjuma({
            withdrawalId: w.id,
            nextStatus: "failed",
            payoutStatus: String(d2.payout_status || "failed"),
            jjumaReference: String(d2.id || d2.reference || w.jjumaReference || ""),
            jjumaFailureReason: failReason,
            adminNote: failReason,
            actorId: actor.id,
            actorName: actor.name || auth.email || "Admin"
          });
          res.status(payoutResult.statusCode >= 400 && payoutResult.statusCode < 500 ? payoutResult.statusCode : 502).json({
            success: false,
            error: failReason,
            code: payoutResult.code,
            fundsRestored: true,
            withdrawal: rec2.withdrawal
          });
          return;
        }
        if (payoutResult.testMode) {
          const qFee = Number(payoutResult.raw?.quote?.total_fee ?? payoutResult.data?.total_fee);
          const rec2 = db.reconcileAmbassadorWithdrawalFromJjuma({
            withdrawalId: w.id,
            nextStatus: "approved",
            payoutStatus: "validated_test_mode",
            jjumaFeeUgx: Number.isFinite(qFee) ? qFee : w.jjumaFeeUgx,
            adminNote: "Validated with JjumaPay test key (test_mode=true). No live Mobile Money transfer was executed.",
            actorId: actor.id,
            actorName: actor.name || auth.email || "Admin"
          });
          res.json({ success: rec2.ok, withdrawal: rec2.withdrawal, testMode: true, configured: cfg.configured });
          return;
        }
        const d = payoutResult.data || {};
        const nextSt = mapExpressJjumaPayoutStatus(d.status, d.provider_confirmed, d.payout_status);
        const failureReason = d.failure_reason || d.reason || (["failed", "rejected", "cancelled"].includes(nextSt) ? d.message || d.error || "Payout failed at JjumaPay" : void 0);
        const rec = db.reconcileAmbassadorWithdrawalFromJjuma({
          withdrawalId: w.id,
          nextStatus: nextSt,
          payoutStatus: String(d.payout_status || ""),
          jjumaReference: String(d.id || d.reference || w.jjumaReference || ""),
          jjumaFailureReason: failureReason ? sanitizeServerText(failureReason, 280) : void 0,
          jjumaFeeUgx: typeof d.total_fee === "number" ? d.total_fee : w.jjumaFeeUgx,
          adminNote: sanitizeServerText(failureReason || body.adminNote || d.message || payoutResult.raw?.message || w.adminNote || "", 280),
          actorId: actor.id,
          actorName: actor.name || auth.email || "Admin"
        });
        res.json({
          success: rec.ok,
          withdrawal: rec.withdrawal,
          fundsRestored: ["failed", "rejected", "cancelled"].includes(nextSt),
          configured: cfg.configured
        });
        return;
      }
      if (operation === "sync_withdrawal_status") {
        const withdrawalId = String(body.withdrawalId || "").trim();
        if (!withdrawalId) {
          res.status(400).json({ success: false, error: "withdrawalId is required." });
          return;
        }
        const w = db.getAmbassadorWithdrawalById(withdrawalId);
        if (!w) {
          res.status(404).json({ success: false, error: "Withdrawal request not found." });
          return;
        }
        if (!JJUMA_CONFIG.payoutSecretKey) {
          res.status(503).json({ success: false, error: "JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY is not configured." });
          return;
        }
        const candidates = Array.from(
          new Set([w.jjumaReference, w.id, w.transactionRef].map((v) => String(v || "").trim()).filter(Boolean))
        );
        let lookup = await lookupExpressJjumaPayout(candidates[0] || w.id, "payout");
        for (let i = 1; i < candidates.length && !lookup.ok; i++) {
          lookup = await lookupExpressJjumaPayout(candidates[i], "payout");
        }
        if (!lookup.ok) {
          res.status(502).json({ success: false, error: lookup.error || "Could not retrieve payout status from JjumaPay." });
          return;
        }
        const d = lookup.data || {};
        const nextSt = mapExpressJjumaPayoutStatus(d.status, d.provider_confirmed, d.payout_status);
        const failureReason = d.failure_reason || d.reason || (["failed", "rejected", "cancelled"].includes(nextSt) ? d.message || d.error || "Payout failed at JjumaPay" : void 0);
        const rec = db.reconcileAmbassadorWithdrawalFromJjuma({
          withdrawalId: w.id,
          nextStatus: nextSt,
          payoutStatus: String(d.payout_status || ""),
          jjumaReference: String(d.id || d.reference || w.jjumaReference || ""),
          jjumaFailureReason: failureReason ? sanitizeServerText(failureReason, 280) : void 0,
          jjumaFeeUgx: typeof d.total_fee === "number" ? d.total_fee : w.jjumaFeeUgx,
          adminNote: sanitizeServerText(failureReason || d.message || w.adminNote || "", 280),
          actorId: actor.id,
          actorName: actor.name || auth.email || "Admin"
        });
        res.json({
          success: rec.ok,
          withdrawal: rec.withdrawal,
          ignored: rec.ignored,
          fundsRestored: ["failed", "rejected", "cancelled"].includes(nextSt),
          configured: cfg.configured
        });
        return;
      }
      const result2 = db.adminManageAmbassador({
        operation,
        actorId: actor.id,
        actorName: actor.name || auth.email || "Admin",
        userId: body.userId ? String(body.userId) : void 0,
        commissionId: body.commissionId ? String(body.commissionId) : void 0,
        withdrawalId: body.withdrawalId ? String(body.withdrawalId) : void 0,
        reason: body.reason ? sanitizeServerText(body.reason, 300) : void 0,
        adminNote: body.adminNote ? sanitizeServerText(body.adminNote, 300) : void 0,
        jjumaReference: body.jjumaReference || body.transactionRef ? sanitizeServerText(body.jjumaReference || body.transactionRef, 120) : void 0
      });
      if (!result2.ok) {
        res.status(result2.statusCode || 400).json({ success: false, error: result2.error });
        return;
      }
      if (result2.userId && typeof result2.ambassadorSuspended === "boolean") {
        const u = db.getUser(String(result2.userId));
        if (u) await syncUserToD1(u).catch(() => false);
      }
      res.json({ ...result2, configured: cfg.configured });
      return;
    }
    if (!callerIsAdmin) {
      res.status(403).json({ success: false, error: "Admin permission required for snapshot sync." });
      return;
    }
    if (action === "sync") {
      await syncFirebaseAndBackend();
    }
    const snapshot = {
      settings: db.getSettings(),
      categories: db.getCategories(),
      listings: db.getAllListingsRaw(),
      users: db.getUsers().map(sanitizeUserForResponse),
      wantedRequests: db.getAllWantedRequestsRaw(),
      reports: db.getReports(),
      ...body.snapshot || {}
    };
    if (action === "export-sql") {
      const sql = exportSnapshotAsSqliteDump(snapshot);
      res.setHeader("Content-Type", "application/sql; charset=utf-8");
      res.status(200).send(sql);
      return;
    }
    const result = await syncSnapshotToD1(snapshot);
    res.status(result.success || !result.configured ? 200 : 502).json(result);
  });
  app.all("/api/*", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });
  app.get("/sw.js", (_req, res) => {
    res.setHeader("Content-Type", "text/javascript; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate, max-age=0");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    const publicSw = path3.resolve(process.cwd(), "public/sw.js");
    const distSw = path3.resolve(process.cwd(), "dist/sw.js");
    if (process.env.NODE_ENV !== "production" && fs3.existsSync(publicSw)) {
      res.sendFile(publicSw);
    } else if (fs3.existsSync(distSw)) {
      res.sendFile(distSw);
    } else if (fs3.existsSync(publicSw)) {
      res.sendFile(publicSw);
    } else {
      res.type("text/javascript").send('self.addEventListener("install", () => self.skipWaiting());\nself.addEventListener("activate", (e) => e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => self.registration.unregister())));\n');
    }
  });
  app.get(["/manifest.webmanifest", "/manifest.json"], (_req, res) => {
    res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate, max-age=0");
    res.sendFile(path3.resolve(process.cwd(), "public/manifest.webmanifest"));
  });
  app.get(["/kumpi-market.apk", "/KumpiMarketUganda.apk"], (_req, res) => {
    const publicPrimary = path3.resolve(process.cwd(), "public/KumpiMarketUganda.apk");
    const publicAlias = path3.resolve(process.cwd(), "public/kumpi-market.apk");
    const distPrimary = path3.resolve(process.cwd(), "dist/KumpiMarketUganda.apk");
    const apkPath = fs3.existsSync(publicPrimary) ? publicPrimary : fs3.existsSync(distPrimary) ? distPrimary : publicAlias;
    res.setHeader("Content-Type", "application/vnd.android.package-archive");
    res.setHeader("Content-Disposition", 'attachment; filename="KumpiMarketUganda.apk"');
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate, max-age=0");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.sendFile(apkPath);
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path3.resolve(process.cwd(), "dist");
    app.use(express.static(distPath, {
      maxAge: "1y",
      immutable: true,
      etag: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html") || filePath.endsWith("sw.js") || filePath.endsWith(".webmanifest") || filePath.endsWith("manifest.json") || filePath.endsWith("version.json") || filePath.endsWith(".apk")) {
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("Expires", "0");
        }
      }
    }));
    app.get("*", async (req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      const adId = typeof req.query.ad === "string" ? req.query.ad.trim() : "";
      let htmlPath = path3.join(distPath, "index.html");
      if (!fs3.existsSync(htmlPath)) {
        htmlPath = path3.resolve(process.cwd(), "index.html");
      }
      try {
        let html = fs3.readFileSync(htmlPath, "utf8");
        if (adId) {
          let listing = null;
          try {
            listing = await resolveListingFromStoreOrRemote(adId);
          } catch {
          }
          if (listing && String(listing.status || "").toLowerCase() === "active" && !isListingSellerRestricted(listing)) {
            const priceDisplay = listing.price ? Number(listing.price).toLocaleString() : "Negotiable";
            const title = `${listing.title} - UGX ${priceDisplay} | Kumpi Market Uganda`;
            const description = `Buy ${listing.title} for UGX ${priceDisplay} (${listing.priceType || "negotiable"}) in ${listing.district || "Uganda"}. Connect directly with verified sellers on Kumpi Market Uganda.`;
            const canonicalOrigin = "https://www.kumpimarketuganda.com";
            const fallbackImage = `${canonicalOrigin}/assets/aistudio/Gradient_Circular_Commerce_Emblem_8bbda444.png`;
            const resolveServerShareImageUrl = (rawVal) => {
              if (typeof rawVal !== "string") return "";
              const trimmed = rawVal.trim();
              if (!trimmed || trimmed === "null" || trimmed === "undefined") return "";
              if (/^(?:data|blob|javascript|vbscript):/i.test(trimmed)) return "";
              const uploadsIdx = trimmed.indexOf("/api/uploads?key=");
              if (uploadsIdx !== -1) {
                const suffix = trimmed.slice(uploadsIdx);
                const rawKey = decodeURIComponent(suffix.slice("/api/uploads?key=".length).split("&")[0] || "");
                if (!rawKey || rawKey.startsWith("kyc/") || rawKey.startsWith("avatars/")) return "";
                return `${canonicalOrigin}${suffix}`;
              }
              if (trimmed.startsWith("kyc/") || trimmed.startsWith("avatars/")) return "";
              if (trimmed.startsWith("listings/")) {
                return `${canonicalOrigin}/api/uploads?key=${encodeURIComponent(trimmed)}`;
              }
              if (trimmed.startsWith("api/uploads")) {
                return `${canonicalOrigin}/${trimmed}`;
              }
              if (trimmed.startsWith("/")) {
                return trimmed.startsWith("//") ? "" : `${canonicalOrigin}${trimmed}`;
              }
              if (!isSafeServerMediaUrl(trimmed)) return "";
              try {
                const parsed = new URL(trimmed);
                const host = parsed.hostname.toLowerCase();
                if (host === "kumpimarketuganda.com" || host === "www.kumpimarketuganda.com") {
                  return `${canonicalOrigin}${parsed.pathname}${parsed.search}`;
                }
                return parsed.protocol === "http:" ? `https://${parsed.host}${parsed.pathname}${parsed.search}` : parsed.toString();
              } catch {
                return "";
              }
            };
            const images = Array.isArray(listing.images) ? listing.images : [];
            let resolvedImg = "";
            for (const candidate of images) {
              resolvedImg = resolveServerShareImageUrl(candidate);
              if (resolvedImg) break;
            }
            const isListingPhoto = Boolean(resolvedImg);
            const image = resolvedImg || fallbackImage;
            const lowerImg = image.toLowerCase();
            const imageMime = lowerImg.includes(".png") ? "image/png" : lowerImg.includes(".webp") ? "image/webp" : lowerImg.includes(".gif") ? "image/gif" : "image/jpeg";
            const imageWidth = isListingPhoto ? "1080" : "1254";
            const imageHeight = isListingPhoto ? "810" : "1254";
            const url = `${canonicalOrigin}/?ad=${encodeURIComponent(adId)}`;
            const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            const titleText = String(listing.title || "Kumpi Market Uganda");
            html = html.replace(/<title>.*?<\/title>/i, `<title>${esc(title)}</title>`).replace(/<meta name="description" content=".*?"\s*\/?>/i, `<meta name="description" content="${esc(description)}" />`).replace(/<link rel="canonical" href=".*?"\s*\/?>/i, `<link rel="canonical" href="${esc(url)}" />`).replace(/<meta property="og:title" content=".*?"\s*\/?>/i, `<meta property="og:title" content="${esc(title)}" />`).replace(/<meta property="og:description" content=".*?"\s*\/?>/i, `<meta property="og:description" content="${esc(description)}" />`).replace(/<meta property="og:type" content=".*?"\s*\/?>/i, `<meta property="og:type" content="product" />`).replace(/<meta property="og:image" content=".*?"\s*\/?>/i, `<meta property="og:image" content="${esc(image)}" />`).replace(/<meta property="og:image:secure_url" content=".*?"\s*\/?>/i, `<meta property="og:image:secure_url" content="${esc(image)}" />`).replace(/<meta property="og:image:type" content=".*?"\s*\/?>/i, `<meta property="og:image:type" content="${esc(imageMime)}" />`).replace(/<meta property="og:image:width" content=".*?"\s*\/?>/i, `<meta property="og:image:width" content="${esc(imageWidth)}" />`).replace(/<meta property="og:image:height" content=".*?"\s*\/?>/i, `<meta property="og:image:height" content="${esc(imageHeight)}" />`).replace(/<meta property="og:image:alt" content=".*?"\s*\/?>/i, `<meta property="og:image:alt" content="${esc(titleText)}" />`).replace(/<meta property="og:url" content=".*?"\s*\/?>/i, `<meta property="og:url" content="${esc(url)}" />`).replace(/<meta name="twitter:url" content=".*?"\s*\/?>/i, `<meta name="twitter:url" content="${esc(url)}" />`).replace(/<meta name="twitter:title" content=".*?"\s*\/?>/i, `<meta name="twitter:title" content="${esc(title)}" />`).replace(/<meta name="twitter:description" content=".*?"\s*\/?>/i, `<meta name="twitter:description" content="${esc(description)}" />`).replace(/<meta name="twitter:image" content=".*?"\s*\/?>/i, `<meta name="twitter:image" content="${esc(image)}" />`).replace(/<meta name="twitter:image:alt" content=".*?"\s*\/?>/i, `<meta name="twitter:image:alt" content="${esc(titleText)}" />`);
          }
        }
        res.send(html);
      } catch {
        res.sendFile(htmlPath);
      }
    });
  }
  setInterval(() => {
    void flushBufferedMetricsToStoreAndD1().catch(() => {
    });
  }, 2 * 60 * 1e3);
  setInterval(async () => {
    try {
      await purgeExpiredListingsAll(false);
      await syncFirebaseAndBackend(false);
    } catch (e) {
      console.error("Scheduled purge error:", e);
    }
  }, CLOUDFLARE_CACHE_TTL_MS);
  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.too.large") {
      res.status(413).json({ success: false, error: "Request payload too large." });
      return;
    }
    if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
      res.status(400).json({ success: false, error: "Malformed JSON request body." });
      return;
    }
    res.status(500).json({ success: false, error: "Internal server error." });
  });
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FindIt Market Server running on port ${PORT}`);
    purgeExpiredListingsAll(false).then(() => syncFirebaseAndBackend(true)).catch((e) => console.warn("Startup purge/sync notice:", e));
  });
}
startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
