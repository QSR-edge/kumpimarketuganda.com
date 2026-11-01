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
  AdminStats
} from '../src/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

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
  heroNotice: 'Notice: Platform requires small publication fee to stop spam & fraud. Buyers contact sellers directly with zero middleman fees.',
  packages: {
    standard: {
      id: 'standard',
      name: 'Standard Ad',
      tagline: 'Standard public search visibility and direct customer contact',
      feeUgx: 5000,
      durationDays: 30,
      features: ['30 days active listing', 'Direct phone & WhatsApp contact', 'Search & category placement', 'Option to renew for UGX 2,000 after 30 days']
    },
    renew: {
      id: 'renew',
      name: 'Ad Re-subscription',
      tagline: 'Make your expired ad visible again for another 30 days',
      feeUgx: 2000,
      durationDays: 30,
      features: ['30 days renewed public visibility', 'Keep all previous views and inquiries', 'Instant reactivation']
    },
    featured: {
      id: 'featured',
      name: 'Featured Ad',
      tagline: 'High-visibility placement on homepage and top of category search',
      feeUgx: 15000,
      durationDays: 30,
      badge: 'Featured',
      features: ['Priority homepage carousel placement', 'Top of category search results', 'Featured highlight badge', '3x more buyer inquiries on average']
    },
    boosted: {
      id: 'boosted',
      name: 'Boosted Ad',
      tagline: 'Accelerate lead discovery in location and related search matching',
      feeUgx: 10000,
      durationDays: 14,
      badge: 'Boosted',
      features: ['Boosted organic discovery rank', 'Recommended on similar listing pages', '14 days accelerated exposure']
    },
    urgent: {
      id: 'urgent',
      name: 'Urgent Ad',
      tagline: 'Need a fast deal? Highlight your urgency to serious buyers',
      feeUgx: 8000,
      durationDays: 14,
      badge: 'Urgent',
      features: ['Prominent red Urgent badge', 'Listed in Urgent Deals section', 'Special notification to buyers with saved searches']
    },
    business: {
      id: 'business',
      name: 'Business Pro Pack',
      tagline: 'Ideal for established businesses and multi-item suppliers',
      feeUgx: 35000,
      durationDays: 45,
      badge: 'Business Pro',
      features: ['45 days prolonged duration', 'Verified Business badge highlight', 'Dedicated seller showcase on ad page', 'Priority buyer inquiry alerts']
    }
  }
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
    avatarUrl: 'https://api.dicebear.com/7.x/initials/svg?seed=SQ&backgroundColor=059669',
    password: 'findit2026'
  },
  {
    id: 'user_admin',
    name: 'Grace Kyomugisha (Admin)',
    email: 'admin@findit.ug',
    role: 'admin',
    phone: '+256 782 100 000',
    whatsapp: '256782100000',
    district: 'Kampala',
    businessName: 'FindIt Market Administration',
    isVerified: true,
    joinedDate: '2025-01-10',
    avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    password: 'findit2026'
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
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    password: 'findit2026'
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
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    password: 'findit2026'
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
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    password: 'findit2026'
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

const defaultListings: Advertisement[] = [
  {
    id: 'ad_laptop_001',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    sellerPhone: '+256 772 450 120',
    sellerWhatsapp: '256772450120',
    sellerVerified: true,
    categoryId: 'cat_electronics',
    categoryName: 'Electronics and computers',
    subcategory: 'Laptops',
    title: 'Apple MacBook Pro 14" M2 Pro (16GB RAM, 512GB SSD) - Space Gray',
    description: 'Barely used MacBook Pro 14 with Apple M2 Pro chip. Battery health is at 98% (only 34 cycles). Includes original 67W MagSafe 3 fast charger and box. Excellent machine for software engineers, video editors, and designers. Tested and ready for inspection at our shop in Nakawa.',
    price: 4800000,
    priceType: 'negotiable',
    condition: 'used_like_new',
    district: 'Kampala',
    town: 'Nakawa',
    images: ['/assets/images/cat_electronics_laptop_1792597315709.jpg'],
    attributes: {
      brand: 'Apple',
      model: 'MacBook Pro 14" M2 Pro',
      ram: '16GB',
      storage: '512GB SSD',
      warranty: '3 Months'
    },
    status: 'active',
    packageId: 'featured',
    feePaidUgx: 15000,
    viewsCount: 312,
    impressionsCount: 1420,
    phoneClicksCount: 28,
    whatsappClicksCount: 35,
    inquiriesCount: 14,
    favoritesCount: 19,
    sharesCount: 8,
    createdAt: '2026-10-18T10:00:00.000Z',
    expiresAt: '2026-11-18T10:00:00.000Z',
    isPromoted: true
  },
  {
    id: 'ad_agri_coffee_002',
    sellerId: 'user_seller_agri',
    sellerName: 'Joseph Mwesigwa',
    sellerPhone: '+256 701 889 340',
    sellerWhatsapp: '256701889340',
    sellerVerified: true,
    categoryId: 'cat_agriculture',
    categoryName: 'Agriculture and farm produce',
    subcategory: 'Coffee & Cocoa',
    title: 'Grade AA Dried Organic Arabica Coffee Beans - 50kg Bags in Stock',
    description: 'High-altitude Arabica coffee beans carefully dried on raised beds in Western Uganda. Moisture content certified at 11.5%, clean screen 18 sorted beans. Suitable for local roasters, exporters, and wholesale buyers. 120 bags available for immediate loading in Mbarara.',
    price: 420000,
    priceType: 'fixed',
    condition: 'new',
    district: 'Mbarara',
    town: 'Kakoba',
    images: ['/assets/images/cat_agriculture_produce_1792597316634.jpg'],
    attributes: {
      produceType: 'Arabica Coffee Beans Grade AA',
      quantityAvailable: '120 Bags (50kg each)',
      minimumOrder: '5 Bags',
      pickupDistrict: 'Mbarara City Hub'
    },
    status: 'active',
    packageId: 'standard',
    feePaidUgx: 5000,
    viewsCount: 184,
    impressionsCount: 860,
    phoneClicksCount: 17,
    whatsappClicksCount: 21,
    inquiriesCount: 9,
    favoritesCount: 11,
    sharesCount: 5,
    createdAt: '2026-10-19T08:30:00.000Z',
    expiresAt: '2026-11-19T08:30:00.000Z'
  },
  {
    id: 'ad_vehicle_rav4_003',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    sellerPhone: '+256 772 450 120',
    sellerWhatsapp: '256772450120',
    sellerVerified: true,
    categoryId: 'cat_vehicles',
    categoryName: 'Vehicles and motorcycles',
    subcategory: 'Cars & SUVs',
    title: 'Toyota RAV4 Hybrid 2020 Model (Clean Japanese Import, Registration UBF)',
    description: 'Silver metallic 2020 Toyota RAV4 AWD Hybrid in pristine condition. Features lane keep assist, radar cruise control, leather interior, alloy rims, reverse camera, and pristine hybrid battery pack. Fuel economy up to 22 km/L. Tax cleared with valid logbook ready for direct transfer.',
    price: 115000000,
    priceType: 'negotiable',
    condition: 'used_like_new',
    district: 'Kampala',
    town: 'Central Division',
    images: ['/assets/images/cat_vehicle_boda_car_1792597317526.jpg'],
    attributes: {
      make: 'Toyota',
      model: 'RAV4 Hybrid AWD',
      year: 2020,
      mileage: 42500,
      transmission: 'Automatic',
      fuelType: 'Hybrid'
    },
    status: 'active',
    packageId: 'standard',
    feePaidUgx: 5000,
    viewsCount: 520,
    impressionsCount: 2150,
    phoneClicksCount: 43,
    whatsappClicksCount: 62,
    inquiriesCount: 26,
    favoritesCount: 47,
    sharesCount: 19,
    createdAt: '2026-10-17T14:15:00.000Z',
    expiresAt: '2026-11-17T14:15:00.000Z',
    isPromoted: false
  },
  {
    id: 'ad_solar_system_004',
    sellerId: 'user_seller_agri',
    sellerName: 'Joseph Mwesigwa',
    sellerPhone: '+256 701 889 340',
    sellerWhatsapp: '256701889340',
    sellerVerified: true,
    categoryId: 'cat_furniture',
    categoryName: 'Furniture and home appliances',
    subcategory: 'Solar Power Systems',
    title: '5kW Pure Sine Wave Solar Hybrid Inverter + Lithium LiFePO4 Battery Combo',
    description: 'Complete commercial & residential solar power solution. Includes 5000W 48V hybrid inverter with built-in 80A MPPT charge controller, 100Ah 48V Lithium battery, and 6x 450W Tier-1 Mono PERC solar panels. Powers fridge, TVs, security lighting, borehole pump, and computers without blackout interruptions. Professional technician installation included.',
    price: 12500000,
    priceType: 'negotiable',
    condition: 'new',
    district: 'Jinja',
    town: 'Jinja Central',
    images: ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
    attributes: {
      material: 'Grade A Monocrystalline & Aluminum Enclosure',
      powerSource: 'Solar DC'
    },
    status: 'active',
    packageId: 'business',
    feePaidUgx: 35000,
    viewsCount: 260,
    impressionsCount: 1100,
    phoneClicksCount: 22,
    whatsappClicksCount: 31,
    inquiriesCount: 11,
    favoritesCount: 28,
    sharesCount: 7,
    createdAt: '2026-10-16T11:45:00.000Z',
    expiresAt: '2026-12-01T11:45:00.000Z',
    isPromoted: true
  },
  {
    id: 'ad_kampala_urgent_iphone',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    sellerPhone: '+256 772 450 120',
    sellerWhatsapp: '256772450120',
    sellerVerified: true,
    categoryId: 'cat_phones',
    categoryName: 'Phones and accessories',
    subcategory: 'Smartphones',
    title: 'iPhone 15 Pro Max 256GB Natural Titanium (Quick Sale Urgent Deal)',
    description: 'Factory unlocked iPhone 15 Pro Max 256GB in pristine condition. Battery health 99%, includes original USB-C braided cable, screen guard pre-installed, and shockproof silicone case. Selling urgently to clear shop stock. Buyer welcome to inspect and run Apple diagnostics in Kampala.',
    price: 3950000,
    priceType: 'negotiable',
    condition: 'used_like_new',
    district: 'Kampala',
    town: 'Pioneer Mall, Kampala Road',
    images: ['/assets/images/cat_electronics_laptop_1792597315709.jpg'],
    attributes: {
      brand: 'Apple',
      storage: '256GB',
      simType: 'eSIM + Physical SIM'
    },
    status: 'active',
    packageId: 'standard',
    feePaidUgx: 5000,
    viewsCount: 440,
    impressionsCount: 1890,
    phoneClicksCount: 39,
    whatsappClicksCount: 54,
    inquiriesCount: 18,
    favoritesCount: 32,
    sharesCount: 12,
    createdAt: '2026-10-20T12:00:00.000Z',
    expiresAt: '2026-11-03T12:00:00.000Z',
    isPromoted: true
  },
  {
    id: 'ad_kampala_sofa',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    sellerPhone: '+256 772 450 120',
    sellerWhatsapp: '256772450120',
    sellerVerified: true,
    categoryId: 'cat_furniture',
    categoryName: 'Furniture and home appliances',
    subcategory: 'Living Room Sets',
    title: 'Modern 6-Seater Modular Fabric Corner Sofa with Coffee Table',
    description: 'High-density orthopedic foam corner sectional sofa upholstered in stain-resistant slate grey linen fabric. Sturdy treated hardwood inner frame. Free delivery within Kampala & Wakiso.',
    price: 2400000,
    priceType: 'negotiable',
    condition: 'new',
    district: 'Kampala',
    town: 'Ntinda Industrial Area',
    images: ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
    attributes: {
      material: 'Treated Eucalyptus Wood & Washable Linen',
      powerSource: 'Not Applicable'
    },
    status: 'active',
    packageId: 'standard',
    feePaidUgx: 5000,
    viewsCount: 135,
    impressionsCount: 620,
    phoneClicksCount: 11,
    whatsappClicksCount: 18,
    inquiriesCount: 6,
    favoritesCount: 14,
    sharesCount: 3,
    createdAt: '2026-10-19T15:20:00.000Z',
    expiresAt: '2026-11-19T15:20:00.000Z',
    isPromoted: false
  },
  {
    id: 'ad_lira_featured_tractor',
    sellerId: 'user_seller_agri',
    sellerName: 'Joseph Mwesigwa',
    sellerPhone: '+256 701 889 340',
    sellerWhatsapp: '256701889340',
    sellerVerified: true,
    categoryId: 'cat_vehicles',
    categoryName: 'Vehicles and motorcycles',
    subcategory: 'Tractors & Machinery',
    title: 'Massey Ferguson 375 4WD Heavy Tractor (Ready for Farming in Lira)',
    description: 'Heavy duty 75HP 4-wheel drive tractor with brand new 3-disc plough and rotary tiller. Engine fully serviced with new filters and Perkins original injectors. Hydraulic lift and PTO inspected. Located in Lira City industrial park, ideal for large commercial grain, sunflower, and soya farms in Northern Uganda.',
    price: 68000000,
    priceType: 'negotiable',
    condition: 'used_good',
    district: 'Lira',
    town: 'Lira Industrial Area, Obote Avenue',
    images: ['/assets/images/cat_vehicle_boda_car_1792597317526.jpg'],
    attributes: {
      make: 'Massey Ferguson',
      model: 'MF 375 4WD',
      year: 2021,
      mileage: 1800,
      transmission: 'Manual',
      fuelType: 'Diesel'
    },
    status: 'active',
    packageId: 'featured',
    feePaidUgx: 15000,
    viewsCount: 610,
    impressionsCount: 2450,
    phoneClicksCount: 52,
    whatsappClicksCount: 68,
    inquiriesCount: 29,
    favoritesCount: 41,
    sharesCount: 17,
    createdAt: '2026-10-20T09:30:00.000Z',
    expiresAt: '2026-11-20T09:30:00.000Z',
    isPromoted: true
  },
  {
    id: 'ad_lira_boosted_solar',
    sellerId: 'user_seller_agri',
    sellerName: 'Joseph Mwesigwa',
    sellerPhone: '+256 701 889 340',
    sellerWhatsapp: '256701889340',
    sellerVerified: true,
    categoryId: 'cat_furniture',
    categoryName: 'Furniture and home appliances',
    subcategory: 'Solar Power Systems',
    title: '3kVA Solar Powered Submersible Water Pump Combo for Farms in Lira',
    description: 'High-volume submersible solar borehole pump with 4x 400W Mono-PERC solar panels, MPPT controller, and float sensor. Delivers up to 6,000 liters/hour for irrigation, poultry, and dairy farms. Stationed in Lira City with professional technician team ready for farm installation.',
    price: 8200000,
    priceType: 'negotiable',
    condition: 'new',
    district: 'Lira',
    town: 'Lira City Centre',
    images: ['/src/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
    attributes: {
      material: 'Stainless Steel Impeller & Anodized Rack',
      powerSource: 'Solar DC'
    },
    status: 'active',
    packageId: 'standard',
    feePaidUgx: 5000,
    viewsCount: 380,
    impressionsCount: 1650,
    phoneClicksCount: 34,
    whatsappClicksCount: 46,
    inquiriesCount: 17,
    favoritesCount: 26,
    sharesCount: 9,
    createdAt: '2026-10-19T11:15:00.000Z',
    expiresAt: '2026-11-19T11:15:00.000Z',
    isPromoted: false
  },
  {
    id: 'ad_lira_urgent_sunflower',
    sellerId: 'user_seller_agri',
    sellerName: 'Joseph Mwesigwa',
    sellerPhone: '+256 701 889 340',
    sellerWhatsapp: '256701889340',
    sellerVerified: true,
    categoryId: 'cat_agriculture',
    categoryName: 'Agriculture and farm produce',
    subcategory: 'Grains & Cereals',
    title: '200 Bags High Oil-Yield Dried Sunflower Seeds in Lira Hub',
    description: 'Clean sorted sunflower seeds with 42% certified vegetable oil content, dried to 9.2% moisture level. Packed in 70kg gunny bags. Warehouse pickup ready in Lira. Price negotiable for full trailer load pickup.',
    price: 185000,
    priceType: 'negotiable',
    condition: 'new',
    district: 'Lira',
    town: 'Railway Quarters, Lira',
    images: ['/src/assets/images/cat_agriculture_produce_1792597316634.jpg'],
    attributes: {
      produceType: 'Hybrid High-Oil Sunflower Seed',
      quantityAvailable: '200 Bags (70kg each)',
      minimumOrder: '10 Bags',
      pickupDistrict: 'Lira City Warehouse'
    },
    status: 'active',
    packageId: 'standard',
    feePaidUgx: 5000,
    viewsCount: 512,
    impressionsCount: 2100,
    phoneClicksCount: 48,
    whatsappClicksCount: 65,
    inquiriesCount: 24,
    favoritesCount: 35,
    sharesCount: 15,
    createdAt: '2026-10-21T08:00:00.000Z',
    expiresAt: '2026-11-04T08:00:00.000Z',
    isPromoted: false
  },
  {
    id: 'ad_lira_standard_boda',
    sellerId: 'user_seller_agri',
    sellerName: 'Joseph Mwesigwa',
    sellerPhone: '+256 701 889 340',
    sellerWhatsapp: '256701889340',
    sellerVerified: true,
    categoryId: 'cat_vehicles',
    categoryName: 'Vehicles and motorcycles',
    subcategory: 'Motorcycles & Boda Bodas',
    title: 'Bajaj Boxer BM150 X Heavy Motorcycle (Luggage Carrier Installed)',
    description: 'Well-maintained 2023 Bajaj Boxer 150cc motorcycle. Equipped with reinforced farm luggage carrier, heavy front shock guards, and new tubeless tyres. Valid yellow logbook in seller name. In Lira City.',
    price: 3400000,
    priceType: 'negotiable',
    condition: 'used_good',
    district: 'Lira',
    town: 'Lira Main Market area',
    images: ['/src/assets/images/cat_vehicle_boda_car_1792597317526.jpg'],
    attributes: {
      make: 'Bajaj',
      model: 'Boxer BM150 X',
      year: 2023,
      mileage: 14200,
      transmission: 'Manual',
      fuelType: 'Petrol'
    },
    status: 'active',
    packageId: 'standard',
    feePaidUgx: 5000,
    viewsCount: 160,
    impressionsCount: 710,
    phoneClicksCount: 14,
    whatsappClicksCount: 19,
    inquiriesCount: 8,
    favoritesCount: 12,
    sharesCount: 4,
    createdAt: '2026-10-18T16:45:00.000Z',
    expiresAt: '2026-11-18T16:45:00.000Z',
    isPromoted: false
  },
  {
    id: 'ad_gulu_boosted_land',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    sellerPhone: '+256 772 450 120',
    sellerWhatsapp: '256772450120',
    sellerVerified: true,
    categoryId: 'cat_land',
    categoryName: 'Land and plots',
    subcategory: 'Commercial Highway Land',
    title: '1.5 Acres Commercial Freehold Land along Gulu-Lira Highway',
    description: 'Prime surveyed commercial land located directly on tarmac along the Gulu-Lira transport corridor. Freehold title deed ready. Piped water and 3-phase Umeme electricity already on site. Suitable for petrol station, grain silo warehouse, hotel, or school.',
    price: 95000000,
    priceType: 'negotiable',
    condition: 'not_applicable',
    district: 'Gulu',
    town: 'Bardege-Layibi Division, Gulu',
    images: ['/src/assets/images/cat_agriculture_produce_1792597316634.jpg'],
    attributes: {
      plotSize: '1.5 Acres Surveyed',
      tenureType: 'Freehold Title Ready',
      waterPowerDistance: 'On Site (Power & Piped Water)'
    },
    status: 'active',
    packageId: 'standard',
    feePaidUgx: 5000,
    viewsCount: 310,
    impressionsCount: 1350,
    phoneClicksCount: 27,
    whatsappClicksCount: 38,
    inquiriesCount: 15,
    favoritesCount: 22,
    sharesCount: 8,
    createdAt: '2026-10-17T10:00:00.000Z',
    expiresAt: '2026-11-17T10:00:00.000Z',
    isPromoted: false
  }
];

const defaultPayments: PaymentTransaction[] = [
  {
    id: 'pay_txn_001',
    reference: 'MOMO-UG-9842103',
    listingId: 'ad_laptop_001',
    listingTitle: 'Apple MacBook Pro 14" M2 Pro (16GB RAM, 512GB SSD) - Space Gray',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    amountUgx: 15000,
    currency: 'UGX',
    provider: 'mtn_momo',
    accountOrPhone: '+256 772 450 120',
    status: 'successful',
    packageId: 'featured',
    packageName: 'Featured Ad',
    idempotencyKey: 'idem_lap_feat_01',
    createdAt: '2026-10-18T09:58:12.000Z',
    completedAt: '2026-10-18T09:59:04.000Z',
    receiptNumber: 'RCP-2026-08192',
    notes: 'MTN Mobile Money verified via push prompt'
  },
  {
    id: 'pay_txn_002',
    reference: 'AIRTEL-UG-319582',
    listingId: 'ad_agri_coffee_002',
    listingTitle: 'Grade AA Dried Organic Arabica Coffee Beans - 50kg Bags in Stock',
    sellerId: 'user_seller_agri',
    sellerName: 'Joseph Mwesigwa',
    amountUgx: 5000,
    currency: 'UGX',
    provider: 'airtel_money',
    accountOrPhone: '+256 701 889 340',
    status: 'successful',
    packageId: 'standard',
    packageName: 'Standard Ad',
    idempotencyKey: 'idem_agri_std_02',
    createdAt: '2026-10-19T08:28:44.000Z',
    completedAt: '2026-10-19T08:29:30.000Z',
    receiptNumber: 'RCP-2026-08244',
    notes: 'Airtel Money USSD payment completed'
  },
  {
    id: 'pay_txn_003',
    reference: 'MOMO-UG-7182930',
    listingId: 'ad_vehicle_rav4_003',
    listingTitle: 'Toyota RAV4 Hybrid 2020 Model (Clean Japanese Import, Registration UBF)',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    amountUgx: 10000,
    currency: 'UGX',
    provider: 'mtn_momo',
    accountOrPhone: '+256 772 450 120',
    status: 'successful',
    packageId: 'boosted',
    packageName: 'Boosted Ad',
    idempotencyKey: 'idem_rav4_boost_03',
    createdAt: '2026-10-17T14:12:05.000Z',
    completedAt: '2026-10-17T14:13:19.000Z',
    receiptNumber: 'RCP-2026-08115'
  },
  {
    id: 'pay_txn_004',
    reference: 'CARD-UG-441829',
    listingId: 'ad_solar_system_004',
    listingTitle: '5kW Pure Sine Wave Solar Hybrid Inverter + Lithium LiFePO4 Battery Combo',
    sellerId: 'user_seller_agri',
    sellerName: 'Joseph Mwesigwa',
    amountUgx: 35000,
    currency: 'UGX',
    provider: 'card',
    accountOrPhone: 'Visa ending 4892',
    status: 'successful',
    packageId: 'business',
    packageName: 'Business Pro Pack',
    idempotencyKey: 'idem_solar_biz_04',
    createdAt: '2026-10-16T11:41:00.000Z',
    completedAt: '2026-10-16T11:42:15.000Z',
    receiptNumber: 'RCP-2026-08088'
  }
];

const defaultWantedRequests: WantedRequest[] = [
  {
    id: 'wnt_001',
    buyerId: 'user_buyer_sarah',
    buyerName: 'Sarah Namubiru',
    buyerPhone: '+256 755 990 114',
    buyerWhatsapp: '256755990114',
    title: 'Looking for a gently used Dell XPS or ThinkPad laptop under UGX 1.8M',
    description: 'Need a reliable laptop for remote university coursework and digital marketing. Core i5 or i7, at least 8GB RAM and SSD storage. Can inspect and pay cash in Kampala or Kira/Wakiso.',
    categoryId: 'cat_electronics',
    categoryName: 'Electronics and computers',
    district: 'Kampala',
    budgetUgx: 1800000,
    status: 'active',
    createdAt: '2026-10-20T12:00:00.000Z',
    responsesCount: 3
  },
  {
    id: 'wnt_002',
    buyerId: 'user_buyer_sarah',
    buyerName: 'Sarah Namubiru',
    buyerPhone: '+256 755 990 114',
    title: 'Urgent: In need of 40 bags of dry white maize in Lira or Gulu',
    description: 'Wholesale buyer looking for well-dried, clean grain maize. Moisture below 13%. Need loading arrangements this week.',
    categoryId: 'cat_agriculture',
    categoryName: 'Agriculture and farm produce',
    district: 'Lira',
    budgetUgx: 3600000,
    status: 'active',
    createdAt: '2026-10-19T15:20:00.000Z',
    responsesCount: 2
  }
];

const defaultConversations: Conversation[] = [
  {
    id: 'conv_001',
    listingId: 'ad_laptop_001',
    listingTitle: 'Apple MacBook Pro 14" M2 Pro (16GB RAM, 512GB SSD) - Space Gray',
    listingPrice: 4800000,
    buyerId: 'user_buyer_sarah',
    buyerName: 'Sarah Namubiru',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    updatedAt: '2026-10-20T16:45:00.000Z',
    messages: [
      {
        id: 'msg_1',
        senderId: 'user_buyer_sarah',
        senderName: 'Sarah Namubiru',
        text: 'Hello Dennis! Is this MacBook Pro still available? Could you consider UGX 4,500,000 for cash payment upon inspection tomorrow?',
        timestamp: '2026-10-20T16:30:00.000Z'
      },
      {
        id: 'msg_2',
        senderId: 'user_seller_tech',
        senderName: 'Dennis Okello',
        text: 'Good day Sarah. Yes, it is available and spotless. Lowest I can do is UGX 4,650,000 including a free USB-C hub adapter. You are welcome to inspect it at Nakawa Innovation House.',
        timestamp: '2026-10-20T16:45:00.000Z'
      }
    ]
  }
];

const defaultReports: ListingReport[] = [
  {
    id: 'rep_001',
    listingId: 'ad_laptop_001',
    listingTitle: 'Apple MacBook Pro 14" M2 Pro',
    reporterId: 'user_buyer_sarah',
    reporterName: 'System Verification Bot',
    reason: 'other',
    details: 'Automated test sanity check: Listing verified authentic with serial check.',
    status: 'reviewed',
    createdAt: '2026-10-18T10:05:00.000Z',
    adminNotes: 'Confirmed authentic serial and verified shop location.'
  }
];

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
        for (const def of defaultListings) {
          if (!existingIds.has(def.id)) {
            raw.listings.push(def);
            modified = true;
          }
        }
        // STRICT ZERO-STORAGE WASTE: Purge any unpaid listings where status is awaiting_payment and feePaidUgx is 0
        const beforeCount = (raw.listings || []).length;
        raw.listings = (raw.listings || []).filter((l: any) => !(l.status === 'awaiting_payment' && (!l.feePaidUgx || l.feePaidUgx === 0)));
        if (raw.listings.length !== beforeCount) {
          modified = true;
        }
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
      searchLogs: []
    };
    this.saveData(initialData);
    return initialData;
  }

  private persistTimeout: NodeJS.Timeout | null = null;

  private saveData(data: DatabaseSchema) {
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
    return this.data.settings;
  }

  updateSettings(patch: Partial<PlatformSettings>, actor: User): PlatformSettings {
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
    return this.data.settings;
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

    if (filters?.category) {
      const catFilter = filters.category.toLowerCase();
      results = results.filter(
        a => a.categoryId === filters.category || a.categoryName.toLowerCase().includes(catFilter)
      );
    }

    if (filters?.district && filters.district !== 'all') {
      const distFilter = filters.district.toLowerCase().trim();
      results = results.filter(a => {
        const adDist = a.district.toLowerCase();
        return adDist === distFilter || adDist.includes(distFilter) || distFilter.includes(adDist);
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
        const text = `${a.title} ${a.description} ${a.categoryName} ${a.subcategory} ${a.district} ${Object.values(a.attributes).join(' ')}`.toLowerCase();
        return tokens.some(token => text.includes(token));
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

  createListing(draft: Omit<Advertisement, 'id' | 'viewsCount' | 'impressionsCount' | 'phoneClicksCount' | 'whatsappClicksCount' | 'inquiriesCount' | 'favoritesCount' | 'sharesCount' | 'createdAt' | 'expiresAt'>): Advertisement {
    const now = new Date();
    const pkg = this.data.settings.packages[draft.packageId] || this.data.settings.packages.standard;
    const expires = new Date(now.getTime() + (pkg.durationDays || 30) * 86400000);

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
      isPromoted: draft.packageId === 'featured' || draft.packageId === 'boosted' || draft.packageId === 'business'
    };

    this.data.listings.unshift(newAd);
    this.persist();
    return newAd;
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

  /**
   * Automatically and permanently purges listings from the database if they have been
   * expired for 3 or more days (3-day post-expiration auto-deletion rule).
   */
  purgeExpiredListings(): number {
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const initialCount = this.data.listings.length;
    const purged: Advertisement[] = [];

    this.data.listings = this.data.listings.filter(ad => {
      if (!ad.expiresAt) return true;
      const expMs = new Date(ad.expiresAt).getTime();
      if (isNaN(expMs)) return true;
      // Auto-delete if 3 full days have elapsed since expiration date
      if (now >= expMs + threeDaysMs) {
        purged.push(ad);
        return false;
      }
      return true;
    });

    if (purged.length > 0) {
      purged.forEach(ad => {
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

    return initialCount - this.data.listings.length;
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
        ad.isPromoted = txn.packageId === 'featured' || txn.packageId === 'boosted' || txn.packageId === 'business';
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

  addAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'>) {
    const entry: AuditLog = {
      ...log,
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString()
    };
    this.data.auditLogs.unshift(entry);
    if (this.data.auditLogs.length > 300) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 300);
    }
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
}

export const db = new Database();
