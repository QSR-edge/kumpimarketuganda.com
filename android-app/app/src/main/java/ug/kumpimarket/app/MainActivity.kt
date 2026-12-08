package ug.kumpimarket.app

import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddCircle
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import ug.kumpimarket.app.data.Advertisement
import ug.kumpimarket.app.data.CategoryOption
import ug.kumpimarket.app.data.DEFAULT_CATEGORIES
import ug.kumpimarket.app.data.FirebaseRepository
import ug.kumpimarket.app.data.JjumaPayClient
import ug.kumpimarket.app.data.PlatformSettings
import ug.kumpimarket.app.data.UGANDA_DISTRICTS
import ug.kumpimarket.app.data.UserProfile
import ug.kumpimarket.app.data.computeDaysRemaining
import ug.kumpimarket.app.data.computeGraceHoursRemaining
import ug.kumpimarket.app.data.formatUgx
import ug.kumpimarket.app.data.isExpiredAd

private val Emerald600 = Color(0xFF059669)
private val Emerald50 = Color(0xFFECFDF5)
private val Slate900 = Color(0xFF0F172A)
private val Slate600 = Color(0xFF475569)
private val Slate100 = Color(0xFFF1F5F9)
private val Amber600 = Color(0xFFD97706)
private val Red600 = Color(0xFFDC2626)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        FirebaseRepository.init(applicationContext)

        setContent {
            val colors = lightColorScheme(
                primary = Emerald600,
                onPrimary = Color.White,
                background = Color(0xFFF8FAFC),
                surface = Color.White,
                onSurface = Slate900
            )
            MaterialTheme(colorScheme = colors) {
                KumpiMarketApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun KumpiMarketApp() {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    var selectedTab by remember { mutableIntStateOf(0) }
    var currentUser by remember { mutableStateOf<UserProfile?>(null) }
    var listings by remember { mutableStateOf<List<Advertisement>>(emptyList()) }
    var settings by remember { mutableStateOf(PlatformSettings()) }
    var isLoadingListings by remember { mutableStateOf(true) }
    var loadError by remember { mutableStateOf<String?>(null) }

    var searchQuery by remember { mutableStateOf("") }
    var selectedCategoryId by remember { mutableStateOf("all") }
    var selectedDistrict by remember { mutableStateOf("All Districts") }
    var selectedListingForModal by remember { mutableStateOf<Advertisement?>(null) }
    var renewalTargetAd by remember { mutableStateOf<Advertisement?>(null) }

    fun refreshAll() {
        scope.launch {
            isLoadingListings = true
            loadError = null
            try {
                val uid = FirebaseRepository.currentFirebaseUid()
                if (uid != null && currentUser == null) {
                    currentUser = FirebaseRepository.fetchUserProfile(uid)
                }
                settings = FirebaseRepository.fetchPlatformSettings()
                listings = FirebaseRepository.fetchListings()
            } catch (e: Exception) {
                loadError = e.message ?: "Unable to connect to marketplace database."
            } finally {
                isLoadingListings = false
            }
        }
    }

    LaunchedEffect(Unit) {
        refreshAll()
    }

    val activeMarketplaceAds = remember(listings) {
        listings.filter { it.status == "active" && !isExpiredAd(it) }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Slate900,
                    titleContentColor = Color.White
                ),
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Image(
                            painter = painterResource(id = R.drawable.app_logo),
                            contentDescription = "Kumpi Market Uganda",
                            modifier = Modifier
                                .size(30.dp)
                                .clip(RoundedCornerShape(8.dp))
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text(
                                text = "Kumpi Market Uganda",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "Uganda's Native Marketplace",
                                fontSize = 11.sp,
                                color = Color(0xFF94A3B8)
                            )
                        }
                    }
                },
                actions = {
                    IconButton(onClick = { refreshAll() }) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Refresh",
                            tint = Color.White
                        )
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                val items = listOf(
                    "Home" to Icons.Default.Home,
                    "Browse" to Icons.Default.Search,
                    "Post Ad" to Icons.Default.AddCircle,
                    "Dashboard" to Icons.Default.Person
                )
                items.forEachIndexed { idx, (label, icon) ->
                    NavigationBarItem(
                        selected = selectedTab == idx,
                        onClick = { selectedTab = idx },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label, fontSize = 11.sp, maxLines = 1) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Emerald600,
                            selectedTextColor = Emerald600,
                            indicatorColor = Emerald50
                        )
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(Color(0xFFF8FAFC))
        ) {
            when (selectedTab) {
                0 -> HomeScreen(
                    ads = activeMarketplaceAds,
                    settings = settings,
                    isLoading = isLoadingListings,
                    loadError = loadError,
                    searchQuery = searchQuery,
                    onSearchChange = { searchQuery = it },
                    onCategorySelect = { catId ->
                        selectedCategoryId = catId
                        selectedTab = 1
                    },
                    onBrowseAll = { selectedTab = 1 },
                    onPostAd = { selectedTab = 2 },
                    onRetry = { refreshAll() },
                    onAdClick = { selectedListingForModal = it }
                )

                1 -> BrowseScreen(
                    ads = activeMarketplaceAds,
                    isLoading = isLoadingListings,
                    searchQuery = searchQuery,
                    onSearchChange = { searchQuery = it },
                    selectedCategoryId = selectedCategoryId,
                    onCategorySelect = { selectedCategoryId = it },
                    selectedDistrict = selectedDistrict,
                    onDistrictSelect = { selectedDistrict = it },
                    onAdClick = { selectedListingForModal = it }
                )

                2 -> PostAdScreen(
                    currentUser = currentUser,
                    settings = settings,
                    onGoToDashboard = { selectedTab = 3 },
                    onPublished = { newAd ->
                        listings = listOf(newAd) + listings
                        selectedTab = 3
                    }
                )

                3 -> DashboardScreen(
                    currentUser = currentUser,
                    allListings = listings,
                    settings = settings,
                    onUserChanged = { user ->
                        currentUser = user
                        refreshAll()
                    },
                    onRenewClick = { ad -> renewalTargetAd = ad },
                    onDeleteClick = { ad ->
                        scope.launch {
                            runCatching { FirebaseRepository.deleteListing(ad.id) }
                                .onSuccess {
                                    listings = listings.filterNot { it.id == ad.id }
                                    android.widget.Toast.makeText(context, "Listing deleted.", android.widget.Toast.LENGTH_SHORT).show()
                                }
                                .onFailure { err ->
                                    android.widget.Toast.makeText(
                                        context,
                                        err.message ?: "Failed to delete listing.",
                                        android.widget.Toast.LENGTH_LONG
                                    ).show()
                                }
                        }
                    },
                    onPostAdClick = { selectedTab = 2 },
                    onAdClick = { selectedListingForModal = it }
                )
            }
        }
    }

    selectedListingForModal?.let { ad ->
        ListingDetailDialog(
            ad = ad,
            onDismiss = { selectedListingForModal = null },
            onCallSeller = { phone ->
                val dialIntent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone"))
                runCatching { context.startActivity(dialIntent) }
            },
            onWhatsAppSeller = { phone, title ->
                val digits = phone.filter { it.isDigit() }
                val intl = if (digits.startsWith("0")) "256${digits.drop(1)}" else digits
                val msg = Uri.encode("Hello, I saw your ad \"$title\" on Kumpi Market Uganda.")
                val waIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$intl?text=$msg"))
                runCatching { context.startActivity(waIntent) }
            }
        )
    }

    renewalTargetAd?.let { ad ->
        RenewalPaymentDialog(
            ad = ad,
            currentUser = currentUser,
            settings = settings,
            onDismiss = { renewalTargetAd = null },
            onRenewed = { updated ->
                listings = listings.map { if (it.id == updated.id) updated else it }
                renewalTargetAd = null
            }
        )
    }
}

@Composable
fun HomeScreen(
    ads: List<Advertisement>,
    settings: PlatformSettings,
    isLoading: Boolean,
    loadError: String?,
    searchQuery: String,
    onSearchChange: (String) -> Unit,
    onCategorySelect: (String) -> Unit,
    onBrowseAll: () -> Unit,
    onPostAd: () -> Unit,
    onRetry: () -> Unit,
    onAdClick: (Advertisement) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Slate900),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text(
                        text = "Buy & Sell Across Uganda",
                        color = Color.White,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = settings.heroNotice,
                        color = Color(0xFFCBD5E1),
                        fontSize = 13.sp
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = onPostAd,
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald600)
                        ) {
                            Text("Post an Ad")
                        }
                        OutlinedButton(
                            onClick = onBrowseAll,
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)
                        ) {
                            Text("Browse (${ads.size})")
                        }
                    }
                }
            }
        }

        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchChange,
                placeholder = { Text("Search phones, cars, land, electronics...") },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                trailingIcon = {
                    if (searchQuery.isNotBlank()) {
                        TextButton(onClick = onBrowseAll) { Text("Go") }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.White, RoundedCornerShape(12.dp))
            )
        }

        item {
            Text(
                text = "Categories",
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
                color = Slate900
            )
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                DEFAULT_CATEGORIES.forEach { cat ->
                    FilterChip(
                        selected = false,
                        onClick = { onCategorySelect(cat.id) },
                        label = { Text(cat.name) }
                    )
                }
            }
        }

        if (loadError != null) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(loadError, color = Red600, fontSize = 13.sp)
                        Spacer(modifier = Modifier.height(8.dp))
                        Button(onClick = onRetry) { Text("Retry") }
                    }
                }
            }
        }

        if (isLoading) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 32.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = Emerald600)
                }
            }
        } else if (ads.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No active listings yet",
                    subtitle = "Be the first seller to post a verified ad across Uganda.",
                    actionLabel = "Post First Ad",
                    onAction = onPostAd
                )
            }
        } else {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Latest Verified Ads",
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp,
                        color = Slate900
                    )
                    TextButton(onClick = onBrowseAll) { Text("See all") }
                }
            }
            items(ads.take(20), key = { it.id }) { ad ->
                ListingCard(ad = ad, onClick = { onAdClick(ad) })
            }
        }
    }
}

@Composable
fun BrowseScreen(
    ads: List<Advertisement>,
    isLoading: Boolean,
    searchQuery: String,
    onSearchChange: (String) -> Unit,
    selectedCategoryId: String,
    onCategorySelect: (String) -> Unit,
    selectedDistrict: String,
    onDistrictSelect: (String) -> Unit,
    onAdClick: (Advertisement) -> Unit
) {
    var districtMenuExpanded by remember { mutableStateOf(false) }
    val filtered = remember(ads, searchQuery, selectedCategoryId, selectedDistrict) {
        val q = searchQuery.trim().lowercase()
        ads.filter { ad ->
            val matchQuery = q.isEmpty() ||
                ad.title.lowercase().contains(q) ||
                ad.description.lowercase().contains(q) ||
                ad.categoryName.lowercase().contains(q) ||
                ad.district.lowercase().contains(q)
            val matchCat = selectedCategoryId == "all" || ad.categoryId == selectedCategoryId
            val matchDist = selectedDistrict == "All Districts" ||
                ad.district.equals(selectedDistrict, ignoreCase = true)
            matchQuery && matchCat && matchDist
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchChange,
                placeholder = { Text("Search listings...") },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { onSearchChange("") }) {
                            Icon(Icons.Default.Close, contentDescription = "Clear")
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.White, RoundedCornerShape(12.dp))
            )
        }

        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                DEFAULT_CATEGORIES.forEach { cat ->
                    FilterChip(
                        selected = selectedCategoryId == cat.id,
                        onClick = { onCategorySelect(cat.id) },
                        label = { Text(cat.name) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Emerald50,
                            selectedLabelColor = Emerald600
                        )
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box {
                    OutlinedButton(onClick = { districtMenuExpanded = true }) {
                        Icon(Icons.Default.LocationOn, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(selectedDistrict, maxLines = 1)
                        Icon(Icons.Default.ArrowDropDown, contentDescription = null)
                    }
                    DropdownMenu(
                        expanded = districtMenuExpanded,
                        onDismissRequest = { districtMenuExpanded = false }
                    ) {
                        (listOf("All Districts") + UGANDA_DISTRICTS).forEach { dist ->
                            DropdownMenuItem(
                                text = { Text(dist) },
                                onClick = {
                                    onDistrictSelect(dist)
                                    districtMenuExpanded = false
                                }
                            )
                        }
                    }
                }
                Text(
                    text = "${filtered.size} active ads",
                    fontSize = 13.sp,
                    color = Slate600,
                    fontWeight = FontWeight.Medium
                )
            }
        }

        if (isLoading) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(32.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = Emerald600)
                }
            }
        } else if (filtered.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No matching ads found",
                    subtitle = "Try clearing your search or selecting All Districts.",
                    actionLabel = "Reset Filters",
                    onAction = {
                        onSearchChange("")
                        onCategorySelect("all")
                        onDistrictSelect("All Districts")
                    }
                )
            }
        } else {
            items(filtered, key = { it.id }) { ad ->
                ListingCard(ad = ad, onClick = { onAdClick(ad) })
            }
        }
    }
}

@Composable
fun PostAdScreen(
    currentUser: UserProfile?,
    settings: PlatformSettings,
    onGoToDashboard: () -> Unit,
    onPublished: (Advertisement) -> Unit
) {
    val scope = rememberCoroutineScope()
    val scroll = rememberScrollState()

    var title by remember { mutableStateOf("") }
    var priceText by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var sellerPhone by remember(currentUser) { mutableStateOf(currentUser?.phone ?: "") }
    var momoPhone by remember(currentUser) { mutableStateOf(currentUser?.phone ?: "") }
    var selectedCategory by remember { mutableStateOf(DEFAULT_CATEGORIES[1]) }
    var selectedDistrict by remember { mutableStateOf(currentUser?.district ?: UGANDA_DISTRICTS[0]) }
    var isFeatured by remember { mutableStateOf(false) }

    var catExpanded by remember { mutableStateOf(false) }
    var distExpanded by remember { mutableStateOf(false) }

    var isProcessing by remember { mutableStateOf(false) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    var pendingSlug by remember { mutableStateOf<String?>(null) }
    var pendingRef by remember { mutableStateOf("") }
    var pendingCid by remember { mutableStateOf("") }

    val feeUgx = when {
        settings.freePostingEnabled -> 0L
        isFeatured -> settings.featuredListingFeeUgx
        else -> settings.standardListingFeeUgx
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scroll)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Post a New Advertisement", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Slate900)
        Text(
            text = "30-day active listing across Uganda with direct MTN MoMo & Airtel Money verification.",
            fontSize = 13.sp,
            color = Slate600
        )

        if (currentUser == null) {
            Card(
                colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFBEB)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "Tip: Sign in on Dashboard so your ads stay linked to your account.",
                        fontSize = 12.sp,
                        color = Amber600,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(onClick = onGoToDashboard) { Text("Sign In") }
                }
            }
        }

        OutlinedTextField(
            value = title,
            onValueChange = { title = it },
            label = { Text("Item / Service Title *") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        OutlinedTextField(
            value = priceText,
            onValueChange = { priceText = it.filter { ch -> ch.isDigit() } },
            label = { Text("Price (UGX) *") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            Box(modifier = Modifier.weight(1f)) {
                OutlinedButton(
                    onClick = { catExpanded = true },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(selectedCategory.name, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                DropdownMenu(expanded = catExpanded, onDismissRequest = { catExpanded = false }) {
                    DEFAULT_CATEGORIES.filter { it.id != "all" }.forEach { cat ->
                        DropdownMenuItem(
                            text = { Text(cat.name) },
                            onClick = {
                                selectedCategory = cat
                                catExpanded = false
                            }
                        )
                    }
                }
            }

            Box(modifier = Modifier.weight(1f)) {
                OutlinedButton(
                    onClick = { distExpanded = true },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(selectedDistrict, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                DropdownMenu(expanded = distExpanded, onDismissRequest = { distExpanded = false }) {
                    UGANDA_DISTRICTS.forEach { d ->
                        DropdownMenuItem(
                            text = { Text(d) },
                            onClick = {
                                selectedDistrict = d
                                distExpanded = false
                            }
                        )
                    }
                }
            }
        }

        OutlinedTextField(
            value = sellerPhone,
            onValueChange = {
                sellerPhone = it
                if (momoPhone.isBlank()) momoPhone = it
            },
            label = { Text("Seller Contact / WhatsApp Phone (e.g. 0772123456) *") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        OutlinedTextField(
            value = description,
            onValueChange = { description = it },
            label = { Text("Description *") },
            minLines = 3,
            maxLines = 5,
            modifier = Modifier.fillMaxWidth()
        )

        Text("Listing Package (30 Days)", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            FilterChip(
                selected = !isFeatured,
                onClick = { isFeatured = false },
                label = {
                    val labelFee = if (settings.freePostingEnabled) "FREE" else formatUgx(settings.standardListingFeeUgx)
                    Text("Standard • $labelFee")
                },
                modifier = Modifier.weight(1f)
            )
            FilterChip(
                selected = isFeatured,
                onClick = { isFeatured = true },
                label = {
                    val labelFee = if (settings.freePostingEnabled) "FREE" else formatUgx(settings.featuredListingFeeUgx)
                    Text("Featured • $labelFee")
                },
                modifier = Modifier.weight(1f)
            )
        }

        if (feeUgx > 0L) {
            OutlinedTextField(
                value = momoPhone,
                onValueChange = { momoPhone = it },
                label = { Text("MTN MoMo or Airtel Money Number to Pay *") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        }

        errorMessage?.let {
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2))) {
                Text(it, color = Red600, fontSize = 13.sp, modifier = Modifier.padding(12.dp))
            }
        }

        statusMessage?.let {
            Card(colors = CardDefaults.cardColors(containerColor = Emerald50)) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (isProcessing) {
                        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = Emerald600)
                        Spacer(modifier = Modifier.width(10.dp))
                    }
                    Text(it, color = Emerald600, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                }
            }
        }

        suspend fun finalizeAndPublish(slugForAd: String?, payPhone: String, isFree: Boolean) {
            val ad = FirebaseRepository.publishVerifiedListing(
                seller = currentUser,
                title = title,
                description = description,
                priceUgx = priceText.toLongOrNull() ?: 0L,
                category = selectedCategory,
                district = selectedDistrict,
                sellerPhone = sellerPhone,
                packageId = if (isFeatured) "featured" else "standard",
                feePaidUgx = feeUgx,
                durationDays = settings.standardDurationDays,
                paymentPhone = payPhone,
                isFree = isFree,
                jjumaTransactionId = slugForAd,
                jjumaReference = pendingRef,
                clientRequestId = pendingCid
            )
            pendingSlug = null
            pendingRef = null
            pendingCid = null
            statusMessage = "Ad published live!"
            isProcessing = false
            onPublished(ad)
        }

        if (pendingSlug != null) {
            Button(
                enabled = !isProcessing,
                onClick = {
                    val slug = pendingSlug ?: return@Button
                    scope.launch {
                        isProcessing = true
                        errorMessage = null
                        val st = JjumaPayClient.checkPaymentStatus(slug, pendingRef, pendingCid)
                        if (st.verified) {
                            finalizeAndPublish(slug, momoPhone, false)
                        } else {
                            isProcessing = false
                            statusMessage = st.message
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("I Entered My PIN — Verify Payment")
            }
        }

        Button(
            enabled = !isProcessing,
            colors = ButtonDefaults.buttonColors(containerColor = Emerald600),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp),
            onClick = {
                errorMessage = null
                statusMessage = null
                val priceVal = priceText.toLongOrNull() ?: 0L
                if (title.isBlank() || priceVal <= 0L || sellerPhone.isBlank() || description.isBlank()) {
                    errorMessage = "Please fill in Title, Price, Contact Phone, and Description."
                    return@Button
                }
                if (feeUgx > 0L && momoPhone.filter { it.isDigit() }.length < 9) {
                    errorMessage = "Enter a valid MTN MoMo or Airtel Money phone number."
                    return@Button
                }

                scope.launch {
                    isProcessing = true
                    try {
                        if (feeUgx <= 0L) {
                            statusMessage = "Publishing listing..."
                            finalizeAndPublish(null, sellerPhone, true)
                            return@launch
                        }

                        statusMessage = "Starting Mobile Money checkout..."
                        val email = currentUser?.email?.ifBlank { "seller@kumpimarketuganda.com" }
                            ?: "seller@kumpimarketuganda.com"
                        val created = JjumaPayClient.createSession(
                            amountUgx = feeUgx,
                            customerName = currentUser?.name ?: "Kumpi Seller",
                            customerPhone = momoPhone,
                            customerEmail = email,
                            description = "Kumpi Market Ad: ${title.take(40)}"
                        )
                        if (!created.success || created.transactionId.isBlank()) {
                            isProcessing = false
                            errorMessage = created.error.ifBlank { "Could not initialize Mobile Money session." }
                            return@launch
                        }

                        val quote = JjumaPayClient.getQuote(created.transactionId, feeUgx)
                        val totalToPay = if (quote.success && quote.totalToPay > 0) quote.totalToPay else feeUgx

                        statusMessage = "Sending PIN prompt to $momoPhone (${formatUgx(totalToPay)})..."
                        val payRes = JjumaPayClient.initiateMobileMoneyPrompt(
                            slug = created.transactionId,
                            senderName = currentUser?.name ?: "Kumpi Seller",
                            senderPhone = momoPhone,
                            senderEmail = email,
                            amountUgx = feeUgx,
                            displayAmount = totalToPay
                        )
                        if (!payRes.success) {
                            isProcessing = false
                            errorMessage = payRes.error
                            return@launch
                        }

                        if (payRes.verified) {
                            finalizeAndPublish(created.transactionId, momoPhone, false)
                            return@launch
                        }

                        pendingSlug = created.transactionId
                        pendingRef = payRes.referenceCode
                        pendingCid = payRes.clientRequestId
                        statusMessage = "Enter your Mobile Money PIN on your phone. Checking confirmation..."

                        repeat(12) {
                            delay(3500L)
                            val st = JjumaPayClient.checkPaymentStatus(
                                created.transactionId,
                                pendingRef,
                                pendingCid
                            )
                            if (st.verified) {
                                finalizeAndPublish(created.transactionId, momoPhone, false)
                                return@launch
                            }
                            if (st.status in listOf("failed", "cancelled", "canceled", "rejected", "expired")) {
                                isProcessing = false
                                errorMessage = st.message.ifBlank { "Payment was ${st.status}." }
                                return@launch
                            }
                        }

                        isProcessing = false
                        statusMessage = "Still waiting for Mobile Money confirmation. Tap Verify Payment once you enter your PIN."
                    } catch (e: Exception) {
                        isProcessing = false
                        errorMessage = e.message ?: "Unexpected error publishing listing."
                    }
                }
            }
        ) {
            val ctaText = if (feeUgx <= 0L) "Publish Ad Free" else "Pay ${formatUgx(feeUgx)} & Publish Ad"
            Text(ctaText, fontWeight = FontWeight.Bold)
        }
        Spacer(modifier = Modifier.height(24.dp))
    }
}

@Composable
fun DashboardScreen(
    currentUser: UserProfile?,
    allListings: List<Advertisement>,
    settings: PlatformSettings,
    onUserChanged: (UserProfile?) -> Unit,
    onRenewClick: (Advertisement) -> Unit,
    onDeleteClick: (Advertisement) -> Unit,
    onPostAdClick: () -> Unit,
    onAdClick: (Advertisement) -> Unit
) {
    if (currentUser == null) {
        AuthPanel(onSignedIn = { onUserChanged(it) })
        return
    }

    val myAds = remember(allListings, currentUser) {
        allListings.filter {
            it.sellerId == currentUser.id ||
                (currentUser.phone.isNotBlank() && it.sellerPhone.endsWith(currentUser.phone.takeLast(9)))
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Slate900),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(currentUser.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                            Text(currentUser.email, color = Color(0xFF94A3B8), fontSize = 12.sp)
                            Text("${currentUser.district} • ${currentUser.role.uppercase()}", color = Color(0xFF34D399), fontSize = 12.sp)
                        }
                        OutlinedButton(
                            onClick = {
                                FirebaseRepository.signOut()
                                onUserChanged(null)
                            },
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)
                        ) {
                            Text("Sign Out", fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("My Advertisements (${myAds.size})", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                TextButton(onClick = onPostAdClick) { Text("+ Post New") }
            }
        }

        if (myAds.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "You have no active listings",
                    subtitle = "Post an ad using MTN MoMo or Airtel Money and track its 30-day countdown here.",
                    actionLabel = "Post Ad Now",
                    onAction = onPostAdClick
                )
            }
        } else {
            items(myAds, key = { it.id }) { ad ->
                val expired = isExpiredAd(ad)
                val daysLeft = computeDaysRemaining(ad.expiresAt)
                val graceHours = computeGraceHoursRemaining(ad.expiresAt)

                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(14.dp),
                    elevation = CardDefaults.cardElevation(2.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onAdClick(ad) }
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            ListingThumbnail(
                                imageUrl = ad.images.firstOrNull(),
                                modifier = Modifier
                                    .size(64.dp)
                                    .clip(RoundedCornerShape(10.dp))
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(ad.title, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(formatUgx(ad.price), color = Emerald600, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                Spacer(modifier = Modifier.height(4.dp))
                                if (expired) {
                                    Text(
                                        text = "Expired • ${graceHours}h grace left before deletion",
                                        color = Red600,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                } else {
                                    Text(
                                        text = "Active • $daysLeft days remaining",
                                        color = Emerald600,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                }
                            }
                            IconButton(onClick = { onDeleteClick(ad) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete", tint = Red600)
                            }
                        }

                        // Strict business rule: Renew option ONLY shown after expiry!
                        if (expired) {
                            Spacer(modifier = Modifier.height(10.dp))
                            val renewLabel = if (settings.freeRenewalEnabled) {
                                "Renew Free (+30 Days)"
                            } else {
                                "Renew Now (${formatUgx(settings.renewalFeeUgx)})"
                            }
                            Button(
                                onClick = { onRenewClick(ad) },
                                colors = ButtonDefaults.buttonColors(containerColor = Emerald600),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(renewLabel)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AuthPanel(onSignedIn: (UserProfile) -> Unit) {
    val scope = rememberCoroutineScope()
    var modeTab by remember { mutableIntStateOf(0) } // 0 = Sign In, 1 = Register
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var selectedDistrict by remember { mutableStateOf(UGANDA_DISTRICTS[0]) }
    var role by remember { mutableStateOf("seller") }
    var distMenu by remember { mutableStateOf(false) }

    var isBusy by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Seller & Buyer Account", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Slate900)
        Text(
            text = "Sign in once — your account stays logged in automatically.",
            fontSize = 13.sp,
            color = Slate600
        )

        TabRow(selectedTabIndex = modeTab) {
            Tab(selected = modeTab == 0, onClick = { modeTab = 0; errorMsg = null }, text = { Text("Sign In") })
            Tab(selected = modeTab == 1, onClick = { modeTab = 1; errorMsg = null }, text = { Text("Create Account") })
        }

        if (modeTab == 1) {
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Full Name *") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedTextField(
                value = phone,
                onValueChange = { phone = it },
                label = { Text("Phone Number (e.g. 0772123456) *") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = role == "seller",
                    onClick = { role = "seller" },
                    label = { Text("Seller") }
                )
                FilterChip(
                    selected = role == "buyer",
                    onClick = { role = "buyer" },
                    label = { Text("Buyer") }
                )
                Box {
                    OutlinedButton(onClick = { distMenu = true }) {
                        Text(selectedDistrict, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    DropdownMenu(expanded = distMenu, onDismissRequest = { distMenu = false }) {
                        UGANDA_DISTRICTS.forEach { d ->
                            DropdownMenuItem(text = { Text(d) }, onClick = { selectedDistrict = d; distMenu = false })
                        }
                    }
                }
            }
        }

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email Address *") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password *") },
            visualTransformation = PasswordVisualTransformation(),
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        errorMsg?.let {
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2))) {
                Text(it, color = Red600, fontSize = 13.sp, modifier = Modifier.padding(12.dp))
            }
        }

        Button(
            enabled = !isBusy,
            colors = ButtonDefaults.buttonColors(containerColor = Emerald600),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            onClick = {
                errorMsg = null
                if (email.isBlank() || password.length < 6) {
                    errorMsg = "Enter a valid email and password (at least 6 characters)."
                    return@Button
                }
                scope.launch {
                    isBusy = true
                    try {
                        val user = if (modeTab == 0) {
                            FirebaseRepository.signIn(email, password)
                        } else {
                            if (name.isBlank()) throw IllegalArgumentException("Full name is required.")
                            FirebaseRepository.register(name, email, password, phone, selectedDistrict, role)
                        }
                        onSignedIn(user)
                    } catch (e: Exception) {
                        errorMsg = e.message ?: "Authentication failed."
                    } finally {
                        isBusy = false
                    }
                }
            }
        ) {
            if (isBusy) {
                CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
            } else {
                Text(if (modeTab == 0) "Sign In" else "Create Account", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun ListingCard(ad: Advertisement, onClick: () -> Unit) {
    Card(
        colors = CardDefaults.cardColors(containerColor = Color.White),
        shape = RoundedCornerShape(14.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            ListingThumbnail(
                imageUrl = ad.images.firstOrNull(),
                modifier = Modifier
                    .size(88.dp)
                    .clip(RoundedCornerShape(10.dp))
            )
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                if (ad.isPromoted) {
                    Surface(
                        color = Color(0xFFFEF3C7),
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text(
                            text = "FEATURED",
                            color = Amber600,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                }
                Text(
                    text = ad.title,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    color = Slate900,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = formatUgx(ad.price),
                    color = Emerald600,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 15.sp
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "${ad.district} • ${ad.categoryName}",
                    fontSize = 12.sp,
                    color = Slate600,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
fun ListingThumbnail(imageUrl: String?, modifier: Modifier = Modifier) {
    val normalized = remember(imageUrl) {
        when {
            imageUrl.isNullOrBlank() -> null
            imageUrl.startsWith("/") -> "https://www.kumpimarketuganda.com$imageUrl"
            else -> imageUrl
        }
    }

    val decodedBitmap: ImageBitmap? = remember(normalized) {
        if (normalized != null && normalized.startsWith("data:image") && normalized.contains("base64,")) {
            runCatching {
                val base64Part = normalized.substringAfter("base64,")
                val bytes = Base64.decode(base64Part, Base64.DEFAULT)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
            }.getOrNull()
        } else {
            null
        }
    }

    Box(
        modifier = modifier.background(Slate100),
        contentAlignment = Alignment.Center
    ) {
        when {
            decodedBitmap != null -> {
                Image(
                    bitmap = decodedBitmap,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }
            normalized != null && !normalized.startsWith("data:") -> {
                AsyncImage(
                    model = normalized,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }
            else -> {
                Icon(
                    imageVector = Icons.Default.ShoppingCart,
                    contentDescription = null,
                    tint = Color(0xFF94A3B8),
                    modifier = Modifier.size(30.dp)
                )
            }
        }
    }
}

@Composable
fun ListingDetailDialog(
    ad: Advertisement,
    onDismiss: () -> Unit,
    onCallSeller: (String) -> Unit,
    onWhatsAppSeller: (String, String) -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(ad.title, fontWeight = FontWeight.Bold, fontSize = 17.sp)
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ListingThumbnail(
                    imageUrl = ad.images.firstOrNull(),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(180.dp)
                        .clip(RoundedCornerShape(12.dp))
                )
                Text(formatUgx(ad.price), fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = Emerald600)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.LocationOn, contentDescription = null, tint = Slate600, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("${ad.district} • ${ad.categoryName}", fontSize = 13.sp, color = Slate600)
                }
                Text(ad.description, fontSize = 14.sp, color = Slate900)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Seller: ${ad.sellerName}", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    if (ad.sellerVerified) {
                        Spacer(modifier = Modifier.width(6.dp))
                        Icon(Icons.Default.CheckCircle, contentDescription = "Verified", tint = Emerald600, modifier = Modifier.size(16.dp))
                    }
                }
                Text("Phone: ${ad.sellerPhone}", fontSize = 13.sp, color = Slate600)
            }
        },
        confirmButton = {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = { onWhatsAppSeller(ad.sellerWhatsapp.ifBlank { ad.sellerPhone }, ad.title) }) {
                    Text("WhatsApp")
                }
                Button(
                    onClick = { onCallSeller(ad.sellerPhone) },
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald600)
                ) {
                    Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Call")
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Close") }
        }
    )
}

@Composable
fun RenewalPaymentDialog(
    ad: Advertisement,
    currentUser: UserProfile?,
    settings: PlatformSettings,
    onDismiss: () -> Unit,
    onRenewed: (Advertisement) -> Unit
) {
    val scope = rememberCoroutineScope()
    var momoPhone by remember { mutableStateOf(currentUser?.phone ?: ad.sellerPhone) }
    var isBusy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    val fee = if (settings.freeRenewalEnabled) 0L else settings.renewalFeeUgx

    AlertDialog(
        onDismissRequest = { if (!isBusy) onDismiss() },
        title = { Text("Renew Expired Ad (+30 Days)", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("\"${ad.title}\"", fontWeight = FontWeight.SemiBold)
                if (fee > 0L) {
                    Text("Renewal fee: ${formatUgx(fee)} via MTN MoMo / Airtel Money", fontSize = 13.sp, color = Slate600)
                    OutlinedTextField(
                        value = momoPhone,
                        onValueChange = { momoPhone = it },
                        label = { Text("Mobile Money Phone") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    Text("Free renewal promotion is active! Renew for 30 more days at UGX 0.", fontSize = 13.sp, color = Emerald600)
                }
                message?.let { Text(it, color = Emerald600, fontSize = 12.sp) }
                errorMsg?.let { Text(it, color = Red600, fontSize = 12.sp) }
            }
        },
        confirmButton = {
            Button(
                enabled = !isBusy,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald600),
                onClick = {
                    scope.launch {
                        isBusy = true
                        errorMsg = null
                        try {
                            if (fee <= 0L) {
                                val updated = FirebaseRepository.renewExpiredListing(
                                    ad = ad,
                                    renewalFeeUgx = 0L,
                                    durationDays = settings.standardDurationDays,
                                    paymentPhone = momoPhone,
                                    isFree = true
                                )
                                onRenewed(updated)
                                return@launch
                            }

                            message = "Sending PIN prompt..."
                            val email = currentUser?.email ?: "seller@kumpimarketuganda.com"
                            val created = JjumaPayClient.createSession(
                                amountUgx = fee,
                                customerName = currentUser?.name ?: ad.sellerName,
                                customerPhone = momoPhone,
                                customerEmail = email,
                                description = "Renew Ad: ${ad.title.take(36)}"
                            )
                            if (!created.success) {
                                isBusy = false
                                errorMsg = created.error
                                return@launch
                            }
                            val pay = JjumaPayClient.initiateMobileMoneyPrompt(
                                slug = created.transactionId,
                                senderName = currentUser?.name ?: ad.sellerName,
                                senderPhone = momoPhone,
                                senderEmail = email,
                                amountUgx = fee,
                                displayAmount = fee
                            )
                            if (!pay.success) {
                                isBusy = false
                                errorMsg = pay.error
                                return@launch
                            }
                            var paid = pay.verified
                            if (!paid) {
                                message = "Enter your PIN on your phone..."
                                repeat(12) {
                                    delay(3500L)
                                    val st = JjumaPayClient.checkPaymentStatus(
                                        created.transactionId,
                                        pay.referenceCode,
                                        pay.clientRequestId
                                    )
                                    if (st.verified) {
                                        paid = true
                                        return@repeat
                                    }
                                    if (st.status in listOf("failed", "cancelled", "rejected", "expired")) {
                                        errorMsg = st.message
                                        isBusy = false
                                        return@launch
                                    }
                                }
                            }
                            if (paid) {
                                val updated = FirebaseRepository.renewExpiredListing(
                                    ad = ad,
                                    renewalFeeUgx = fee,
                                    durationDays = settings.standardDurationDays,
                                    paymentPhone = momoPhone,
                                    isFree = false
                                )
                                onRenewed(updated)
                            } else {
                                isBusy = false
                                errorMsg = "Payment confirmation timed out. Please try again."
                            }
                        } catch (e: Exception) {
                            isBusy = false
                            errorMsg = e.message ?: "Renewal failed."
                        }
                    }
                }
            ) {
                Text(if (isBusy) "Processing..." else if (fee <= 0L) "Renew Free" else "Pay & Renew")
            }
        },
        dismissButton = {
            TextButton(enabled = !isBusy, onClick = onDismiss) { Text("Cancel") }
        }
    )
}

@Composable
fun EmptyStateCard(
    title: String,
    subtitle: String,
    actionLabel: String,
    onAction: () -> Unit
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = Color.White),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(title, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Slate900)
            Spacer(modifier = Modifier.height(6.dp))
            Text(subtitle, fontSize = 13.sp, color = Slate600)
            Spacer(modifier = Modifier.height(14.dp))
            Button(
                onClick = onAction,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald600)
            ) {
                Text(actionLabel)
            }
        }
    }
}
