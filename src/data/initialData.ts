import { Category, PlatformSettings, Advertisement, WantedRequest } from '../types';
import { DEFAULT_LISTING_PACKAGES } from '../lib/packages';
import {
  DEFAULT_KUMPI_MARKUP_PERCENT,
  cloneDefaultWithdrawalTariff,
} from '../lib/withdrawalTariff';

export const INITIAL_SETTINGS: PlatformSettings = {
  siteName: 'Kumpi Market Uganda',
  tagline: 'Buy & Sell. Connect. Grow. Anyone can post • Buyers connect directly with sellers',
  defaultCurrency: 'UGX',
  standardListingFeeUgx: 5000,
  renewalFeeUgx: 2000,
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
  freeRenewalPromoId: 'promo_1',
  heroNotice: 'Notice: Platform requires small publication fee (UGX 5,000) to stop spam & fraud. Ads stay visible for 30 days. Buyers contact sellers directly with zero middleman fees.',
  freeBoostEnabled: false,
  jjumaDirectPayEnabled: false,
  jjumaHostedCheckoutUrl: '',
  intesaPayDirectEnabled: true,
  boostBannerDurationDays: 14,
  boostBannerRotationSeconds: 5,
  packages: DEFAULT_LISTING_PACKAGES,
  ambassadorCommissionPercent: 5,
  ambassadorMinWithdrawalUgx: 10000,
  ambassadorWithdrawalFeeUgx: 1200,
  withdrawalMarkupPercent: DEFAULT_KUMPI_MARKUP_PERCENT,
  withdrawalTariffBands: cloneDefaultWithdrawalTariff(),
  ambassadorQualifyingPackages: ['standard', 'featured', 'boosted', 'urgent', 'bronze', 'business_pro', 'business_golden', 'diamond', 'renew'],
  ambassadorRequireManualApproval: true,
  ambassadorProgramEnabled: true
};

export const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'cat_electronics',
    name: 'Electronics and computers',
    slug: 'electronics-computers',
    icon: 'Laptop',
    description: 'Laptops, desktops, audio gear, TVs, and computer parts',
    listingFeeUgx: 5000,
    subcategories: ['Laptops', 'Desktop PCs', 'Computer Accessories', 'Audio & Speakers', 'TV & Monitors', 'Printers & Scanners'],
    fields: [
      { name: 'brand', label: 'Brand', type: 'text', required: true },
      { name: 'model', label: 'Model', type: 'text' }
    ]
  },
  {
    id: 'cat_phones',
    name: 'Phones and accessories',
    slug: 'phones-accessories',
    icon: 'Smartphone',
    description: 'Smartphones, feature phones, tablets, smartwatches, and accessories',
    listingFeeUgx: 5000,
    subcategories: ['Smartphones', 'Feature Phones', 'Tablets & iPads', 'Smartwatches', 'Cases & Chargers'],
    fields: [
      { name: 'brand', label: 'Brand', type: 'text', required: true },
      { name: 'storage', label: 'Storage', type: 'text' }
    ]
  },
  {
    id: 'cat_vehicles',
    name: 'Vehicles and motorcycles',
    slug: 'vehicles-motorcycles',
    icon: 'Car',
    description: 'Cars, boda bodas, trucks, tractors, and genuine spare parts',
    listingFeeUgx: 5000,
    subcategories: ['Cars & SUVs', 'Motorcycles & Boda Bodas', 'Commercial Trucks & Vans', 'Tractors & Machinery', 'Auto Parts & Tyres'],
    fields: [
      { name: 'make', label: 'Make / Brand', type: 'text', required: true },
      { name: 'model', label: 'Model', type: 'text', required: true }
    ]
  },
  {
    id: 'cat_property_sale',
    name: 'Property for sale',
    slug: 'property-for-sale',
    icon: 'Building2',
    description: 'Residential houses, commercial estates, and apartment blocks',
    listingFeeUgx: 5000,
    subcategories: ['Residential Houses', 'Commercial Buildings', 'Apartments & Condos', 'Warehouses'],
    fields: [
      { name: 'propertyType', label: 'Property Type', type: 'text' }
    ]
  },
  {
    id: 'cat_rentals',
    name: 'Houses and rooms for rent',
    slug: 'houses-rooms-for-rent',
    icon: 'Home',
    description: 'Furnished & unfurnished apartments, self-contained rooms, and shops',
    listingFeeUgx: 5000,
    subcategories: ['Self-contained Apartments', 'Single Rooms', 'Furnished Airbnbs', 'Commercial Retail Shops'],
    fields: [
      { name: 'rentPeriod', label: 'Rent Frequency', type: 'text' }
    ]
  },
  {
    id: 'cat_land',
    name: 'Land and plots',
    slug: 'land-and-plots',
    icon: 'MapPin',
    description: 'Residential surveyed plots, commercial acreage, and agricultural farms',
    listingFeeUgx: 5000,
    subcategories: ['Surveyed 50x100 Plots', '100x100 Plots', 'Commercial Highway Land', 'Agricultural Farm Land (Acres)'],
    fields: [
      { name: 'plotSize', label: 'Size / Dimensions', type: 'text', required: true }
    ]
  },
  {
    id: 'cat_furniture',
    name: 'Furniture and home appliances',
    slug: 'furniture-home-appliances',
    icon: 'Armchair',
    description: 'Sofas, orthopaedic beds, refrigerators, cookers, and solar systems',
    listingFeeUgx: 5000,
    subcategories: ['Living Room Sets', 'Beds & Mattresses', 'Kitchen & Cookers', 'Fridges & Freezers'],
    fields: []
  },
  {
    id: 'cat_agriculture',
    name: 'Agriculture and farm produce',
    slug: 'agriculture-produce',
    icon: 'Wheat',
    description: 'Grain cereals, wholesale coffee, matooke, sunflower, and dairy',
    listingFeeUgx: 5000,
    subcategories: ['Maize & Cereals', 'Beans & Pulses', 'Coffee & Cocoa', 'Animal Feeds'],
    fields: []
  },
  {
    id: 'cat_livestock',
    name: 'Livestock and poultry',
    slug: 'livestock-poultry',
    icon: 'Egg',
    description: 'Dairy cattle, goats, Kuroiler chicken, pigs, and fish fingerlings',
    listingFeeUgx: 5000,
    subcategories: ['Dairy Cattle & Bulls', 'Boer & Local Goats', 'Layers & Broilers', 'Pigs & Piglets'],
    fields: []
  },
  {
    id: 'cat_construction',
    name: 'Building and construction materials',
    slug: 'building-construction',
    icon: 'Hammer',
    description: 'Cement, iron sheets, timber, steel bars, sand, and aggregates',
    listingFeeUgx: 5000,
    subcategories: ['Cement & Aggregates', 'Iron Sheets & Roofing', 'Steel & Rebars', 'Treated Timber'],
    fields: []
  },
  {
    id: 'cat_jobs',
    name: 'Jobs and commercial services',
    slug: 'jobs-services',
    icon: 'Briefcase',
    description: 'Employment openings, transport, logistics, and professional trades',
    listingFeeUgx: 5000,
    subcategories: ['Job Vacancies', 'Transport & Trucking', 'Carpentry & Electrical', 'Plumbing & Construction'],
    fields: []
  },
  {
    id: 'cat_fashion',
    name: 'Fashion and personal beauty',
    slug: 'fashion-beauty',
    icon: 'Tag',
    description: 'Shoes, clothing, kitenge fabrics, perfumes, and cosmetics',
    listingFeeUgx: 5000,
    subcategories: ['Men Shoes & Clothing', 'Women Fashion', 'Kitenge & Traditional', 'Bags & Accessories'],
    fields: []
  }
];

export const INITIAL_LISTINGS: Advertisement[] = [];

export const INITIAL_WANTED_REQUESTS: WantedRequest[] = [];

export const getCategoryDisplayName = (id?: string | null, fallbackName?: string | null): string => {
  if (fallbackName && typeof fallbackName === 'string' && fallbackName.trim().length > 0) {
    return fallbackName.trim();
  }
  if (!id) return 'General';
  const match = INITIAL_CATEGORIES.find(c => c.id === id || c.slug === id);
  if (match) return match.name;
  return id.replace(/^cat_/, '').replace(/[_-]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
};

export const normalizeCategories = (cats?: (Partial<Category> | null | undefined)[]): Category[] => {
  const catMap = new Map<string, Category>();
  INITIAL_CATEGORIES.forEach(c => {
    catMap.set(c.id, { ...c });
  });

  if (Array.isArray(cats)) {
    cats.forEach(c => {
      if (!c || !c.id) return;
      const existing = catMap.get(c.id);
      const name = (typeof c.name === 'string' && c.name.trim().length > 0)
        ? c.name.trim()
        : (existing?.name || getCategoryDisplayName(c.id));
      catMap.set(c.id, {
        ...(existing || {}),
        ...c,
        id: c.id,
        name,
        slug: (typeof c.slug === 'string' && c.slug.trim().length > 0) ? c.slug.trim() : (existing?.slug || c.id),
        icon: (typeof c.icon === 'string' && c.icon.trim().length > 0) ? c.icon.trim() : (existing?.icon || 'Tag'),
        description: typeof c.description === 'string' ? c.description : (existing?.description || ''),
        subcategories: Array.isArray(c.subcategories) && c.subcategories.length > 0 ? c.subcategories : (existing?.subcategories || []),
        fields: Array.isArray(c.fields) && c.fields.length > 0 ? c.fields : (existing?.fields || []),
        listingFeeUgx: typeof c.listingFeeUgx === 'number' ? c.listingFeeUgx : (existing?.listingFeeUgx ?? 5000),
      } as Category);
    });
  }

  return Array.from(catMap.values());
};
