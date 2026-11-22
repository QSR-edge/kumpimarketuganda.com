package ug.kumpimarket.app.data

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.UserProfileChangeRequest
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.tasks.await
import java.util.UUID

object FirebaseRepository {
    private const val PROJECT_ID = "deductive-falcon-m3kqt"
    private const val APP_ID = "1:467310946718:android:f6a5153dafb3801172ce8f"
    private const val API_KEY = "AIzaSyBJa7XKRfE7MwleW2KTFCdzSbWuQn11rFc"
    private const val STORAGE_BUCKET = "deductive-falcon-m3kqt.firebasestorage.app"
    private const val SENDER_ID = "467310946718"
    private const val FIRESTORE_DB_ID = "ai-studio-finditmarketugan-69b2daea-a9a7-4ceb-a3c4-e112e4add806"

    private var appInstance: FirebaseApp? = null
    private var dbInstance: FirebaseFirestore? = null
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
        authInstance = FirebaseAuth.getInstance(app)
        val firestore = FirebaseFirestore.getInstance(app, FIRESTORE_DB_ID)
        firestore.firestoreSettings = FirebaseFirestoreSettings.Builder()
            .setPersistenceEnabled(true)
            .build()
        dbInstance = firestore
    }

    private fun db(): FirebaseFirestore =
        dbInstance ?: error("FirebaseRepository.init() must be called before database access")

    fun auth(): FirebaseAuth =
        authInstance ?: error("FirebaseRepository.init() must be called before auth access")

    fun currentFirebaseUid(): String? = auth().currentUser?.uid

    fun signOut() {
        auth().signOut()
    }

    suspend fun signIn(email: String, password: String): UserProfile {
        val result = auth().signInWithEmailAndPassword(email.trim(), password).await()
        val fbUser = result.user ?: error("Sign-in succeeded without user session")
        val existing = fetchUserProfile(fbUser.uid)
        if (existing != null) return existing
        val fallback = UserProfile(
            id = fbUser.uid,
            email = (fbUser.email ?: email).trim().lowercase(),
            name = (fbUser.displayName ?: email.substringBefore('@')).ifBlank { "Kumpi User" },
            role = if (email.trim().equals("saviorquest3@gmail.com", ignoreCase = true)) "admin" else "buyer",
            district = "Kampala Capital City",
            isVerified = fbUser.isEmailVerified,
            joinedDate = formatTodayDate()
        )
        saveUserProfile(fallback)
        return fallback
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
        val cleanRole = if (email.trim().equals("saviorquest3@gmail.com", ignoreCase = true)) {
            "admin"
        } else if (role == "seller") {
            "seller"
        } else {
            "buyer"
        }
        val profile = UserProfile(
            id = fbUser.uid,
            email = email.trim().lowercase(),
            name = name.trim().ifBlank { "Kumpi User" },
            role = cleanRole,
            phone = JjumaPayClient.normalizeUgandaPhone(phone),
            whatsapp = JjumaPayClient.normalizeUgandaPhone(phone),
            district = district.ifBlank { "Kampala Capital City" },
            isVerified = false,
            joinedDate = formatTodayDate(),
            avatarUrl = ""
        )
        saveUserProfile(profile)
        return profile
    }

    suspend fun fetchUserProfile(uid: String): UserProfile? {
        return try {
            val snap = db().collection("users").document(uid).get().await()
            if (!snap.exists()) return null
            val email = snap.getString("email").orEmpty()
            val isAdmin = email.equals("saviorquest3@gmail.com", ignoreCase = true)
            UserProfile(
                id = uid,
                email = email,
                name = snap.getString("name").orEmpty(),
                role = if (isAdmin) "admin" else snap.getString("role").orEmpty().ifBlank { "buyer" },
                phone = snap.getString("phone").orEmpty(),
                whatsapp = snap.getString("whatsapp").orEmpty(),
                district = snap.getString("district").orEmpty().ifBlank { "Kampala Capital City" },
                businessName = snap.getString("businessName").orEmpty(),
                isVerified = snap.getBoolean("isVerified") ?: false,
                joinedDate = snap.getString("joinedDate").orEmpty(),
                avatarUrl = snap.getString("avatarUrl").orEmpty()
            )
        } catch (_: Exception) {
            null
        }
    }

    private suspend fun saveUserProfile(user: UserProfile) {
        // Strictly matches firestore.rules key whitelist for users/{userId}
        val payload = hashMapOf<String, Any>(
            "id" to user.id,
            "email" to user.email.trim().lowercase().take(256),
            "name" to user.name.trim().ifBlank { "User" }.take(120),
            "role" to user.role,
            "phone" to user.phone.take(50),
            "whatsapp" to user.whatsapp.take(50),
            "district" to user.district.ifBlank { "Kampala Capital City" }.take(100),
            "businessName" to user.businessName.take(150),
            "isVerified" to user.isVerified,
            "joinedDate" to user.joinedDate.ifBlank { formatTodayDate() }.take(50),
            "avatarUrl" to user.avatarUrl.take(2048)
        )
        db().collection("users").document(user.id).set(payload).await()
    }

    suspend fun fetchPlatformSettings(): PlatformSettings {
        return try {
            val snap = db().collection("settings").document("platform").get().await()
            if (!snap.exists()) return PlatformSettings()
            val packagesMap = snap.get("packages") as? Map<*, *>
            val featuredMap = packagesMap?.get("featured") as? Map<*, *>
            val featuredFee = (featuredMap?.get("feeUgx") as? Number)?.toLong() ?: 5000L
            val standardFee = (snap.get("standardListingFeeUgx") as? Number)?.toLong() ?: 2000L
            val renewalFee = (snap.get("renewalFeeUgx") as? Number)?.toLong() ?: standardFee
            PlatformSettings(
                siteName = snap.getString("siteName") ?: "Kumpi Market Uganda",
                standardListingFeeUgx = standardFee,
                renewalFeeUgx = renewalFee,
                featuredListingFeeUgx = featuredFee,
                standardDurationDays = (snap.get("standardDurationDays") as? Number)?.toInt() ?: 30,
                freePostingEnabled = snap.getBoolean("freePostingEnabled") ?: false,
                freeRenewalEnabled = snap.getBoolean("freeRenewalEnabled") ?: false,
                heroNotice = snap.getString("heroNotice")
                    ?: "Buy & sell safely across all 135+ districts of Uganda."
            )
        } catch (_: Exception) {
            PlatformSettings()
        }
    }

    suspend fun fetchListings(): List<Advertisement> {
        val snap = db().collection("listings").get().await()
        val valid = mutableListOf<Advertisement>()
        val expiredIdsToPurge = mutableListOf<String>()

        for (doc in snap.documents) {
            val ad = docToAdvertisement(doc) ?: continue
            if (!isLegitimateListing(ad) || isPastGracePeriod(ad)) {
                expiredIdsToPurge.add(ad.id)
                continue
            }
            valid.add(ad)
        }

        // Permanently delete ads past the 3-day post-expiry grace period or unpaid fakes
        for (purgeId in expiredIdsToPurge) {
            runCatching { db().collection("listings").document(purgeId).delete() }
        }

        return valid.sortedWith(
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
    ): Advertisement {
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

        val payload = hashMapOf<String, Any>(
            "id" to ad.id,
            "sellerId" to ad.sellerId,
            "sellerName" to ad.sellerName,
            "sellerPhone" to ad.sellerPhone,
            "sellerWhatsapp" to ad.sellerWhatsapp,
            "sellerVerified" to ad.sellerVerified,
            "categoryId" to ad.categoryId,
            "categoryName" to ad.categoryName,
            "subcategory" to ad.subcategory,
            "title" to ad.title,
            "description" to ad.description,
            "price" to ad.price,
            "priceType" to ad.priceType,
            "condition" to ad.condition,
            "district" to ad.district,
            "town" to ad.town,
            "images" to ad.images,
            "attributes" to emptyMap<String, Any>(),
            "status" to ad.status,
            "packageId" to ad.packageId,
            "feePaidUgx" to ad.feePaidUgx,
            "viewsCount" to 0L,
            "impressionsCount" to 0L,
            "phoneClicksCount" to 0L,
            "whatsappClicksCount" to 0L,
            "inquiriesCount" to 0L,
            "favoritesCount" to 0L,
            "sharesCount" to 0L,
            "createdAt" to ad.createdAt,
            "expiresAt" to ad.expiresAt,
            "updatedAt" to nowIso,
            "isPromoted" to ad.isPromoted,
            "paymentPhone" to ad.paymentPhone,
            "paymentProvider" to ad.paymentProvider,
            "isFreeListing" to ad.isFreeListing
        )

        db().collection("listings").document(ad.id).set(payload, SetOptions.merge()).await()
        return ad
    }

    suspend fun renewExpiredListing(
        ad: Advertisement,
        renewalFeeUgx: Long,
        durationDays: Int,
        paymentPhone: String,
        isFree: Boolean
    ): Advertisement {
        val newExpires = formatIsoNowPlusDays(durationDays)
        val nowIso = formatIsoNow()
        val updates = hashMapOf<String, Any>(
            "status" to "active",
            "expiresAt" to newExpires,
            "updatedAt" to nowIso,
            "feePaidUgx" to if (isFree) ad.feePaidUgx else maxOf(ad.feePaidUgx, renewalFeeUgx),
            "paymentPhone" to JjumaPayClient.normalizeUgandaPhone(paymentPhone),
            "paymentProvider" to if (isFree) "free_posting" else "jjuma_pay",
            "isFreeListing" to isFree
        )
        db().collection("listings").document(ad.id).update(updates).await()
        return ad.copy(
            status = "active",
            expiresAt = newExpires,
            feePaidUgx = if (isFree) ad.feePaidUgx else maxOf(ad.feePaidUgx, renewalFeeUgx)
        )
    }

    suspend fun deleteListing(listingId: String) {
        db().collection("listings").document(listingId).delete().await()
    }

    private fun docToAdvertisement(doc: DocumentSnapshot): Advertisement? {
        if (!doc.exists()) return null
        val rawImages = doc.get("images") as? List<*>
        val imageList = rawImages?.mapNotNull { it as? String }?.filter { it.isNotBlank() } ?: emptyList()
        return Advertisement(
            id = doc.getString("id").orEmpty().ifBlank { doc.id },
            sellerId = doc.getString("sellerId").orEmpty(),
            sellerName = doc.getString("sellerName").orEmpty(),
            sellerPhone = doc.getString("sellerPhone").orEmpty(),
            sellerWhatsapp = doc.getString("sellerWhatsapp").orEmpty(),
            sellerVerified = doc.getBoolean("sellerVerified") ?: false,
            categoryId = doc.getString("categoryId").orEmpty(),
            categoryName = doc.getString("categoryName").orEmpty(),
            subcategory = doc.getString("subcategory").orEmpty(),
            title = doc.getString("title").orEmpty(),
            description = doc.getString("description").orEmpty(),
            price = (doc.get("price") as? Number)?.toLong() ?: 0L,
            priceType = doc.getString("priceType").orEmpty().ifBlank { "negotiable" },
            condition = doc.getString("condition").orEmpty().ifBlank { "used_good" },
            district = doc.getString("district").orEmpty().ifBlank { "Kampala Capital City" },
            town = doc.getString("town").orEmpty(),
            images = imageList,
            status = doc.getString("status").orEmpty().ifBlank { "active" },
            packageId = doc.getString("packageId").orEmpty().ifBlank { "standard" },
            feePaidUgx = (doc.get("feePaidUgx") as? Number)?.toLong() ?: 0L,
            viewsCount = (doc.get("viewsCount") as? Number)?.toLong() ?: 0L,
            createdAt = doc.getString("createdAt").orEmpty(),
            expiresAt = doc.getString("expiresAt").orEmpty(),
            isPromoted = doc.getBoolean("isPromoted") ?: false,
            paymentPhone = doc.getString("paymentPhone").orEmpty(),
            paymentProvider = doc.getString("paymentProvider").orEmpty(),
            isFreeListing = doc.getBoolean("isFreeListing") ?: false
        )
    }
}
