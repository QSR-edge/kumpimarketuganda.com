-- Kumpi Market Uganda — Firestore to Cloudflare D1 SQLite Export
-- Target Database ID: fac8c3eb-b26e-448b-a288-850ba3df904b
-- Generated At: 2026-11-23T09:11:28.864Z

CREATE TABLE IF NOT EXISTS categories (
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
  );
CREATE TABLE IF NOT EXISTS listings (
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
  );
CREATE TABLE IF NOT EXISTS settings (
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
  );
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT DEFAULT '',
    name TEXT DEFAULT '',
    role TEXT DEFAULT 'buyer',
    phone TEXT DEFAULT '',
    whatsapp TEXT DEFAULT '',
    district TEXT DEFAULT '',
    business_name TEXT DEFAULT '',
    is_verified INTEGER DEFAULT 0,
    joined_date TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  );
CREATE TABLE IF NOT EXISTS wanted_requests (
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
  );
CREATE TABLE IF NOT EXISTS reports (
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
  );
CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    listing_id TEXT DEFAULT '',
    buyer_id TEXT DEFAULT '',
    seller_id TEXT DEFAULT '',
    participants_json TEXT DEFAULT '[]',
    messages_json TEXT DEFAULT '[]',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  );
CREATE TABLE IF NOT EXISTS firestore_documents (
    collection_name TEXT NOT NULL,
    doc_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    synced_at TEXT NOT NULL,
    PRIMARY KEY (collection_name, doc_id)
  );
CREATE INDEX IF NOT EXISTS idx_listings_status_district ON listings(status, district);
CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category_id);
CREATE INDEX IF NOT EXISTS idx_wanted_status ON wanted_requests(status);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

INSERT INTO settings (
              id, site_name, tagline, default_currency, standard_listing_fee_ugx, renewal_fee_ugx,
              standard_duration_days, free_posting_enabled, free_renewal_enabled, packages_json, raw_json, updated_at
            ) VALUES ('platform', 'Kumpi Market Uganda', 'Buy & Sell. Connect. Grow. Anyone can post • Buyers connect directly with sellers', 'UGX', 2000, 1000, 30, 0, 0, '{"standard":{"id":"standard","name":"Standard Ad","tagline":"Standard public search visibility and direct customer contact","feeUgx":2000,"durationDays":30,"features":["30 days active listing","Direct phone & WhatsApp contact","Search & category placement","Option to renew for UGX 2,000 after 30 days"]},"renew":{"id":"renew","name":"Ad Re-subscription","tagline":"Make your expired ad visible again for another 30 days","feeUgx":1000,"durationDays":30,"features":["30 days renewed public visibility","Keep all previous views and inquiries","Instant reactivation"]},"featured":{"id":"featured","name":"Featured Ad","tagline":"High-visibility placement on homepage and top of category search","feeUgx":3000,"durationDays":30,"badge":"Featured","features":["Priority homepage carousel placement","Top of category search results","Featured highlight badge","3x more buyer inquiries on average"]},"boosted":{"id":"boosted","name":"Boosted Ad","tagline":"Accelerate lead discovery in location and related search matching","feeUgx":4000,"durationDays":14,"badge":"Boosted","features":["Boosted organic discovery rank","Recommended on similar listing pages","14 days accelerated exposure"]},"urgent":{"id":"urgent","name":"Urgent Ad","tagline":"Need a fast deal? Highlight your urgency to serious buyers","feeUgx":5000,"durationDays":14,"badge":"Urgent","features":["Prominent red Urgent badge","Listed in Urgent Deals section","Special notification to buyers with saved searches"]},"business":{"id":"business","name":"Business Pro Pack","tagline":"Ideal for established businesses and multi-item suppliers","feeUgx":null,"durationDays":183,"badge":"Business Pro","features":["45 days prolonged duration","Verified Business badge highlight","Dedicated seller showcase on ad page","Priority buyer inquiry alerts"]},"airtel":{}}', '{"siteName":"Kumpi Market Uganda","tagline":"Buy & Sell. Connect. Grow. Anyone can post • Buyers connect directly with sellers","defaultCurrency":"UGX","standardListingFeeUgx":2000,"renewalFeeUgx":1000,"standardDurationDays":30,"autoApprovePaidListings":true,"mtnMomoEnabled":true,"airtelMoneyEnabled":true,"cardPaymentsEnabled":true,"sandboxMode":true,"freePostingEnabled":false,"freeRenewalEnabled":false,"freeRenewalLimitPerUser":3,"freeRenewalPromoId":"promo_1795040113381","heroNotice":"Official Notice: Platform fee is active. Ads visible for 30 days.","packages":{"standard":{"id":"standard","name":"Standard Ad","tagline":"Standard public search visibility and direct customer contact","feeUgx":2000,"durationDays":30,"features":["30 days active listing","Direct phone & WhatsApp contact","Search & category placement","Option to renew for UGX 2,000 after 30 days"]},"renew":{"id":"renew","name":"Ad Re-subscription","tagline":"Make your expired ad visible again for another 30 days","feeUgx":1000,"durationDays":30,"features":["30 days renewed public visibility","Keep all previous views and inquiries","Instant reactivation"]},"featured":{"id":"featured","name":"Featured Ad","tagline":"High-visibility placement on homepage and top of category search","feeUgx":3000,"durationDays":30,"badge":"Featured","features":["Priority homepage carousel placement","Top of category search results","Featured highlight badge","3x more buyer inquiries on average"]},"boosted":{"id":"boosted","name":"Boosted Ad","tagline":"Accelerate lead discovery in location and related search matching","feeUgx":4000,"durationDays":14,"badge":"Boosted","features":["Boosted organic discovery rank","Recommended on similar listing pages","14 days accelerated exposure"]},"urgent":{"id":"urgent","name":"Urgent Ad","tagline":"Need a fast deal? Highlight your urgency to serious buyers","feeUgx":5000,"durationDays":14,"badge":"Urgent","features":["Prominent red Urgent badge","Listed in Urgent Deals section","Special notification to buyers with saved searches"]},"business":{"id":"business","name":"Business Pro Pack","tagline":"Ideal for established businesses and multi-item suppliers","feeUgx":null,"durationDays":183,"badge":"Business Pro","features":["45 days prolonged duration","Verified Business badge highlight","Dedicated seller showcase on ad page","Priority buyer inquiry alerts"]},"airtel":{}},"updatedAt":"2026-11-21T06:46:57.871Z"}', '2026-11-21T06:46:57.871Z')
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
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('settings', 'platform', '{"siteName":"Kumpi Market Uganda","tagline":"Buy & Sell. Connect. Grow. Anyone can post • Buyers connect directly with sellers","defaultCurrency":"UGX","standardListingFeeUgx":2000,"renewalFeeUgx":1000,"standardDurationDays":30,"autoApprovePaidListings":true,"mtnMomoEnabled":true,"airtelMoneyEnabled":true,"cardPaymentsEnabled":true,"sandboxMode":true,"freePostingEnabled":false,"freeRenewalEnabled":false,"freeRenewalLimitPerUser":3,"freeRenewalPromoId":"promo_1795040113381","heroNotice":"Official Notice: Platform fee is active. Ads visible for 30 days.","packages":{"standard":{"id":"standard","name":"Standard Ad","tagline":"Standard public search visibility and direct customer contact","feeUgx":2000,"durationDays":30,"features":["30 days active listing","Direct phone & WhatsApp contact","Search & category placement","Option to renew for UGX 2,000 after 30 days"]},"renew":{"id":"renew","name":"Ad Re-subscription","tagline":"Make your expired ad visible again for another 30 days","feeUgx":1000,"durationDays":30,"features":["30 days renewed public visibility","Keep all previous views and inquiries","Instant reactivation"]},"featured":{"id":"featured","name":"Featured Ad","tagline":"High-visibility placement on homepage and top of category search","feeUgx":3000,"durationDays":30,"badge":"Featured","features":["Priority homepage carousel placement","Top of category search results","Featured highlight badge","3x more buyer inquiries on average"]},"boosted":{"id":"boosted","name":"Boosted Ad","tagline":"Accelerate lead discovery in location and related search matching","feeUgx":4000,"durationDays":14,"badge":"Boosted","features":["Boosted organic discovery rank","Recommended on similar listing pages","14 days accelerated exposure"]},"urgent":{"id":"urgent","name":"Urgent Ad","tagline":"Need a fast deal? Highlight your urgency to serious buyers","feeUgx":5000,"durationDays":14,"badge":"Urgent","features":["Prominent red Urgent badge","Listed in Urgent Deals section","Special notification to buyers with saved searches"]},"business":{"id":"business","name":"Business Pro Pack","tagline":"Ideal for established businesses and multi-item suppliers","feeUgx":null,"durationDays":183,"badge":"Business Pro","features":["45 days prolonged duration","Verified Business badge highlight","Dedicated seller showcase on ad page","Priority buyer inquiry alerts"]},"airtel":{}},"updatedAt":"2026-11-21T06:46:57.871Z"}', '2026-11-21T06:46:57.871Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_electronics', 'Electronics and computers', 'electronics-computers', 'Laptop', 'Laptops, desktops, audio gear, TVs, and computer parts', 2000, '["Laptops","Desktop PCs","Computer Accessories","Audio & Speakers","TV & Monitors","Printers & Scanners"]', '[{"name":"brand","label":"Brand","type":"text","required":true},{"name":"model","label":"Model","type":"text"},{"name":"ram","label":"RAM / Memory","type":"select","options":["4GB","8GB","16GB","32GB","64GB+"]},{"name":"storage","label":"Storage Capacity","type":"select","options":["128GB SSD","256GB SSD","512GB SSD","1TB SSD","1TB HDD","2TB+"]},{"name":"warranty","label":"Warranty Remaining","type":"select","options":["None","1 Month","3 Months","6 Months","1 Year+"]}]', '{"id":"cat_electronics","name":"Electronics and computers","slug":"electronics-computers","icon":"Laptop","description":"Laptops, desktops, audio gear, TVs, and computer parts","listingFeeUgx":2000,"subcategories":["Laptops","Desktop PCs","Computer Accessories","Audio & Speakers","TV & Monitors","Printers & Scanners"],"fields":[{"name":"brand","label":"Brand","type":"text","required":true},{"name":"model","label":"Model","type":"text"},{"name":"ram","label":"RAM / Memory","type":"select","options":["4GB","8GB","16GB","32GB","64GB+"]},{"name":"storage","label":"Storage Capacity","type":"select","options":["128GB SSD","256GB SSD","512GB SSD","1TB SSD","1TB HDD","2TB+"]},{"name":"warranty","label":"Warranty Remaining","type":"select","options":["None","1 Month","3 Months","6 Months","1 Year+"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_electronics', '{"id":"cat_electronics","name":"Electronics and computers","slug":"electronics-computers","icon":"Laptop","description":"Laptops, desktops, audio gear, TVs, and computer parts","listingFeeUgx":2000,"subcategories":["Laptops","Desktop PCs","Computer Accessories","Audio & Speakers","TV & Monitors","Printers & Scanners"],"fields":[{"name":"brand","label":"Brand","type":"text","required":true},{"name":"model","label":"Model","type":"text"},{"name":"ram","label":"RAM / Memory","type":"select","options":["4GB","8GB","16GB","32GB","64GB+"]},{"name":"storage","label":"Storage Capacity","type":"select","options":["128GB SSD","256GB SSD","512GB SSD","1TB SSD","1TB HDD","2TB+"]},{"name":"warranty","label":"Warranty Remaining","type":"select","options":["None","1 Month","3 Months","6 Months","1 Year+"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_phones', 'Phones and accessories', 'phones-accessories', 'Smartphone', 'Smartphones, feature phones, tablets, smartwatches, and accessories', 2000, '["Smartphones","Feature Phones","Tablets & iPads","Smartwatches","Cases & Chargers"]', '[{"name":"brand","label":"Brand","type":"select","options":["Apple","Samsung","Tecno","Infinix","Xiaomi","Google Pixel","Oppo","Huawei","Other"],"required":true},{"name":"storage","label":"Storage","type":"select","options":["64GB","128GB","256GB","512GB","1TB"]},{"name":"simType","label":"SIM Type","type":"select","options":["Single SIM","Dual SIM","eSIM + Physical SIM"]}]', '{"id":"cat_phones","name":"Phones and accessories","slug":"phones-accessories","icon":"Smartphone","description":"Smartphones, feature phones, tablets, smartwatches, and accessories","listingFeeUgx":2000,"subcategories":["Smartphones","Feature Phones","Tablets & iPads","Smartwatches","Cases & Chargers"],"fields":[{"name":"brand","label":"Brand","type":"select","options":["Apple","Samsung","Tecno","Infinix","Xiaomi","Google Pixel","Oppo","Huawei","Other"],"required":true},{"name":"storage","label":"Storage","type":"select","options":["64GB","128GB","256GB","512GB","1TB"]},{"name":"simType","label":"SIM Type","type":"select","options":["Single SIM","Dual SIM","eSIM + Physical SIM"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_phones', '{"id":"cat_phones","name":"Phones and accessories","slug":"phones-accessories","icon":"Smartphone","description":"Smartphones, feature phones, tablets, smartwatches, and accessories","listingFeeUgx":2000,"subcategories":["Smartphones","Feature Phones","Tablets & iPads","Smartwatches","Cases & Chargers"],"fields":[{"name":"brand","label":"Brand","type":"select","options":["Apple","Samsung","Tecno","Infinix","Xiaomi","Google Pixel","Oppo","Huawei","Other"],"required":true},{"name":"storage","label":"Storage","type":"select","options":["64GB","128GB","256GB","512GB","1TB"]},{"name":"simType","label":"SIM Type","type":"select","options":["Single SIM","Dual SIM","eSIM + Physical SIM"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_vehicles', 'Vehicles and motorcycles', 'vehicles-motorcycles', 'Car', 'Cars, boda bodas, trucks, tractors, and genuine spare parts', 2000, '["Cars & SUVs","Motorcycles & Boda Bodas","Commercial Trucks & Vans","Tractors & Machinery","Auto Parts & Tyres"]', '[{"name":"make","label":"Make / Brand","type":"text","required":true},{"name":"model","label":"Model","type":"text","required":true},{"name":"year","label":"Year of Manufacture","type":"number","required":true},{"name":"mileage","label":"Mileage (km)","type":"number","unit":"km"},{"name":"transmission","label":"Transmission","type":"select","options":["Automatic","Manual"]},{"name":"fuelType","label":"Fuel Type","type":"select","options":["Petrol","Diesel","Hybrid","Electric"]}]', '{"id":"cat_vehicles","name":"Vehicles and motorcycles","slug":"vehicles-motorcycles","icon":"Car","description":"Cars, boda bodas, trucks, tractors, and genuine spare parts","listingFeeUgx":2000,"subcategories":["Cars & SUVs","Motorcycles & Boda Bodas","Commercial Trucks & Vans","Tractors & Machinery","Auto Parts & Tyres"],"fields":[{"name":"make","label":"Make / Brand","type":"text","required":true},{"name":"model","label":"Model","type":"text","required":true},{"name":"year","label":"Year of Manufacture","type":"number","required":true},{"name":"mileage","label":"Mileage (km)","type":"number","unit":"km"},{"name":"transmission","label":"Transmission","type":"select","options":["Automatic","Manual"]},{"name":"fuelType","label":"Fuel Type","type":"select","options":["Petrol","Diesel","Hybrid","Electric"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_vehicles', '{"id":"cat_vehicles","name":"Vehicles and motorcycles","slug":"vehicles-motorcycles","icon":"Car","description":"Cars, boda bodas, trucks, tractors, and genuine spare parts","listingFeeUgx":2000,"subcategories":["Cars & SUVs","Motorcycles & Boda Bodas","Commercial Trucks & Vans","Tractors & Machinery","Auto Parts & Tyres"],"fields":[{"name":"make","label":"Make / Brand","type":"text","required":true},{"name":"model","label":"Model","type":"text","required":true},{"name":"year","label":"Year of Manufacture","type":"number","required":true},{"name":"mileage","label":"Mileage (km)","type":"number","unit":"km"},{"name":"transmission","label":"Transmission","type":"select","options":["Automatic","Manual"]},{"name":"fuelType","label":"Fuel Type","type":"select","options":["Petrol","Diesel","Hybrid","Electric"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_property_sale', 'Property for sale', 'property-for-sale', 'Building2', 'Residential houses, commercial estates, and apartment blocks', 2000, '["Residential Houses","Commercial Buildings","Apartments & Condos","Warehouses"]', '[{"name":"propertyType","label":"Property Type","type":"select","options":["Bungalow","Mansion","Commercial Mall","Apartment Unit","Store/Warehouse"]},{"name":"bedrooms","label":"Bedrooms","type":"number"},{"name":"bathrooms","label":"Bathrooms","type":"number"},{"name":"titleDeed","label":"Land Title Status","type":"select","options":["Mailo Title Ready","Freehold Title Ready","Leasehold","Customary"]}]', '{"id":"cat_property_sale","name":"Property for sale","slug":"property-for-sale","icon":"Building2","description":"Residential houses, commercial estates, and apartment blocks","listingFeeUgx":2000,"subcategories":["Residential Houses","Commercial Buildings","Apartments & Condos","Warehouses"],"fields":[{"name":"propertyType","label":"Property Type","type":"select","options":["Bungalow","Mansion","Commercial Mall","Apartment Unit","Store/Warehouse"]},{"name":"bedrooms","label":"Bedrooms","type":"number"},{"name":"bathrooms","label":"Bathrooms","type":"number"},{"name":"titleDeed","label":"Land Title Status","type":"select","options":["Mailo Title Ready","Freehold Title Ready","Leasehold","Customary"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_property_sale', '{"id":"cat_property_sale","name":"Property for sale","slug":"property-for-sale","icon":"Building2","description":"Residential houses, commercial estates, and apartment blocks","listingFeeUgx":2000,"subcategories":["Residential Houses","Commercial Buildings","Apartments & Condos","Warehouses"],"fields":[{"name":"propertyType","label":"Property Type","type":"select","options":["Bungalow","Mansion","Commercial Mall","Apartment Unit","Store/Warehouse"]},{"name":"bedrooms","label":"Bedrooms","type":"number"},{"name":"bathrooms","label":"Bathrooms","type":"number"},{"name":"titleDeed","label":"Land Title Status","type":"select","options":["Mailo Title Ready","Freehold Title Ready","Leasehold","Customary"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_rentals', 'Houses and rooms for rent', 'houses-rooms-for-rent', 'Home', 'Furnished & unfurnished apartments, self-contained rooms, and shops', 8000, '["Self-contained Apartments","Single Rooms","Furnished Airbnbs","Commercial Retail Shops","Office Suites"]', '[{"label":"Rent Frequency","options":["Per Month","Per Day","Per Year"],"type":"select","name":"rentPeriod"},{"type":"number","name":"bedrooms","label":"Bedrooms"},{"type":"select","label":"Utilities Included","options":["Yaka & National Water Pre-installed","Inclusive in Rent","Separate Meter"],"name":"waterElectricity"}]', '{"id":"cat_rentals","name":"Houses and rooms for rent","slug":"houses-rooms-for-rent","icon":"Home","description":"Furnished & unfurnished apartments, self-contained rooms, and shops","listingFeeUgx":8000,"subcategories":["Self-contained Apartments","Single Rooms","Furnished Airbnbs","Commercial Retail Shops","Office Suites"],"fields":[{"label":"Rent Frequency","options":["Per Month","Per Day","Per Year"],"type":"select","name":"rentPeriod"},{"type":"number","name":"bedrooms","label":"Bedrooms"},{"type":"select","label":"Utilities Included","options":["Yaka & National Water Pre-installed","Inclusive in Rent","Separate Meter"],"name":"waterElectricity"}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_rentals', '{"id":"cat_rentals","name":"Houses and rooms for rent","slug":"houses-rooms-for-rent","icon":"Home","description":"Furnished & unfurnished apartments, self-contained rooms, and shops","listingFeeUgx":8000,"subcategories":["Self-contained Apartments","Single Rooms","Furnished Airbnbs","Commercial Retail Shops","Office Suites"],"fields":[{"label":"Rent Frequency","options":["Per Month","Per Day","Per Year"],"type":"select","name":"rentPeriod"},{"type":"number","name":"bedrooms","label":"Bedrooms"},{"type":"select","label":"Utilities Included","options":["Yaka & National Water Pre-installed","Inclusive in Rent","Separate Meter"],"name":"waterElectricity"}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_land', 'Land and plots', 'land-and-plots', 'MapPin', 'Residential surveyed plots, commercial acreage, and agricultural farms', 2000, '["Surveyed 50x100 Plots","100x100 Plots","Commercial Highway Land","Agricultural Farm Land (Acres)"]', '[{"name":"plotSize","label":"Size / Dimensions","type":"text","required":true},{"name":"tenureType","label":"Tenure","type":"select","options":["Private Mailo Title","Freehold Title","Kabaka Land (Buganda Land Board)","Leasehold"]},{"name":"waterPowerDistance","label":"Utility Proximity","type":"select","options":["On Site (Power & Piped Water)","Within 100 meters","Off-grid"]}]', '{"id":"cat_land","name":"Land and plots","slug":"land-and-plots","icon":"MapPin","description":"Residential surveyed plots, commercial acreage, and agricultural farms","listingFeeUgx":2000,"subcategories":["Surveyed 50x100 Plots","100x100 Plots","Commercial Highway Land","Agricultural Farm Land (Acres)"],"fields":[{"name":"plotSize","label":"Size / Dimensions","type":"text","required":true},{"name":"tenureType","label":"Tenure","type":"select","options":["Private Mailo Title","Freehold Title","Kabaka Land (Buganda Land Board)","Leasehold"]},{"name":"waterPowerDistance","label":"Utility Proximity","type":"select","options":["On Site (Power & Piped Water)","Within 100 meters","Off-grid"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_land', '{"id":"cat_land","name":"Land and plots","slug":"land-and-plots","icon":"MapPin","description":"Residential surveyed plots, commercial acreage, and agricultural farms","listingFeeUgx":2000,"subcategories":["Surveyed 50x100 Plots","100x100 Plots","Commercial Highway Land","Agricultural Farm Land (Acres)"],"fields":[{"name":"plotSize","label":"Size / Dimensions","type":"text","required":true},{"name":"tenureType","label":"Tenure","type":"select","options":["Private Mailo Title","Freehold Title","Kabaka Land (Buganda Land Board)","Leasehold"]},{"name":"waterPowerDistance","label":"Utility Proximity","type":"select","options":["On Site (Power & Piped Water)","Within 100 meters","Off-grid"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_furniture', 'Furniture and home appliances', 'furniture-home-appliances', 'Armchair', 'Sofas, orthopaedic beds, refrigerators, cookers, and solar systems', 2000, '["Living Room Sets","Beds & Mattresses","Kitchen Appliances","Solar Power Systems","Refrigerators & Freezers"]', '[{"name":"material","label":"Material","type":"text"},{"name":"powerSource","label":"Power Source","type":"select","options":["Electric 240V","Solar DC","Gas","Dual Fuel","Not Applicable"]}]', '{"id":"cat_furniture","name":"Furniture and home appliances","slug":"furniture-home-appliances","icon":"Armchair","description":"Sofas, orthopaedic beds, refrigerators, cookers, and solar systems","listingFeeUgx":2000,"subcategories":["Living Room Sets","Beds & Mattresses","Kitchen Appliances","Solar Power Systems","Refrigerators & Freezers"],"fields":[{"name":"material","label":"Material","type":"text"},{"name":"powerSource","label":"Power Source","type":"select","options":["Electric 240V","Solar DC","Gas","Dual Fuel","Not Applicable"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_furniture', '{"id":"cat_furniture","name":"Furniture and home appliances","slug":"furniture-home-appliances","icon":"Armchair","description":"Sofas, orthopaedic beds, refrigerators, cookers, and solar systems","listingFeeUgx":2000,"subcategories":["Living Room Sets","Beds & Mattresses","Kitchen Appliances","Solar Power Systems","Refrigerators & Freezers"],"fields":[{"name":"material","label":"Material","type":"text"},{"name":"powerSource","label":"Power Source","type":"select","options":["Electric 240V","Solar DC","Gas","Dual Fuel","Not Applicable"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_agriculture', 'Agriculture and farm produce', 'agriculture-farm-produce', 'Wheat', 'Fresh grains, organic coffee beans, matooke, honey, and farm inputs', 2000, '["Coffee & Cocoa","Maize & Cereals","Beans & Pulses","Bananas & Tubers","Animal Feeds & Fertilizers","Seedlings & Seeds"]', '[{"name":"produceType","label":"Crop / Produce Name","type":"text","required":true},{"name":"quantityAvailable","label":"Quantity Available","type":"text","required":true},{"name":"minimumOrder","label":"Minimum Order","type":"text"},{"name":"pickupDistrict","label":"Farm Location / Collection Point","type":"text","required":true}]', '{"id":"cat_agriculture","name":"Agriculture and farm produce","slug":"agriculture-farm-produce","icon":"Wheat","description":"Fresh grains, organic coffee beans, matooke, honey, and farm inputs","listingFeeUgx":2000,"subcategories":["Coffee & Cocoa","Maize & Cereals","Beans & Pulses","Bananas & Tubers","Animal Feeds & Fertilizers","Seedlings & Seeds"],"fields":[{"name":"produceType","label":"Crop / Produce Name","type":"text","required":true},{"name":"quantityAvailable","label":"Quantity Available","type":"text","required":true},{"name":"minimumOrder","label":"Minimum Order","type":"text"},{"name":"pickupDistrict","label":"Farm Location / Collection Point","type":"text","required":true}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_agriculture', '{"id":"cat_agriculture","name":"Agriculture and farm produce","slug":"agriculture-farm-produce","icon":"Wheat","description":"Fresh grains, organic coffee beans, matooke, honey, and farm inputs","listingFeeUgx":2000,"subcategories":["Coffee & Cocoa","Maize & Cereals","Beans & Pulses","Bananas & Tubers","Animal Feeds & Fertilizers","Seedlings & Seeds"],"fields":[{"name":"produceType","label":"Crop / Produce Name","type":"text","required":true},{"name":"quantityAvailable","label":"Quantity Available","type":"text","required":true},{"name":"minimumOrder","label":"Minimum Order","type":"text"},{"name":"pickupDistrict","label":"Farm Location / Collection Point","type":"text","required":true}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_livestock', 'Livestock and poultry', 'livestock-poultry', 'Egg', 'Dairy cows, beef bulls, goats, pigs, Kuroiler chicks, and eggs', 2000, '["Dairy Cattle (Friesian / Jersey)","Goats (Boer / Local)","Piggery Breeds","Layers & Broiler Chickens","Fish Farming (Tilapia / Catfish)"]', '[{"name":"breed","label":"Breed","type":"text","required":true},{"name":"ageMonths","label":"Age / Stage","type":"text"},{"name":"vaccinationStatus","label":"Vaccination Status","type":"select","options":["Fully Vaccinated with Veterinary Card","Partially Vaccinated","Buyer to Vaccinate"]}]', '{"id":"cat_livestock","name":"Livestock and poultry","slug":"livestock-poultry","icon":"Egg","description":"Dairy cows, beef bulls, goats, pigs, Kuroiler chicks, and eggs","listingFeeUgx":2000,"subcategories":["Dairy Cattle (Friesian / Jersey)","Goats (Boer / Local)","Piggery Breeds","Layers & Broiler Chickens","Fish Farming (Tilapia / Catfish)"],"fields":[{"name":"breed","label":"Breed","type":"text","required":true},{"name":"ageMonths","label":"Age / Stage","type":"text"},{"name":"vaccinationStatus","label":"Vaccination Status","type":"select","options":["Fully Vaccinated with Veterinary Card","Partially Vaccinated","Buyer to Vaccinate"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_livestock', '{"id":"cat_livestock","name":"Livestock and poultry","slug":"livestock-poultry","icon":"Egg","description":"Dairy cows, beef bulls, goats, pigs, Kuroiler chicks, and eggs","listingFeeUgx":2000,"subcategories":["Dairy Cattle (Friesian / Jersey)","Goats (Boer / Local)","Piggery Breeds","Layers & Broiler Chickens","Fish Farming (Tilapia / Catfish)"],"fields":[{"name":"breed","label":"Breed","type":"text","required":true},{"name":"ageMonths","label":"Age / Stage","type":"text"},{"name":"vaccinationStatus","label":"Vaccination Status","type":"select","options":["Fully Vaccinated with Veterinary Card","Partially Vaccinated","Buyer to Vaccinate"]}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_hardware', 'Building materials and hardware', 'building-materials-hardware', 'Hammer', 'Cement, iron sheets, steel bars, timber, tiles, and plumbing supplies', 6000, '["Cement & Aggregates","Iron Sheets & Roofing","Steel TMT Bars","Pipes & Sanitaryware","Timber & Board"]', '[{"type":"text","name":"brandOrOrigin","label":"Brand / Manufacturer"},{"type":"select","label":"Site Delivery Available?","options":["Yes, Free Delivery within District","Yes, Transport at Buyer Cost","Self-Pickup Only"],"name":"deliveryAvailable"}]', '{"id":"cat_hardware","name":"Building materials and hardware","slug":"building-materials-hardware","icon":"Hammer","description":"Cement, iron sheets, steel bars, timber, tiles, and plumbing supplies","listingFeeUgx":6000,"subcategories":["Cement & Aggregates","Iron Sheets & Roofing","Steel TMT Bars","Pipes & Sanitaryware","Timber & Board"],"fields":[{"type":"text","name":"brandOrOrigin","label":"Brand / Manufacturer"},{"type":"select","label":"Site Delivery Available?","options":["Yes, Free Delivery within District","Yes, Transport at Buyer Cost","Self-Pickup Only"],"name":"deliveryAvailable"}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_hardware', '{"id":"cat_hardware","name":"Building materials and hardware","slug":"building-materials-hardware","icon":"Hammer","description":"Cement, iron sheets, steel bars, timber, tiles, and plumbing supplies","listingFeeUgx":6000,"subcategories":["Cement & Aggregates","Iron Sheets & Roofing","Steel TMT Bars","Pipes & Sanitaryware","Timber & Board"],"fields":[{"type":"text","name":"brandOrOrigin","label":"Brand / Manufacturer"},{"type":"select","label":"Site Delivery Available?","options":["Yes, Free Delivery within District","Yes, Transport at Buyer Cost","Self-Pickup Only"],"name":"deliveryAvailable"}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_services', 'Professional services', 'professional-services', 'Briefcase', 'Accounting, legal, IT & software, graphic design, and surveying', 5000, '["IT & Web Development","Bookkeeping & Tax","Land Surveying","Architectural Design","Marketing & Media"]', '[{"type":"number","name":"experienceYears","label":"Years of Experience"},{"label":"Pricing Model","name":"pricingModel","options":["Per Project","Hourly Rate","Consultation Basis"],"type":"select"}]', '{"id":"cat_services","name":"Professional services","slug":"professional-services","icon":"Briefcase","description":"Accounting, legal, IT & software, graphic design, and surveying","listingFeeUgx":5000,"subcategories":["IT & Web Development","Bookkeeping & Tax","Land Surveying","Architectural Design","Marketing & Media"],"fields":[{"type":"number","name":"experienceYears","label":"Years of Experience"},{"label":"Pricing Model","name":"pricingModel","options":["Per Project","Hourly Rate","Consultation Basis"],"type":"select"}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_services', '{"id":"cat_services","name":"Professional services","slug":"professional-services","icon":"Briefcase","description":"Accounting, legal, IT & software, graphic design, and surveying","listingFeeUgx":5000,"subcategories":["IT & Web Development","Bookkeeping & Tax","Land Surveying","Architectural Design","Marketing & Media"],"fields":[{"type":"number","name":"experienceYears","label":"Years of Experience"},{"label":"Pricing Model","name":"pricingModel","options":["Per Project","Hourly Rate","Consultation Basis"],"type":"select"}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_repairs', 'Repairs and maintenance', 'repairs-maintenance', 'Wrench', 'Phone repair, electricians, plumbers, generator servicing, and auto mechanics', 4000, '["Electronics Repair","Vehicle Mechanics","Electrical Installation","Plumbing & Drainage","Carpentry"]', '[{"name":"serviceArea","required":true,"label":"Service Coverage Area","type":"text"},{"options":["Yes, We Travel to Client","Workshop Visit Only"],"label":"Mobile / Home Callout","name":"calloutAvailable","type":"select"}]', '{"id":"cat_repairs","name":"Repairs and maintenance","slug":"repairs-maintenance","icon":"Wrench","description":"Phone repair, electricians, plumbers, generator servicing, and auto mechanics","listingFeeUgx":4000,"subcategories":["Electronics Repair","Vehicle Mechanics","Electrical Installation","Plumbing & Drainage","Carpentry"],"fields":[{"name":"serviceArea","required":true,"label":"Service Coverage Area","type":"text"},{"options":["Yes, We Travel to Client","Workshop Visit Only"],"label":"Mobile / Home Callout","name":"calloutAvailable","type":"select"}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_repairs', '{"id":"cat_repairs","name":"Repairs and maintenance","slug":"repairs-maintenance","icon":"Wrench","description":"Phone repair, electricians, plumbers, generator servicing, and auto mechanics","listingFeeUgx":4000,"subcategories":["Electronics Repair","Vehicle Mechanics","Electrical Installation","Plumbing & Drainage","Carpentry"],"fields":[{"name":"serviceArea","required":true,"label":"Service Coverage Area","type":"text"},{"options":["Yes, We Travel to Client","Workshop Visit Only"],"label":"Mobile / Home Callout","name":"calloutAvailable","type":"select"}]}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_1793809505608', 'BECKARY', 'beckary', 'Tag', 'Classified goods and services', 2000, '["General","Commercial","Accessories"]', '[]', '{"id":"cat_1793809505608","description":"Classified goods and services","subcategories":["General","Commercial","Accessories"],"listingFeeUgx":2000,"fields":[],"icon":"Tag","name":"BECKARY","slug":"beckary"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_1793809505608', '{"id":"cat_1793809505608","description":"Classified goods and services","subcategories":["General","Commercial","Accessories"],"listingFeeUgx":2000,"fields":[],"icon":"Tag","name":"BECKARY","slug":"beckary"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_1794218869887', 'Electronics', 'electronics', 'Tag', 'All  The Electrical Appliance', 2000, '["General","Commercial","Accessories"]', '[]', '{"id":"cat_1794218869887","fields":[],"description":"All  The Electrical Appliance","subcategories":["General","Commercial","Accessories"],"listingFeeUgx":2000,"name":"Electronics","slug":"electronics","icon":"Tag"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_1794218869887', '{"id":"cat_1794218869887","fields":[],"description":"All  The Electrical Appliance","subcategories":["General","Commercial","Accessories"],"listingFeeUgx":2000,"name":"Electronics","slug":"electronics","icon":"Tag"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_construction', '', 'cat_construction', '', '', 2000, '[]', '[]', '{"id":"cat_construction","listingFeeUgx":2000}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_construction', '{"id":"cat_construction","listingFeeUgx":2000}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_fashion', '', 'cat_fashion', '', '', 2000, '[]', '[]', '{"id":"cat_fashion","listingFeeUgx":2000}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_fashion', '{"id":"cat_fashion","listingFeeUgx":2000}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_jobs', '', 'cat_jobs', '', '', 2000, '[]', '[]', '{"id":"cat_jobs","listingFeeUgx":2000}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_jobs', '{"id":"cat_jobs","listingFeeUgx":2000}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES ('cat_1795040814303', 'Phone accessories', 'phone-accessories-', 'Tag', 'Phone spears', 2000, '["General","Commercial","Accessories"]', '[]', '{"id":"cat_1795040814303","listingFeeUgx":2000,"fields":[],"description":"Phone spears","name":"Phone accessories","subcategories":["General","Commercial","Accessories"],"icon":"Tag","slug":"phone-accessories-"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', 'cat_1795040814303', '{"id":"cat_1795040814303","listingFeeUgx":2000,"fields":[],"description":"Phone spears","name":"Phone accessories","subcategories":["General","Commercial","Accessories"],"icon":"Tag","slug":"phone-accessories-"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO listings (
              id, seller_id, seller_name, seller_phone, seller_whatsapp, seller_verified,
              category_id, category_name, subcategory, title, description, price, price_type,
              condition, district, town, images_json, attributes_json, status, package_id,
              fee_paid_ugx, is_promoted, is_free_listing, payment_provider, payment_phone,
              views_count, impressions_count, phone_clicks_count, whatsapp_clicks_count,
              inquiries_count, favorites_count, shares_count, created_at, expires_at, updated_at, raw_json
            ) VALUES ('ad_1795040967439_wzj41', 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2', 'Quest Savior', '0794364548', '', 1, 'cat_1795040814303', 'Phone accessories', 'General', 'TECNO CAMON 20 USED SCREEN', 'Used, clean as new', 60000, 'fixed', 'used_good', 'Kampala Capital City', 'Kiwempe complex', '["/api/uploads?key=listings%2F2026-11%2Fad_90e463d0460cd9fffeec.jpg"]', '{}', 'active', 'standard', 0, 0, 1, 'free_posting', '', 12, 5, 0, 0, 0, 0, 0, '2026-11-18T22:29:27.439Z', '2026-12-18T22:29:27.439Z', '2026-11-18T22:29:27.443Z', '{"id":"ad_1795040967439_wzj41","sellerName":"Quest Savior","description":"Used, clean as new","phoneClicksCount":0,"createdAt":"2026-11-18T22:29:27.439Z","condition":"used_good","isPromoted":false,"sellerId":"bpzCx5PnIcQTJKRuq6GHl9mHCnN2","images":["/api/uploads?key=listings%2F2026-11%2Fad_90e463d0460cd9fffeec.jpg"],"impressionsCount":5,"sellerWhatsapp":"","feePaidUgx":0,"title":"TECNO CAMON 20 USED SCREEN","categoryName":"Phone accessories","priceType":"fixed","sharesCount":0,"sellerVerified":true,"price":60000,"sellerPhone":"0794364548","inquiriesCount":0,"subcategory":"General","district":"Kampala Capital City","updatedAt":"2026-11-18T22:29:27.443Z","whatsappClicksCount":0,"categoryId":"cat_1795040814303","status":"active","paymentProvider":"free_posting","town":"Kiwempe complex","packageId":"standard","isFreeListing":true,"expiresAt":"2026-12-18T22:29:27.439Z","attributes":{},"favoritesCount":0,"viewsCount":12}')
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
              raw_json = excluded.raw_json;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('listings', 'ad_1795040967439_wzj41', '{"id":"ad_1795040967439_wzj41","sellerName":"Quest Savior","description":"Used, clean as new","phoneClicksCount":0,"createdAt":"2026-11-18T22:29:27.439Z","condition":"used_good","isPromoted":false,"sellerId":"bpzCx5PnIcQTJKRuq6GHl9mHCnN2","images":["/api/uploads?key=listings%2F2026-11%2Fad_90e463d0460cd9fffeec.jpg"],"impressionsCount":5,"sellerWhatsapp":"","feePaidUgx":0,"title":"TECNO CAMON 20 USED SCREEN","categoryName":"Phone accessories","priceType":"fixed","sharesCount":0,"sellerVerified":true,"price":60000,"sellerPhone":"0794364548","inquiriesCount":0,"subcategory":"General","district":"Kampala Capital City","updatedAt":"2026-11-18T22:29:27.443Z","whatsappClicksCount":0,"categoryId":"cat_1795040814303","status":"active","paymentProvider":"free_posting","town":"Kiwempe complex","packageId":"standard","isFreeListing":true,"expiresAt":"2026-12-18T22:29:27.439Z","attributes":{},"favoritesCount":0,"viewsCount":12}', '2026-11-18T22:29:27.443Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO users (id, email, name, role, phone, whatsapp, district, business_name, is_verified, joined_date, avatar_url, raw_json, updated_at)
            VALUES ('bpzCx5PnIcQTJKRuq6GHl9mHCnN2', 'saviorquest3@gmail.com', 'Savior Quest', 'admin', '+256 700 123 456', '256700123456', 'Kampala', 'FindIt Super Administrator', 1, '2025-01-01', 'https://api.dicebear.com/7.x/initials/svg?seed=SQ&backgroundColor=059669', '{"id":"bpzCx5PnIcQTJKRuq6GHl9mHCnN2","name":"Savior Quest","email":"saviorquest3@gmail.com","role":"admin","phone":"+256 700 123 456","whatsapp":"256700123456","district":"Kampala","businessName":"FindIt Super Administrator","isVerified":true,"joinedDate":"2025-01-01","avatarUrl":"https://api.dicebear.com/7.x/initials/svg?seed=SQ&backgroundColor=059669"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
              phone = excluded.phone,
              whatsapp = excluded.whatsapp,
              district = excluded.district,
              business_name = excluded.business_name,
              is_verified = excluded.is_verified,
              joined_date = excluded.joined_date,
              avatar_url = excluded.avatar_url,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('users', 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2', '{"id":"bpzCx5PnIcQTJKRuq6GHl9mHCnN2","name":"Savior Quest","email":"saviorquest3@gmail.com","role":"admin","phone":"+256 700 123 456","whatsapp":"256700123456","district":"Kampala","businessName":"FindIt Super Administrator","isVerified":true,"joinedDate":"2025-01-01","avatarUrl":"https://api.dicebear.com/7.x/initials/svg?seed=SQ&backgroundColor=059669"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO users (id, email, name, role, phone, whatsapp, district, business_name, is_verified, joined_date, avatar_url, raw_json, updated_at)
            VALUES ('user_admin', 'admin@findit.ug', 'Grace Kyomugisha (Admin)', 'admin', '+256 782 100 000', '256782100000', 'Kampala', 'FindIt Market Administration', 1, '2025-01-10', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', '{"id":"user_admin","name":"Grace Kyomugisha (Admin)","email":"admin@findit.ug","role":"admin","phone":"+256 782 100 000","whatsapp":"256782100000","district":"Kampala","businessName":"FindIt Market Administration","isVerified":true,"joinedDate":"2025-01-10","avatarUrl":"https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
              phone = excluded.phone,
              whatsapp = excluded.whatsapp,
              district = excluded.district,
              business_name = excluded.business_name,
              is_verified = excluded.is_verified,
              joined_date = excluded.joined_date,
              avatar_url = excluded.avatar_url,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('users', 'user_admin', '{"id":"user_admin","name":"Grace Kyomugisha (Admin)","email":"admin@findit.ug","role":"admin","phone":"+256 782 100 000","whatsapp":"256782100000","district":"Kampala","businessName":"FindIt Market Administration","isVerified":true,"joinedDate":"2025-01-10","avatarUrl":"https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO users (id, email, name, role, phone, whatsapp, district, business_name, is_verified, joined_date, avatar_url, raw_json, updated_at)
            VALUES ('user_seller_tech', 'okello@techzone.ug', 'Dennis Okello', 'seller', '+256 772 450 120', '256772450120', 'Kampala', 'Kampala Gadget Masters', 1, '2025-03-15', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', '{"id":"user_seller_tech","name":"Dennis Okello","email":"okello@techzone.ug","role":"seller","phone":"+256 772 450 120","whatsapp":"256772450120","district":"Kampala","businessName":"Kampala Gadget Masters","isVerified":true,"joinedDate":"2025-03-15","avatarUrl":"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
              phone = excluded.phone,
              whatsapp = excluded.whatsapp,
              district = excluded.district,
              business_name = excluded.business_name,
              is_verified = excluded.is_verified,
              joined_date = excluded.joined_date,
              avatar_url = excluded.avatar_url,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('users', 'user_seller_tech', '{"id":"user_seller_tech","name":"Dennis Okello","email":"okello@techzone.ug","role":"seller","phone":"+256 772 450 120","whatsapp":"256772450120","district":"Kampala","businessName":"Kampala Gadget Masters","isVerified":true,"joinedDate":"2025-03-15","avatarUrl":"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO users (id, email, name, role, phone, whatsapp, district, business_name, is_verified, joined_date, avatar_url, raw_json, updated_at)
            VALUES ('user_seller_agri', 'mwesigwa@agripro.ug', 'Joseph Mwesigwa', 'seller', '+256 701 889 340', '256701889340', 'Mbarara', 'Western Organic Farms Ltd', 1, '2025-04-02', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80', '{"id":"user_seller_agri","name":"Joseph Mwesigwa","email":"mwesigwa@agripro.ug","role":"seller","phone":"+256 701 889 340","whatsapp":"256701889340","district":"Mbarara","businessName":"Western Organic Farms Ltd","isVerified":true,"joinedDate":"2025-04-02","avatarUrl":"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
              phone = excluded.phone,
              whatsapp = excluded.whatsapp,
              district = excluded.district,
              business_name = excluded.business_name,
              is_verified = excluded.is_verified,
              joined_date = excluded.joined_date,
              avatar_url = excluded.avatar_url,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('users', 'user_seller_agri', '{"id":"user_seller_agri","name":"Joseph Mwesigwa","email":"mwesigwa@agripro.ug","role":"seller","phone":"+256 701 889 340","whatsapp":"256701889340","district":"Mbarara","businessName":"Western Organic Farms Ltd","isVerified":true,"joinedDate":"2025-04-02","avatarUrl":"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO users (id, email, name, role, phone, whatsapp, district, business_name, is_verified, joined_date, avatar_url, raw_json, updated_at)
            VALUES ('user_buyer_sarah', 'sarah.namubiru@gmail.com', 'Sarah Namubiru', 'buyer', '+256 755 990 114', '256755990114', 'Wakiso', '', 1, '2025-05-18', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', '{"id":"user_buyer_sarah","name":"Sarah Namubiru","email":"sarah.namubiru@gmail.com","role":"buyer","phone":"+256 755 990 114","whatsapp":"256755990114","district":"Wakiso","isVerified":true,"joinedDate":"2025-05-18","avatarUrl":"https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
              phone = excluded.phone,
              whatsapp = excluded.whatsapp,
              district = excluded.district,
              business_name = excluded.business_name,
              is_verified = excluded.is_verified,
              joined_date = excluded.joined_date,
              avatar_url = excluded.avatar_url,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('users', 'user_buyer_sarah', '{"id":"user_buyer_sarah","name":"Sarah Namubiru","email":"sarah.namubiru@gmail.com","role":"buyer","phone":"+256 755 990 114","whatsapp":"256755990114","district":"Wakiso","isVerified":true,"joinedDate":"2025-05-18","avatarUrl":"https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
INSERT INTO wanted_requests (id, buyer_id, buyer_name, buyer_phone, buyer_whatsapp, title, description, category_id, category_name, district, budget_ugx, status, responses_count, created_at, raw_json, updated_at)
            VALUES ('wnt_1793892933382_ws8of', 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2', 'Quest Savior', '0795433567', '0795433567', 'samsung', '', 'cat_phones', 'Phones and accessories', 'Kampala', 10000, 'active', 0, '2026-11-05T15:35:33.382Z', '{"id":"wnt_1793892933382_ws8of","budgetUgx":10000,"categoryId":"cat_phones","status":"active","title":"samsung","categoryName":"Phones and accessories","district":"Kampala","description":"","createdAt":"2026-11-05T15:35:33.382Z","buyerPhone":"0795433567","buyerName":"Quest Savior","buyerWhatsapp":"0795433567","buyerId":"bpzCx5PnIcQTJKRuq6GHl9mHCnN2","responsesCount":0}', '2026-11-23T09:11:28.864Z')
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
              updated_at = excluded.updated_at;
INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('wanted_requests', 'wnt_1793892933382_ws8of', '{"id":"wnt_1793892933382_ws8of","budgetUgx":10000,"categoryId":"cat_phones","status":"active","title":"samsung","categoryName":"Phones and accessories","district":"Kampala","description":"","createdAt":"2026-11-05T15:35:33.382Z","buyerPhone":"0795433567","buyerName":"Quest Savior","buyerWhatsapp":"0795433567","buyerId":"bpzCx5PnIcQTJKRuq6GHl9mHCnN2","responsesCount":0}', '2026-11-23T09:11:28.864Z')
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at;
