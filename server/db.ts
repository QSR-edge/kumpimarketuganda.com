import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  User,
  Category,
  Advertisement,
  PaymentTransaction,
  WantedRequest,
  Conversation,
  ChatMessage,
  ListingReport,
  AuditLog,
  PlatformSettings,
  AdminStats,
  FreeRenewalClaim,
  AdvertisingPackage,
  VideoAdvertisement,
  PublicVideoAdvertisement,
  VideoAdPaymentRecord,
  VideoAdAnalyticsSummary,
  VideoAdPlacement
} from '../src/types';
import { DEFAULT_LISTING_PACKAGES, normalizePackagesMap } from '../src/lib/packages';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

export interface PrivacyRequest {
  id: string;
  userId?: string;
  name?: string;
  email?: string;
  type: 'account_deletion' | 'data_request' | 'complaint' | 'contact';
  subject: string;
  message: string;
  status: 'pending' | 'in_review' | 'completed' | 'dismissed';
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPasscodeRecord {
  id: string;
  label: string;
  passcodeHash: string;
  salt: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
  createdBy?: string;
}

export interface SafeAdminPasscodeInfo {
  id: string;
  label: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
  createdBy?: string;
}

export interface DatabaseSchema {
  settings: PlatformSettings;
  users: User[];
  categories: Category[];
  listings: Advertisement[];
  payments: PaymentTransaction[];
  wantedRequests: WantedRequest[];
  conversations: Conversation[];
  reports: ListingReport[];
  auditLogs: AuditLog[];
  searchLogs: { query: string; resultsCount: number; timestamp: string }[];
  freeRenewalClaims?: FreeRenewalClaim[];
  privacyRequests?: PrivacyRequest[];
  adminPasscodes?: AdminPasscodeRecord[];
  adminPanelHmacSecret?: string;
  advertisingPackages?: AdvertisingPackage[];
  videoAdvertisements?: VideoAdvertisement[];
  advertisementPayments?: VideoAdPaymentRecord[];
  advertisementMetricsDedup?: Record<string, number>;
}

export const INITIAL_ADVERTISING_PACKAGES: AdvertisingPackage[] = [
  {
    id: 'adpkg_starter',
    name: 'Starter',
    durationDays: 7,
    priceUgx: 10000,
    isActive: true,
    allowedPlacements: ['hero_video', 'homepage'],
    rotationPriority: 1,
    maxActiveAds: 0,
    description: '7-day YouTube video ad spot on the homepage hero player.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'adpkg_standard',
    name: 'Standard',
    durationDays: 14,
    priceUgx: 20000,
    isActive: true,
    allowedPlacements: ['hero_video', 'homepage', 'mobile'],
    rotationPriority: 2,
    maxActiveAds: 0,
    description: '14-day video campaign across desktop and mobile marketplaces.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'adpkg_premium',
    name: 'Premium',
    durationDays: 30,
    priceUgx: 40000,
    isActive: true,
    allowedPlacements: ['hero_video', 'homepage', 'feed', 'mobile'],
    rotationPriority: 3,
    maxActiveAds: 0,
    description: 'Full 30-day multi-placement campaign with higher rotation priority.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'adpkg_business_pro',
    name: 'Business Pro',
    durationDays: 30,
    priceUgx: 75000,
    isActive: true,
    allowedPlacements: ['hero_video', 'homepage', 'feed', 'mobile'],
    rotationPriority: 5,
    maxActiveAds: 0,
    description: '30-day top-priority rotation for flagship business campaigns.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const defaultSettings: PlatformSettings = {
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
  freePostingEnabled: false,
  freeRenewalEnabled: false,
  freeRenewalLimitPerUser: 1,
  freeRenewalPromoId: 'promo_1',
  heroNotice: 'Notice: Platform requires small publication fee to stop spam & fraud. Buyers contact sellers directly with zero middleman fees.',
  freeBoostEnabled: false,
  boostBannerDurationDays: 14,
  boostBannerRotationSeconds: 5,
  packages: DEFAULT_LISTING_PACKAGES
};

const defaultUsers: User[] = [
  {
    id: 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2',
    name: 'Savior Quest',
    email: 'saviorquest3@gmail.com',
    role: 'admin',
    phone: '+256 700 123 456',
    whatsapp: '256700123456',
    district: 'Kampala',
    businessName: 'FindIt Super Administrator',
    isVerified: true,
    joinedDate: '2025-01-01',
    avatarUrl: 'https://api.dicebear.com/7.x/initials/svg?seed=SQ&backgroundColor=059669'
  },
  {
    id: 'user_admin',
    name: 'Grace Kyomugisha',
    email: 'admin@findit.ug',
    role: 'seller',
    phone: '+256 782 100 000',
    whatsapp: '256782100000',
    district: 'Kampala',
    businessName: 'FindIt Market Support',
    isVerified: true,
    joinedDate: '2025-01-10',
    avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'user_seller_tech',
    name: 'Dennis Okello',
    email: 'okello@techzone.ug',
    role: 'seller',
    phone: '+256 772 450 120',
    whatsapp: '256772450120',
    district: 'Kampala',
    businessName: 'Kampala Gadget Masters',
    isVerified: true,
    joinedDate: '2025-03-15',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'user_seller_agri',
    name: 'Joseph Mwesigwa',
    email: 'mwesigwa@agripro.ug',
    role: 'seller',
    phone: '+256 701 889 340',
    whatsapp: '256701889340',
    district: 'Mbarara',
    businessName: 'Western Organic Farms Ltd',
    isVerified: true,
    joinedDate: '2025-04-02',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'user_buyer_sarah',
    name: 'Sarah Namubiru',
    email: 'sarah.namubiru@gmail.com',
    role: 'buyer',
    phone: '+256 755 990 114',
    whatsapp: '256755990114',
    district: 'Wakiso',
    isVerified: true,
    joinedDate: '2025-05-18',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
  }
];

const defaultCategories: Category[] = [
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
      { name: 'model', label: 'Model', type: 'text' },
      { name: 'ram', label: 'RAM / Memory', type: 'select', options: ['4GB', '8GB', '16GB', '32GB', '64GB+'] },
      { name: 'storage', label: 'Storage Capacity', type: 'select', options: ['128GB SSD', '256GB SSD', '512GB SSD', '1TB SSD', '1TB HDD', '2TB+'] },
      { name: 'warranty', label: 'Warranty Remaining', type: 'select', options: ['None', '1 Month', '3 Months', '6 Months', '1 Year+'] }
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
      { name: 'brand', label: 'Brand', type: 'select', options: ['Apple', 'Samsung', 'Tecno', 'Infinix', 'Xiaomi', 'Google Pixel', 'Oppo', 'Huawei', 'Other'], required: true },
      { name: 'storage', label: 'Storage', type: 'select', options: ['64GB', '128GB', '256GB', '512GB', '1TB'] },
      { name: 'simType', label: 'SIM Type', type: 'select', options: ['Single SIM', 'Dual SIM', 'eSIM + Physical SIM'] }
    ]
  },
  {
    id: 'cat_vehicles',
    name: 'Vehicles and motorcycles',
    slug: 'vehicles-motorcycles',
    icon: 'Car',
    description: 'Cars, boda bodas, trucks, tractors, and genuine spare parts',
    listingFeeUgx: 10000,
    subcategories: ['Cars & SUVs', 'Motorcycles & Boda Bodas', 'Commercial Trucks & Vans', 'Tractors & Machinery', 'Auto Parts & Tyres'],
    fields: [
      { name: 'make', label: 'Make / Brand', type: 'text', required: true },
      { name: 'model', label: 'Model', type: 'text', required: true },
      { name: 'year', label: 'Year of Manufacture', type: 'number', required: true },
      { name: 'mileage', label: 'Mileage (km)', type: 'number', unit: 'km' },
      { name: 'transmission', label: 'Transmission', type: 'select', options: ['Automatic', 'Manual'] },
      { name: 'fuelType', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric'] }
    ]
  },
  {
    id: 'cat_property_sale',
    name: 'Property for sale',
    slug: 'property-for-sale',
    icon: 'Building2',
    description: 'Residential houses, commercial estates, and apartment blocks',
    listingFeeUgx: 15000,
    subcategories: ['Residential Houses', 'Commercial Buildings', 'Apartments & Condos', 'Warehouses'],
    fields: [
      { name: 'propertyType', label: 'Property Type', type: 'select', options: ['Bungalow', 'Mansion', 'Commercial Mall', 'Apartment Unit', 'Store/Warehouse'] },
      { name: 'bedrooms', label: 'Bedrooms', type: 'number' },
      { name: 'bathrooms', label: 'Bathrooms', type: 'number' },
      { name: 'titleDeed', label: 'Land Title Status', type: 'select', options: ['Mailo Title Ready', 'Freehold Title Ready', 'Leasehold', 'Customary'] }
    ]
  },
  {
    id: 'cat_rentals',
    name: 'Houses and rooms for rent',
    slug: 'houses-rooms-for-rent',
    icon: 'Home',
    description: 'Furnished & unfurnished apartments, self-contained rooms, and shops',
    listingFeeUgx: 8000,
    subcategories: ['Self-contained Apartments', 'Single Rooms', 'Furnished Airbnbs', 'Commercial Retail Shops', 'Office Suites'],
    fields: [
      { name: 'rentPeriod', label: 'Rent Frequency', type: 'select', options: ['Per Month', 'Per Day', 'Per Year'] },
      { name: 'bedrooms', label: 'Bedrooms', type: 'number' },
      { name: 'waterElectricity', label: 'Utilities Included', type: 'select', options: ['Yaka & National Water Pre-installed', 'Inclusive in Rent', 'Separate Meter'] }
    ]
  },
  {
    id: 'cat_land',
    name: 'Land and plots',
    slug: 'land-and-plots',
    icon: 'MapPin',
    description: 'Residential surveyed plots, commercial acreage, and agricultural farms',
    listingFeeUgx: 10000,
    subcategories: ['Surveyed 50x100 Plots', '100x100 Plots', 'Commercial Highway Land', 'Agricultural Farm Land (Acres)'],
    fields: [
      { name: 'plotSize', label: 'Size / Dimensions', type: 'text', required: true },
      { name: 'tenureType', label: 'Tenure', type: 'select', options: ['Private Mailo Title', 'Freehold Title', 'Kabaka Land (Buganda Land Board)', 'Leasehold'] },
      { name: 'waterPowerDistance', label: 'Utility Proximity', type: 'select', options: ['On Site (Power & Piped Water)', 'Within 100 meters', 'Off-grid'] }
    ]
  },
  {
    id: 'cat_furniture',
    name: 'Furniture and home appliances',
    slug: 'furniture-home-appliances',
    icon: 'Armchair',
    description: 'Sofas, orthopaedic beds, refrigerators, cookers, and solar systems',
    listingFeeUgx: 5000,
    subcategories: ['Living Room Sets', 'Beds & Mattresses', 'Kitchen Appliances', 'Solar Power Systems', 'Refrigerators & Freezers'],
    fields: [
      { name: 'material', label: 'Material', type: 'text' },
      { name: 'powerSource', label: 'Power Source', type: 'select', options: ['Electric 240V', 'Solar DC', 'Gas', 'Dual Fuel', 'Not Applicable'] }
    ]
  },
  {
    id: 'cat_agriculture',
    name: 'Agriculture and farm produce',
    slug: 'agriculture-farm-produce',
    icon: 'Wheat',
    description: 'Fresh grains, organic coffee beans, matooke, honey, and farm inputs',
    listingFeeUgx: 4000,
    subcategories: ['Coffee & Cocoa', 'Maize & Cereals', 'Beans & Pulses', 'Bananas & Tubers', 'Animal Feeds & Fertilizers', 'Seedlings & Seeds'],
    fields: [
      { name: 'produceType', label: 'Crop / Produce Name', type: 'text', required: true },
      { name: 'quantityAvailable', label: 'Quantity Available', type: 'text', required: true },
      { name: 'minimumOrder', label: 'Minimum Order', type: 'text' },
      { name: 'pickupDistrict', label: 'Farm Location / Collection Point', type: 'text', required: true }
    ]
  },
  {
    id: 'cat_livestock',
    name: 'Livestock and poultry',
    slug: 'livestock-poultry',
    icon: 'Egg',
    description: 'Dairy cows, beef bulls, goats, pigs, Kuroiler chicks, and eggs',
    listingFeeUgx: 5000,
    subcategories: ['Dairy Cattle (Friesian / Jersey)', 'Goats (Boer / Local)', 'Piggery Breeds', 'Layers & Broiler Chickens', 'Fish Farming (Tilapia / Catfish)'],
    fields: [
      { name: 'breed', label: 'Breed', type: 'text', required: true },
      { name: 'ageMonths', label: 'Age / Stage', type: 'text' },
      { name: 'vaccinationStatus', label: 'Vaccination Status', type: 'select', options: ['Fully Vaccinated with Veterinary Card', 'Partially Vaccinated', 'Buyer to Vaccinate'] }
    ]
  },
  {
    id: 'cat_hardware',
    name: 'Building materials and hardware',
    slug: 'building-materials-hardware',
    icon: 'Hammer',
    description: 'Cement, iron sheets, steel bars, timber, tiles, and plumbing supplies',
    listingFeeUgx: 6000,
    subcategories: ['Cement & Aggregates', 'Iron Sheets & Roofing', 'Steel TMT Bars', 'Pipes & Sanitaryware', 'Timber & Board'],
    fields: [
      { name: 'brandOrOrigin', label: 'Brand / Manufacturer', type: 'text' },
      { name: 'deliveryAvailable', label: 'Site Delivery Available?', type: 'select', options: ['Yes, Free Delivery within District', 'Yes, Transport at Buyer Cost', 'Self-Pickup Only'] }
    ]
  },
  {
    id: 'cat_services',
    name: 'Professional services',
    slug: 'professional-services',
    icon: 'Briefcase',
    description: 'Accounting, legal, IT & software, graphic design, and surveying',
    listingFeeUgx: 5000,
    subcategories: ['IT & Web Development', 'Bookkeeping & Tax', 'Land Surveying', 'Architectural Design', 'Marketing & Media'],
    fields: [
      { name: 'experienceYears', label: 'Years of Experience', type: 'number' },
      { name: 'pricingModel', label: 'Pricing Model', type: 'select', options: ['Per Project', 'Hourly Rate', 'Consultation Basis'] }
    ]
  },
  {
    id: 'cat_repairs',
    name: 'Repairs and maintenance',
    slug: 'repairs-maintenance',
    icon: 'Wrench',
    description: 'Phone repair, electricians, plumbers, generator servicing, and auto mechanics',
    listingFeeUgx: 4000,
    subcategories: ['Electronics Repair', 'Vehicle Mechanics', 'Electrical Installation', 'Plumbing & Drainage', 'Carpentry'],
    fields: [
      { name: 'serviceArea', label: 'Service Coverage Area', type: 'text', required: true },
      { name: 'calloutAvailable', label: 'Mobile / Home Callout', type: 'select', options: ['Yes, We Travel to Client', 'Workshop Visit Only'] }
    ]
  }
];

const defaultListings: Advertisement[] = [];

const defaultPayments: PaymentTransaction[] = [];

const defaultWantedRequests: WantedRequest[] = [];

const defaultConversations: Conversation[] = [];

const defaultReports: ListingReport[] = [];

const defaultAuditLogs: AuditLog[] = [
  {
    id: 'log_001',
    actorId: 'user_admin',
    actorName: 'Grace Kyomugisha',
    actorRole: 'admin',
    action: 'PLATFORM_INITIALIZATION',
    targetType: 'setting',
    targetId: 'config',
    details: 'Initialized FindIt Market Uganda platform settings and fee structures.',
    timestamp: '2026-10-15T09:00:00.000Z'
  },
  {
    id: 'log_002',
    actorId: 'user_seller_tech',
    actorName: 'Dennis Okello',
    actorRole: 'seller',
    action: 'PAYMENT_CONFIRMED',
    targetType: 'payment',
    targetId: 'pay_txn_001',
    details: 'Paid UGX 15,000 via MTN MoMo for Featured listing: MacBook Pro 14"',
    timestamp: '2026-10-18T09:59:04.000Z'
  }
];

class Database {
  private data: DatabaseSchema;

  constructor() {
    this.data = this.loadData();
    this.purgeExpiredListings();
  }

  private loadData(): DatabaseSchema {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw: DatabaseSchema = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
        // Ensure new demo listings (e.g. Lira, Kampala) are synced into disk DB
        const existingIds = new Set((raw.listings || []).map((l: any) => l.id));
        let modified = false;
        // Zero mock listings: do not inject any demo items
        // STRICT ZERO-STORAGE WASTE: Purge any unpaid listings where status is awaiting_payment and not an authorized free ad
        const beforeCount = (raw.listings || []).length;
        raw.listings = (raw.listings || []).filter((l: any) => !(l.status === 'awaiting_payment' && (!l.feePaidUgx || l.feePaidUgx === 0) && !l.isFreeListing && l.paymentProvider !== 'free_posting'));
        if (raw.listings.length !== beforeCount) {
          modified = true;
        }
        if (!Array.isArray(raw.freeRenewalClaims)) {
          raw.freeRenewalClaims = [];
          modified = true;
        }
        if (!Array.isArray((raw as any).privacyRequests)) {
          (raw as any).privacyRequests = [];
          modified = true;
        }
        if (!Array.isArray((raw as any).adminPasscodes)) {
          (raw as any).adminPasscodes = [];
          modified = true;
        }
        if (!Array.isArray((raw as any).advertisingPackages)) {
          (raw as any).advertisingPackages = INITIAL_ADVERTISING_PACKAGES.map(p => ({ ...p }));
          modified = true;
        }
        if (!Array.isArray((raw as any).videoAdvertisements)) {
          (raw as any).videoAdvertisements = [];
          modified = true;
        }
        if ((raw as any).videoAdvertisements.length === 0) {
          (raw as any).videoAdvertisements = [
            {
              id: 'vad_default_1',
              advertiserId: 'user_admin_1',
              advertiserName: 'Kumpi Market Uganda',
              advertiserEmail: 'saviorquest3@gmail.com',
              youtubeUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
              youtubeVideoId: 'jNQXAC9IVRw',
              embedUrl: 'https://www.youtube.com/embed/jNQXAC9IVRw',
              websiteUrl: 'https://kumpimarket.ug',
              title: 'Kumpi Market Uganda - Buy & Sell Safely with JjumaPay',
              description: 'Official Kumpi Market Uganda promotional video ad.',
              provider: 'YouTube',
              contentType: 'video',
              previewImageUrl: 'https://img.youtube.com/vi/jNQXAC9IVRw/hqdefault.jpg',
              videoDurationSeconds: 20,
              packageId: 'pkg_standard',
              packageName: 'Standard (14 days)',
              durationDays: 14,
              placement: 'hero_video',
              priority: 10,
              paymentStatus: 'paid',
              approvalStatus: 'approved',
              displayStatus: 'active',
              amountUgx: 20000,
              paymentReference: 'JJUMA_AD_SEED_001',
              impressionsCount: 15,
              clicksCount: 3,
              startAt: new Date(Date.now() - 86400000).toISOString(),
              expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            }
          ];
          modified = true;
        }
        if (!Array.isArray((raw as any).advertisementPayments)) {
          (raw as any).advertisementPayments = [];
          modified = true;
        }
        if (!(raw as any).advertisementMetricsDedup || typeof (raw as any).advertisementMetricsDedup !== 'object') {
          (raw as any).advertisementMetricsDedup = {};
          modified = true;
        }
        if (Array.isArray(raw.users)) {
          raw.users = raw.users.map((u: any) => {
            if (!u || typeof u !== 'object') return u;
            const next = { ...u };
            if ('password' in next) {
              delete next.password;
              modified = true;
            }
            if (next.role === 'admin' && String(next.email || '').trim().toLowerCase() !== 'saviorquest3@gmail.com') {
              next.role = 'seller';
              modified = true;
            }
            return next;
          });
        }
        raw.settings = {
          ...defaultSettings,
          ...(raw.settings || {}),
          packages: normalizePackagesMap(raw.settings?.packages, raw.settings)
        };
        if (modified) {
          this.saveData(raw);
        }
        return raw;
      }
    } catch (e) {
      console.error('Error reading database file, using defaults', e);
    }

    const initialData: DatabaseSchema = {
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
      advertisingPackages: INITIAL_ADVERTISING_PACKAGES.map(p => ({ ...p })),
      videoAdvertisements: [
        {
          id: 'vad_default_1',
          advertiserId: 'user_admin_1',
          advertiserName: 'Kumpi Market Uganda',
          advertiserEmail: 'saviorquest3@gmail.com',
          youtubeUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
          youtubeVideoId: 'jNQXAC9IVRw',
          embedUrl: 'https://www.youtube.com/embed/jNQXAC9IVRw',
          websiteUrl: 'https://kumpimarket.ug',
          title: 'Kumpi Market Uganda - Buy & Sell Safely with JjumaPay',
          description: 'Official Kumpi Market Uganda promotional video ad.',
          provider: 'YouTube',
          contentType: 'video',
          previewImageUrl: 'https://img.youtube.com/vi/jNQXAC9IVRw/hqdefault.jpg',
          videoDurationSeconds: 20,
          packageId: 'pkg_standard',
          packageName: 'Standard (14 days)',
          durationDays: 14,
          placement: 'hero_video',
          priority: 10,
          paymentStatus: 'paid',
          approvalStatus: 'approved',
          displayStatus: 'active',
          amountUgx: 20000,
          paymentReference: 'JJUMA_AD_SEED_001',
          impressionsCount: 15,
          clicksCount: 3,
          startAt: new Date(Date.now() - 86400000).toISOString(),
          expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ],
      advertisementPayments: [],
      advertisementMetricsDedup: {}
    };
    this.saveData(initialData);
    return initialData;
  }

  private persistTimeout: NodeJS.Timeout | null = null;
  private dataVersion: number = Date.now();

  public getDataVersion(): number {
    return this.dataVersion;
  }

  private saveData(data: DatabaseSchema) {
    this.dataVersion += 1;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Failed to persist database file', e);
    }
  }

  public persist() {
    this.dataVersion += 1;
    if (this.persistTimeout) return;
    this.persistTimeout = setTimeout(() => {
      this.persistTimeout = null;
      try {
        if (!fs.existsSync(DATA_DIR)) {
          fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        fs.promises.writeFile(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8').catch((err) => {
          console.error('Async persist error:', err);
        });
      } catch (e) {
        console.error('Persist error:', e);
      }
    }, 150);
  }

  // --- Settings ---
  getSettings(): PlatformSettings {
    return {
      ...this.data.settings,
      packages: normalizePackagesMap(this.data.settings.packages, this.data.settings)
    };
  }

  updateSettings(patch: Partial<PlatformSettings>, actor: User): PlatformSettings {
    const existingPackages = normalizePackagesMap(this.data.settings.packages, this.data.settings);
    let mergedPackages = existingPackages;
    if (patch.packages) {
      mergedPackages = { ...existingPackages };
      for (const [key, pkgVal] of Object.entries(patch.packages)) {
        mergedPackages[key] = {
          ...(existingPackages[key] || {}),
          ...(pkgVal as any),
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
      action: 'UPDATE_SETTINGS',
      targetType: 'setting',
      targetId: 'settings',
      details: `Updated settings: ${Object.keys(patch).join(', ')}`
    });
    this.saveData(this.data);
    return this.getSettings();
  }

  // --- Users ---
  getUsers(): User[] {
    return this.data.users;
  }

  getUser(id: string): User | undefined {
    return this.data.users.find(u => u.id === id);
  }

  getUserByEmail(email: string): User | undefined {
    return this.data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  getUserByPhone(phone: string): User | undefined {
    const clean = phone.replace(/[^0-9]/g, '');
    return this.data.users.find(u => {
      const uClean = (u.phone || '').replace(/[^0-9]/g, '');
      return uClean && clean && (uClean.endsWith(clean.slice(-9)) || clean.endsWith(uClean.slice(-9)));
    });
  }

  createUser(user: Omit<User, 'id' | 'joinedDate'>): User {
    const newUser: User = {
      ...user,
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      joinedDate: new Date().toISOString()
    };
    this.data.users.push(newUser);
    this.persist();
    return newUser;
  }

  updateUser(id: string, patch: Partial<User>): User | undefined {
    const index = this.data.users.findIndex(u => u.id === id);
    if (index === -1) return undefined;
    this.data.users[index] = { ...this.data.users[index], ...patch };
    this.persist();
    return this.data.users[index];
  }

  upsertUserRecord(user: User): User {
    const cleanEmail = (user.email || '').trim().toLowerCase();
    const index = this.data.users.findIndex(
      u => u.id === user.id || (cleanEmail && (u.email || '').trim().toLowerCase() === cleanEmail)
    );
    if (index === -1) {
      this.data.users.unshift(user);
      this.persist();
      return user;
    }
    const merged: User = { ...this.data.users[index], ...user };
    this.data.users[index] = merged;
    this.persist();
    return merged;
  }

  updateSellerListingsVerified(sellerId: string, verified: boolean): number {
    let changed = 0;
    for (const ad of this.data.listings) {
      if (ad.sellerId === sellerId && Boolean(ad.sellerVerified) !== verified) {
        ad.sellerVerified = verified;
        changed++;
      }
    }
    if (changed > 0) this.persist();
    return changed;
  }

  // --- Categories ---
  getCategories(): Category[] {
    return this.data.categories;
  }

  getCategory(idOrSlug: string): Category | undefined {
    return this.data.categories.find(c => c.id === idOrSlug || c.slug === idOrSlug);
  }

  createCategory(category: Omit<Category, 'id'>, actor: User): Category {
    const newCat: Category = {
      ...category,
      id: `cat_${Date.now()}`
    };
    this.data.categories.push(newCat);
    this.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'CREATE_CATEGORY',
      targetType: 'category',
      targetId: newCat.id,
      details: `Created category: ${newCat.name}`
    });
    this.persist();
    return newCat;
  }

  updateCategory(id: string, patch: Partial<Category>, actor: User): Category | undefined {
    const index = this.data.categories.findIndex(c => c.id === id);
    if (index === -1) return undefined;
    this.data.categories[index] = { ...this.data.categories[index], ...patch };
    this.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'UPDATE_CATEGORY',
      targetType: 'category',
      targetId: id,
      details: `Updated category ${this.data.categories[index].name}`
    });
    this.persist();
    return this.data.categories[index];
  }

  // --- Listings ---
  getListings(filters?: {
    search?: string;
    category?: string;
    district?: string;
    nearDistrict?: string;
    minPrice?: number;
    maxPrice?: number;
    condition?: string;
    sellerId?: string;
    phone?: string;
    status?: string;
    verifiedOnly?: boolean;
    sort?: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'views';
  }): Advertisement[] {
    this.purgeExpiredListings();
    let results = [...this.data.listings];
    const now = new Date();
    const isDashboardOwnerQuery = Boolean(filters?.sellerId || filters?.phone);

    if (!isDashboardOwnerQuery) {
      // Default public query returns only active listings that have NOT expired (stay visible for 30 days)
      results = results.filter(a => {
        if (a.status !== 'active') return false;
        if (a.expiresAt && new Date(a.expiresAt).getTime() < now.getTime()) {
          a.status = 'expired'; // After 30 days it becomes invisible!
          return false;
        }
        return true;
      });
    } else {
      // For anyone viewing and managing their own listings in My Dashboard:
      results.forEach(a => {
        if (a.status === 'active' && a.expiresAt && new Date(a.expiresAt).getTime() < now.getTime()) {
          a.status = 'expired';
        }
      });
      if (filters?.status) {
        results = results.filter(a => a.status === filters.status);
      }
    }

    if (isDashboardOwnerQuery) {
      const targetSellerId = filters?.sellerId;
      const cleanPhone = filters?.phone ? filters.phone.replace(/[^0-9]/g, '') : '';

      results = results.filter(a => {
        const matchesSeller = Boolean(targetSellerId && a.sellerId === targetSellerId);
        let matchesPhone = false;
        if (cleanPhone) {
          const aPhoneClean = (a.sellerPhone || '').replace(/[^0-9]/g, '');
          const aWhatsappClean = (a.sellerWhatsapp || '').replace(/[^0-9]/g, '');
          matchesPhone = Boolean(
            (aPhoneClean && (aPhoneClean.endsWith(cleanPhone.slice(-9)) || cleanPhone.endsWith(aPhoneClean.slice(-9)))) ||
            (aWhatsappClean && (aWhatsappClean.endsWith(cleanPhone.slice(-9)) || cleanPhone.endsWith(aWhatsappClean.slice(-9))))
          );
        }

        if (targetSellerId && cleanPhone) {
          return matchesSeller || matchesPhone;
        }
        return matchesSeller || matchesPhone;
      });
    }

    if (filters?.category && filters.category.toLowerCase() !== 'all') {
      const catFilter = filters.category.toLowerCase().trim();
      results = results.filter(
        a => a.categoryId === filters.category || a.categoryName.toLowerCase().includes(catFilter)
      );
    }

    if (filters?.district && filters.district.toLowerCase().trim() !== 'all' && !filters.district.toLowerCase().includes('all')) {
      const distFilter = filters.district.toLowerCase().trim();
      results = results.filter(a => {
        const adDist = (a.district || '').toLowerCase();
        const adTown = (a.town || '').toLowerCase();
        return adDist === distFilter || adDist.includes(distFilter) || distFilter.includes(adDist) || adTown.includes(distFilter);
      });
    }

    if (filters?.condition && filters.condition !== 'all') {
      results = results.filter(a => a.condition === filters.condition);
    }

    if (filters?.verifiedOnly) {
      results = results.filter(a => a.sellerVerified);
    }

    if (filters?.minPrice !== undefined && !isNaN(filters.minPrice)) {
      results = results.filter(a => a.price >= filters.minPrice!);
    }

    if (filters?.maxPrice !== undefined && !isNaN(filters.maxPrice)) {
      results = results.filter(a => a.price <= filters.maxPrice!);
    }

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      const tokens = q.split(/\s+/).filter(Boolean);
      results = results.filter(a => {
        const text = `${a.title || ''} ${a.description || ''} ${a.categoryName || ''} ${a.subcategory || ''} ${a.district || ''} ${a.town || ''} ${Object.values(a.attributes || {}).join(' ')}`.toLowerCase();
        return tokens.every(token => text.includes(token));
      });

      // Record search query for analytics
      this.data.searchLogs.push({
        query: q,
        resultsCount: results.length,
        timestamp: new Date().toISOString()
      });
      if (this.data.searchLogs.length > 500) {
        this.data.searchLogs = this.data.searchLogs.slice(-500);
      }
    }

    // Sort order
    const sort = filters?.sort || 'relevance';
    if (sort === 'newest') {
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sort === 'price_asc') {
      results.sort((a, b) => a.price - b.price);
    } else if (sort === 'price_desc') {
      results.sort((a, b) => b.price - a.price);
    } else if (sort === 'views') {
      results.sort((a, b) => b.viewsCount - a.viewsCount);
    } else {
      // Relevance & Proximity Ranking Rules:
      // 1. Featured ads stay first (top tier)
      // 1. Featured ads stay first at the very top (local featured lead)
      // 2. Nearest products to user's selected location appear right below featured products
      // 3. Urgent and boosted categories removed
      const userDist = filters?.nearDistrict;
      const isDistrictMatch = (d1?: string, d2?: string): boolean => {
        if (!d1 || !d2) return false;
        const n1 = d1.toLowerCase().replace(/\b(city|capital|district)\b/g, '').trim();
        const n2 = d2.toLowerCase().replace(/\b(city|capital|district)\b/g, '').trim();
        if (!n1 || !n2) return false;
        return n1 === n2 || n1.includes(n2) || n2.includes(n1);
      };

      const computeTierScore = (ad: Advertisement) => {
        const isLocal = userDist ? isDistrictMatch(ad.district, userDist) : false;
        const isFeatured = ad.packageId === 'featured';

        // Tier 1: Featured ads (10000+) - stays first
        if (isFeatured) {
          return 10000 + (isLocal ? 2000 : 0);
        }
        // Tier 2: Nearest standard products in user's selected location (2000+)
        // Appears right below featured products
        if (isLocal) {
          return 2000;
        }
        // Tier 3: Other standard listings (100)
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

  getListing(id: string): Advertisement | undefined {
    return this.data.listings.find(a => a.id === id);
  }

  incrementListingViews(id: string) {
    const ad = this.getListing(id);
    if (ad) {
      ad.viewsCount = (ad.viewsCount || 0) + 1;
      this.persist();
    }
  }

  recordContactInteraction(id: string, type: 'phone' | 'whatsapp' | 'favorite' | 'share') {
    const ad = this.getListing(id);
    if (!ad) return;
    if (type === 'phone') ad.phoneClicksCount = (ad.phoneClicksCount || 0) + 1;
    if (type === 'whatsapp') ad.whatsappClicksCount = (ad.whatsappClicksCount || 0) + 1;
    if (type === 'favorite') ad.favoritesCount = (ad.favoritesCount || 0) + 1;
    if (type === 'share') ad.sharesCount = (ad.sharesCount || 0) + 1;
    this.persist();
  }

  recordBannerInteraction(id: string, type: 'view' | 'click') {
    const ad = this.getListing(id);
    if (!ad) return;
    if (type === 'view') ad.bannerViewCount = (ad.bannerViewCount || 0) + 1;
    if (type === 'click') ad.bannerClickCount = (ad.bannerClickCount || 0) + 1;
    this.persist();
  }

  applyBufferedListingMetrics(batch: Record<string, Record<string, number>>): Advertisement[] {
    const updatedAds: Advertisement[] = [];
    const allowedFields = new Set([
      'viewsCount',
      'impressionsCount',
      'phoneClicksCount',
      'whatsappClicksCount',
      'inquiriesCount',
      'favoritesCount',
      'sharesCount',
      'bannerViewCount',
      'bannerClickCount',
    ]);
    let changed = false;
    for (const [id, deltas] of Object.entries(batch)) {
      const ad = this.getListing(id);
      if (!ad || !deltas) continue;
      let adChanged = false;
      for (const [field, delta] of Object.entries(deltas)) {
        const num = Number(delta || 0);
        if (!allowedFields.has(field) || !Number.isFinite(num) || num <= 0) continue;
        (ad as any)[field] = Math.max(0, Number((ad as any)[field] || 0)) + Math.round(num);
        adChanged = true;
      }
      if (adChanged) {
        changed = true;
        updatedAds.push(ad);
      }
    }
    if (changed) {
      try {
        if (!fs.existsSync(DATA_DIR)) {
          fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        fs.promises.writeFile(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8').catch(() => {});
      } catch {}
    }
    return updatedAds;
  }

  createListing(draft: Omit<Advertisement, 'id' | 'viewsCount' | 'impressionsCount' | 'phoneClicksCount' | 'whatsappClicksCount' | 'inquiriesCount' | 'favoritesCount' | 'sharesCount' | 'createdAt' | 'expiresAt'>): Advertisement {
    const now = new Date();
    const durationDays = this.data.settings.standardDurationDays || 30;
    const expires = new Date(now.getTime() + durationDays * 86400000);

    const newAd: Advertisement = {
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

  private normalizePhoneTail(phone?: string): string {
    if (!phone) return '';
    const digits = phone.replace(/[^0-9]/g, '');
    if (digits.length < 9) return digits;
    return digits.slice(-9);
  }

  private ownerMatchesIdentity(
    recordUserId?: string,
    recordPhone?: string,
    targetUserId?: string,
    targetPhone?: string
  ): boolean {
    if (targetUserId && recordUserId && targetUserId !== 'usr_guest' && recordUserId === targetUserId) {
      return true;
    }
    const rTail = this.normalizePhoneTail(recordPhone);
    const tTail = this.normalizePhoneTail(targetPhone);
    return Boolean(rTail && tTail && rTail.length >= 9 && rTail === tTail);
  }

  getFreeRenewalEligibility(params: { sellerId?: string; phone?: string }) {
    const enabled = Boolean(this.data.settings.freeRenewalEnabled);
    const promoId = this.data.settings.freeRenewalPromoId || 'promo_1';
    const limit = Math.max(0, Number(this.data.settings.freeRenewalLimitPerUser ?? 1));
    const claims = Array.isArray(this.data.freeRenewalClaims) ? this.data.freeRenewalClaims : [];
    const totalCampaignClaims = claims.filter(c => c.promoId === promoId).length;

    const claimedSet = new Set<string>();
    const hasIdentity = Boolean((params.sellerId && params.sellerId !== 'usr_guest') || params.phone);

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

  claimFreeRenewal(listingId: string, actor: User, phoneHint?: string): {
    listing: Advertisement;
    eligibility: ReturnType<Database['getFreeRenewalEligibility']>;
  } {
    const settings = this.data.settings;
    if (!settings.freeRenewalEnabled) {
      throw new Error('Free renewal promotion is currently disabled by administrator.');
    }

    const listing = this.getListing(listingId);
    if (!listing) {
      throw new Error('Advertisement not found');
    }

    const isOwner =
      actor.role === 'admin' ||
      this.ownerMatchesIdentity(listing.sellerId, listing.sellerPhone, actor.id, phoneHint || actor.phone);

    if (!isOwner) {
      throw new Error('You do not have permission to renew this advertisement.');
    }

    if (listing.status === 'awaiting_payment') {
      throw new Error('Unpaid draft advertisements cannot be renewed. Please publish first.');
    }

    const nowMs = Date.now();
    const expMs = listing.expiresAt ? new Date(listing.expiresAt).getTime() : 0;
    const isExpired = listing.status === 'expired' || (expMs > 0 && expMs <= nowMs);

    if (!isExpired) {
      throw new Error('This advertisement is still active and has not expired yet. Renewal becomes available once it expires.');
    }

    const promoId = settings.freeRenewalPromoId || 'promo_1';
    const checkUserId = listing.sellerId || (actor.id !== 'usr_guest' ? actor.id : undefined);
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
    const newExpiresAt = new Date(baseMs + renewalDays * 86400000).toISOString();
    const claimedAt = new Date().toISOString();

    const updated = this.updateListing(listing.id, {
      status: 'active',
      expiresAt: newExpiresAt,
      freeRenewalPromoId: promoId,
      freeRenewalClaimedAt: claimedAt,
      rejectionReason: undefined
    })!;

    if (!Array.isArray(this.data.freeRenewalClaims)) {
      this.data.freeRenewalClaims = [];
    }
    this.data.freeRenewalClaims.unshift({
      id: `frc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      promoId,
      userId: checkUserId || actor.id,
      sellerPhone: checkPhone || '',
      listingId: listing.id,
      listingTitle: listing.title,
      claimedAt
    });

    this.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'CLAIM_FREE_RENEWAL',
      targetType: 'listing',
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

  updateListing(id: string, patch: Partial<Advertisement>): Advertisement | undefined {
    const idx = this.data.listings.findIndex(a => a.id === id);
    if (idx === -1) return undefined;
    this.data.listings[idx] = { ...this.data.listings[idx], ...patch };
    this.persist();
    return this.data.listings[idx];
  }

  deleteListing(id: string, actor: User): boolean {
    const idx = this.data.listings.findIndex(a => a.id === id);
    if (idx === -1) return false;
    const ad = this.data.listings[idx];
    this.data.listings.splice(idx, 1);
    this.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'DELETE_LISTING',
      targetType: 'listing',
      targetId: id,
      details: `Deleted listing ${ad.title}`
    });
    this.persist();
    return true;
  }

  private pendingFirestorePurgeIds: Set<string> = new Set();

  consumePendingFirestorePurgeIds(): string[] {
    const ids = Array.from(this.pendingFirestorePurgeIds);
    this.pendingFirestorePurgeIds.clear();
    return ids;
  }

  /**
   * Automatically and permanently purges listings from the database if they have been
   * expired for 3 or more days (3-day post-expiration auto-deletion rule).
   */
  purgeExpiredListingsAndReturnIds(): string[] {
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const purged: Advertisement[] = [];

    this.data.listings = this.data.listings.filter(ad => {
      const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
      // Permanent auto-deletion triggers after the 3-day grace period has passed,
      // or if any unverified unpaid fake listing with awaiting_payment is detected.
      const isPastGrace = !isNaN(expMs) && now >= expMs + threeDaysMs;
      const isLegitFree = Boolean(ad.isFreeListing) || ad.paymentProvider === 'free_posting';
      const isUnpaidFake = ad.status === 'awaiting_payment' || ((!ad.feePaidUgx || Number(ad.feePaidUgx) <= 0) && !isLegitFree);
      if (isPastGrace || isUnpaidFake) {
        purged.push(ad);
        return false;
      }
      return true;
    });

    if (purged.length > 0) {
      purged.forEach(ad => {
        this.pendingFirestorePurgeIds.add(ad.id);
        this.addAuditLog({
          actorId: 'system_auto_purge',
          actorName: 'System Auto Purge',
          actorRole: 'admin',
          action: 'DELETE_EXPIRED_LISTING',
          targetType: 'listing',
          targetId: ad.id,
          details: `Auto-deleted listing "${ad.title}" (ID: ${ad.id}) permanently from database: 3 days elapsed since expiration (${ad.expiresAt})`
        });
      });
      this.persist();
      console.log(`[Auto-Purge] Deleted ${purged.length} expired listing(s) past 3 days grace period from database.`);
    }

    return purged.map(ad => ad.id);
  }

  purgeExpiredListings(): number {
    return this.purgeExpiredListingsAndReturnIds().length;
  }

  // --- Payments ---
  getPayments(filters?: { sellerId?: string; status?: string }): PaymentTransaction[] {
    let list = [...this.data.payments];
    if (filters?.sellerId) list = list.filter(p => p.sellerId === filters.sellerId);
    if (filters?.status) list = list.filter(p => p.status === filters.status);
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  createPayment(payment: Omit<PaymentTransaction, 'id' | 'createdAt' | 'receiptNumber'>): PaymentTransaction {
    // Idempotency check: if transaction with idempotencyKey already successful, return it
    const existing = this.data.payments.find(p => p.idempotencyKey === payment.idempotencyKey && p.status === 'successful');
    if (existing) {
      return existing;
    }

    const receiptNum = `RCP-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const newTxn: PaymentTransaction = {
      ...payment,
      id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
      receiptNumber: receiptNum
    };

    this.data.payments.unshift(newTxn);
    this.persist();
    return newTxn;
  }

  updatePayment(id: string, patch: Partial<PaymentTransaction>): PaymentTransaction | undefined {
    const idx = this.data.payments.findIndex(p => p.id === id);
    if (idx === -1) return undefined;
    this.data.payments[idx] = { ...this.data.payments[idx], ...patch };
    this.persist();
    return this.data.payments[idx];
  }

  confirmPayment(paymentId: string, actor?: User): PaymentTransaction | undefined {
    const txn = this.data.payments.find(p => p.id === paymentId);
    if (!txn) return undefined;
    if (txn.status === 'successful') return txn; // already activated idempotent

    txn.status = 'successful';
    txn.completedAt = new Date().toISOString();

    // Activate the corresponding advertisement!
    const ad = this.getListing(txn.listingId);
    if (ad) {
      ad.status = 'active';
      ad.feePaidUgx = (ad.feePaidUgx || 0) + txn.amountUgx;
      if (txn.packageId !== 'renew') {
        ad.packageId = txn.packageId;
        ad.isPromoted = true;
      }

      // Re-calculate expiration: 30 days of visibility from payment confirmation date
      const pkg = this.data.settings.packages[txn.packageId] || this.data.settings.packages.standard;
      const exp = new Date(Date.now() + (pkg.durationDays || 30) * 86400000);
      ad.expiresAt = exp.toISOString();
    }

    this.addAuditLog({
      actorId: actor?.id || txn.sellerId,
      actorName: actor?.name || txn.sellerName,
      actorRole: actor?.role || 'seller',
      action: 'PAYMENT_CONFIRMED',
      targetType: 'payment',
      targetId: txn.id,
      details: `Confirmed payment of UGX ${txn.amountUgx.toLocaleString()} for listing ${txn.listingTitle} via ${txn.provider}`
    });

    this.persist();
    return txn;
  }

  // --- Wanted Requests ---
  getWantedRequests(filters?: { categoryId?: string; district?: string; search?: string }): WantedRequest[] {
    let list = this.data.wantedRequests.filter(w => w.status === 'active');
    if (filters?.categoryId) {
      list = list.filter(w => w.categoryId === filters.categoryId);
    }
    if (filters?.district && filters.district !== 'all') {
      const targetDist = filters.district.toLowerCase().trim();
      list = list.filter(w => {
        const reqDist = w.district.toLowerCase();
        return reqDist === targetDist || reqDist.includes(targetDist) || targetDist.includes(reqDist);
      });
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(w => w.title.toLowerCase().includes(q) || w.description.toLowerCase().includes(q));
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  createWantedRequest(req: Omit<WantedRequest, 'id' | 'createdAt' | 'responsesCount'>): WantedRequest {
    const newReq: WantedRequest = {
      ...req,
      id: `wnt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
      responsesCount: 0
    };
    this.data.wantedRequests.unshift(newReq);
    this.persist();
    return newReq;
  }

  // --- Conversations & Messaging ---
  getConversations(userId: string): Conversation[] {
    return this.data.conversations
      .filter(c => c.buyerId === userId || c.sellerId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  getConversation(id: string): Conversation | undefined {
    return this.data.conversations.find(c => c.id === id);
  }

  addMessage(conversationId: string, sender: User, text: string): Conversation | undefined {
    let conv = this.data.conversations.find(c => c.id === conversationId);
    if (!conv) return undefined;

    const newMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      senderId: sender.id,
      senderName: sender.name,
      text,
      timestamp: new Date().toISOString()
    };

    conv.messages.push(newMsg);
    conv.updatedAt = newMsg.timestamp;

    // Increment inquiries count on the listing
    const ad = this.getListing(conv.listingId);
    if (ad) {
      ad.inquiriesCount = (ad.inquiriesCount || 0) + 1;
    }

    this.persist();
    return conv;
  }

  createConversation(listingId: string, buyer: User, initialMessageText: string): Conversation {
    const ad = this.getListing(listingId);
    if (!ad) throw new Error('Listing not found');

    const existing = this.data.conversations.find(c => c.listingId === listingId && c.buyerId === buyer.id);
    if (existing) {
      this.addMessage(existing.id, buyer, initialMessageText);
      return existing;
    }

    const now = new Date().toISOString();
    const newConv: Conversation = {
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
  getReports(): ListingReport[] {
    return this.data.reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  createReport(report: Omit<ListingReport, 'id' | 'createdAt' | 'status'>): ListingReport {
    const newRep: ListingReport = {
      ...report,
      id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    this.data.reports.unshift(newRep);
    this.persist();
    return newRep;
  }

  updateReport(id: string, patch: Partial<ListingReport>, actor: User): ListingReport | undefined {
    const idx = this.data.reports.findIndex(r => r.id === id);
    if (idx === -1) return undefined;
    this.data.reports[idx] = { ...this.data.reports[idx], ...patch };
    this.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'MODERATION_ACTION',
      targetType: 'moderation',
      targetId: id,
      details: `Updated report status to ${patch.status}`
    });
    this.persist();
    return this.data.reports[idx];
  }

  // --- Audit Logs ---
  getAuditLogs(): AuditLog[] {
    return this.data.auditLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  addAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'>): AuditLog {
    const entry: AuditLog = {
      ...log,
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString()
    };
    this.data.auditLogs.unshift(entry);
    if (this.data.auditLogs.length > 300) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 300);
    }
    this.persist();
    return entry;
  }

  // --- Admin Analytics ---
  getAdminStats(): AdminStats {
    const totalUsers = this.data.users.length;
    const activeListingsCount = this.data.listings.filter(a => a.status === 'active').length;
    const paidListingsCount = this.data.listings.filter(a => a.feePaidUgx > 0).length;
    const pendingReviewCount = this.data.listings.filter(a => a.status === 'pending_moderation').length;
    const reportedListingsCount = this.data.reports.filter(r => r.status === 'pending').length;
    const totalWantedCount = this.data.wantedRequests.length;

    const successfulPayments = this.data.payments.filter(p => p.status === 'successful');
    const totalRevenueUgx = successfulPayments.reduce((sum, p) => sum + p.amountUgx, 0);

    // Distribution by category
    const catMap = new Map<string, number>();
    for (const ad of this.data.listings) {
      catMap.set(ad.categoryName, (catMap.get(ad.categoryName) || 0) + 1);
    }
    const categoryDistribution = Array.from(catMap.entries()).map(([categoryName, count]) => ({
      categoryName,
      count
    }));

    // Revenue by package
    const pkgMap = new Map<string, { amountUgx: number; count: number }>();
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

    // Zero result searches
    const zeroSearches = this.data.searchLogs
      .filter(s => s.resultsCount === 0)
      .slice(-10)
      .map(s => ({ query: s.query, count: 1, date: s.timestamp }));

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
  getAllListingsRaw(): Advertisement[] {
    return this.data.listings;
  }

  getAllWantedRequestsRaw(): WantedRequest[] {
    return this.data.wantedRequests;
  }

  private isMockSyncId(id?: string): boolean {
    if (!id) return false;
    return (
      id.startsWith('ad_laptop_') ||
      id.startsWith('ad_kampala_') ||
      id.startsWith('ad_lira_') ||
      id.startsWith('ad_gulu_') ||
      id.startsWith('ad_wakiso_') ||
      id.startsWith('ad_mbarara_') ||
      id.startsWith('ad_jinja_') ||
      id.startsWith('ad_masaka_') ||
      id.startsWith('ad_fort_portal_') ||
      id.startsWith('ad_arua_') ||
      id.startsWith('ad_mock_') ||
      id.startsWith('ad_demo_') ||
      id.startsWith('wnt_initial_') ||
      id.startsWith('wnt_001') ||
      id.startsWith('wnt_002') ||
      id.startsWith('wnt_003') ||
      id.startsWith('wnt_demo_')
    );
  }

  upsertListingFromSync(ad: Advertisement): boolean {
    if (!ad || !ad.id || this.isMockSyncId(ad.id)) return false;
    // Enforce zero-fake-ads & auto-purge rules while allowing authorized free-posting ads
    const isLegitFree = Boolean(ad.isFreeListing) || ad.paymentProvider === 'free_posting';
    if (ad.status === 'awaiting_payment' || ((!ad.feePaidUgx || Number(ad.feePaidUgx) <= 0) && !isLegitFree)) {
      return false;
    }
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
    if (!isNaN(expMs) && now >= expMs + threeDaysMs) {
      return false;
    }

    const idx = this.data.listings.findIndex(l => l.id === ad.id);
    if (idx === -1) {
      this.data.listings.unshift(ad);
      this.persist();
      return true;
    }

    const current = this.data.listings[idx];
    const incomingUpdated = (ad as any).updatedAt ? new Date((ad as any).updatedAt).getTime() : 0;
    const currentUpdated = (current as any).updatedAt ? new Date((current as any).updatedAt).getTime() : 0;
    if (currentUpdated && incomingUpdated && incomingUpdated < currentUpdated) {
      return false;
    }

    const merged: Advertisement = {
      ...current,
      ...ad,
      viewsCount: Math.max(current.viewsCount || 0, ad.viewsCount || 0),
      impressionsCount: Math.max(current.impressionsCount || 0, ad.impressionsCount || 0),
      phoneClicksCount: Math.max(current.phoneClicksCount || 0, ad.phoneClicksCount || 0),
      whatsappClicksCount: Math.max(current.whatsappClicksCount || 0, ad.whatsappClicksCount || 0),
      favoritesCount: Math.max(current.favoritesCount || 0, ad.favoritesCount || 0),
      sharesCount: Math.max(current.sharesCount || 0, ad.sharesCount || 0),
      bannerViewCount: Math.max(current.bannerViewCount || 0, ad.bannerViewCount || 0),
      bannerClickCount: Math.max(current.bannerClickCount || 0, ad.bannerClickCount || 0),
    };

    if (JSON.stringify(current) === JSON.stringify(merged)) {
      return false;
    }

    this.data.listings[idx] = merged;
    this.persist();
    return true;
  }

  removeListingFromSync(id: string): boolean {
    const idx = this.data.listings.findIndex(l => l.id === id);
    if (idx === -1) return false;
    this.data.listings.splice(idx, 1);
    this.persist();
    return true;
  }

  upsertCategoryFromSync(cat: Category): boolean {
    if (!cat || !cat.id) return false;
    const idx = this.data.categories.findIndex(c => c.id === cat.id);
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

  removeCategoryFromSync(id: string): boolean {
    const idx = this.data.categories.findIndex(c => c.id === id);
    if (idx === -1) return false;
    this.data.categories.splice(idx, 1);
    this.persist();
    return true;
  }

  upsertWantedRequestFromSync(req: WantedRequest): boolean {
    if (!req || !req.id || this.isMockSyncId(req.id)) return false;
    const idx = this.data.wantedRequests.findIndex(w => w.id === req.id);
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

  removeWantedRequestFromSync(id: string): boolean {
    const idx = this.data.wantedRequests.findIndex(w => w.id === id);
    if (idx === -1) return false;
    this.data.wantedRequests.splice(idx, 1);
    this.persist();
    return true;
  }

  upsertReportFromSync(report: ListingReport): boolean {
    if (!report || !report.id) return false;
    const idx = this.data.reports.findIndex(r => r.id === report.id);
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

  upsertSettingsFromSync(patch: Partial<PlatformSettings>): boolean {
    if (!patch || typeof patch !== 'object') return false;
    const existingPackages = this.data.settings.packages || {};
    let mergedPackages = existingPackages;
    if (patch.packages) {
      mergedPackages = { ...existingPackages };
      for (const [key, pkgVal] of Object.entries(patch.packages)) {
        mergedPackages[key] = {
          ...(existingPackages[key] || {}),
          ...(pkgVal as any)
        };
      }
    }
    const nextSettings: PlatformSettings = {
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

  getPrivacyRequests(userId?: string): PrivacyRequest[] {
    const list = Array.isArray(this.data.privacyRequests) ? this.data.privacyRequests : [];
    if (!userId) return list;
    return list.filter(r => r.userId === userId);
  }

  createPrivacyRequest(reqData: Omit<PrivacyRequest, 'id' | 'createdAt' | 'updatedAt' | 'status'> & { status?: PrivacyRequest['status'] }): PrivacyRequest {
    if (!Array.isArray(this.data.privacyRequests)) {
      this.data.privacyRequests = [];
    }
    const now = new Date().toISOString();
    const record: PrivacyRequest = {
      id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: reqData.userId || '',
      name: reqData.name || '',
      email: reqData.email || '',
      type: reqData.type,
      subject: reqData.subject,
      message: reqData.message,
      status: reqData.status || 'pending',
      adminNote: reqData.adminNote || '',
      createdAt: now,
      updatedAt: now,
    };
    this.data.privacyRequests.unshift(record);
    this.persist();
    return record;
  }

  updatePrivacyRequest(id: string, patch: Partial<PrivacyRequest>): PrivacyRequest | undefined {
    if (!Array.isArray(this.data.privacyRequests)) return undefined;
    const idx = this.data.privacyRequests.findIndex(r => r.id === id);
    if (idx === -1) return undefined;
    this.data.privacyRequests[idx] = {
      ...this.data.privacyRequests[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.data.privacyRequests[idx];
  }

  getOrCreateAdminPanelHmacSecret(): string {
    if (!this.data.adminPanelHmacSecret || this.data.adminPanelHmacSecret.length < 32) {
      this.data.adminPanelHmacSecret = crypto.randomBytes(32).toString('hex');
      this.persist();
    }
    return this.data.adminPanelHmacSecret;
  }

  getAdminPasscodesRaw(): AdminPasscodeRecord[] {
    if (!Array.isArray(this.data.adminPasscodes)) {
      this.data.adminPasscodes = [];
    }
    return [...this.data.adminPasscodes].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getAdminPasscodesSafe(): SafeAdminPasscodeInfo[] {
    return this.getAdminPasscodesRaw().map(({ passcodeHash: _h, salt: _s, ...safe }) => safe);
  }

  createAdminPasscode(input: {
    id?: string;
    label: string;
    passcodeHash: string;
    salt: string;
    createdBy?: string;
  }): AdminPasscodeRecord {
    if (!Array.isArray(this.data.adminPasscodes)) {
      this.data.adminPasscodes = [];
    }
    const now = new Date().toISOString();
    const record: AdminPasscodeRecord = {
      id: input.id || `apc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      label: input.label,
      passcodeHash: input.passcodeHash,
      salt: input.salt,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      createdBy: input.createdBy || '',
    };
    this.data.adminPasscodes.unshift(record);
    this.persist();
    return record;
  }

  upsertAdminPasscodeFromD1(record: AdminPasscodeRecord): void {
    if (!Array.isArray(this.data.adminPasscodes)) {
      this.data.adminPasscodes = [];
    }
    const idx = this.data.adminPasscodes.findIndex(p => p.id === record.id);
    if (idx === -1) {
      this.data.adminPasscodes.unshift(record);
    } else {
      this.data.adminPasscodes[idx] = record;
    }
    this.persist();
  }

  toggleAdminPasscode(id: string, isActive: boolean): AdminPasscodeRecord | undefined {
    if (!Array.isArray(this.data.adminPasscodes)) return undefined;
    const idx = this.data.adminPasscodes.findIndex(p => p.id === id);
    if (idx === -1) return undefined;
    this.data.adminPasscodes[idx] = {
      ...this.data.adminPasscodes[idx],
      isActive: Boolean(isActive),
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.data.adminPasscodes[idx];
  }

  touchAdminPasscodeUsed(id: string): void {
    if (!Array.isArray(this.data.adminPasscodes)) return;
    const idx = this.data.adminPasscodes.findIndex(p => p.id === id);
    if (idx === -1) return;
    const now = new Date().toISOString();
    this.data.adminPasscodes[idx] = {
      ...this.data.adminPasscodes[idx],
      lastUsedAt: now,
      updatedAt: now,
    };
    this.persist();
  }

  deleteAdminPasscode(id: string): boolean {
    if (!Array.isArray(this.data.adminPasscodes)) return false;
    const before = this.data.adminPasscodes.length;
    this.data.adminPasscodes = this.data.adminPasscodes.filter(p => p.id !== id);
    if (this.data.adminPasscodes.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  // --- Paid YouTube Video & URL Advertising ---
  private expireStaleVideoAds(): boolean {
    if (!Array.isArray(this.data.videoAdvertisements)) {
      this.data.videoAdvertisements = [];
      return false;
    }
    const now = Date.now();
    let changed = false;
    for (const ad of this.data.videoAdvertisements) {
      if (ad.displayStatus === 'active' && ad.expiresAt) {
        const expMs = new Date(ad.expiresAt).getTime();
        if (!isNaN(expMs) && expMs <= now) {
          ad.displayStatus = 'expired';
          ad.updatedAt = new Date(now).toISOString();
          changed = true;
        }
      }
    }
    if (changed) this.persist();
    return changed;
  }

  getAdvertisingPackages(includeInactive = false): AdvertisingPackage[] {
    if (!Array.isArray(this.data.advertisingPackages)) {
      this.data.advertisingPackages = INITIAL_ADVERTISING_PACKAGES.map(p => ({ ...p }));
      this.persist();
    }
    const list = [...this.data.advertisingPackages];
    const filtered = includeInactive ? list : list.filter(p => p.isActive !== false);
    return filtered.sort((a, b) => (a.priceUgx - b.priceUgx) || (a.rotationPriority - b.rotationPriority));
  }

  getAdvertisingPackage(id: string): AdvertisingPackage | undefined {
    return this.getAdvertisingPackages(true).find(p => p.id === id);
  }

  upsertAdvertisingPackage(pkg: AdvertisingPackage): AdvertisingPackage {
    if (!Array.isArray(this.data.advertisingPackages)) {
      this.data.advertisingPackages = INITIAL_ADVERTISING_PACKAGES.map(p => ({ ...p }));
    }
    const now = new Date().toISOString();
    const clean: AdvertisingPackage = {
      ...pkg,
      id: pkg.id || `adpkg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(pkg.name || 'Custom Package').trim().slice(0, 80),
      durationDays: Math.max(1, Math.min(365, Math.round(Number(pkg.durationDays || 7)))),
      priceUgx: Math.max(0, Math.round(Number(pkg.priceUgx || 0))),
      isActive: pkg.isActive !== false,
      allowedPlacements: Array.isArray(pkg.allowedPlacements) && pkg.allowedPlacements.length > 0
        ? pkg.allowedPlacements
        : ['hero_video'],
      rotationPriority: Math.max(1, Math.min(100, Math.round(Number(pkg.rotationPriority || 1)))),
      maxActiveAds: Math.max(0, Math.round(Number(pkg.maxActiveAds || 0))),
      description: String(pkg.description || '').trim().slice(0, 300),
      createdAt: pkg.createdAt || now,
      updatedAt: now,
    };
    const idx = this.data.advertisingPackages.findIndex(p => p.id === clean.id);
    if (idx === -1) {
      this.data.advertisingPackages.push(clean);
    } else {
      this.data.advertisingPackages[idx] = { ...this.data.advertisingPackages[idx], ...clean };
    }
    this.persist();
    return clean;
  }

  deleteAdvertisingPackage(id: string): boolean {
    if (!Array.isArray(this.data.advertisingPackages)) return false;
    const before = this.data.advertisingPackages.length;
    this.data.advertisingPackages = this.data.advertisingPackages.filter(p => p.id !== id);
    if (this.data.advertisingPackages.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  getVideoAdvertisements(filters?: {
    userId?: string;
    displayStatus?: string;
    approvalStatus?: string;
    paymentStatus?: string;
  }): VideoAdvertisement[] {
    this.expireStaleVideoAds();
    let list = Array.isArray(this.data.videoAdvertisements) ? [...this.data.videoAdvertisements] : [];
    if (filters?.userId) {
      list = list.filter(a => a.userId === filters.userId);
    }
    if (filters?.displayStatus && filters.displayStatus !== 'all') {
      list = list.filter(a => a.displayStatus === filters.displayStatus);
    }
    if (filters?.approvalStatus && filters.approvalStatus !== 'all') {
      list = list.filter(a => a.approvalStatus === filters.approvalStatus);
    }
    if (filters?.paymentStatus && filters.paymentStatus !== 'all') {
      list = list.filter(a => a.paymentStatus === filters.paymentStatus);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getVideoAdvertisement(id: string): VideoAdvertisement | undefined {
    this.expireStaleVideoAds();
    return (this.data.videoAdvertisements || []).find(a => a.id === id);
  }

  getLivePublicVideoAds(placement: VideoAdPlacement = 'hero_video'): PublicVideoAdvertisement[] {
    this.expireStaleVideoAds();
    const now = Date.now();
    const activeUsersMap = new Map(this.data.users.map(u => [u.id, u]));
    const live = (this.data.videoAdvertisements || []).filter(ad => {
      if (ad.paymentStatus !== 'paid') return false;
      if (ad.approvalStatus !== 'approved') return false;
      if (ad.displayStatus !== 'active') return false;
      const owner = activeUsersMap.get(ad.userId!);
      if (owner && (owner.accountStatus === 'banned' || owner.accountStatus === 'suspended')) {
        return false;
      }
      if (ad.startAt) {
        const sMs = new Date(ad.startAt).getTime();
        if (!isNaN(sMs) && sMs > now) return false;
      }
      if (ad.expiresAt) {
        const eMs = new Date(ad.expiresAt).getTime();
        if (!isNaN(eMs) && eMs <= now) return false;
      }
      if (placement && Array.isArray(ad.placements) && ad.placements.length > 0) {
        if (!ad.placements.includes(placement) && !ad.placements.includes('hero_video')) {
          return false;
        }
      }
      return Boolean(ad.youtubeVideoId && ad.embedUrl);
    });
    live.sort((a, b) => {
      if ((b.rotationPriority || 1) !== (a.rotationPriority || 1)) {
        return (b.rotationPriority || 1) - (a.rotationPriority || 1);
      }
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
    return live.map(ad => ({
      id: ad.id,
      youtubeVideoId: ad.youtubeVideoId,
      youtubeUrl: ad.youtubeUrl,
      embedUrl: ad.embedUrl,
      websiteUrl: ad.websiteUrl || undefined,
      destinationUrl: ad.websiteUrl || undefined,
      title: ad.title,
      previewImageUrl: ad.previewImageUrl || ad.thumbnailUrl || (ad.youtubeVideoId ? `https://img.youtube.com/vi/${ad.youtubeVideoId}/hqdefault.jpg` : ''),
      thumbnailUrl: ad.thumbnailUrl || ad.previewImageUrl || (ad.youtubeVideoId ? `https://img.youtube.com/vi/${ad.youtubeVideoId}/hqdefault.jpg` : ''),
      videoDurationSeconds: Math.max(5, Number(ad.videoDurationSeconds || 15)),
      placement: ad.placement || 'hero_video',
      placements: ad.placements || ['hero_video'],
      priority: Number(ad.priority || ad.rotationPriority || 1),
      rotationPriority: Number(ad.rotationPriority || ad.priority || 1),
    }));
  }

  upsertVideoAdvertisement(ad: VideoAdvertisement): VideoAdvertisement {
    if (!Array.isArray(this.data.videoAdvertisements)) {
      this.data.videoAdvertisements = [];
    }
    const idx = this.data.videoAdvertisements.findIndex(a => a.id === ad.id);
    if (idx === -1) {
      this.data.videoAdvertisements.unshift(ad);
    } else {
      this.data.videoAdvertisements[idx] = { ...this.data.videoAdvertisements[idx], ...ad };
    }
    this.persist();
    return idx === -1 ? ad : this.data.videoAdvertisements[idx];
  }

  deleteVideoAdvertisement(id: string): boolean {
    if (!Array.isArray(this.data.videoAdvertisements)) return false;
    const before = this.data.videoAdvertisements.length;
    this.data.videoAdvertisements = this.data.videoAdvertisements.filter(a => a.id !== id);
    if (this.data.videoAdvertisements.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  getAdvertisementPayments(advertisementId?: string): VideoAdPaymentRecord[] {
    const list = Array.isArray(this.data.advertisementPayments) ? [...this.data.advertisementPayments] : [];
    const filtered = advertisementId ? list.filter(p => p.advertisementId === advertisementId) : list;
    return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  findAdvertisementPaymentByTransaction(transactionId: string, reference?: string): VideoAdPaymentRecord | undefined {
    const list = Array.isArray(this.data.advertisementPayments) ? this.data.advertisementPayments : [];
    const cleanTx = String(transactionId || '').trim();
    const cleanRef = String(reference || '').trim();
    return list.find(p => (cleanTx && (p.transactionId === cleanTx || p.id === cleanTx)) || (cleanRef && p.reference === cleanRef));
  }

  recordVerifiedVideoAdPayment(params: {
    advertisementId: string;
    userId: string;
    packageId: string;
    amountUgx: number;
    transactionId: string;
    reference: string;
    provider?: string;
    accountOrPhone?: string;
  }): { advertisement: VideoAdvertisement; payment: VideoAdPaymentRecord; alreadyProcessed: boolean } {
    if (!Array.isArray(this.data.advertisementPayments)) {
      this.data.advertisementPayments = [];
    }
    const ad = this.getVideoAdvertisement(params.advertisementId);
    if (!ad) {
      throw new Error('Video advertisement record not found.');
    }
    const existingPay = this.findAdvertisementPaymentByTransaction(params.transactionId, params.reference);
    if (existingPay) {
      if (existingPay.advertisementId !== ad.id) {
        throw new Error('This payment transaction has already been applied to another advertisement.');
      }
      if (ad.paymentStatus !== 'paid') {
        ad.paymentStatus = 'paid';
        ad.paymentReference = existingPay.reference;
        ad.paymentTransactionId = existingPay.transactionId;
        ad.updatedAt = new Date().toISOString();
        this.persist();
      }
      return { advertisement: ad, payment: existingPay, alreadyProcessed: true };
    }

    if (ad.paymentStatus === 'paid' && ad.paymentTransactionId === params.transactionId) {
      const synthetic: VideoAdPaymentRecord = {
        id: `adpay_${params.transactionId}`,
        advertisementId: ad.id,
        userId: params.userId,
        packageId: params.packageId,
        amountUgx: params.amountUgx,
        currency: 'UGX',
        provider: params.provider || 'jjuma_pay',
        transactionId: params.transactionId,
        reference: params.reference,
        status: 'successful',
        accountOrPhone: params.accountOrPhone,
        createdAt: ad.updatedAt || ad.createdAt,
      };
      return { advertisement: ad, payment: synthetic, alreadyProcessed: true };
    }

    const now = new Date().toISOString();
    const payment: VideoAdPaymentRecord = {
      id: `adpay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      advertisementId: ad.id,
      userId: params.userId,
      packageId: params.packageId,
      amountUgx: Math.max(0, Math.round(Number(params.amountUgx || 0))),
      currency: 'UGX',
      provider: params.provider || 'jjuma_pay',
      transactionId: params.transactionId,
      reference: params.reference,
      status: 'successful',
      accountOrPhone: params.accountOrPhone,
      createdAt: now,
    };
    this.data.advertisementPayments.unshift(payment);

    ad.paymentStatus = 'paid';
    ad.paymentReference = params.reference;
    ad.paymentTransactionId = params.transactionId;
    ad.amountUgx = payment.amountUgx;
    if (ad.approvalStatus === 'rejected') {
      ad.approvalStatus = 'pending';
      ad.rejectionReason = undefined;
    }
    // Keep displayStatus = 'inactive' until an admin approves it!
    if (ad.approvalStatus !== 'approved') {
      ad.displayStatus = 'inactive';
    }
    ad.updatedAt = now;

    this.addAuditLog({
      actorId: params.userId,
      actorName: ad.userName || 'Advertiser',
      actorRole: 'seller',
      action: 'VIDEO_AD_PAYMENT_VERIFIED',
      targetType: 'payment',
      targetId: ad.id,
      details: `Verified JjumaPay UGX ${payment.amountUgx.toLocaleString()} for YouTube ad "${ad.title}" (${payment.reference})`,
    });
    this.persist();
    return { advertisement: ad, payment, alreadyProcessed: false };
  }

  recordVideoAdMetric(
    advertisementId: string,
    event: 'impression' | 'click',
    viewerKey: string
  ): { counted: boolean; advertisement: VideoAdvertisement | null } {
    const ad = this.getVideoAdvertisement(advertisementId);
    if (!ad || ad.paymentStatus !== 'paid' || ad.approvalStatus !== 'approved' || ad.displayStatus !== 'active') {
      return { counted: false, advertisement: null };
    }
    if (!this.data.advertisementMetricsDedup || typeof this.data.advertisementMetricsDedup !== 'object') {
      this.data.advertisementMetricsDedup = {};
    }
    const now = Date.now();
    const cooldownMs = event === 'click' ? 15 * 1000 : 30 * 1000;
    const dedupKey = `${event}:${advertisementId}:${viewerKey || 'anon'}`;
    const prevTs = Number(this.data.advertisementMetricsDedup[dedupKey] || 0);
    if (prevTs && now - prevTs < cooldownMs) {
      return { counted: false, advertisement: ad };
    }
    this.data.advertisementMetricsDedup[dedupKey] = now;
    const keys = Object.keys(this.data.advertisementMetricsDedup);
    if (keys.length > 5000) {
      const cutoff = now - 60 * 60 * 1000;
      for (const k of keys) {
        if ((this.data.advertisementMetricsDedup[k] || 0) < cutoff) {
          delete this.data.advertisementMetricsDedup[k];
        }
      }
    }
    if (event === 'click') {
      ad.clicksCount = Math.max(0, Number(ad.clicksCount || 0)) + 1;
    } else {
      ad.impressionsCount = Math.max(0, Number(ad.impressionsCount || 0)) + 1;
    }
    this.persist();
    return { counted: true, advertisement: ad };
  }

  getVideoAdAnalytics(): VideoAdAnalyticsSummary {
    const ads = this.getVideoAdvertisements();
    const packages = this.getAdvertisingPackages(true);
    const payments = this.getAdvertisementPayments();

    const pkgRevMap = new Map<string, { packageId: string; packageName: string; revenueUgx: number; count: number }>();
    for (const p of packages) {
      pkgRevMap.set(p.id, { packageId: p.id, packageName: p.name, revenueUgx: 0, count: 0 });
    }
    let totalRevenueUgx = 0;
    for (const pay of payments) {
      if (pay.status !== 'successful') continue;
      totalRevenueUgx += Number(pay.amountUgx || 0);
      const entry = pkgRevMap.get(pay.packageId) || {
        packageId: pay.packageId,
        packageName: pay.packageId,
        revenueUgx: 0,
        count: 0,
      };
      entry.revenueUgx += Number(pay.amountUgx || 0);
      entry.count += 1;
      pkgRevMap.set(pay.packageId, entry);
    }

    let totalImpressions = 0;
    let totalClicks = 0;
    let activeAds = 0;
    let pendingAds = 0;
    let rejectedAds = 0;
    let expiredAds = 0;
    for (const ad of ads) {
      totalImpressions += Number(ad.impressionsCount || 0);
      totalClicks += Number(ad.clicksCount || 0);
      if (ad.displayStatus === 'active' && ad.approvalStatus === 'approved' && ad.paymentStatus === 'paid') activeAds++;
      if (ad.approvalStatus === 'pending' && ad.paymentStatus === 'paid') pendingAds++;
      if (ad.approvalStatus === 'rejected') rejectedAds++;
      if (ad.displayStatus === 'expired') expiredAds++;
    }

    const topAds = [...ads]
      .filter(a => a.paymentStatus === 'paid')
      .sort((a, b) => (b.clicksCount + b.impressionsCount) - (a.clicksCount + a.impressionsCount))
      .slice(0, 10)
      .map(ad => ({
        id: ad.id,
        title: ad.title,
        impressionsCount: ad.impressionsCount || 0,
        clicksCount: ad.clicksCount || 0,
        ctrPercent: ad.impressionsCount > 0 ? Number(((ad.clicksCount / ad.impressionsCount) * 100).toFixed(2)) : 0,
        displayStatus: ad.displayStatus,
      }));

    return {
      totalAds: ads.length,
      activeAds,
      pendingAds,
      rejectedAds,
      expiredAds,
      totalImpressions,
      totalClicks,
      totalRevenueUgx,
      revenueByPackage: Array.from(pkgRevMap.values()).filter(x => x.count > 0 || x.revenueUgx > 0),
      topAds,
    };
  }
}

export const db = new Database();
