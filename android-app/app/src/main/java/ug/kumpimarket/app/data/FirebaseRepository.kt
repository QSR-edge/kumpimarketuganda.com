package ug.kumpimarket.app.data

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.UserProfileChangeRequest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

object FirebaseRepository {
    private const val PROJECT_ID = "deductive-falcon-m3kqt"
    private const val APP_ID = "1:467310946718:android:f6a5153dafb3801172ce8f"
    private const val API_KEY = "AIzaSyBJa7XKRfE7MwleW2KTFCdzSbWuQn11rFc"
    private const val STORAGE_BUCKET = "deductive-falcon-m3kqt.firebasestorage.app"
    private const val SENDER_ID = "467310946718"
    private const val D1_API_BASE = "https://www.kumpimarketuganda.com/api/d1"

    private var appInstance: FirebaseApp? = null
    private var authInstance: FirebaseAuth? = null

    fun init(context: Context) {
        if (appInstance != null) return
        val existing = FirebaseApp.getApps(context).firstOrNull()
        val app = existing ?: FirebaseApp.initializeApp(
            context.applicationContext,
            FirebaseOptions.Builder()
                .setProjectId(PROJECT_ID)
                .setApplicationId(APP_ID)
                .setApiKey(API_KEY)
                .setStorageBucket(STORAGE_BUCKET)
                .setGcmSenderId(SENDER_ID)
                .build()
        )
        appInstance = app
        // Firebase is strictly used for Authentication only.
        authInstance = FirebaseAuth.getInstance(app)
    }

    fun auth(): FirebaseAuth =
        authInstance ?: error("FirebaseRepository.init() must be called before auth access")

    fun currentFirebaseUid(): String? = auth().currentUser?.uid

    fun signOut() {
        auth().signOut()
    }

    private suspend fun getBearerToken(): String? {
        val user = auth().currentUser ?: return null
        return runCatching { user.getIdToken(false).await()?.token }.getOrNull()
    }

    suspend fun signIn(email: String, password: String): UserProfile {
        val result = auth().signInWithEmailAndPassword(email.trim(), password).await()
        val fbUser = result.user ?: error("Sign-in succeeded without user session")
        val existing = fetchUserProfile(fbUser.uid)
        if (existing != null) return existing

        val cleanEmail = (fbUser.email ?: email).trim().lowercase()
        val isAdmin = cleanEmail == "saviorquest3@gmail.com"
        return UserProfile(
            id = fbUser.uid,
            email = cleanEmail,
            name = (fbUser.displayName ?: cleanEmail.substringBefore('@')).ifBlank { "Kumpi User" },
            ownerFullName = (fbUser.displayName ?: "").trim(),
            role = if (isAdmin) "admin" else "buyer",
            accountType = "regular",
            district = "Kampala Capital City",
            isVerified = isAdmin,
            joinedDate = formatTodayDate(),
            onboardingCompleted = isAdmin,
            accountStatus = if (isAdmin) "active" else "pending_onboarding",
            verificationStatus = if (isAdmin) "approved" else "unsubmitted"
        )
    }

    suspend fun register(
        name: String,
        email: String,
        password: String,
        phone: String,
        district: String,
        role: String
    ): UserProfile {
        val result = auth().createUserWithEmailAndPassword(email.trim(), password).await()
        val fbUser = result.user ?: error("Account creation failed")
        runCatching {
            fbUser.updateProfile(
                UserProfileChangeRequest.Builder().setDisplayName(name.trim()).build()
            ).await()
        }
        val cleanEmail = email.trim().lowercase()
        val cleanRole = when {
            cleanEmail == "saviorquest3@gmail.com" -> "admin"
            role == "seller" -> "seller"
            else -> "buyer"
        }
        val cleanPhone = JjumaPayClient.normalizeUgandaPhone(phone)
        return UserProfile(
            id = fbUser.uid,
            email = cleanEmail,
            name = name.trim().ifBlank { "Kumpi User" },
            ownerFullName = name.trim().ifBlank { "Kumpi User" },
            role = cleanRole,
            accountType = "regular",
            phone = cleanPhone,
            whatsapp = cleanPhone,
            district = district.ifBlank { "Kampala Capital City" },
            isVerified = false,
            joinedDate = formatTodayDate(),
            avatarUrl = "",
            onboardingCompleted = false,
            accountStatus = "pending_onboarding",
            verificationStatus = "unsubmitted"
        )
    }

    suspend fun fetchUserProfile(uid: String): UserProfile? = withContext(Dispatchers.IO) {
        try {
            val token = getBearerToken() ?: return@withContext null
            val (code, body) = d1Request("GET", "$D1_API_BASE?action=user&id=$uid", null, token)
            if (code !in 200..299) return@withContext null
            val json = JSONObject(body)
            val u = json.optJSONObject("user") ?: return@withContext null
            val email = u.optString("email", "").lowercase()
            val isAdmin = email == "saviorquest3@gmail.com"
            UserProfile(
                id = u.optString("id", uid).ifBlank { uid },
                email = email,
                name = u.optString("name", ""),
                ownerFullName = u.optString("ownerFullName", ""),
                role = if (isAdmin) "admin" else u.optString("role", "buyer").ifBlank { "buyer" },
                accountType = u.optString("accountType", "regular").ifBlank { "regular" },
                phone = u.optString("phone", ""),
                whatsapp = u.optString("whatsapp", ""),
                district = u.optString("district", "Kampala Capital City").ifBlank { "Kampala Capital City" },
                businessName = u.optString("businessName", ""),
                isVerified = u.optBoolean("isVerified", false) || isAdmin,
                joinedDate = u.optString("joinedDate", ""),
                avatarUrl = u.optString("avatarUrl", ""),
                nationalIdUrl = u.optString("nationalIdUrl", ""),
                onboardingCompleted = u.optBoolean("onboardingCompleted", false) || isAdmin,
                accountStatus = u.optString("accountStatus", "active"),
                verificationStatus = u.optString("verificationStatus", "unsubmitted")
            )
        } catch (_: Exception) {
            null
        }
    }

    suspend fun fetchPlatformSettings(): PlatformSettings = withContext(Dispatchers.IO) {
        try {
            val (code, body) = d1Request("GET", "$D1_API_BASE?action=settings", null, null)
            if (code !in 200..299) return@withContext PlatformSettings()
            val root = JSONObject(body)
            val s = root.optJSONObject("settings") ?: return@withContext PlatformSettings()
            val packages = s.optJSONObject("packages")
            val featured = packages?.optJSONObject("featured")
            val standardFee = s.optLong("standardListingFeeUgx", 2000L)
            val renewalFee = s.optLong("renewalFeeUgx", standardFee)
            val featuredFee = featured?.optLong("feeUgx", 5000L) ?: 5000L
            PlatformSettings(
                siteName = s.optString("siteName", "Kumpi Market Uganda"),
                standardListingFeeUgx = standardFee,
                renewalFeeUgx = renewalFee,
                featuredListingFeeUgx = featuredFee,
                standardDurationDays = s.optInt("standardDurationDays", 30),
                freePostingEnabled = s.optBoolean("freePostingEnabled", false),
                freeRenewalEnabled = s.optBoolean("freeRenewalEnabled", false),
                heroNotice = s.optString(
                    "heroNotice",
                    "Buy & sell safely across all 135+ districts of Uganda."
                )
            )
        } catch (_: Exception) {
            PlatformSettings()
        }
    }

    suspend fun fetchListings(): List<Advertisement> = withContext(Dispatchers.IO) {
        val (code, body) = d1Request("GET", "$D1_API_BASE?action=listings", null, null)
        if (code !in 200..299) {
            throw RuntimeException("Unable to load listings from server (HTTP $code)")
        }
        val root = JSONObject(body)
        val arr = root.optJSONArray("listings") ?: JSONArray()
        val valid = mutableListOf<Advertisement>()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val ad = jsonToAdvertisement(obj)
            if (!isLegitimateListing(ad) || isPastGracePeriod(ad)) continue
            valid.add(ad)
        }
        valid.sortedWith(
            compareByDescending<Advertisement> { it.isPromoted }
                .thenByDescending { parseIsoMillis(it.createdAt) ?: 0L }
        )
    }

    suspend fun publishVerifiedListing(
        seller: UserProfile?,
        title: String,
        description: String,
        priceUgx: Long,
        category: CategoryOption,
        district: String,
        sellerPhone: String,
        packageId: String,
        feePaidUgx: Long,
        durationDays: Int,
        paymentPhone: String,
        isFree: Boolean
    ): Advertisement = withContext(Dispatchers.IO) {
        val adId = "ad-${System.currentTimeMillis()}-${UUID.randomUUID().toString().take(6)}"
        val nowIso = formatIsoNow()
        val expiresIso = formatIsoNowPlusDays(durationDays)
        val cleanPhone = JjumaPayClient.normalizeUgandaPhone(sellerPhone)
        val cleanPayPhone = JjumaPayClient.normalizeUgandaPhone(paymentPhone)
        val isPromoted = packageId == "featured" || packageId == "spotlight"

        val ad = Advertisement(
            id = adId,
            sellerId = seller?.id ?: "guest-${cleanPhone.filter { it.isDigit() }}",
            sellerName = seller?.name?.ifBlank { "Verified Seller" } ?: "Kumpi Seller",
            sellerPhone = cleanPhone,
            sellerWhatsapp = seller?.whatsapp?.ifBlank { cleanPhone } ?: cleanPhone,
            sellerVerified = seller?.isVerified ?: false,
            categoryId = category.id,
            categoryName = category.name,
            subcategory = category.defaultSubcategory,
            title = title.trim(),
            description = description.trim(),
            price = priceUgx,
            priceType = "negotiable",
            condition = "used_good",
            district = district,
            town = district,
            images = listOf("https://www.kumpimarketuganda.com/pwa-512x512.png"),
            status = "active",
            packageId = packageId,
            feePaidUgx = if (isFree) 0L else feePaidUgx,
            viewsCount = 0L,
            createdAt = nowIso,
            expiresAt = expiresIso,
            isPromoted = isPromoted,
            paymentPhone = cleanPayPhone,
            paymentProvider = if (isFree) "free_posting" else "jjuma_pay",
            isFreeListing = isFree
        )

        val listingObj = JSONObject().apply {
            put("id", ad.id)
            put("sellerId", ad.sellerId)
            put("sellerName", ad.sellerName)
            put("sellerPhone", ad.sellerPhone)
            put("sellerWhatsapp", ad.sellerWhatsapp)
            put("sellerVerified", ad.sellerVerified)
            put("categoryId", ad.categoryId)
            put("categoryName", ad.categoryName)
            put("subcategory", ad.subcategory)
            put("title", ad.title)
            put("description", ad.description)
            put("price", ad.price)
            put("priceType", ad.priceType)
            put("condition", ad.condition)
            put("district", ad.district)
            put("town", ad.town)
            put("images", JSONArray(ad.images))
            put("attributes", JSONObject())
            put("status", ad.status)
            put("packageId", ad.packageId)
            put("feePaidUgx", ad.feePaidUgx)
            put("viewsCount", 0L)
            put("createdAt", ad.createdAt)
            put("expiresAt", ad.expiresAt)
            put("updatedAt", nowIso)
            put("isPromoted", ad.isPromoted)
            put("paymentPhone", ad.paymentPhone)
            put("paymentProvider", ad.paymentProvider)
            put("isFreeListing", ad.isFreeListing)
        }
        val bodyPayload = JSONObject().apply {
            put("listing", listingObj)
        }
        val token = getBearerToken()
            ?: throw IllegalStateException("Please sign in to publish a listing.")
        val (code, respBody) = d1Request("POST", "$D1_API_BASE?action=create-listing", bodyPayload.toString(), token)
        if (code !in 200..299) {
            val err = runCatching { JSONObject(respBody).optString("error") }.getOrNull()
            throw RuntimeException(err?.takeIf { it.isNotBlank() } ?: "Failed to publish listing (HTTP $code)")
        }
        ad
    }

    suspend fun renewExpiredListing(
        ad: Advertisement,
        renewalFeeUgx: Long,
        durationDays: Int,
        paymentPhone: String,
        isFree: Boolean
    ): Advertisement = withContext(Dispatchers.IO) {
        val newExpires = formatIsoNowPlusDays(durationDays)
        val nowIso = formatIsoNow()
        val nextFee = if (isFree) ad.feePaidUgx else maxOf(ad.feePaidUgx, renewalFeeUgx)
        val patch = JSONObject().apply {
            put("status", "active")
            put("expiresAt", newExpires)
            put("updatedAt", nowIso)
            put("feePaidUgx", nextFee)
            put("paymentPhone", JjumaPayClient.normalizeUgandaPhone(paymentPhone))
            put("paymentProvider", if (isFree) "free_posting" else "jjuma_pay")
            put("isFreeListing", isFree)
        }
        val payload = JSONObject().apply {
            put("id", ad.id)
            put("patch", patch)
        }
        val token = getBearerToken()
            ?: throw IllegalStateException("Please sign in to renew your advertisement.")
        val (code, respBody) = d1Request("POST", "$D1_API_BASE?action=update-listing", payload.toString(), token)
        if (code !in 200..299) {
            val err = runCatching { JSONObject(respBody).optString("error") }.getOrNull()
            throw RuntimeException(err?.takeIf { it.isNotBlank() } ?: "Renewal failed (HTTP $code)")
        }
        ad.copy(
            status = "active",
            expiresAt = newExpires,
            feePaidUgx = nextFee
        )
    }

    suspend fun deleteListing(listingId: String) = withContext(Dispatchers.IO) {
        val token = getBearerToken()
            ?: throw IllegalStateException("Please sign in to delete your listing.")
        val (code, respBody) = d1Request("DELETE", "$D1_API_BASE?type=listing&id=$listingId", null, token)
        if (code !in 200..299) {
            val err = runCatching { JSONObject(respBody).optString("error") }.getOrNull()
            throw RuntimeException(err?.takeIf { it.isNotBlank() } ?: "Delete failed (HTTP $code)")
        }
    }

    private fun jsonToAdvertisement(obj: JSONObject): Advertisement {
        val imgArr = obj.optJSONArray("images")
        val imageList = mutableListOf<String>()
        if (imgArr != null) {
            for (i in 0 until imgArr.length()) {
                val u = imgArr.optString(i, "").trim()
                if (u.isNotBlank()) imageList.add(u)
            }
        }
        return Advertisement(
            id = obj.optString("id", ""),
            sellerId = obj.optString("sellerId", ""),
            sellerName = obj.optString("sellerName", ""),
            sellerPhone = obj.optString("sellerPhone", ""),
            sellerWhatsapp = obj.optString("sellerWhatsapp", ""),
            sellerVerified = obj.optBoolean("sellerVerified", false),
            categoryId = obj.optString("categoryId", ""),
            categoryName = obj.optString("categoryName", ""),
            subcategory = obj.optString("subcategory", ""),
            title = obj.optString("title", ""),
            description = obj.optString("description", ""),
            price = obj.optLong("price", 0L),
            priceType = obj.optString("priceType", "negotiable").ifBlank { "negotiable" },
            condition = obj.optString("condition", "used_good").ifBlank { "used_good" },
            district = obj.optString("district", "Kampala Capital City").ifBlank { "Kampala Capital City" },
            town = obj.optString("town", ""),
            images = imageList,
            status = obj.optString("status", "active").ifBlank { "active" },
            packageId = obj.optString("packageId", "standard").ifBlank { "standard" },
            feePaidUgx = obj.optLong("feePaidUgx", 0L),
            viewsCount = obj.optLong("viewsCount", 0L),
            createdAt = obj.optString("createdAt", ""),
            expiresAt = obj.optString("expiresAt", ""),
            isPromoted = obj.optBoolean("isPromoted", false),
            paymentPhone = obj.optString("paymentPhone", ""),
            paymentProvider = obj.optString("paymentProvider", ""),
            isFreeListing = obj.optBoolean("isFreeListing", false)
        )
    }

    private fun d1Request(
        method: String,
        urlString: String,
        jsonBody: String?,
        bearerToken: String?
    ): Pair<Int, String> {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 20000
            readTimeout = 25000
            setRequestProperty("Accept", "application/json")
            if (!bearerToken.isNullOrBlank()) {
                setRequestProperty("Authorization", "Bearer $bearerToken")
            }
            if (jsonBody != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            }
        }
        return try {
            if (jsonBody != null) {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(jsonBody)
                    writer.flush()
                }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
            val text = if (stream != null) {
                BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
            } else {
                "{}"
            }
            code to text
        } finally {
            conn.disconnect()
        }
    }
}
