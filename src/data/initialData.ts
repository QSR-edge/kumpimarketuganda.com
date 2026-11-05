import { Category, PlatformSettings, Advertisement, WantedRequest } from '../types';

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
  heroNotice: 'Notice: Platform requires small publication fee (UGX 5,000) to stop spam & fraud. Ads stay visible for 30 days. Buyers contact sellers directly with zero middleman fees.',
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

export const INITIAL_LISTINGS: Advertisement[] = [
  {
    id: 'ad_laptop_pro_001',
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
    images: ['/assets/images/cat_agriculture_produce_1792597316634.jpg'],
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
    expiresAt: '2026-11-21T08:00:00.000Z',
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
    images: ['/assets/images/cat_vehicle_boda_car_1792597317526.jpg'],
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
    id: 'ad_kampala_galaxy_s24',
    sellerId: 'user_seller_tech',
    sellerName: 'Dennis Okello',
    sellerPhone: '+256 772 450 120',
    sellerWhatsapp: '256772450120',
    sellerVerified: true,
    categoryId: 'cat_phones',
    categoryName: 'Phones and accessories',
    subcategory: 'Smartphones',
    title: 'Samsung Galaxy S24 Ultra 512GB Titanium Black (Dual SIM & eSIM)',
    description: 'Brand new in sealed box Samsung Galaxy S24 Ultra 512GB. Comes with built-in S-Pen, Gorilla Armor anti-reflective glass, and 1 year official warranty. Direct import with original fast charger. Inspection welcome at our shop.',
    price: 4350000,
    priceType: 'negotiable',
    condition: 'new',
    district: 'Kampala',
    town: 'Pioneer Mall, Kampala Road',
    images: ['/assets/images/cat_electronics_laptop_1792597315709.jpg'],
    attributes: {
      brand: 'Samsung',
      storage: '512GB',
      warranty: '1 Year'
    },
    status: 'active',
    packageId: 'featured',
    feePaidUgx: 15000,
    viewsCount: 280,
    impressionsCount: 1250,
    phoneClicksCount: 25,
    whatsappClicksCount: 38,
    inquiriesCount: 15,
    favoritesCount: 22,
    sharesCount: 9,
    createdAt: '2026-10-22T09:30:00.000Z',
    expiresAt: '2026-11-22T09:30:00.000Z',
    isPromoted: true
  }
];

export const INITIAL_WANTED_REQUESTS: WantedRequest[] = [
  {
    id: 'wnt_initial_1',
    buyerId: 'usr_buyer_1',
    buyerName: 'Grace Nakato',
    buyerPhone: '+256 701 234 567',
    buyerWhatsapp: '256701234567',
    title: 'Looking for a clean Toyota RAV4 2012-2015 in Kampala',
    description: 'Looking to purchase a well-maintained Toyota RAV4 or Harrier, automatic transmission, clean interior and original engine. Ready to pay immediately in cash after mechanic inspection.',
    categoryId: 'cat_vehicles',
    categoryName: 'Vehicles, cars, trucks & boda bodas',
    district: 'Kampala',
    budgetUgx: 35000000,
    status: 'active',
    createdAt: '2026-10-25T10:00:00.000Z',
    responsesCount: 3
  },
  {
    id: 'wnt_initial_2',
    buyerId: 'usr_buyer_2',
    buyerName: 'Brian Mukasa',
    buyerPhone: '+256 772 987 654',
    buyerWhatsapp: '256772987654',
    title: 'Urgent: Commercial plot 50x100ft along Entebbe Road or Namugongo',
    description: 'Looking for titled commercial or residential 50x100ft land with ready private mailo title, accessible roads and electricity. Serious sellers or agents with direct mandates only.',
    categoryId: 'cat_property',
    categoryName: 'Property, real estate & land',
    district: 'Wakiso',
    budgetUgx: 60000000,
    status: 'active',
    createdAt: '2026-10-26T14:30:00.000Z',
    responsesCount: 5
  },
  {
    id: 'wnt_initial_3',
    buyerId: 'usr_buyer_3',
    buyerName: 'Sarah Namagembe',
    buyerPhone: '+256 750 334 455',
    buyerWhatsapp: '256750334455',
    title: 'Need wholesale supply of 50 bags of Super Rice (Kassanda / Mbale)',
    description: 'Retail grocery shop looking for consistent weekly supplier of high quality sorted rice and beans at wholesale prices delivered in Mukono.',
    categoryId: 'cat_agriculture',
    categoryName: 'Agriculture, produce & livestock',
    district: 'Mukono',
    budgetUgx: 8000000,
    status: 'active',
    createdAt: '2026-10-28T09:15:00.000Z',
    responsesCount: 2
  }
];

