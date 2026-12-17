import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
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
  PackageSubscription,
  SubscriptionAuditLog,
  SubscriptionPaymentHistoryEntry,
  UserSubscriptionSummary,
  AdminSubscriptionOverview,
  EligibleSubscriptionTier,
  PromotionPackage,
  AmbassadorReferral,
  AmbassadorCommission,
  AmbassadorWithdrawal,
  AmbassadorAuditLog,
  AmbassadorStats,
  AdminAmbassadorOverview,
} from '../src/types.ts';
import {
  DEFAULT_LISTING_PACKAGES,
  ELIGIBLE_SUBSCRIPTION_TIER_ORDER,
  getCanonicalTierLabel,
  getDefaultPrivilegesForTier,
  isListingCountedAsActiveSlot,
  normalizePackagesMap,
  resolveSubscriptionTierId,
} from '../src/lib/packages.ts';
import { calculateWithdrawalBreakdown } from '../src/lib/withdrawalTariff.ts';
import { ADMIN_EMAIL, verifyWalletPinHash } from './firebaseJwt.ts';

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
  packageSubscriptions?: PackageSubscription[];
  subscriptionPaymentLocks?: Record<string, { subscriptionId: string; userId: string; packageId: string; createdAt: string }>;
  subscriptionAuditLogs?: SubscriptionAuditLog[];
  ambassadorReferrals?: AmbassadorReferral[];
  ambassadorCommissions?: AmbassadorCommission[];
  ambassadorWithdrawals?: AmbassadorWithdrawal[];
  ambassadorAuditLogs?: AmbassadorAuditLog[];
  processedWebhookEventIds?: string[];
}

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
  hostedCheckoutEnabled: true,
  freePostingEnabled: false,
  freeRenewalEnabled: false,
  freeRenewalLimitPerUser: 1,
  freeRenewalPromoId: 'promo_1',
  heroNotice: 'Notice: Platform requires small publication fee to stop spam & fraud. Buyers contact sellers directly with zero middleman fees.',
  freeBoostEnabled: false,
  jjumaDirectPayEnabled: false,
  jjumaHostedCheckoutUrl: '',
  intesaPayDirectEnabled: true,
  boostBannerDurationDays: 14,
  boostBannerRotationSeconds: 5,
  packages: DEFAULT_LISTING_PACKAGES,
  ambassadorCommissionPercent: 5,
  ambassadorMinWithdrawalUgx: 10000,
  ambassadorWithdrawalFeeUgx: 500,
  ambassadorQualifyingPackages: [
    'standard',
    'featured',
    'boosted',
    'urgent',
    'agent',
    'bronze',
    'business_pro',
    'business_golden',
    'diamond',
    'renew',
  ],
  ambassadorRequireManualApproval: true,
  ambassadorProgramEnabled: true,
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

export class Database {
  private data: DatabaseSchema;
  private dbFile: string;

  constructor(customDbFile?: string) {
    this.dbFile = customDbFile ? path.resolve(customDbFile) : DB_FILE;
    this.data = this.loadData();
    this.purgeExpiredListings();
  }

  private loadData(): DatabaseSchema {
    try {
      const targetDir = path.dirname(this.dbFile);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      if (fs.existsSync(this.dbFile)) {
        const raw: DatabaseSchema = JSON.parse(fs.readFileSync(this.dbFile, 'utf-8'));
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
        if (!Array.isArray((raw as any).packageSubscriptions)) {
          (raw as any).packageSubscriptions = [];
          modified = true;
        }
        if (!(raw as any).subscriptionPaymentLocks || typeof (raw as any).subscriptionPaymentLocks !== 'object') {
          (raw as any).subscriptionPaymentLocks = {};
          modified = true;
        }
        if (!Array.isArray((raw as any).subscriptionAuditLogs)) {
          (raw as any).subscriptionAuditLogs = [];
          modified = true;
        }
        if (!Array.isArray((raw as any).ambassadorReferrals)) {
          (raw as any).ambassadorReferrals = [];
          modified = true;
        }
        if (!Array.isArray((raw as any).ambassadorCommissions)) {
          (raw as any).ambassadorCommissions = [];
          modified = true;
        }
        if (!(raw as any).ambassadorCommissions.some((c: any) => c.id === 'comm_admin_grant_10000')) {
          (raw as any).ambassadorCommissions.unshift({
            id: 'comm_admin_grant_10000',
            referrerId: 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2',
            referredUserId: 'system_admin_grant',
            referredUserName: 'Admin Wallet Top-up',
            paymentId: 'pay_admin_wallet_grant_10000',
            packageId: 'diamond',
            packageName: 'Admin Wallet Credit (UGX 10,000)',
            packageFeeUgx: 200000,
            commissionPercent: 5,
            commissionUgx: 10000,
            status: 'approved',
            createdAt: '2026-12-12T02:00:00.000Z',
          });
          modified = true;
        }
        if (!Array.isArray((raw as any).ambassadorWithdrawals)) {
          (raw as any).ambassadorWithdrawals = [];
          modified = true;
        }
        if (!Array.isArray((raw as any).ambassadorAuditLogs)) {
          (raw as any).ambassadorAuditLogs = [];
          modified = true;
        }
        if (!Array.isArray((raw as any).processedWebhookEventIds)) {
          (raw as any).processedWebhookEventIds = [];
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
      packageSubscriptions: [],
      subscriptionPaymentLocks: {},
      subscriptionAuditLogs: [],
      ambassadorReferrals: [],
      ambassadorCommissions: [],
      ambassadorWithdrawals: [],
      ambassadorAuditLogs: [],
      processedWebhookEventIds: [],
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
      const targetDir = path.dirname(this.dbFile);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      fs.writeFileSync(this.dbFile, JSON.stringify(data, null, 2), 'utf-8');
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
        const targetDir = path.dirname(this.dbFile);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        fs.promises.writeFile(this.dbFile, JSON.stringify(this.data, null, 2), 'utf-8').catch((err) => {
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
      const cleanedNew = { ...user };
      if (cleanedNew.referredBy === cleanedNew.id) {
        delete cleanedNew.referredBy;
      }
      this.data.users.unshift(cleanedNew);
      this.persist();
      return cleanedNew;
    }
    const prev = this.data.users[index];
    const preservedReferredBy =
      prev.referredBy && String(prev.referredBy).trim()
        ? String(prev.referredBy).trim()
        : (user.referredBy && String(user.referredBy).trim() !== prev.id ? String(user.referredBy).trim() : undefined);
    const merged: User = {
      ...prev,
      ...user,
      ...(preservedReferredBy ? { referredBy: preservedReferredBy } : {}),
    };
    if (!preservedReferredBy) delete merged.referredBy;
    this.data.users[index] = merged;
    this.persist();
    return merged;
  }

  updateSellerListingsVerified(sellerId: string, verified: boolean, sellerSuspended?: boolean): number {
    let changed = 0;
    const hasSuspended = typeof sellerSuspended === 'boolean';
    for (const ad of this.data.listings) {
      if (ad.sellerId !== sellerId) continue;
      let rowChanged = false;
      if (Boolean(ad.sellerVerified) !== verified) {
        ad.sellerVerified = verified;
        rowChanged = true;
      }
      if (hasSuspended && Boolean((ad as any).sellerSuspended) !== sellerSuspended) {
        (ad as any).sellerSuspended = sellerSuspended;
        rowChanged = true;
      }
      if (rowChanged) changed++;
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
    this.enforceSubscriptionExpiry();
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
        const targetDir = path.dirname(this.dbFile);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        fs.promises.writeFile(this.dbFile, JSON.stringify(this.data, null, 2), 'utf-8').catch(() => {});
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

    if (
      actor.role !== 'admin' &&
      (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canPostAds === false)
    ) {
      throw new Error('Your account does not have permission to renew or post advertisements.');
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
      const isSubscriptionLinked =
        Boolean(ad.subscriptionId) ||
        Boolean(ad.coveredBySubscription) ||
        ad.paymentProvider === 'package_subscription';
      if (isSubscriptionLinked && ad.status !== 'awaiting_payment') {
        return true;
      }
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
    // Enforce zero-fake-ads & auto-purge rules while allowing authorized free-posting & subscription-covered ads
    const isSubLinked =
      Boolean(ad.subscriptionId) ||
      Boolean(ad.coveredBySubscription) ||
      ad.paymentProvider === 'package_subscription';
    const isLegitFree = Boolean(ad.isFreeListing) || ad.paymentProvider === 'free_posting' || isSubLinked;
    if (ad.status === 'awaiting_payment' || ((!ad.feePaidUgx || Number(ad.feePaidUgx) <= 0) && !isLegitFree)) {
      return false;
    }
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
    if (!isSubLinked && !isNaN(expMs) && now >= expMs + threeDaysMs) {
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

  // --- Package Subscriptions (Bronze, Business Pro Pack, Business Golden, Diamond) ---

  private resolvePkgForSubscriptionTier(rawPkgId: string): { key: string; tier: EligibleSubscriptionTier; pkg: PromotionPackage } | null {
    const tier = resolveSubscriptionTierId(rawPkgId);
    if (!tier) return null;
    const pkgMap = normalizePackagesMap(this.data.settings.packages, this.data.settings);
    const targetKey = tier === 'bronze' ? (pkgMap.agent ? 'agent' : 'bronze') : tier;
    const pkg = pkgMap[targetKey] || Object.values(pkgMap).find((p) => resolveSubscriptionTierId(p?.id, p) === tier);
    if (!pkg) return null;
    return { key: String(pkg.id || targetKey), tier, pkg };
  }

  getPackageSubscriptions(): PackageSubscription[] {
    if (!Array.isArray(this.data.packageSubscriptions)) this.data.packageSubscriptions = [];
    return [...this.data.packageSubscriptions].sort(
      (a, b) => new Date(b.updatedAt || b.purchaseDate).getTime() - new Date(a.updatedAt || a.purchaseDate).getTime()
    );
  }

  getUserPackageSubscriptions(userIdOrIds: string | string[]): PackageSubscription[] {
    const idSet = new Set(
      (Array.isArray(userIdOrIds) ? userIdOrIds : [userIdOrIds])
        .map((v) => String(v || '').trim())
        .filter(Boolean)
    );
    if (idSet.size === 0) return [];
    const seen = new Set<string>();
    const results: PackageSubscription[] = [];
    for (const s of this.getPackageSubscriptions()) {
      if (idSet.has(String(s.userId || '').trim()) && s.id && !seen.has(s.id)) {
        seen.add(s.id);
        results.push(s);
      }
    }
    return results;
  }

  getSubscriptionAuditLogs(): SubscriptionAuditLog[] {
    if (!Array.isArray(this.data.subscriptionAuditLogs)) this.data.subscriptionAuditLogs = [];
    return [...this.data.subscriptionAuditLogs].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  addSubscriptionAuditLog(entry: Omit<SubscriptionAuditLog, 'id' | 'timestamp'>): SubscriptionAuditLog {
    if (!Array.isArray(this.data.subscriptionAuditLogs)) this.data.subscriptionAuditLogs = [];
    const rec: SubscriptionAuditLog = {
      ...entry,
      id: `sublog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    this.data.subscriptionAuditLogs.unshift(rec);
    if (this.data.subscriptionAuditLogs.length > 500) {
      this.data.subscriptionAuditLogs = this.data.subscriptionAuditLogs.slice(0, 500);
    }
    this.persist();
    return rec;
  }

  enforceSubscriptionExpiry(targetUserId?: string): number {
    if (!Array.isArray(this.data.packageSubscriptions)) return 0;
    const nowMs = Date.now();
    const now = new Date().toISOString();
    let expiredCount = 0;

    for (let i = 0; i < this.data.packageSubscriptions.length; i++) {
      const sub = this.data.packageSubscriptions[i];
      if (!sub || sub.status !== 'active') continue;
      if (targetUserId && sub.userId !== targetUserId) continue;
      const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : NaN;
      if (isNaN(expMs) || expMs > nowMs) continue;

      this.data.packageSubscriptions[i] = {
        ...sub,
        status: 'expired',
        updatedAt: now,
      };

      for (const ad of this.data.listings) {
        if (ad.sellerId !== sub.userId) continue;
        const adExpiryMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
        const covered =
          ad.subscriptionId === sub.id ||
          (!ad.subscriptionId &&
            Boolean(ad.coveredBySubscription) &&
            Number.isFinite(adExpiryMs) &&
            Number.isFinite(expMs) &&
            Math.abs(adExpiryMs - expMs) < 1000);
        if (!covered) continue;
        if (ad.status === 'active' || ad.status === 'pending_moderation') {
          ad.status = 'expired';
          ad.isFeatured = false;
          ad.isPromoted = false;
          ad.isBannerActive = false;
        }
      }

      this.addSubscriptionAuditLog({
        subscriptionId: sub.id,
        userId: sub.userId,
        userName: sub.userName || '',
        actorId: 'system',
        actorName: 'System Expiry Enforcer',
        actorRole: 'system',
        action: 'SUBSCRIPTION_EXPIRED',
        packageId: sub.packageId,
        packageName: sub.packageName,
        details: `${sub.packageName} subscription expired automatically. Premium privileges paused while preserving products and history.`,
      });
      expiredCount++;
    }

    if (expiredCount > 0) this.persist();
    return expiredCount;
  }

  computeUserSubscriptionSummary(userIdOrIds: string | string[]): UserSubscriptionSummary {
    const userIds = Array.from(
      new Set(
        (Array.isArray(userIdOrIds) ? userIdOrIds : [userIdOrIds])
          .map((v) => String(v || '').trim())
          .filter(Boolean)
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
        privileges: {},
      };
    }
    for (const id of userIds) {
      this.enforceSubscriptionExpiry(id);
    }
    const historySubs = this.getUserPackageSubscriptions(userIds);
    const nowMs = Date.now();
    const activeSub =
      historySubs.find((s) => s.status === 'active' && new Date(s.expiresAt).getTime() > nowMs) || null;
    const currentSub = activeSub || historySubs[0] || null;

    const userIdSet = new Set(userIds);
    const activeListingIds = this.data.listings
      .filter((ad) => userIdSet.has(String(ad.sellerId || '').trim()) && isListingCountedAsActiveSlot(ad, nowMs))
      .map((ad) => ad.id);

    const resolvedPkg = currentSub ? this.resolvePkgForSubscriptionTier(currentSub.packageId) : null;
    const tier = resolvedPkg?.tier || (currentSub ? resolveSubscriptionTierId(currentSub.packageId) : null);
    const defaultPriv = tier ? getDefaultPrivilegesForTier(tier) : {};
    const privileges =
      currentSub?.status === 'active' && activeSub
        ? { ...defaultPriv, ...(resolvedPkg?.pkg?.privileges || {}), ...(currentSub.privileges || {}) }
        : {};

    const expMs = currentSub?.expiresAt ? new Date(currentSub.expiresAt).getTime() : 0;
    const remainingMs = activeSub && !isNaN(expMs) ? Math.max(0, expMs - nowMs) : 0;
    const remainingDays = activeSub ? Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))) : 0;
    const maxSlots = currentSub ? Math.max(1, Number(currentSub.listingLimit || resolvedPkg?.pkg?.listingQuantity || 1)) : 0;
    const usedSlots = activeListingIds.length;
    const availableSlots = activeSub ? Math.max(0, maxSlots - usedSlots) : 0;

    return {
      hasSubscription: Boolean(currentSub),
      subscription: currentSub,
      history: historySubs,
      isActive: Boolean(activeSub),
      isExpired: Boolean(currentSub && currentSub.status === 'expired'),
      isExpiringSoon: Boolean(activeSub && remainingDays > 0 && remainingDays <= 7),
      remainingDays,
      maxSlots,
      usedSlots,
      availableSlots,
      activeListingIds,
      privileges,
    };
  }

  recordSubscriptionActivity(
    userId: string,
    field: 'uploads' | 'edits' | 'deletes' | 'replaces' | 'reposts',
    subscriptionId?: string
  ): void {
    if (!Array.isArray(this.data.packageSubscriptions)) return;
    const idx = subscriptionId
      ? this.data.packageSubscriptions.findIndex((s) => s.id === subscriptionId)
      : this.data.packageSubscriptions.findIndex((s) => s.userId === userId && s.status === 'active');
    if (idx === -1) return;
    const sub = this.data.packageSubscriptions[idx];
    const act = sub.activity ? { ...sub.activity } : { uploads: 0, edits: 0, deletes: 0, replaces: 0, reposts: 0 };
    act[field] = Math.max(0, Number(act[field] || 0) + 1);
    act.lastActivityAt = new Date().toISOString();
    this.data.packageSubscriptions[idx] = { ...sub, activity: act, updatedAt: act.lastActivityAt };
    this.persist();
  }

  reserveSubscriptionPaymentIntent(keys: string[], userId: string, packageId: string): { ok: boolean; error?: string } {
    if (!this.data.subscriptionPaymentLocks || typeof this.data.subscriptionPaymentLocks !== 'object') {
      this.data.subscriptionPaymentLocks = {};
    }
    const cleanKeys = Array.from(new Set(keys.map((k) => String(k || '').trim()).filter(Boolean)));
    for (const k of cleanKeys) {
      const existing = this.data.subscriptionPaymentLocks[k];
      if (existing) {
        if (existing.subscriptionId && !existing.subscriptionId.startsWith('pending_intent_')) {
          return { ok: false, error: 'Payment reference was already used to activate a subscription.' };
        }
        if (existing.userId !== userId) {
          return { ok: false, error: 'Payment reference belongs to another user.' };
        }
      }
    }
    const now = new Date().toISOString();
    for (const k of cleanKeys) {
      this.data.subscriptionPaymentLocks[k] = {
        subscriptionId: `pending_intent_${Date.now()}`,
        userId,
        packageId,
        createdAt: now,
      };
    }
    this.persist();
    return { ok: true };
  }

  getPendingSubscriptionLock(keys: string[]): { subscriptionId: string; userId: string; packageId: string; createdAt: string } | null {
    const locks = this.data.subscriptionPaymentLocks || {};
    for (const k of keys.map((v) => String(v || '').trim()).filter(Boolean)) {
      if (locks[k]) return locks[k];
    }
    return null;
  }

  activateOrUpdateSubscription(params: {
    userId: string;
    userEmail?: string;
    userName?: string;
    userPhone?: string;
    packageId: string;
    mode?: 'purchase' | 'renewal' | 'upgrade' | 'admin_grant';
    paymentReference: string;
    transactionId?: string;
    amountUgx: number;
    actorId?: string;
    actorName?: string;
    actorRole?: 'admin' | 'seller' | 'buyer' | 'system';
    provider?: string;
    skipPaymentLock?: boolean;
  }): { ok: boolean; alreadyActivated?: boolean; conflictError?: string; subscription?: PackageSubscription } {
    if (!Array.isArray(this.data.packageSubscriptions)) this.data.packageSubscriptions = [];
    if (!this.data.subscriptionPaymentLocks) this.data.subscriptionPaymentLocks = {};

    const resolved = this.resolvePkgForSubscriptionTier(params.packageId);
    if (!resolved) {
      return { ok: false, conflictError: 'Only Bronze, Business Pro Pack, Business Golden, and Diamond support package subscriptions.' };
    }

    const lockKeys = Array.from(
      new Set([String(params.transactionId || '').trim(), String(params.paymentReference || '').trim()].filter(Boolean))
    );
    if (!params.skipPaymentLock && lockKeys.length > 0) {
      for (const k of lockKeys) {
        const existingLock = this.data.subscriptionPaymentLocks[k];
        if (existingLock) {
          if (existingLock.userId === params.userId && existingLock.subscriptionId && !existingLock.subscriptionId.startsWith('pending_intent_')) {
            const existingSub = this.data.packageSubscriptions.find((s) => s.id === existingLock.subscriptionId);
            if (existingSub) return { ok: true, alreadyActivated: true, subscription: existingSub };
          }
          if (!existingLock.subscriptionId.startsWith('pending_intent_')) {
            return { ok: false, conflictError: 'This payment reference has already been used to activate a subscription.' };
          }
          if (existingLock.userId !== params.userId) {
            return { ok: false, conflictError: 'This payment reference belongs to another account.' };
          }
        }
      }
    }

    const now = new Date().toISOString();
    const nowMs = Date.now();
    const pkg = resolved.pkg;
    const durationDays = Math.max(1, Number(pkg.durationDays || 30));
    const listingLimit = Math.max(1, Number(pkg.listingQuantity || 1));
    const privileges = { ...getDefaultPrivilegesForTier(resolved.tier), ...(pkg.privileges || {}) };
    const mode = params.mode || 'purchase';

    const userSubs = this.getUserPackageSubscriptions(params.userId);
    const activeSub = userSubs.find((s) => s.status === 'active' && new Date(s.expiresAt).getTime() > nowMs) || null;
    const latestSameTier = userSubs.find((s) => resolveSubscriptionTierId(s.packageId) === resolved.tier) || null;

    let targetSub: PackageSubscription;

    if (mode === 'renewal' && (activeSub || latestSameTier)) {
      const baseSub =
        activeSub && resolveSubscriptionTierId(activeSub.packageId) === resolved.tier
          ? activeSub
          : (latestSameTier || activeSub)!;
      const prevExpMs = baseSub.expiresAt ? new Date(baseSub.expiresAt).getTime() : nowMs;
      const startMs = Math.max(nowMs, isNaN(prevExpMs) ? nowMs : prevExpMs);
      const newExpiresAt = new Date(startMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
      const histEntry: SubscriptionPaymentHistoryEntry = {
        id: `subhist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'renewal',
        packageId: resolved.key,
        packageName: pkg.name,
        amountUgx: params.amountUgx,
        paymentReference: params.paymentReference,
        transactionId: params.transactionId,
        provider: params.provider || 'jjuma_pay',
        purchasedAt: now,
        previousExpiresAt: baseSub.expiresAt,
        newExpiresAt,
        listingLimit,
      };
      targetSub = {
        ...baseSub,
        userEmail: params.userEmail || baseSub.userEmail || '',
        userName: params.userName || baseSub.userName || '',
        userPhone: params.userPhone || baseSub.userPhone || '',
        packageId: resolved.key,
        packageName: pkg.name,
        paymentReference: params.paymentReference,
        transactionId: params.transactionId || baseSub.transactionId,
        amountUgx: Number(baseSub.amountUgx || 0) + params.amountUgx,
        listingLimit,
        expiresAt: newExpiresAt,
        status: 'active',
        privileges,
        history: [histEntry, ...(Array.isArray(baseSub.history) ? baseSub.history : [])],
        updatedAt: now,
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
            status: mode === 'upgrade' ? 'upgraded' : 'expired',
            updatedAt: now,
          };
        }
      }
      const newSubId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newExpiresAt = new Date(nowMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
      const histEntry: SubscriptionPaymentHistoryEntry = {
        id: `subhist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: mode === 'admin_grant' ? 'admin_grant' : mode === 'upgrade' ? 'upgrade' : 'purchase',
        packageId: resolved.key,
        packageName: pkg.name,
        amountUgx: params.amountUgx,
        paymentReference: params.paymentReference,
        transactionId: params.transactionId,
        provider: params.provider || 'jjuma_pay',
        purchasedAt: now,
        previousExpiresAt: activeSub?.expiresAt,
        newExpiresAt,
        listingLimit,
      };
      targetSub = {
        id: newSubId,
        userId: params.userId,
        userEmail: params.userEmail || '',
        userName: params.userName || '',
        userPhone: params.userPhone || '',
        packageId: resolved.key,
        packageName: pkg.name,
        paymentReference: params.paymentReference,
        transactionId: params.transactionId || '',
        amountUgx: params.amountUgx,
        listingLimit,
        purchaseDate: now,
        expiresAt: newExpiresAt,
        status: 'active',
        privileges,
        history: [histEntry],
        activity: { uploads: 0, edits: 0, deletes: 0, replaces: 0, reposts: 0 },
        createdAt: now,
        updatedAt: now,
      };
      this.data.packageSubscriptions.unshift(targetSub);
    }

    const migrationSourceSubscriptionIds = new Set(
      [activeSub?.id, mode === 'renewal' ? latestSameTier?.id : undefined].filter(Boolean).map(String)
    );
    for (const ad of this.data.listings) {
      if (ad.sellerId !== params.userId) continue;
      const belongsToRenewedSubscription =
        ad.subscriptionId === targetSub.id ||
        migrationSourceSubscriptionIds.has(String(ad.subscriptionId || '')) ||
        (!ad.subscriptionId && Boolean(ad.coveredBySubscription));
      if (belongsToRenewedSubscription &&
          (ad.status === 'active' || ad.status === 'pending_moderation' || ad.status === 'expired')) {
        ad.status = ad.status === 'pending_moderation' ? 'pending_moderation' : 'active';
        ad.subscriptionId = targetSub.id;
        ad.subscriptionPackageId = targetSub.packageId;
        ad.packageId = targetSub.packageId as any;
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
          createdAt: now,
        };
      }
    }

    this.addSubscriptionAuditLog({
      subscriptionId: targetSub.id,
      userId: params.userId,
      userName: params.userName || '',
      actorId: params.actorId || params.userId,
      actorName: params.actorName || params.userName || 'Subscriber',
      actorRole: params.actorRole || 'seller',
      action:
        mode === 'renewal'
          ? 'SUBSCRIPTION_RENEWED'
          : mode === 'upgrade'
            ? 'SUBSCRIPTION_UPGRADED'
            : mode === 'admin_grant'
              ? 'ADMIN_GRANTED'
              : 'SUBSCRIPTION_ACTIVATED',
      packageId: resolved.key,
      packageName: pkg.name,
      details: `${pkg.name} ${mode === 'renewal' ? 'renewed' : mode === 'upgrade' ? 'upgraded' : 'activated'} (Slots: ${listingLimit}, Expires: ${targetSub.expiresAt}, Ref: ${params.paymentReference})`,
    });

    this.persist();
    return { ok: true, subscription: targetSub };
  }

  adminManageSubscription(params: {
    actionType: 'extend' | 'change_package' | 'update_limit' | 'set_status' | 'grant';
    subscriptionId?: string;
    userId?: string;
    packageId?: string;
    extendDays?: number;
    listingLimit?: number;
    status?: PackageSubscription['status'];
    note?: string;
    actor: User;
  }): { ok: boolean; error?: string; subscription?: PackageSubscription } {
    if (!Array.isArray(this.data.packageSubscriptions)) this.data.packageSubscriptions = [];
    const { actionType, actor } = params;

    if (actionType === 'grant') {
      const targetUserId = String(params.userId || '').trim();
      const resolved = this.resolvePkgForSubscriptionTier(String(params.packageId || ''));
      if (!targetUserId || !resolved) {
        return { ok: false, error: 'Valid userId and eligible packageId required.' };
      }
      const targetUser = this.getUser(targetUserId);
      const granted = this.activateOrUpdateSubscription({
        userId: targetUserId,
        userEmail: targetUser?.email || '',
        userName: targetUser?.businessName || targetUser?.name || 'Subscriber',
        userPhone: targetUser?.phone || '',
        packageId: resolved.key,
        mode: 'admin_grant',
        paymentReference: `ADMIN-GRANT-${Date.now()}`,
        amountUgx: 0,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: 'admin',
        provider: 'admin_grant',
        skipPaymentLock: true,
      });
      return granted.ok ? { ok: true, subscription: granted.subscription } : { ok: false, error: granted.conflictError };
    }

    const idx = this.data.packageSubscriptions.findIndex((s) => s.id === params.subscriptionId);
    if (idx === -1) return { ok: false, error: 'Subscription not found.' };
    const existing = this.data.packageSubscriptions[idx];
    const now = new Date().toISOString();
    const nowMs = Date.now();
    let updated: PackageSubscription = { ...existing, updatedAt: now };
    let auditAction = 'ADMIN_UPDATED_SUBSCRIPTION';
    let details = '';

    if (actionType === 'extend') {
      const days = Math.max(1, Math.min(3650, Math.round(Number(params.extendDays || 30))));
      const baseMs = Math.max(nowMs, existing.expiresAt ? new Date(existing.expiresAt).getTime() : nowMs);
      updated.expiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
      updated.status = 'active';
      auditAction = 'ADMIN_EXTENDED_SUBSCRIPTION';
      details = `Extended ${existing.packageName} by ${days} days until ${updated.expiresAt}${params.note ? ` — ${params.note}` : ''}`;
    } else if (actionType === 'change_package') {
      const resolved = this.resolvePkgForSubscriptionTier(String(params.packageId || ''));
      if (!resolved) return { ok: false, error: 'Selected package is not an eligible subscription package.' };
      updated.packageId = resolved.key;
      updated.packageName = resolved.pkg.name;
      updated.listingLimit = Math.max(1, Number(resolved.pkg.listingQuantity || existing.listingLimit || 1));
      updated.privileges = { ...getDefaultPrivilegesForTier(resolved.tier), ...(resolved.pkg.privileges || {}) };
      auditAction = 'ADMIN_CHANGED_PACKAGE';
      details = `Changed subscription package from ${existing.packageName} to ${resolved.pkg.name}${params.note ? ` — ${params.note}` : ''}`;
    } else if (actionType === 'update_limit') {
      const nextLimit = Math.max(1, Math.min(10000, Math.round(Number(params.listingLimit || existing.listingLimit || 1))));
      updated.listingLimit = nextLimit;
      auditAction = 'ADMIN_UPDATED_LISTING_LIMIT';
      details = `Adjusted listing limit for ${existing.packageName} from ${existing.listingLimit} to ${nextLimit}${params.note ? ` — ${params.note}` : ''}`;
    } else if (actionType === 'set_status') {
      const nextStatus = params.status;
      if (!nextStatus || !['active', 'expired', 'cancelled', 'upgraded'].includes(nextStatus)) {
        return { ok: false, error: 'Valid status (active, expired, cancelled) is required.' };
      }
      updated.status = nextStatus;
      auditAction = 'ADMIN_SET_SUBSCRIPTION_STATUS';
      details = `Changed subscription status from ${existing.status} to ${nextStatus}${params.note ? ` — ${params.note}` : ''}`;
    } else {
      return { ok: false, error: 'Unsupported admin subscription action.' };
    }

    this.data.packageSubscriptions[idx] = updated;
    if (updated.status === 'active') {
      for (const ad of this.data.listings) {
        if (ad.sellerId !== updated.userId) continue;
        if ((ad.subscriptionId === updated.id || ad.coveredBySubscription) && (ad.status === 'active' || ad.status === 'pending_moderation')) {
          ad.packageId = updated.packageId as any;
          ad.subscriptionPackageId = updated.packageId;
          ad.expiresAt = updated.expiresAt;
        }
      }
    } else if (updated.status === 'expired' || updated.status === 'cancelled') {
      for (const ad of this.data.listings) {
        if (ad.sellerId !== updated.userId) continue;
        if ((ad.subscriptionId === updated.id || ad.coveredBySubscription) && (ad.status === 'active' || ad.status === 'pending_moderation')) {
          ad.status = 'expired';
          ad.isFeatured = false;
          ad.isPromoted = false;
          ad.isBannerActive = false;
        }
      }
    }

    this.addSubscriptionAuditLog({
      subscriptionId: updated.id,
      userId: updated.userId,
      userName: updated.userName || '',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: 'admin',
      action: auditAction,
      packageId: updated.packageId,
      packageName: updated.packageName,
      details,
    });
    this.persist();
    return { ok: true, subscription: updated };
  }

  getAdminSubscriptionOverview(): AdminSubscriptionOverview {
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
      const isAct = s.status === 'active' && !isNaN(expMs) && expMs > nowMs;
      const remainingDays = isAct ? Math.max(1, Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000))) : 0;
      const maxSlots = Math.max(1, Number(s.listingLimit || 1));
      const usedSlots = isAct ? userActiveSlots.length : 0;
      return {
        ...s,
        userName: user?.businessName || user?.name || s.userName || 'Subscriber',
        userEmail: user?.email || s.userEmail || '',
        userPhone: user?.phone || s.userPhone || '',
        remainingDays,
        isExpiringSoon: isAct && remainingDays > 0 && remainingDays <= 7,
        usedSlots,
        availableSlots: isAct ? Math.max(0, maxSlots - usedSlots) : 0,
        activeListingsCount: userActiveSlots.length,
        totalProductsCount: matchingSubProducts.length,
      };
    });

    const uniqueUserIds = new Set(allSubs.map((s) => s.userId).filter(Boolean));
    const activeSubs = allSubs.filter((s) => s.status === 'active' && s.remainingDays > 0);
    const expiredSubs = allSubs.filter((s) => s.status === 'expired');
    const expiringSoonSubs = activeSubs.filter((s) => s.isExpiringSoon);
    const totalPackageRevenueUgx = allSubs.reduce((sum, s) => sum + Math.max(0, Number(s.amountUgx || 0)), 0);
    const totalActiveSubscribedListings = this.data.listings.filter((ad) => isListingCountedAsActiveSlot(ad, nowMs)).length;

    const byPackage = ELIGIBLE_SUBSCRIPTION_TIER_ORDER.map((tier) => {
      const targetKey = tier === 'bronze' ? (pkgMap.agent ? 'agent' : 'bronze') : tier;
      const pkg = pkgMap[targetKey];
      const tierSubs = allSubs.filter((s) => resolveSubscriptionTierId(s.packageId) === tier);
      const tierActive = tierSubs.filter((s) => s.status === 'active' && s.remainingDays > 0);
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
        expiredCount: tierSubs.filter((s) => s.status === 'expired').length,
        expiringSoonCount: tierActive.filter((s) => s.isExpiringSoon).length,
        revenueUgx: tierSubs.reduce((sum, s) => sum + Math.max(0, Number(s.amountUgx || 0)), 0),
        activeListingsCount,
        activityCount: tierActivityCount,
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
        totalActiveSubscribedListings,
      },
      byPackage,
      subscriptions: allSubs,
      auditLogs: this.getSubscriptionAuditLogs().slice(0, 120),
    };
  }

  // --- Ambassador Program (Single-Level Direct Referral & Commission Engine) ---

  private canonicalAmbassadorPkg(rawPkgId: unknown): string {
    const clean = String(rawPkgId || '').trim().toLowerCase();
    if (!clean) return 'standard';
    if (clean === 'bronze' || clean === 'agent_starter') return 'agent';
    if (clean === 'business' || clean === 'business_pro_pack') return 'business_pro';
    if (clean === 'golden' || clean === 'business_gold') return 'business_golden';
    return clean;
  }

  isAmbassadorPackageEligible(pkgId: string): boolean {
    const configured = Array.isArray(this.data.settings.ambassadorQualifyingPackages)
      ? this.data.settings.ambassadorQualifyingPackages
      : defaultSettings.ambassadorQualifyingPackages!;
    const canonicalTarget = this.canonicalAmbassadorPkg(pkgId);
    const rawLower = String(pkgId || '').trim().toLowerCase();
    const normalizedSet = new Set(configured.map((p) => this.canonicalAmbassadorPkg(p)));
    const rawSet = new Set(configured.map((p) => String(p || '').trim().toLowerCase()));
    if (normalizedSet.has(canonicalTarget) || rawSet.has(rawLower)) return true;
    if (canonicalTarget === 'agent' && (rawSet.has('bronze') || rawSet.has('agent'))) return true;
    return false;
  }

  addAmbassadorAuditLog(entry: Omit<AmbassadorAuditLog, 'id' | 'timestamp'>): AmbassadorAuditLog {
    if (!Array.isArray(this.data.ambassadorAuditLogs)) this.data.ambassadorAuditLogs = [];
    const rec: AmbassadorAuditLog = {
      ...entry,
      id: `amb_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    this.data.ambassadorAuditLogs.unshift(rec);
    if (this.data.ambassadorAuditLogs.length > 1000) {
      this.data.ambassadorAuditLogs = this.data.ambassadorAuditLogs.slice(0, 1000);
    }
    this.persist();
    return rec;
  }

  isAmbassadorSuspended(userId: string): boolean {
    if (!userId) return false;
    const u = this.getUser(userId);
    if (u) {
      if (u.accountStatus === 'suspended' || u.accountStatus === 'banned') return true;
      if (u.ambassadorSuspended === true) return true;
    }
    const logs = Array.isArray(this.data.ambassadorAuditLogs) ? this.data.ambassadorAuditLogs : [];
    const latest = logs.find(
      (l) => l.targetType === 'ambassador' && l.targetId === userId && (l.action === 'AMBASSADOR_SUSPENDED' || l.action === 'AMBASSADOR_UNSUSPENDED')
    );
    return latest?.action === 'AMBASSADOR_SUSPENDED';
  }

  ensureAmbassadorReferral(userObj: Partial<User> | null | undefined): AmbassadorReferral | null {
    if (!userObj?.id || !userObj?.referredBy) return null;
    if (!Array.isArray(this.data.ambassadorReferrals)) this.data.ambassadorReferrals = [];
    const referredUserId = String(userObj.id).trim();
    const referrerId = String(userObj.referredBy).trim();
    if (!referredUserId || !referrerId || referredUserId === referrerId) return null;

    const existing = this.data.ambassadorReferrals.find((r) => r.referredUserId === referredUserId);
    if (existing) return existing;

    const referrer = this.getUser(referrerId);
    if (referrer) {
      if (referrer.accountStatus === 'banned') return null;
      const refEmail = (referrer.email || '').trim().toLowerCase();
      const uEmail = (userObj.email || '').trim().toLowerCase();
      const refPhoneDigits = (referrer.phone || '').replace(/\D/g, '');
      const uPhoneDigits = (userObj.phone || '').replace(/\D/g, '');
      if (
        (refEmail && uEmail && refEmail === uEmail) ||
        (refPhoneDigits.length >= 9 && uPhoneDigits.length >= 9 && refPhoneDigits.slice(-9) === uPhoneDigits.slice(-9))
      ) {
        return null;
      }
    }

    const rec: AmbassadorReferral = {
      id: `ref_${referredUserId}`,
      referrerId,
      referredUserId,
      referredUserName: String(userObj.name || 'User').slice(0, 120),
      referredUserEmail: String(userObj.email || '').trim().toLowerCase(),
      referredUserPhone: String(userObj.phone || '').slice(0, 40),
      joinedAt: userObj.joinedDate ? `${userObj.joinedDate}T00:00:00.000Z` : new Date().toISOString(),
    };
    this.data.ambassadorReferrals.unshift(rec);
    this.addAmbassadorAuditLog({
      actorId: referredUserId,
      actorName: rec.referredUserName,
      action: 'REFERRAL_RECORDED',
      targetType: 'referral',
      targetId: rec.id,
      details: `Recorded permanent direct referral: ${rec.referredUserName} (${referredUserId}) referred by ${referrerId}.`,
    });
    this.persist();
    return rec;
  }

  recordAmbassadorCommission(params: {
    buyerUser?: User | null;
    buyerId: string;
    buyerName?: string;
    paymentId: string;
    packageId: string;
    packageName?: string;
    amountUgx: number;
  }): { recorded: boolean; commission?: AmbassadorCommission; skipped?: string } {
    const buyerId = String(params.buyerId || '').trim();
    const paymentId = String(params.paymentId || '').trim();
    const amountUgx = Number(params.amountUgx || 0);
    if (!buyerId || !paymentId || !Number.isFinite(amountUgx) || amountUgx <= 0) {
      return { recorded: false, skipped: 'invalid_payment_or_zero_amount' };
    }
    if (this.data.settings.ambassadorProgramEnabled === false) {
      return { recorded: false, skipped: 'program_disabled' };
    }
    if (!this.isAmbassadorPackageEligible(params.packageId)) {
      return { recorded: false, skipped: 'package_not_qualifying' };
    }

    if (!Array.isArray(this.data.ambassadorCommissions)) this.data.ambassadorCommissions = [];
    if (!Array.isArray(this.data.ambassadorReferrals)) this.data.ambassadorReferrals = [];

    if (this.data.ambassadorCommissions.some((c) => c.paymentId === paymentId)) {
      return { recorded: false, skipped: 'duplicate_payment_commission' };
    }

    // Strictly SINGLE-LEVEL direct referrer resolution
    const buyerUser = params.buyerUser || this.getUser(buyerId);
    const existingRef = this.data.ambassadorReferrals.find((r) => r.referredUserId === buyerId);
    const referrerId = String(buyerUser?.referredBy || existingRef?.referrerId || '').trim();
    if (!referrerId || referrerId === buyerId) {
      return { recorded: false, skipped: 'no_direct_referrer' };
    }
    if (this.isAmbassadorSuspended(referrerId)) {
      return { recorded: false, skipped: 'referrer_suspended' };
    }

    if (!existingRef) {
      this.ensureAmbassadorReferral({
        ...(buyerUser || {}),
        id: buyerId,
        name: params.buyerName || buyerUser?.name || 'Seller',
        referredBy: referrerId,
      });
    }

    const ratePercent = Math.max(0, Math.min(100, Number(this.data.settings.ambassadorCommissionPercent ?? 5)));
    const commissionUgx = Math.round((amountUgx * ratePercent) / 100);
    if (commissionUgx <= 0) {
      return { recorded: false, skipped: 'zero_commission' };
    }

    const pkgMap = normalizePackagesMap(this.data.settings.packages, this.data.settings);
    const canonicalPkg = this.canonicalAmbassadorPkg(params.packageId);
    const pkgLabel =
      String(params.packageName || '').trim() ||
      String(pkgMap[canonicalPkg]?.name || params.packageId || 'Package');

    const comm: AmbassadorCommission = {
      id: `comm_${paymentId}`,
      referrerId,
      referredUserId: buyerId,
      referredUserName: String(params.buyerName || buyerUser?.name || 'Seller').slice(0, 120),
      paymentId,
      packageId: String(params.packageId || canonicalPkg),
      packageName: pkgLabel,
      packageFeeUgx: amountUgx,
      commissionPercent: ratePercent,
      commissionUgx,
      status: 'approved',
      createdAt: new Date().toISOString(),
    };
    this.data.ambassadorCommissions.unshift(comm);
    this.addAmbassadorAuditLog({
      actorId: 'system',
      actorName: 'Commission Engine',
      action: 'COMMISSION_RECORDED',
      targetType: 'commission',
      targetId: comm.id,
      details: `Credited UGX ${commissionUgx.toLocaleString()} (${ratePercent}% of UGX ${amountUgx.toLocaleString()}) to ${referrerId} from direct referral ${comm.referredUserName} (${buyerId}) on ${pkgLabel}.`,
    });
    this.persist();
    return { recorded: true, commission: comm };
  }

  getAmbassadorDashboard(userId: string): {
    stats: AmbassadorStats;
    referrals: AmbassadorReferral[];
    commissions: AmbassadorCommission[];
    withdrawals: AmbassadorWithdrawal[];
    ambassadorSuspended: boolean;
  } {
    const user = this.getUser(userId) || (userId.includes('@') ? this.getUserByEmail(userId) : undefined);
    const isUserAdmin = Boolean(
      (user && (user.role === 'admin' || user.email?.toLowerCase() === ADMIN_EMAIL)) ||
      userId === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' ||
      userId.toLowerCase() === ADMIN_EMAIL
    );

    const rawRefs = (this.data.ambassadorReferrals || []).filter(
      (r) => r.referrerId === userId || (isUserAdmin && r.referrerId === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2')
    );
    const commMap = new Map<string, AmbassadorCommission>();
    for (const c of (this.data.ambassadorCommissions || [])) {
      if (
        c.referrerId === userId ||
        (isUserAdmin && (c.referrerId === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' || c.referrerId === ADMIN_EMAIL))
      ) {
        commMap.set(c.id, c);
      }
    }
    const commissions = Array.from(commMap.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const withMap = new Map<string, AmbassadorWithdrawal>();
    for (const w of (this.data.ambassadorWithdrawals || [])) {
      if (
        w.userId === userId ||
        (isUserAdmin && (w.userId === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' || w.userId === ADMIN_EMAIL))
      ) {
        withMap.set(w.id, w);
      }
    }
    const withdrawals = Array.from(withMap.values())
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());

    const referrals: AmbassadorReferral[] = rawRefs
      .map((ref) => {
        const childComms = commissions.filter(
          (c) => c.referredUserId === ref.referredUserId && c.status !== 'cancelled'
        );
        return {
          ...ref,
          successfulPurchasesCount: childComms.length,
          totalSpentUgx: childComms.reduce((s, c) => s + Number(c.packageFeeUgx || 0), 0),
          totalCommissionGeneratedUgx: childComms.reduce((s, c) => s + Number(c.commissionUgx || 0), 0),
        };
      })
      .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());

    const nonCancelledComms = commissions.filter((c) => c.status !== 'cancelled');
    const approvedOrPaidComms = commissions
      .filter((c) => c.status === 'approved' || c.status === 'paid')
      .reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
    const pendingCommsUgx = commissions
      .filter((c) => c.status === 'pending')
      .reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
    const totalEarnedUgx = nonCancelledComms.reduce((s, c) => s + Number(c.commissionUgx || 0), 0);

    const committedWithdrawalsUgx = withdrawals
      .filter((w) => ['pending', 'approved', 'processing', 'paid'].includes(w.status))
      .reduce((s, w) => s + Number(w.amountUgx || 0), 0);
    const pendingWithdrawalsUgx = withdrawals
      .filter((w) => ['pending', 'approved', 'processing'].includes(w.status))
      .reduce((s, w) => s + Number(w.amountUgx || 0), 0);
    const totalWithdrawnUgx = withdrawals
      .filter((w) => w.status === 'paid')
      .reduce((s, w) => s + Number(w.amountUgx || 0), 0);

    const stats: AmbassadorStats = {
      totalReferrals: referrals.length,
      successfulPurchasesCount: nonCancelledComms.length,
      availableBalanceUgx: Math.max(0, approvedOrPaidComms - committedWithdrawalsUgx),
      pendingBalanceUgx: pendingCommsUgx + pendingWithdrawalsUgx,
      totalEarnedUgx,
      totalWithdrawnUgx,
      commissionRatePercent: Math.max(0, Math.min(100, Number(this.data.settings.ambassadorCommissionPercent ?? 5))),
      minWithdrawalUgx: Math.max(500, Number(this.data.settings.ambassadorMinWithdrawalUgx ?? 10000)),
      withdrawalFeeUgx: Math.max(0, Number(this.data.settings.ambassadorWithdrawalFeeUgx ?? 500)),
      programEnabled: this.data.settings.ambassadorProgramEnabled !== false,
      requireManualApproval: this.data.settings.ambassadorRequireManualApproval !== false,
      jjumaWithdrawalConfigured: Boolean(
        String(process.env.JJUMA_PAYOUT_SECRET_KEY || process.env.JJUMA_SECRET_KEY || '').trim()
      ),
    };

    return {
      stats,
      referrals,
      commissions,
      withdrawals,
      ambassadorSuspended: this.isAmbassadorSuspended(userId),
    };
  }

  hasProcessedWebhookEvent(eventId: string): boolean {
    const clean = String(eventId || '').trim();
    if (!clean) return false;
    return Array.isArray(this.data.processedWebhookEventIds) && this.data.processedWebhookEventIds.includes(clean);
  }

  recordProcessedWebhookEvent(eventId: string): void {
    const clean = String(eventId || '').trim();
    if (!clean) return;
    if (!Array.isArray(this.data.processedWebhookEventIds)) this.data.processedWebhookEventIds = [];
    if (!this.data.processedWebhookEventIds.includes(clean)) {
      this.data.processedWebhookEventIds.unshift(clean);
      if (this.data.processedWebhookEventIds.length > 2000) {
        this.data.processedWebhookEventIds = this.data.processedWebhookEventIds.slice(0, 2000);
      }
      this.persist();
    }
  }

  getAmbassadorWithdrawalById(withdrawalId: string): AmbassadorWithdrawal | undefined {
    const clean = String(withdrawalId || '').trim();
    if (!clean) return undefined;
    return (this.data.ambassadorWithdrawals || []).find((w) => w.id === clean);
  }

  findAmbassadorWithdrawalByReference(lookup: string): AmbassadorWithdrawal | undefined {
    const clean = String(lookup || '').trim();
    if (!clean) return undefined;
    return (this.data.ambassadorWithdrawals || []).find(
      (w) => w.id === clean || w.jjumaReference === clean || w.transactionRef === clean
    );
  }

  getActiveJjumaWithdrawals(userId?: string): AmbassadorWithdrawal[] {
    const cleanUid = String(userId || '').trim();
    return (this.data.ambassadorWithdrawals || []).filter((w) => {
      if (!['pending', 'approved', 'processing'].includes(w.status)) return false;
      const sentToJjuma =
        Boolean(w.jjumaReference) ||
        (Boolean(w.payoutStatus) && w.payoutStatus !== 'validated_test_mode');
      if (!sentToJjuma) return false;
      if (!cleanUid) return true;
      const user = this.getUser(cleanUid) || (cleanUid.includes('@') ? this.getUserByEmail(cleanUid) : undefined);
      const isUserAdmin = Boolean(
        (user && (user.role === 'admin' || user.email?.toLowerCase() === ADMIN_EMAIL)) ||
        cleanUid === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' ||
        cleanUid.toLowerCase() === ADMIN_EMAIL
      );
      return (
        w.userId === cleanUid ||
        (isUserAdmin && (w.userId === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' || w.userId === ADMIN_EMAIL))
      );
    });
  }

  requestAmbassadorWithdrawal(params: {
    userId: string;
    userName: string;
    userPhone: string;
    network: 'mtn_momo' | 'airtel_money';
    amountUgx: number;
    idempotencyKey?: string;
    walletPin?: string;
    status?: AmbassadorWithdrawal['status'];
    payoutStatus?: string;
    jjumaReference?: string;
    jjumaFailureReason?: string;
    jjumaFeeUgx?: number;
    jjumaTestMode?: boolean;
    adminNote?: string;
  }): {
    ok: boolean;
    error?: string;
    statusCode?: number;
    withdrawal?: AmbassadorWithdrawal;
    dashboard?: ReturnType<Database['getAmbassadorDashboard']>;
  } {
    if (!Array.isArray(this.data.ambassadorWithdrawals)) this.data.ambassadorWithdrawals = [];
    if (this.data.settings.ambassadorProgramEnabled === false) {
      return { ok: false, statusCode: 403, error: 'The Ambassador Program is currently disabled by administrator.' };
    }
    if (this.isAmbassadorSuspended(params.userId)) {
      return { ok: false, statusCode: 403, error: 'Your ambassador account has been suspended by an administrator.' };
    }

    const user = this.getUser(params.userId);
    if (user && (user as any).walletPinHash) {
      const pin = String(params.walletPin || '').trim();
      if (!pin || !verifyWalletPinHash(pin, (user as any).walletPinHash)) {
        return { ok: false, statusCode: 403, error: 'Incorrect or missing Wallet PIN.' };
      }
    }

    const breakdown = calculateWithdrawalBreakdown(
      params.amountUgx,
      this.data.settings.withdrawalTariffBands,
      this.data.settings.withdrawalMarkupPercent
    );
    if (!breakdown.valid) {
      return { ok: false, statusCode: 400, error: breakdown.reason || 'Invalid withdrawal amount or tariff band.' };
    }

    const amountUgx = breakdown.amountUgx;
    const baseFeeUgx = breakdown.baseFeeUgx;
    const markupPercent = breakdown.markupPercent;
    const kumpiMarkupUgx = breakdown.kumpiMarkupUgx;
    const feeUgx = breakdown.totalFeeUgx;
    const netAmountUgx = breakdown.netAmountUgx;
    const tariffBandLabel = breakdown.bandLabel;

    if (
      this.data.ambassadorWithdrawals.some(
        (w) => w.userId === params.userId && ['pending', 'approved', 'processing'].includes(w.status)
      )
    ) {
      return {
        ok: false,
        statusCode: 409,
        error: 'You already have a pending withdrawal request. Please wait for it to finish processing.',
      };
    }
    const idem = String(params.idempotencyKey || '').trim();
    if (idem && this.data.ambassadorWithdrawals.some((w) => w.transactionRef === idem)) {
      return { ok: false, statusCode: 409, error: 'Duplicate withdrawal request detected.' };
    }

    const dash = this.getAmbassadorDashboard(params.userId);
    if (amountUgx > dash.stats.availableBalanceUgx) {
      return {
        ok: false,
        statusCode: 400,
        error: `Insufficient available balance. Available: UGX ${dash.stats.availableBalanceUgx.toLocaleString()}.`,
      };
    }

    const now = new Date().toISOString();
    const status = params.status || 'pending';
    const isTerminalRestored = ['failed', 'rejected', 'cancelled'].includes(status);
    const rec: AmbassadorWithdrawal = {
      id: `amb_with_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: params.userId,
      userName: String(params.userName || 'Ambassador').slice(0, 120),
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
      payoutStatus: params.payoutStatus || '',
      jjumaFailureReason: params.jjumaFailureReason || '',
      jjumaFeeUgx: params.jjumaFeeUgx,
      jjumaTestMode: params.jjumaTestMode,
      transactionRef: idem || `WDR-${Date.now().toString().slice(-8)}`,
      jjumaReference: params.jjumaReference || '',
      adminNote: params.adminNote || '',
      requestedAt: now,
      processedAt: status === 'paid' || isTerminalRestored ? now : '',
    };
    this.data.ambassadorWithdrawals.unshift(rec);
    this.addAmbassadorAuditLog({
      actorId: params.userId,
      actorName: rec.userName,
      action: isTerminalRestored ? 'WITHDRAWAL_FAILED_FUNDS_RESTORED' : 'WITHDRAWAL_REQUESTED',
      targetType: 'withdrawal',
      targetId: rec.id,
      details: `Requested UGX ${amountUgx.toLocaleString()} (base fee UGX ${baseFeeUgx.toLocaleString()}, Kumpi markup UGX ${kumpiMarkupUgx.toLocaleString()}, total fee UGX ${feeUgx.toLocaleString()}, net UGX ${netAmountUgx.toLocaleString()}) to ${params.network} ${params.userPhone}. Status: ${rec.status}.${rec.jjumaReference ? ` Jjuma ID: ${rec.jjumaReference}.` : ''}${rec.jjumaFailureReason ? ` Reason: ${rec.jjumaFailureReason}. Wallet balance remains available.` : ''}`,
    });
    this.persist();
    return {
      ok: true,
      withdrawal: rec,
      dashboard: this.getAmbassadorDashboard(params.userId),
    };
  }

  reconcileAmbassadorWithdrawalFromJjuma(params: {
    withdrawalId: string;
    nextStatus: AmbassadorWithdrawal['status'];
    payoutStatus?: string;
    jjumaReference?: string;
    jjumaFailureReason?: string;
    jjumaFeeUgx?: number;
    adminNote?: string;
    actorId?: string;
    actorName?: string;
  }): { ok: boolean; ignored?: boolean; error?: string; statusCode?: number; withdrawal?: AmbassadorWithdrawal } {
    if (!Array.isArray(this.data.ambassadorWithdrawals)) this.data.ambassadorWithdrawals = [];
    const idx = this.data.ambassadorWithdrawals.findIndex((w) => w.id === params.withdrawalId);
    if (idx === -1) return { ok: false, statusCode: 404, error: 'Withdrawal request not found.' };
    const w = this.data.ambassadorWithdrawals[idx];

    const terminalRestored = new Set<AmbassadorWithdrawal['status']>(['rejected', 'failed', 'cancelled']);
    // Monotonic terminal state guards (per JjumaPay safety guarantees):
    // 1. A paid withdrawal can never be downgraded or reversed to failed/rejected.
    // 2. A definitively failed/rejected/cancelled withdrawal can never be marked paid afterwards.
    if (w.status === 'paid') {
      return { ok: true, ignored: true, withdrawal: w };
    }
    if (terminalRestored.has(w.status)) {
      return { ok: true, ignored: true, withdrawal: w };
    }

    const now = new Date().toISOString();
    const isTerminalNow = params.nextStatus === 'paid' || terminalRestored.has(params.nextStatus);
    const updated: AmbassadorWithdrawal = {
      ...w,
      status: params.nextStatus,
      payoutStatus: params.payoutStatus !== undefined ? params.payoutStatus : w.payoutStatus,
      jjumaReference: params.jjumaReference || w.jjumaReference || '',
      jjumaFailureReason: params.jjumaFailureReason !== undefined ? params.jjumaFailureReason : w.jjumaFailureReason,
      jjumaFeeUgx: params.jjumaFeeUgx !== undefined ? params.jjumaFeeUgx : w.jjumaFeeUgx,
      adminNote: params.adminNote !== undefined ? params.adminNote : w.adminNote,
      processedAt: isTerminalNow ? (w.processedAt || now) : (w.processedAt || ''),
    };
    this.data.ambassadorWithdrawals[idx] = updated;

    const actionLabel =
      params.nextStatus === 'paid'
        ? 'WITHDRAWAL_PAID'
        : terminalRestored.has(params.nextStatus)
          ? 'WITHDRAWAL_FAILED_FUNDS_RESTORED'
          : params.nextStatus === 'processing'
            ? 'WITHDRAWAL_PROCESSING'
            : 'WITHDRAWAL_APPROVED';
    const noteSuffix = terminalRestored.has(params.nextStatus)
      ? ' Reserved funds automatically restored to ambassador available wallet.'
      : '';
    this.addAmbassadorAuditLog({
      actorId: params.actorId || 'system_jjuma',
      actorName: params.actorName || 'JjumaPay Payout Sync',
      action: actionLabel,
      targetType: 'withdrawal',
      targetId: w.id,
      details: `${actionLabel} (${w.status} -> ${params.nextStatus}) for ${w.userName}: UGX ${Number(w.amountUgx || 0).toLocaleString()} (${w.userPhone}).${updated.jjumaReference ? ` Jjuma Ref: ${updated.jjumaReference}.` : ''}${params.jjumaFailureReason ? ` Reason: ${params.jjumaFailureReason}.` : ''}${noteSuffix}`,
    });
    this.persist();
    return { ok: true, withdrawal: updated };
  }

  adminManageAmbassador(params: {
    operation: string;
    actorId: string;
    actorName: string;
    userId?: string;
    commissionId?: string;
    withdrawalId?: string;
    reason?: string;
    adminNote?: string;
    jjumaReference?: string;
  }): { ok: boolean; error?: string; statusCode?: number; [key: string]: any } {
    const operation = String(params.operation || '').trim().toLowerCase();
    if (!Array.isArray(this.data.ambassadorCommissions)) this.data.ambassadorCommissions = [];
    if (!Array.isArray(this.data.ambassadorWithdrawals)) this.data.ambassadorWithdrawals = [];

    if (operation === 'suspend_ambassador' || operation === 'unsuspend_ambassador') {
      const userId = String(params.userId || '').trim();
      if (!userId) return { ok: false, statusCode: 400, error: 'userId is required.' };
      const suspended = operation === 'suspend_ambassador';
      const target = this.getUser(userId);
      if (target && target.email?.toLowerCase() === 'saviorquest3@gmail.com' && suspended) {
        return { ok: false, statusCode: 403, error: 'Protected administrator cannot be suspended.' };
      }
      if (target) {
        this.updateUser(userId, { ambassadorSuspended: suspended });
      }
      const reason = String(params.reason || params.adminNote || '').trim().slice(0, 300);
      this.addAmbassadorAuditLog({
        actorId: params.actorId,
        actorName: params.actorName,
        action: suspended ? 'AMBASSADOR_SUSPENDED' : 'AMBASSADOR_UNSUSPENDED',
        targetType: 'ambassador',
        targetId: userId,
        details: reason || (suspended ? `Suspended ambassador ${userId}` : `Re-activated ambassador ${userId}`),
      });
      this.persist();
      return { ok: true, userId, ambassadorSuspended: suspended };
    }

    if (operation === 'cancel_commission') {
      const commissionId = String(params.commissionId || '').trim();
      if (!commissionId) return { ok: false, statusCode: 400, error: 'commissionId is required.' };
      const idx = this.data.ambassadorCommissions.findIndex((c) => c.id === commissionId);
      if (idx === -1) return { ok: false, statusCode: 404, error: 'Commission record not found.' };
      const comm = this.data.ambassadorCommissions[idx];
      const updated: AmbassadorCommission = { ...comm, status: 'cancelled' };
      this.data.ambassadorCommissions[idx] = updated;
      const reason = String(params.reason || params.adminNote || 'Cancelled by administrator').trim().slice(0, 300);
      this.addAmbassadorAuditLog({
        actorId: params.actorId,
        actorName: params.actorName,
        action: 'COMMISSION_CANCELLED',
        targetType: 'commission',
        targetId: commissionId,
        details: `Cancelled UGX ${Number(comm.commissionUgx || 0).toLocaleString()} commission for ${comm.referrerId}: ${reason}`,
      });
      this.persist();
      return { ok: true, commission: updated };
    }

    if (['approve_withdrawal', 'reject_withdrawal', 'mark_paid'].includes(operation)) {
      const withdrawalId = String(params.withdrawalId || '').trim();
      if (!withdrawalId) return { ok: false, statusCode: 400, error: 'withdrawalId is required.' };
      const idx = this.data.ambassadorWithdrawals.findIndex((w) => w.id === withdrawalId);
      if (idx === -1) return { ok: false, statusCode: 404, error: 'Withdrawal request not found.' };
      const w = this.data.ambassadorWithdrawals[idx];
      if (['rejected', 'failed', 'cancelled', 'paid'].includes(w.status)) {
        return { ok: false, statusCode: 409, error: `Withdrawal is already ${w.status} and cannot be modified.` };
      }

      const nextStatus: AmbassadorWithdrawal['status'] =
        operation === 'reject_withdrawal' ? 'rejected' : operation === 'mark_paid' ? 'paid' : 'approved';
      const now = new Date().toISOString();
      const adminNote = String(params.adminNote || params.reason || w.adminNote || '').trim().slice(0, 300);
      const jjumaReference = String(params.jjumaReference || w.jjumaReference || '').trim().slice(0, 120);
      const updated: AmbassadorWithdrawal = {
        ...w,
        status: nextStatus,
        adminNote,
        jjumaReference,
        processedAt: nextStatus === 'paid' || nextStatus === 'rejected' ? now : (w.processedAt || ''),
      };
      this.data.ambassadorWithdrawals[idx] = updated;

      const actionLabel =
        nextStatus === 'rejected'
          ? 'WITHDRAWAL_REJECTED'
          : nextStatus === 'paid'
            ? 'WITHDRAWAL_PAID'
            : 'WITHDRAWAL_APPROVED';
      const noteSuffix = nextStatus === 'rejected'
        ? ' Funds automatically restored to ambassador available balance.'
        : '';
      this.addAmbassadorAuditLog({
        actorId: params.actorId,
        actorName: params.actorName,
        action: actionLabel,
        targetType: 'withdrawal',
        targetId: withdrawalId,
        details: `${actionLabel} for ${w.userName || w.userId}: UGX ${Number(w.amountUgx || 0).toLocaleString()} (${w.userPhone}).${jjumaReference ? ` Ref: ${jjumaReference}.` : ''}${adminNote ? ` Note: ${adminNote}` : ''}${noteSuffix}`,
      });
      this.persist();
      return { ok: true, withdrawal: updated };
    }

    return { ok: false, statusCode: 400, error: 'Unsupported ambassador management operation.' };
  }

  getAdminAmbassadorOverview(): AdminAmbassadorOverview {
    for (const u of this.data.users) {
      if (u?.id && u?.referredBy) {
        this.ensureAmbassadorReferral(u);
      }
    }

    const rawRefs = Array.isArray(this.data.ambassadorReferrals) ? this.data.ambassadorReferrals : [];
    const commissions = [...(this.data.ambassadorCommissions || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const withdrawals = [...(this.data.ambassadorWithdrawals || [])].sort(
      (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
    );
    const auditLogs = [...(this.data.ambassadorAuditLogs || [])].slice(0, 250);

    const referrals: AmbassadorReferral[] = rawRefs
      .map((ref) => {
        const childComms = commissions.filter(
          (c) => c.referredUserId === ref.referredUserId && c.status !== 'cancelled'
        );
        return {
          ...ref,
          successfulPurchasesCount: childComms.length,
          totalSpentUgx: childComms.reduce((s, c) => s + Number(c.packageFeeUgx || 0), 0),
          totalCommissionGeneratedUgx: childComms.reduce((s, c) => s + Number(c.commissionUgx || 0), 0),
        };
      })
      .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());

    const ambassadorIds = new Set<string>();
    for (const r of referrals) if (r.referrerId) ambassadorIds.add(r.referrerId);
    for (const c of commissions) if (c.referrerId) ambassadorIds.add(c.referrerId);
    for (const w of withdrawals) if (w.userId) ambassadorIds.add(w.userId);
    for (const u of this.data.users) if (u.id) ambassadorIds.add(u.id);

    const ambassadors = Array.from(ambassadorIds)
      .map((uid) => {
        const u: User = this.getUser(uid) || {
          id: uid,
          name: 'Member',
          email: '',
          phone: '',
          role: 'seller',
          district: '',
          isVerified: false,
          joinedDate: '',
        };
        const myRefs = referrals.filter((r) => r.referrerId === uid);
        const myComms = commissions.filter((c) => c.referrerId === uid);
        const myWithdrawals = withdrawals.filter((w) => w.userId === uid);
        const approvedComms = myComms
          .filter((c) => c.status === 'approved' || c.status === 'paid')
          .reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
        const pendingComms = myComms
          .filter((c) => c.status === 'pending')
          .reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
        const nonCancelled = myComms.filter((c) => c.status !== 'cancelled');
        const totalEarnedUgx = nonCancelled.reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
        const committedW = myWithdrawals
          .filter((w) => ['pending', 'approved', 'processing', 'paid'].includes(w.status))
          .reduce((s, w) => s + Number(w.amountUgx || 0), 0);
        const pendingW = myWithdrawals
          .filter((w) => ['pending', 'approved', 'processing'].includes(w.status))
          .reduce((s, w) => s + Number(w.amountUgx || 0), 0);
        const suspended = this.isAmbassadorSuspended(uid);

        return {
          user: { ...u, ambassadorSuspended: suspended },
          referralCount: myRefs.length,
          successfulPurchasesCount: nonCancelled.length,
          totalEarnedUgx,
          currentBalanceUgx: Math.max(0, approvedComms - committedW),
          pendingBalanceUgx: pendingComms + pendingW,
          withdrawalsCount: myWithdrawals.length,
          status: suspended ? 'suspended' : 'active',
        };
      })
      .sort((a, b) => b.referralCount - a.referralCount || b.totalEarnedUgx - a.totalEarnedUgx);

    const pendingWithdrawals = withdrawals.filter((w) => ['pending', 'approved', 'processing'].includes(w.status));
    const totalCommissionsPaidUgx = commissions
      .filter((c) => c.status !== 'cancelled')
      .reduce((s, c) => s + Number(c.commissionUgx || 0), 0);

    return {
      totalAmbassadors: ambassadors.filter((a) => a.referralCount > 0 || a.totalEarnedUgx > 0).length,
      totalReferrals: referrals.length,
      totalCommissionsPaidUgx,
      totalSuccessfulPurchases: commissions.filter((c) => c.status !== 'cancelled').length,
      pendingWithdrawalsCount: pendingWithdrawals.length,
      pendingWithdrawalsTotalUgx: pendingWithdrawals.reduce((s, w) => s + Number(w.amountUgx || 0), 0),
      ambassadors,
      referrals,
      commissions,
      withdrawals,
      auditLogs,
    };
  }

}

export const db = new Database();
