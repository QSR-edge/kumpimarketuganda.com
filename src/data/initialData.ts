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
      { name: 'model', label: 'Model', type: 'text', required: true },
      { name: 'processor', label: 'Processor', type: 'text' },
      { name: 'ram', label: 'RAM', type: 'select', options: ['4 GB', '8 GB', '16 GB', '32 GB', '64 GB'] },
      { name: 'storage', label: 'Storage', type: 'select', options: ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB'] },
      { name: 'screenSize', label: 'Screen Size', type: 'text', unit: 'inches' },
      { name: 'operatingSystem', label: 'Operating System', type: 'text' },
      { name: 'warranty', label: 'Warranty', type: 'select', options: ['No warranty', 'Seller warranty', 'Manufacturer warranty'] }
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
      { name: 'model', label: 'Model', type: 'text', required: true },
      { name: 'storage', label: 'Storage', type: 'select', options: ['16 GB', '32 GB', '64 GB', '128 GB', '256 GB', '512 GB', '1 TB'] },
      { name: 'ram', label: 'RAM', type: 'select', options: ['2 GB', '3 GB', '4 GB', '6 GB', '8 GB', '12 GB', '16 GB'] },
      { name: 'network', label: 'Network', type: 'select', options: ['2G', '3G', '4G LTE', '5G'] },
      { name: 'screenCondition', label: 'Screen Condition', type: 'select', options: ['Excellent', 'Good', 'Cracked', 'Has scratches'] },
      { name: 'batteryHealth', label: 'Battery Health', type: 'text', unit: '%' },
      { name: 'warranty', label: 'Warranty', type: 'select', options: ['No warranty', 'Seller warranty', 'Manufacturer warranty'] }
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
      { name: 'model', label: 'Model', type: 'text', required: true },
      { name: 'year', label: 'Year of Manufacture', type: 'number', required: true },
      { name: 'mileage', label: 'Mileage', type: 'number', unit: 'km' },
      { name: 'fuelType', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric'] },
      { name: 'transmission', label: 'Transmission', type: 'select', options: ['Automatic', 'Manual', 'Semi-automatic'] },
      { name: 'engineCapacity', label: 'Engine Capacity', type: 'text', unit: 'cc' },
      { name: 'bodyType', label: 'Body Type', type: 'select', options: ['Sedan', 'SUV', 'Hatchback', 'Wagon', 'Pickup', 'Van', 'Truck', 'Motorcycle', 'Other'] },
      { name: 'registrationStatus', label: 'Registration Status', type: 'select', options: ['Registered in Uganda', 'Foreign registration', 'Not registered'] }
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
      { name: 'propertyType', label: 'Property Type', type: 'select', required: true, options: ['House', 'Apartment', 'Condominium', 'Commercial building', 'Warehouse', 'Office space', 'Other'] },
      { name: 'bedrooms', label: 'Bedrooms', type: 'number' },
      { name: 'bathrooms', label: 'Bathrooms', type: 'number' },
      { name: 'landSize', label: 'Land Size', type: 'text' },
      { name: 'floorArea', label: 'Floor Area', type: 'text', unit: 'sqm' },
      { name: 'titleDeed', label: 'Land Title / Ownership', type: 'select', options: ['Mailo title', 'Freehold', 'Leasehold', 'Customary', 'Not specified'] },
      { name: 'utilities', label: 'Utilities', type: 'text' }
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
      { name: 'propertyType', label: 'Property Type', type: 'select', required: true, options: ['Single room', 'Self-contained room', 'Apartment', 'House', 'Shop', 'Office', 'Short-stay accommodation'] },
      { name: 'rentPeriod', label: 'Rent Frequency', type: 'select', required: true, options: ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Annually'] },
      { name: 'bedrooms', label: 'Bedrooms', type: 'number' },
      { name: 'bathrooms', label: 'Bathrooms', type: 'number' },
      { name: 'furnished', label: 'Furnishing', type: 'select', options: ['Furnished', 'Semi-furnished', 'Unfurnished'] },
      { name: 'deposit', label: 'Security Deposit', type: 'number', unit: 'UGX' },
      { name: 'availableFrom', label: 'Available From', type: 'text' }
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
      { name: 'plotSize', label: 'Plot Size / Dimensions', type: 'text', required: true },
      { name: 'landTenure', label: 'Land Tenure', type: 'select', required: true, options: ['Mailo', 'Freehold', 'Leasehold', 'Customary'] },
      { name: 'titleStatus', label: 'Title Status', type: 'select', options: ['Ready title', 'Title available for transfer', 'Processing title', 'No title'] },
      { name: 'landUse', label: 'Suitable Use', type: 'select', options: ['Residential', 'Commercial', 'Agricultural', 'Industrial', 'Mixed use'] },
      { name: 'roadAccess', label: 'Road Access', type: 'select', options: ['Tarmac road', 'Murram road', 'Access road', 'No direct road access'] },
      { name: 'utilities', label: 'Nearby Utilities', type: 'text' },
      { name: 'topography', label: 'Terrain', type: 'select', options: ['Flat', 'Sloping', 'Mixed'] }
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
    fields: [
      { name: 'itemType', label: 'Item Type', type: 'select', required: true, options: ['Sofa', 'Bed', 'Mattress', 'Dining set', 'Wardrobe', 'Refrigerator', 'Freezer', 'Cooker', 'Washing machine', 'Other'] },
      { name: 'brand', label: 'Brand', type: 'text' },
      { name: 'material', label: 'Main Material', type: 'text' },
      { name: 'dimensions', label: 'Dimensions', type: 'text' },
      { name: 'powerSource', label: 'Power Source', type: 'select', options: ['Electric', 'Gas', 'Solar', 'Manual', 'Not applicable'] },
      { name: 'warranty', label: 'Warranty', type: 'select', options: ['No warranty', 'Seller warranty', 'Manufacturer warranty'] }
    ]
  },
  {
    id: 'cat_agriculture',
    name: 'Agriculture and farm produce',
    slug: 'agriculture-produce',
    icon: 'Wheat',
    description: 'Grain cereals, wholesale coffee, matooke, sunflower, and dairy',
    listingFeeUgx: 5000,
    subcategories: ['Maize & Cereals', 'Beans & Pulses', 'Coffee & Cocoa', 'Animal Feeds'],
    fields: [
      { name: 'produceType', label: 'Produce Type', type: 'select', required: true, options: ['Maize', 'Beans', 'Rice', 'Coffee', 'Matooke', 'Cassava', 'Groundnuts', 'Sunflower', 'Vegetables', 'Fruits', 'Dairy', 'Other'] },
      { name: 'quantity', label: 'Quantity Available', type: 'number', required: true },
      { name: 'unit', label: 'Unit of Sale', type: 'select', required: true, options: ['kg', '50 kg bag', '100 kg bag', 'Tonne', 'Litre', 'Crate', 'Bunch', 'Sack', 'Other'] },
      { name: 'harvestDate', label: 'Harvest / Production Date', type: 'text' },
      { name: 'qualityGrade', label: 'Quality / Grade', type: 'select', options: ['Premium', 'Grade 1', 'Grade 2', 'Standard', 'Not graded'] },
      { name: 'supplyType', label: 'Supply Type', type: 'select', options: ['Retail', 'Wholesale', 'Both'] }
    ]
  },
  {
    id: 'cat_livestock',
    name: 'Livestock and poultry',
    slug: 'livestock-poultry',
    icon: 'Egg',
    description: 'Dairy cattle, goats, Kuroiler chicken, pigs, and fish fingerlings',
    listingFeeUgx: 5000,
    subcategories: ['Dairy Cattle & Bulls', 'Boer & Local Goats', 'Layers & Broilers', 'Pigs & Piglets'],
    fields: [
      { name: 'animalType', label: 'Animal / Bird Type', type: 'select', required: true, options: ['Cattle', 'Goats', 'Sheep', 'Pigs', 'Chicken', 'Ducks', 'Turkeys', 'Fish', 'Other'] },
      { name: 'breed', label: 'Breed', type: 'text' },
      { name: 'age', label: 'Age', type: 'text' },
      { name: 'sex', label: 'Sex', type: 'select', options: ['Male', 'Female', 'Mixed'] },
      { name: 'quantity', label: 'Number Available', type: 'number', required: true },
      { name: 'vaccinationStatus', label: 'Vaccination Status', type: 'select', options: ['Vaccinated', 'Not vaccinated', 'Partially vaccinated', 'Unknown'] },
      { name: 'productionPurpose', label: 'Purpose', type: 'select', options: ['Breeding', 'Meat', 'Milk', 'Eggs', 'Pets', 'Other'] }
    ]
  },
  {
    id: 'cat_construction',
    name: 'Building and construction materials',
    slug: 'building-construction',
    icon: 'Hammer',
    description: 'Cement, iron sheets, timber, steel bars, sand, and aggregates',
    listingFeeUgx: 5000,
    subcategories: ['Cement & Aggregates', 'Iron Sheets & Roofing', 'Steel & Rebars', 'Treated Timber'],
    fields: [
      { name: 'materialType', label: 'Material Type', type: 'select', required: true, options: ['Cement', 'Iron sheets', 'Steel bars', 'Timber', 'Sand', 'Bricks', 'Tiles', 'Paint', 'Aggregates', 'Plumbing', 'Electrical', 'Other'] },
      { name: 'brand', label: 'Brand / Manufacturer', type: 'text' },
      { name: 'grade', label: 'Grade / Specification', type: 'text' },
      { name: 'quantity', label: 'Quantity Available', type: 'number' },
      { name: 'unit', label: 'Unit of Sale', type: 'select', options: ['Piece', 'Bag', 'Bundle', 'Metre', 'Cubic metre', 'Tonne', 'Load', 'Other'] },
      { name: 'deliveryAvailable', label: 'Delivery Available', type: 'select', options: ['Yes', 'No', 'Discuss with seller'] }
    ]
  },
  {
    id: 'cat_jobs',
    name: 'Jobs and commercial services',
    slug: 'jobs-services',
    icon: 'Briefcase',
    description: 'Employment openings, transport, logistics, and professional trades',
    listingFeeUgx: 5000,
    subcategories: ['Job Vacancies', 'Transport & Trucking', 'Carpentry & Electrical', 'Plumbing & Construction'],
    fields: [
      { name: 'serviceType', label: 'Service / Job Type', type: 'select', required: true, options: ['Job vacancy', 'Transport', 'Delivery / Logistics', 'Repairs', 'Construction', 'Cleaning', 'Beauty', 'Professional service', 'Other'] },
      { name: 'employmentType', label: 'Employment Type', type: 'select', options: ['Full-time', 'Part-time', 'Contract', 'Temporary', 'Casual', 'Not applicable'] },
      { name: 'experience', label: 'Experience Required', type: 'text' },
      { name: 'qualification', label: 'Qualifications / Skills', type: 'text' },
      { name: 'salary', label: 'Salary / Service Rate', type: 'text', unit: 'UGX' },
      { name: 'schedule', label: 'Work Schedule', type: 'text' },
      { name: 'employerName', label: 'Employer / Company Name', type: 'text', required: true },
      { name: 'responsibilities', label: 'Main Job Responsibilities', type: 'text', required: true },
      { name: 'applicationDeadline', label: 'Application Deadline', type: 'text', required: true },
      { name: 'applicationInstructions', label: 'How to Apply', type: 'text', required: true }
    ]
  },
  {
    id: 'cat_fashion',
    name: 'Fashion and personal beauty',
    slug: 'fashion-beauty',
    icon: 'Tag',
    description: 'Shoes, clothing, kitenge fabrics, perfumes, and cosmetics',
    listingFeeUgx: 5000,
    subcategories: ['Men Shoes & Clothing', 'Women Fashion', 'Kitenge & Traditional', 'Bags & Accessories'],
    fields: [
      { name: 'itemType', label: 'Item Type', type: 'select', required: true, options: ['Clothing', 'Shoes', 'Bag', 'Watch', 'Jewellery', 'Perfume', 'Cosmetics', 'Hair / Beauty product', 'Fabric', 'Other'] },
      { name: 'brand', label: 'Brand', type: 'text' },
      { name: 'size', label: 'Size', type: 'text' },
      { name: 'colour', label: 'Colour', type: 'text' },
      { name: 'targetGender', label: 'Designed For', type: 'select', options: ['Men', 'Women', 'Unisex', 'Boys', 'Girls', 'Children'] },
      { name: 'material', label: 'Material / Ingredients', type: 'text' },
      { name: 'authenticity', label: 'Product Authenticity', type: 'select', options: ['Original', 'Locally made', 'Generic', 'Not specified'] }
    ]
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
