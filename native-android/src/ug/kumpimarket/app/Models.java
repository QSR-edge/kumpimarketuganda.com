package ug.kumpimarket.app;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

public class Models {

    public static final long THREE_DAYS_MS = 3L * 24L * 60L * 60L * 1000L;
    public static final String ADMIN_EMAIL = "saviorquest3@gmail.com";

    public static class UserProfile {
        public String id = "";
        public String email = "";
        public String name = "";
        public String ownerFullName = "";
        public String role = "seller";
        public String accountType = "regular"; // regular | business
        public String phone = "";
        public String whatsapp = "";
        public String region = "Cities";
        public String district = "Kampala Capital City";
        public String locationDetails = "";
        public String businessName = "";
        public boolean isVerified = false;
        public String joinedDate = "";
        public String avatarUrl = "";
        public String nationalIdNumber = "";
        public String nationalIdUrl = "";
        public boolean allowDocumentUpdate = false;
        public boolean onboardingCompleted = false;
        public String documentsSubmittedAt = "";
        public String accountStatus = "active"; // active | suspended | pending_onboarding
        public String suspensionReason = "";
        public String verificationStatus = "unsubmitted"; // unsubmitted | pending | approved | rejected
        public String verificationNote = "";
        public String deletionRequestedAt = "";
        public String deletionReason = "";
        public boolean canPostAds = true;
        public boolean canMessage = true;
        public boolean canPostWanted = true;

        public boolean isAdmin() {
            return ADMIN_EMAIL.equalsIgnoreCase(email) || "admin".equalsIgnoreCase(role);
        }

        public boolean isBusinessAccount() {
            return "business".equalsIgnoreCase(accountType);
        }

        public boolean isSuspended() {
            return !isAdmin() && "suspended".equalsIgnoreCase(accountStatus);
        }

        public boolean needsOnboarding() {
            if (isAdmin()) return false;
            return !onboardingCompleted
                    || "pending_onboarding".equalsIgnoreCase(accountStatus)
                    || nonEmpty(phone, "").isEmpty()
                    || nonEmpty(district, "").isEmpty();
        }

        public boolean canUploadVerification() {
            return nonEmpty(nationalIdUrl, "").isEmpty()
                    || "rejected".equalsIgnoreCase(verificationStatus)
                    || "unsubmitted".equalsIgnoreCase(verificationStatus)
                    || allowDocumentUpdate;
        }

        public String displayLabel() {
            if (isBusinessAccount() && !nonEmpty(businessName, "").isEmpty()) {
                return businessName.trim();
            }
            return nonEmpty(name, "Kumpi User");
        }
    }

    public static class ListingPackage {
        public String id = "standard";
        public String name = "Standard";
        public String tagline = "";
        public long feeUgx = 5000L;
        public long renewalFeeUgx = 2000L;
        public int durationDays = 30;
        public int listingQuantity = 1;
        public String allowedAccountTypes = "all"; // all | regular | business
        public boolean isActive = true;
        public boolean isRenewal = false;
        public String badge = "Standard";
        public long boostPriceUgx = 5000L;
        public long featuredPriceUgx = 10000L;
        public List<String> features = new ArrayList<>();

        public ListingPackage() {}

        public ListingPackage(
                String id,
                String name,
                String tagline,
                long feeUgx,
                long renewalFeeUgx,
                int durationDays,
                int listingQuantity,
                String allowedAccountTypes,
                boolean isActive,
                boolean isRenewal,
                String badge,
                List<String> features
        ) {
            this.id = id;
            this.name = name;
            this.tagline = tagline;
            this.feeUgx = feeUgx;
            this.renewalFeeUgx = renewalFeeUgx;
            this.durationDays = durationDays;
            this.listingQuantity = listingQuantity;
            this.allowedAccountTypes = allowedAccountTypes;
            this.isActive = isActive;
            this.isRenewal = isRenewal;
            this.badge = badge;
            this.features = features != null ? new ArrayList<>(features) : new ArrayList<>();
        }

        public ListingPackage(
                String id,
                String name,
                String tagline,
                long feeUgx,
                int durationDays,
                int listingQuantity,
                String allowedAccountTypes,
                boolean isActive,
                boolean isRenewal,
                String badge,
                List<String> features
        ) {
            this(id, name, tagline, feeUgx, 2000L, durationDays, listingQuantity, allowedAccountTypes, isActive, isRenewal, badge, features);
        }
    }

    public static class PrivacyRequest {
        public String id = "";
        public String userId = "";
        public String email = "";
        public String name = "";
        public String phone = "";
        public String type = "complaint"; // account_deletion | data_request | complaint | contact
        public String subject = "";
        public String message = "";
        public String status = "pending"; // pending | in_review | completed | dismissed
        public String adminNote = "";
        public String createdAt = "";
        public String updatedAt = "";
    }

    public static class PaymentRecord {
        public String id = "";
        public String reference = "";
        public String listingId = "";
        public String listingTitle = "";
        public long amountUgx = 0L;
        public String currency = "UGX";
        public String provider = "jjuma_pay";
        public String accountOrPhone = "";
        public String status = "successful";
        public String packageId = "standard";
        public String packageName = "Standard";
        public String createdAt = "";
        public String receiptNumber = "";
    }

    public static class Advertisement {
        public String id = "";
        public String sellerId = "";
        public String sellerName = "";
        public String sellerPhone = "";
        public String sellerWhatsapp = "";
        public boolean sellerVerified = false;
        public String categoryId = "";
        public String categoryName = "";
        public String subcategory = "";
        public String title = "";
        public String description = "";
        public long price = 0L;
        public String priceType = "negotiable";
        public String condition = "used_good";
        public String district = "Kampala Capital City";
        public String town = "";
        public List<String> images = new ArrayList<>();
        public String status = "active";
        public String packageId = "standard";
        public long feePaidUgx = 0L;
        public long viewsCount = 0L;
        public long phoneClicksCount = 0L;
        public long whatsappClicksCount = 0L;
        public long favoritesCount = 0L;
        public String createdAt = "";
        public String expiresAt = "";
        public boolean isPromoted = false;
        public boolean isFeatured = false;
        public boolean isBoosted = false;
        public String boostedAt = "";
        public String boostExpiresAt = "";
        public int boostDurationDays = 14;
        public boolean isBannerActive = true;
        public long bannerClickCount = 0L;
        public long bannerViewCount = 0L;
        public int freeRenewalCount = 0;
        public String freeRenewalPromoId = "";
        public String freeRenewalClaimedAt = "";
        public long inquiriesCount = 0L;
        public long impressionsCount = 0L;
        public long sharesCount = 0L;
        public String rejectionReason = "";
        public String paymentPhone = "";
        public String paymentProvider = "";
        public boolean isFreeListing = false;
    }

    public static class PlatformSettings {
        public String siteName = "Kumpi Market Uganda";
        public long standardListingFeeUgx = 5000L;
        public long renewalFeeUgx = 2000L;
        public long featuredListingFeeUgx = 15000L;
        public long boostedListingFeeUgx = 10000L;
        public long agentListingFeeUgx = 20000L;
        public long businessListingFeeUgx = 35000L;
        public long businessGoldenFeeUgx = 65000L;
        public long diamondListingFeeUgx = 100000L;
        public int standardDurationDays = 30;
        public boolean freePostingEnabled = false;
        public boolean freeRenewalEnabled = false;
        public int freeRenewalLimitPerUser = 1;
        public String freeRenewalPromoId = "promo_1";
        public int freeRenewalCampaignClaims = 0;
        public boolean freeBoostEnabled = false;
        public long boostPriceUgx = 5000L;
        public int boostBannerDurationDays = 14;
        public int boostBannerRotationSeconds = 5;
        public boolean autoApprovePaidListings = true;
        public boolean sandboxMode = true;
        public String heroNotice = "Notice: Ads stay visible for 30 days. Buyers contact sellers directly with zero middleman fees.";
        public java.util.Map<String, ListingPackage> packages = buildDefaultPackages();
    }

    public static java.util.Map<String, ListingPackage> buildDefaultPackages() {
        java.util.Map<String, ListingPackage> map = new java.util.LinkedHashMap<>();
        map.put("standard", new ListingPackage(
                "standard", "Standard",
                "Single-product visibility in search & district listings",
                5000L, 2000L, 30, 1, "all", true, false, "Standard",
                Arrays.asList("1 active product listing", "30 days public visibility", "Direct phone & WhatsApp buyer contact")
        ));
        map.put("featured", new ListingPackage(
                "featured", "Featured",
                "Priority homepage showcase and top of category search",
                15000L, 5000L, 30, 1, "all", true, false, "Featured",
                Arrays.asList("1 featured product listing", "Homepage priority showcase", "Top of category search results")
        ));
        map.put("agent", new ListingPackage(
                "agent", "Bronze",
                "Built for independent agents & brokers selling high-value items",
                20000L, 7000L, 30, 1, "all", true, false, "Bronze",
                Arrays.asList("1 Bronze-priority product listing", "Highlighted Bronze contact card", "30 days priority lead matching")
        ));
        map.put("business_pro", new ListingPackage(
                "business_pro", "Business Pro",
                "Multi-item or single-product promotion for verified Uganda shops",
                35000L, 12000L, 45, 5, "business", true, false, "Business Pro",
                Arrays.asList("Up to 5 product listings (or single-product boost)", "45 days extended marketplace duration", "Business storefront highlight")
        ));
        map.put("business_golden", new ListingPackage(
                "business_golden", "Business Golden",
                "Premium high-volume business tier with homepage & district priority",
                65000L, 25000L, 60, 15, "business", true, false, "Business Golden",
                Arrays.asList("Up to 15 product listings (single-product eligible)", "60 days extended visibility", "Golden business placement")
        ));
        map.put("diamond", new ListingPackage(
                "diamond", "Diamond",
                "Maximum nationwide spotlight for flagship listings & enterprise brands",
                100000L, 40000L, 90, 30, "business", true, false, "Diamond",
                Arrays.asList("Up to 30 listings or flagship single-product spotlight", "90 days nationwide top-banner priority", "Top placement in search & categories")
        ));
        map.put("renew", new ListingPackage(
                "renew", "Ad Re-subscription",
                "Reactivate an expired advertisement for another 30 days",
                2000L, 2000L, 30, 1, "all", true, true, "Renew",
                Arrays.asList("30 days renewed public visibility", "Keep all previous views & inquiries", "Instant reactivation via Mobile Money")
        ));
        return map;
    }

    public static List<ListingPackage> getPackagesForAccount(
            PlatformSettings settings,
            UserProfile user,
            boolean includeRenewal,
            boolean includeInactive
    ) {
        java.util.Map<String, ListingPackage> source =
                (settings != null && settings.packages != null && !settings.packages.isEmpty())
                        ? settings.packages
                        : buildDefaultPackages();
        boolean isBusiness = user != null && (user.isBusinessAccount() || user.isAdmin());
        List<ListingPackage> out = new ArrayList<>();
        for (ListingPackage p : source.values()) {
            if (p == null) continue;
            if (!includeInactive && !p.isActive) continue;
            if (!includeRenewal && (p.isRenewal || "renew".equals(p.id))) continue;
            String scope = nonEmpty(p.allowedAccountTypes, "all").toLowerCase(Locale.US);
            if ("business".equals(scope) && !isBusiness) continue;
            out.add(p);
        }
        return out;
    }

    public static long resolvePackageRenewalFee(PlatformSettings settings, String packageId) {
        if (settings != null && settings.freeRenewalEnabled) {
            return 0L;
        }
        String key = "business".equals(packageId) ? "business_pro" : nonEmpty(packageId, "standard");
        if (settings != null && settings.packages != null) {
            ListingPackage pkg = settings.packages.get(key);
            if (pkg != null && pkg.renewalFeeUgx > 0L) {
                return pkg.renewalFeeUgx;
            }
            ListingPackage renewPkg = settings.packages.get("renew");
            if (renewPkg != null) {
                if (renewPkg.feeUgx > 0L) return renewPkg.feeUgx;
                if (renewPkg.renewalFeeUgx > 0L) return renewPkg.renewalFeeUgx;
            }
        }
        return settings != null && settings.renewalFeeUgx > 0L ? settings.renewalFeeUgx : 2000L;
    }

    public static long resolveBoostPrice(PlatformSettings settings, String packageId) {
        if (settings != null && settings.freeBoostEnabled) {
            return 0L;
        }
        String key = "business".equals(packageId) ? "business_pro" : nonEmpty(packageId, "standard");
        if (settings != null && settings.packages != null) {
            ListingPackage pkg = settings.packages.get(key);
            if (pkg != null && pkg.boostPriceUgx > 0L) {
                return pkg.boostPriceUgx;
            }
        }
        return settings != null ? Math.max(0L, settings.boostPriceUgx) : 5000L;
    }

    public static class CategoryOption {
        public final String id;
        public final String name;
        public final List<String> subcategories;

        public CategoryOption(String id, String name, List<String> subcategories) {
            this.id = id;
            this.name = name;
            this.subcategories = subcategories;
        }

        public String getDefaultSubcategory() {
            return (subcategories != null && !subcategories.isEmpty()) ? subcategories.get(0) : "General";
        }

        @Override
        public String toString() {
            return name;
        }
    }

    public static class WantedRequest {
        public String id = "";
        public String buyerId = "";
        public String buyerName = "";
        public String buyerPhone = "";
        public String buyerWhatsapp = "";
        public String title = "";
        public String description = "";
        public String categoryId = "";
        public String categoryName = "";
        public String district = "Kampala Capital City";
        public long budgetUgx = 0L;
        public String status = "active";
        public String createdAt = "";
        public long responsesCount = 0L;
    }

    public static class ListingReport {
        public String id = "";
        public String listingId = "";
        public String listingTitle = "";
        public String reporterId = "";
        public String reporterName = "";
        public String reason = "other";
        public String details = "";
        public String status = "pending";
        public String createdAt = "";
    }

    public static class ChatMessage {
        public String id = "";
        public String senderId = "";
        public String senderName = "";
        public String text = "";
        public String timestamp = "";
    }

    public static class Conversation {
        public String id = "";
        public String listingId = "";
        public String listingTitle = "";
        public long listingPrice = 0L;
        public String buyerId = "";
        public String buyerName = "";
        public String sellerId = "";
        public String sellerName = "";
        public String updatedAt = "";
        public List<ChatMessage> messages = new ArrayList<>();
    }

    public static class SavedSearch {
        public String id = "";
        public String query = "";
        public String categoryId = "all";
        public String district = "All Districts";
        public String createdAt = "";
    }

    public static final List<CategoryOption> DEFAULT_CATEGORIES = new ArrayList<>();
    static {
        DEFAULT_CATEGORIES.add(new CategoryOption("all", "All Categories", Arrays.asList("General")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_electronics", "Electronics and computers",
                Arrays.asList("Laptops", "Desktop PCs", "Computer Accessories", "Audio & Speakers", "TV & Monitors", "Printers & Scanners")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_phones", "Phones and accessories",
                Arrays.asList("Smartphones", "Feature Phones", "Tablets & iPads", "Smartwatches", "Cases & Chargers")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_vehicles", "Vehicles and motorcycles",
                Arrays.asList("Cars & SUVs", "Motorcycles & Boda Bodas", "Commercial Trucks & Vans", "Tractors & Machinery", "Auto Parts & Tyres")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_property_sale", "Property for sale",
                Arrays.asList("Residential Houses", "Commercial Buildings", "Apartments & Condos", "Warehouses")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_rentals", "Houses and rooms for rent",
                Arrays.asList("Self-contained Apartments", "Single Rooms", "Furnished Airbnbs", "Commercial Retail Shops")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_land", "Land and plots",
                Arrays.asList("Surveyed 50x100 Plots", "100x100 Plots", "Commercial Highway Land", "Agricultural Farm Land (Acres)")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_furniture", "Furniture and home appliances",
                Arrays.asList("Living Room Sets", "Beds & Mattresses", "Kitchen & Cookers", "Fridges & Freezers")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_agriculture", "Agriculture and farm produce",
                Arrays.asList("Maize & Cereals", "Beans & Pulses", "Coffee & Cocoa", "Animal Feeds")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_livestock", "Livestock and poultry",
                Arrays.asList("Dairy Cattle & Bulls", "Boer & Local Goats", "Layers & Broilers", "Pigs & Piglets")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_construction", "Building and construction materials",
                Arrays.asList("Cement & Aggregates", "Iron Sheets & Roofing", "Steel & Rebars", "Treated Timber")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_jobs", "Jobs and commercial services",
                Arrays.asList("Job Vacancies", "Transport & Trucking", "Carpentry & Electrical", "Plumbing & Construction")));
        DEFAULT_CATEGORIES.add(new CategoryOption("cat_fashion", "Fashion and personal beauty",
                Arrays.asList("Men Shoes & Clothing", "Women Fashion", "Kitenge & Traditional", "Bags & Accessories")));
    }

    public static final java.util.Map<String, String[]> UGANDA_REGIONS = new java.util.LinkedHashMap<>();
    static {
        UGANDA_REGIONS.put("Cities", new String[]{
            "Kampala Capital City", "Arua City", "Fort Portal City", "Gulu City", "Hoima City",
            "Jinja City", "Lira City", "Masaka City", "Mbale City", "Mbarara City", "Soroti City"
        });
        UGANDA_REGIONS.put("Central Region", new String[]{
            "Buikwe", "Bukomansimbi", "Butambala", "Buvuma", "Gomba", "Kalangala", "Kalungu",
            "Kassanda", "Kayunga", "Kiboga", "Kyankwanzi", "Kyotera", "Luweero", "Lwengo",
            "Lyantonde", "Masaka", "Mityana", "Mpigi", "Mubende", "Mukono", "Nakaseke",
            "Nakasongola", "Rakai", "Sembabule", "Wakiso"
        });
        UGANDA_REGIONS.put("Eastern Region", new String[]{
            "Amuria", "Budaka", "Bududa", "Bugiri", "Bugweri", "Bukedea", "Bukwo", "Bulambuli",
            "Busia", "Butaleja", "Butebo", "Buyende", "Iganga", "Kaberamaido", "Kalaki", "Kaliro",
            "Kamuli", "Kapchorwa", "Katakwi", "Kibuku", "Kumi", "Kween", "Luuka", "Manafwa",
            "Mayuge", "Namisindwa", "Namayingo", "Namutumba", "Ngora", "Pallisa", "Serere",
            "Sironko", "Soroti", "Tororo"
        });
        UGANDA_REGIONS.put("Northern Region", new String[]{
            "Abim", "Adjumani", "Agago", "Alebtong", "Amolatar", "Amudat", "Amuru", "Apac",
            "Dokolo", "Kaabong", "Karenga", "Kitgum", "Koboko", "Kole", "Kotido", "Kwania",
            "Lamwo", "Lira", "Madi-Okollo", "Maracha", "Moroto", "Moyo", "Nabilatuk",
            "Nakapiripirit", "Napak", "Nebbi", "Nwoya", "Obongi", "Omoro", "Otuke", "Oyam",
            "Pader", "Pakwach", "Terego", "Yumbe", "Zombo"
        });
        UGANDA_REGIONS.put("Western Region", new String[]{
            "Buhweju", "Buliisa", "Bundibugyo", "Bunyangabu", "Bushenyi", "Ibanda", "Isingiro",
            "Kabale", "Kabarole", "Kagadi", "Kakumiro", "Kamwenge", "Kanungu", "Kasese",
            "Kazo", "Kibaale", "Kikuube", "Kiruhura", "Kiryandongo", "Kisoro", "Kitagwenda",
            "Kyegegwa", "Kyenjojo", "Masindi", "Mbarara", "Mitooma", "Ntoroko", "Ntungamo",
            "Rubanda", "Rubirizi", "Rukiga", "Rukungiri", "Rwampara", "Sheema"
        });
    }

    public static String[] getRegionNames() {
        return UGANDA_REGIONS.keySet().toArray(new String[0]);
    }

    public static String[] getDistrictsForRegion(String region) {
        if (region != null) {
            String[] match = UGANDA_REGIONS.get(region);
            if (match != null && match.length > 0) return match;
            for (java.util.Map.Entry<String, String[]> e : UGANDA_REGIONS.entrySet()) {
                if (e.getKey().equalsIgnoreCase(region.trim())) {
                    return e.getValue();
                }
            }
        }
        return UGANDA_REGIONS.get("Cities");
    }

    public static String inferRegionFromDistrict(String district) {
        String target = nonEmpty(district, "").toLowerCase(Locale.US);
        if (target.isEmpty()) return "Cities";
        for (java.util.Map.Entry<String, String[]> e : UGANDA_REGIONS.entrySet()) {
            for (String d : e.getValue()) {
                if (d.equalsIgnoreCase(target)) {
                    return e.getKey();
                }
            }
        }
        if (target.contains("kampala")) return "Cities";
        return "Central Region";
    }

    public static final String[] UGANDA_DISTRICTS = new String[]{
        "Kampala Capital City", "Wakiso", "Mukono", "Arua City", "Fort Portal City",
        "Gulu City", "Hoima City", "Jinja City", "Lira City", "Masaka City",
        "Mbale City", "Mbarara City", "Soroti City",
        "Abim", "Adjumani", "Agago", "Alebtong", "Amolatar", "Amudat", "Amuria",
        "Amuru", "Apac", "Budaka", "Bududa", "Bugiri", "Bugweri", "Buhweju",
        "Buikwe", "Bukedea", "Bukomansimbi", "Bukwo", "Bulambuli", "Buliisa",
        "Bundibugyo", "Bunyangabu", "Bushenyi", "Busia", "Butaleja", "Butambala",
        "Butebo", "Buvuma", "Buyende", "Dokolo", "Gomba", "Ibanda", "Iganga",
        "Isingiro", "Kaabong", "Kabale", "Kabarole", "Kaberamaido", "Kagadi",
        "Kakumiro", "Kalaki", "Kalangala", "Kaliro", "Kalungu", "Kamuli",
        "Kamwenge", "Kanungu", "Kapchorwa", "Karenga", "Kasese", "Kassanda",
        "Katakwi", "Kayunga", "Kazo", "Kibaale", "Kiboga", "Kibuku", "Kikuube",
        "Kiruhura", "Kiryandongo", "Kisoro", "Kitagwenda", "Kitgum", "Koboko",
        "Kole", "Kotido", "Kumi", "Kwania", "Kween", "Kyankwanzi", "Kyegegwa",
        "Kyenjojo", "Kyotera", "Lamwo", "Lira", "Luuka", "Luweero", "Lwengo",
        "Lyantonde", "Madi-Okollo", "Manafwa", "Maracha", "Masaka", "Masindi",
        "Mayuge", "Mbarara", "Mitooma", "Mityana", "Moroto", "Moyo", "Mpigi",
        "Mubende", "Nabilatuk", "Nakapiripirit", "Nakaseke", "Nakasongola",
        "Namayingo", "Namisindwa", "Namutumba", "Napak", "Nebbi", "Ngora",
        "Ntoroko", "Ntungamo", "Nwoya", "Obongi", "Omoro", "Otuke", "Oyam",
        "Pader", "Pakwach", "Pallisa", "Rakai", "Rubanda", "Rubirizi", "Rukiga",
        "Rukungiri", "Rwampara", "Sembabule", "Serere", "Sheema", "Sironko",
        "Soroti", "Terego", "Tororo", "Yumbe", "Zombo"
    };

    public static String formatUgx(long amount) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.US);
        return "UGX " + nf.format(Math.max(0L, amount));
    }

    public static long parseIsoMillis(String iso) {
        if (iso == null || iso.trim().isEmpty()) return -1L;
        String[] patterns = new String[]{
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm:ss.SSSZ",
            "yyyy-MM-dd'T'HH:mm:ssZ",
            "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
            "yyyy-MM-dd'T'HH:mm:ssXXX",
            "yyyy-MM-dd"
        };
        for (String p : patterns) {
            try {
                SimpleDateFormat sdf = new SimpleDateFormat(p, Locale.US);
                sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
                Date d = sdf.parse(iso.trim());
                if (d != null) return d.getTime();
            } catch (Exception ignored) {
            }
        }
        return -1L;
    }

    public static String formatIsoNowPlusDays(int days) {
        Date target = new Date(System.currentTimeMillis() + (long) days * 24L * 60L * 60L * 1000L);
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
        return sdf.format(target);
    }

    public static String formatIsoNow() {
        return formatIsoNowPlusDays(0);
    }

    public static String formatTodayDate() {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        return sdf.format(new Date());
    }

    public static boolean isLegitimateListing(Advertisement ad) {
        if (ad == null) return false;
        if ("awaiting_payment".equals(ad.status)) return false;
        return ad.feePaidUgx > 0L || ad.isFreeListing || "free_posting".equals(ad.paymentProvider);
    }

    public static boolean isExpiredAd(Advertisement ad) {
        if (ad == null) return false;
        if ("expired".equals(ad.status)) return true;
        long exp = parseIsoMillis(ad.expiresAt);
        if (exp <= 0L) return false;
        return System.currentTimeMillis() >= exp;
    }

    public static boolean isPastGracePeriod(Advertisement ad) {
        if (ad == null) return false;
        long exp = parseIsoMillis(ad.expiresAt);
        if (exp <= 0L) return false;
        return System.currentTimeMillis() >= exp + THREE_DAYS_MS;
    }

    public static int computeDaysRemaining(String expiresAt) {
        long exp = parseIsoMillis(expiresAt);
        if (exp <= 0L) return 30;
        long diff = exp - System.currentTimeMillis();
        if (diff <= 0L) return 0;
        return (int) Math.ceil((double) diff / (24.0 * 60.0 * 60.0 * 1000.0));
    }

    public static int computeGraceHoursRemaining(String expiresAt) {
        long exp = parseIsoMillis(expiresAt);
        if (exp <= 0L) return 0;
        long diff = (exp + THREE_DAYS_MS) - System.currentTimeMillis();
        if (diff <= 0L) return 0;
        return (int) Math.ceil((double) diff / (60.0 * 60.0 * 1000.0));
    }

    public static String formatConditionLabel(String cond) {
        if ("new".equals(cond)) return "Brand New";
        if ("used_like_new".equals(cond)) return "Used - Like New";
        if ("used_fair".equals(cond)) return "Used - Fair";
        if ("not_applicable".equals(cond)) return "N/A";
        return "Used - Good";
    }

    public static String formatPriceTypeLabel(String pt) {
        if ("fixed".equals(pt)) return "Fixed Price";
        if ("contact_for_price".equals(pt)) return "Contact for Price";
        return "Negotiable";
    }

    public static String nonEmpty(String val, String fallback) {
        String fb = fallback == null ? "" : fallback;
        if (val == null) return fb;
        String trimmed = val.trim();
        if (trimmed.isEmpty()
                || "null".equalsIgnoreCase(trimmed)
                || "undefined".equalsIgnoreCase(trimmed)
                || "(null)".equalsIgnoreCase(trimmed)) {
            return fb;
        }
        return trimmed;
    }

    public static boolean isLiveBoostedBanner(Advertisement ad) {
        if (ad == null || !ad.isBoosted || !ad.isBannerActive) return false;
        if (!"active".equals(ad.status) || isExpiredAd(ad)) return false;
        long boostExp = parseIsoMillis(ad.boostExpiresAt);
        if (boostExp <= 0L) return true;
        return System.currentTimeMillis() < boostExp;
    }

    public static boolean isBoostExpired(Advertisement ad) {
        if (ad == null || !ad.isBoosted) return false;
        long boostExp = parseIsoMillis(ad.boostExpiresAt);
        if (boostExp <= 0L) return false;
        return System.currentTimeMillis() >= boostExp;
    }

    public static int countUserFreeRenewalsInRound(List<Advertisement> allAds, String uid, String promoId) {
        if (allAds == null || uid == null || uid.trim().isEmpty()) return 0;
        String round = nonEmpty(promoId, "promo_1");
        int count = 0;
        for (Advertisement ad : allAds) {
            if (ad == null || !uid.equals(ad.sellerId)) continue;
            if (ad.freeRenewalCount > 0 && round.equals(nonEmpty(ad.freeRenewalPromoId, ""))) {
                count += ad.freeRenewalCount;
            }
        }
        return count;
    }

    public static class AuditLog {
        public String id = "";
        public String action = "";
        public String actorName = "";
        public String actorRole = "";
        public String targetId = "";
        public String details = "";
        public String timestamp = "";
    }

    public static class PackageRevenueStat {
        public String packageName = "";
        public long amountUgx = 0L;
        public int count = 0;
    }

    public static class CategoryCountStat {
        public String categoryName = "";
        public int count = 0;
    }

    public static class AdminStats {
        public int totalUsers = 0;
        public int activeListingsCount = 0;
        public int paidListingsCount = 0;
        public long totalRevenueUgx = 0L;
        public int pendingReviewCount = 0;
        public int reportedListingsCount = 0;
        public int totalWantedCount = 0;
        public List<PackageRevenueStat> revenueByPackage = new ArrayList<>();
        public List<CategoryCountStat> categoryDistribution = new ArrayList<>();
    }

    public static class AdminPasscodeInfo {
        public String id = "";
        public String label = "";
        public boolean isActive = true;
        public String createdAt = "";
        public String updatedAt = "";
        public String lastUsedAt = "";
        public String createdBy = "";
    }

    public static class AdminPasscodeStatus {
        public boolean hasPasscode = true;
        public int passcodeCount = 0;
        public int activeCount = 0;
        public boolean envPasscodeConfigured = false;
        public boolean unlocked = false;
    }
}

