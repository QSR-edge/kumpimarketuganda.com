package ug.kumpimarket.app.data

import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.math.ceil
import kotlin.math.max

data class UserProfile(
    val id: String = "",
    val email: String = "",
    val name: String = "",
    val ownerFullName: String = "",
    val role: String = "buyer",
    val accountType: String = "regular",
    val phone: String = "",
    val whatsapp: String = "",
    val district: String = "Kampala Capital City",
    val businessName: String = "",
    val isVerified: Boolean = false,
    val joinedDate: String = "",
    val avatarUrl: String = "",
    val nationalIdUrl: String = "",
    val onboardingCompleted: Boolean = false,
    val accountStatus: String = "active",
    val verificationStatus: String = "unsubmitted"
)

data class Advertisement(
    val id: String = "",
    val sellerId: String = "",
    val sellerName: String = "",
    val sellerPhone: String = "",
    val sellerWhatsapp: String = "",
    val sellerVerified: Boolean = false,
    val categoryId: String = "",
    val categoryName: String = "",
    val subcategory: String = "",
    val title: String = "",
    val description: String = "",
    val price: Long = 0L,
    val priceType: String = "negotiable",
    val condition: String = "used_good",
    val district: String = "Kampala Capital City",
    val town: String = "",
    val images: List<String> = emptyList(),
    val status: String = "active",
    val packageId: String = "standard",
    val feePaidUgx: Long = 0L,
    val viewsCount: Long = 0L,
    val createdAt: String = "",
    val expiresAt: String = "",
    val isPromoted: Boolean = false,
    val paymentPhone: String = "",
    val paymentProvider: String = "",
    val isFreeListing: Boolean = false
)

data class PlatformSettings(
    val siteName: String = "Kumpi Market Uganda",
    val standardListingFeeUgx: Long = 2000L,
    val renewalFeeUgx: Long = 2000L,
    val featuredListingFeeUgx: Long = 5000L,
    val standardDurationDays: Int = 30,
    val freePostingEnabled: Boolean = false,
    val freeRenewalEnabled: Boolean = false,
    val heroNotice: String = "Buy & sell safely across all 135+ districts of Uganda."
)

data class CategoryOption(
    val id: String,
    val name: String,
    val defaultSubcategory: String
)

val DEFAULT_CATEGORIES = listOf(
    CategoryOption("all", "All", "General"),
    CategoryOption("cat-phones", "Phones & Tablets", "Smartphones"),
    CategoryOption("cat-vehicles", "Vehicles", "Cars"),
    CategoryOption("cat-electronics", "Electronics", "Laptops & TVs"),
    CategoryOption("cat-property", "Property & Land", "Houses & Land"),
    CategoryOption("cat-home", "Home & Furniture", "Furniture"),
    CategoryOption("cat-fashion", "Fashion & Beauty", "Clothing & Shoes"),
    CategoryOption("cat-agri", "Agriculture & Food", "Produce & Livestock"),
    CategoryOption("cat-services", "Jobs & Services", "Local Services")
)

val UGANDA_DISTRICTS = listOf(
    "Kampala Capital City",
    "Wakiso",
    "Mukono",
    "Mbarara",
    "Jinja",
    "Gulu",
    "Lira",
    "Mbale",
    "Entebbe",
    "Fort Portal",
    "Masaka",
    "Arua",
    "Soroti",
    "Hoima",
    "Kabale"
)

const val THREE_DAYS_MS = 3L * 24L * 60L * 60L * 1000L
const val THIRTY_DAYS_MS = 30L * 24L * 60L * 60L * 1000L

fun formatUgx(amount: Long): String {
    val formatter = NumberFormat.getNumberInstance(Locale.US)
    return "UGX ${formatter.format(max(0L, amount))}"
}

fun parseIsoMillis(iso: String?): Long? {
    if (iso.isNullOrBlank()) return null
    val patterns = listOf(
        "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
        "yyyy-MM-dd'T'HH:mm:ss'Z'",
        "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
        "yyyy-MM-dd'T'HH:mm:ssXXX",
        "yyyy-MM-dd"
    )
    for (pattern in patterns) {
        try {
            val sdf = SimpleDateFormat(pattern, Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
            }
            val parsed = sdf.parse(iso.trim())
            if (parsed != null) return parsed.time
        } catch (_: Exception) {
        }
    }
    return null
}

fun formatIsoNowPlusDays(days: Int): String {
    val target = Date(System.currentTimeMillis() + days.toLong() * 24L * 60L * 60L * 1000L)
    val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("UTC")
    }
    return sdf.format(target)
}

fun formatIsoNow(): String = formatIsoNowPlusDays(0)

fun formatTodayDate(): String {
    val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    return sdf.format(Date())
}

fun isLegitimateListing(ad: Advertisement): Boolean {
    if (ad.status == "awaiting_payment") return false
    return ad.feePaidUgx > 0L || ad.isFreeListing || ad.paymentProvider == "free_posting"
}

fun computeDaysRemaining(expiresAt: String?): Int {
    val expMs = parseIsoMillis(expiresAt) ?: return 30
    val diff = expMs - System.currentTimeMillis()
    if (diff <= 0L) return 0
    return ceil(diff.toDouble() / (24.0 * 60.0 * 60.0 * 1000.0)).toInt()
}

fun isExpiredAd(ad: Advertisement): Boolean {
    if (ad.status == "expired") return true
    val expMs = parseIsoMillis(ad.expiresAt) ?: return false
    return System.currentTimeMillis() >= expMs
}

fun isPastGracePeriod(ad: Advertisement): Boolean {
    val expMs = parseIsoMillis(ad.expiresAt) ?: return false
    return System.currentTimeMillis() >= expMs + THREE_DAYS_MS
}

fun computeGraceHoursRemaining(expiresAt: String?): Int {
    val expMs = parseIsoMillis(expiresAt) ?: return 0
    val graceEnd = expMs + THREE_DAYS_MS
    val diff = graceEnd - System.currentTimeMillis()
    if (diff <= 0L) return 0
    return ceil(diff.toDouble() / (60.0 * 60.0 * 1000.0)).toInt()
}
