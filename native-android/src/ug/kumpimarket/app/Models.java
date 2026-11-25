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
        public String role = "buyer";
        public String accountType = "regular"; // regular | business
        public String phone = "";
        public String whatsapp = "";
        public String district = "Kampala Capital City";
        public String businessName = "";
        public boolean isVerified = false;
        public String joinedDate = "";
        public String avatarUrl = "";
        public String nationalIdUrl = "";
        public boolean onboardingCompleted = false;
        public String documentsSubmittedAt = "";
        public String accountStatus = "active"; // active | suspended | pending_onboarding
        public String suspensionReason = "";
        public String verificationStatus = "unsubmitted"; // unsubmitted | pending | approved | rejected
        public String verificationNote = "";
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
            return !onboardingCompleted || "pending_onboarding".equalsIgnoreCase(accountStatus);
        }

        public String displayLabel() {
            if (isBusinessAccount() && !nonEmpty(businessName, "").isEmpty()) {
                return businessName.trim();
            }
            return nonEmpty(name, "Kumpi User");
        }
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
        public String packageName = "Standard Ad";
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
        public long urgentListingFeeUgx = 8000L;
        public long businessListingFeeUgx = 35000L;
        public int standardDurationDays = 30;
        public boolean freePostingEnabled = false;
        public boolean freeRenewalEnabled = false;
        public String heroNotice = "Notice: Ads stay visible for 30 days. Buyers contact sellers directly with zero middleman fees.";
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
}
