export type UserRole = 'guest' | 'buyer' | 'seller' | 'admin';

export interface UserPermissions {
  canPostAds?: boolean;
  canMessage?: boolean;
  canPostWanted?: boolean;
  canContactSellers?: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  accountType?: 'regular' | 'business';
  ownerFullName?: string;
  phone: string;
  whatsapp?: string;
  region?: string;
  district: string;
  locationDetails?: string;
  businessName?: string;
  isVerified: boolean;
  joinedDate: string;
  avatarUrl?: string;
  avatarR2Key?: string;
  nationalIdNumber?: string;
  nationalIdUrl?: string;
  nationalIdR2Key?: string;
  allowDocumentUpdate?: boolean;
  onboardingCompleted?: boolean;
  documentsSubmittedAt?: string;
  accountStatus?: 'pending_onboarding' | 'active' | 'suspended' | 'banned';
  suspensionReason?: string;
  canAppeal?: boolean;
  appealStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  appealMessage?: string;
  appealSubmittedAt?: string;
  appealDecisionNote?: string;
  appealReviewedAt?: string;
  verificationStatus?: 'unsubmitted' | 'pending' | 'approved' | 'rejected';
  verificationNote?: string;
  deletionRequestedAt?: string;
  deletionReason?: string;
  permissions?: UserPermissions;
  password?: string;
}

export interface CategoryFieldConfig {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select';
  options?: string[];
  required?: boolean;
  unit?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  listingFeeUgx: number;
  subcategories: string[];
  fields: CategoryFieldConfig[];
}

export type AdvertisementStatus =
  | 'draft'
  | 'awaiting_payment'
  | 'payment_pending'
  | 'pending_moderation'
  | 'active'
  | 'rejected'
  | 'paused'
  | 'expired'
  | 'sold'
  | 'removed';

export type PriceType = 'fixed' | 'negotiable' | 'contact_for_price';
export type ItemCondition = 'new' | 'used_like_new' | 'used_good' | 'used_fair' | 'not_applicable';

export interface PromotionPackage {
  id: string;
  name: string;
  tagline: string;
  feeUgx: number;
  renewalFeeUgx?: number;
  durationDays: number;
  listingQuantity?: number;
  allowedAccountTypes?: 'all' | 'regular' | 'business';
  isActive?: boolean;
  isRenewal?: boolean;
  badge?: string;
  boostPriceUgx?: number;
  featuredPriceUgx?: number;
  features: string[];
}

export interface Advertisement {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerPhone: string;
  sellerWhatsapp?: string;
  sellerVerified: boolean;
  categoryId: string;
  categoryName: string;
  subcategory: string;
  title: string;
  description: string;
  price: number;
  quantityAvailable?: number;
  priceType: PriceType;
  condition: ItemCondition;
  district: string;
  town?: string;
  images: string[];
  attributes: Record<string, any>;
  status: AdvertisementStatus;
  packageId: string;
  feePaidUgx: number;
  viewsCount: number;
  impressionsCount: number;
  phoneClicksCount: number;
  whatsappClicksCount: number;
  inquiriesCount: number;
  favoritesCount: number;
  sharesCount: number;
  createdAt: string;
  expiresAt: string;
  rejectionReason?: string;
  isPromoted?: boolean;
  isFeatured?: boolean;
  isBoosted?: boolean;
  boostedAt?: string;
  boostExpiresAt?: string;
  boostDurationDays?: number;
  isBannerActive?: boolean;
  bannerClickCount?: number;
  bannerViewCount?: number;
  paymentPhone?: string;
  paymentProvider?: string;
  isFreeListing?: boolean;
  freeRenewalCount?: number;
  freeRenewalPromoId?: string;
  freeRenewalClaimedAt?: string;
}

export interface PaymentTransaction {
  id: string;
  reference: string;
  listingId: string;
  listingTitle: string;
  sellerId: string;
  sellerName: string;
  amountUgx: number;
  currency: 'UGX';
  provider: 'mtn_momo' | 'airtel_money' | 'card' | 'jjuma_pay';
  accountOrPhone: string;
  status: 'pending' | 'successful' | 'failed' | 'reversed';
  packageId: string;
  packageName: string;
  idempotencyKey: string;
  createdAt: string;
  completedAt?: string;
  receiptNumber: string;
  notes?: string;
}

export interface WantedRequest {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  buyerWhatsapp?: string;
  title: string;
  description: string;
  categoryId: string;
  categoryName: string;
  district: string;
  budgetUgx?: number;
  status: 'active' | 'fulfilled' | 'closed';
  createdAt: string;
  responsesCount: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface Conversation {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface ListingReport {
  id: string;
  listingId: string;
  listingTitle: string;
  reporterId: string;
  reporterName: string;
  reason: 'fraud' | 'prohibited' | 'misleading_price' | 'spam_duplicate' | 'inappropriate' | 'other';
  details: string;
  status: 'pending' | 'reviewed' | 'action_taken' | 'dismissed';
  createdAt: string;
  adminNotes?: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: 'listing' | 'payment' | 'user' | 'category' | 'setting' | 'moderation';
  targetId: string;
  details: string;
  timestamp: string;
}

export interface PlatformSettings {
  siteName: string;
  tagline: string;
  defaultCurrency: 'UGX';
  standardListingFeeUgx: number;
  renewalFeeUgx?: number;
  standardDurationDays: number;
  autoApprovePaidListings: boolean;
  mtnMomoEnabled: boolean;
  airtelMoneyEnabled: boolean;
  cardPaymentsEnabled: boolean;
  sandboxMode: boolean;
  freePostingEnabled?: boolean;
  freeRenewalEnabled?: boolean;
  freeRenewalLimitPerUser?: number;
  freeRenewalPromoId?: string;
  heroNotice: string;
  freeBoostEnabled?: boolean;
  boostPriceUgx?: number;
  boostBannerDurationDays?: number;
  boostBannerRotationSeconds?: number;
  packages: Record<string, PromotionPackage>;
}

export interface FreeRenewalClaim {
  id: string;
  promoId: string;
  userId: string;
  sellerPhone: string;
  listingId: string;
  listingTitle: string;
  claimedAt: string;
}

export interface AdminStats {
  totalUsers: number;
  activeListingsCount: number;
  paidListingsCount: number;
  totalRevenueUgx: number;
  pendingReviewCount: number;
  reportedListingsCount: number;
  totalWantedCount: number;
  categoryDistribution: { categoryName: string; count: number }[];
  revenueByPackage: { packageName: string; amountUgx: number; count: number }[];
  recentZeroResultSearches: { query: string; count: number; date: string }[];
}

export interface PrivacyRequest {
  id: string;
  userId?: string;
  email: string;
  name: string;
  phone?: string;
  type: 'deletion' | 'data_request' | 'privacy' | 'complaint' | 'contact';
  subject: string;
  message: string;
  status: 'pending' | 'in_review' | 'resolved' | 'rejected';
  adminNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminPasscodeInfo {
  id: string;
  label: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  lastUsedAt?: string;
  createdBy?: string;
}

export interface AdminPasscodeStatus {
  hasPasscode: boolean;
  passcodeCount: number;
  activeCount?: number;
  envPasscodeConfigured: boolean;
  unlocked: boolean;
}

export type VideoAdPlacement = 'hero_video' | 'homepage' | 'feed' | 'mobile';
export type VideoAdPaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed';
export type VideoAdApprovalStatus = 'pending' | 'approved' | 'rejected';
export type VideoAdDisplayStatus = 'inactive' | 'active' | 'paused' | 'expired';

export interface AdvertisingPackage {
  id: string;
  name: string;
  tagline?: string;
  description?: string;
  durationDays: number;
  priceUgx: number;
  placement?: VideoAdPlacement;
  placements?: VideoAdPlacement[];
  allowedPlacements?: VideoAdPlacement[];
  rotationPriority: number;
  maxActiveAds?: number;
  isActive: boolean;
  features?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface VideoAdvertisement {
  id: string;
  advertiserId?: string;
  userId?: string;
  advertiserName?: string;
  userName?: string;
  advertiserEmail?: string;
  userEmail?: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  embedUrl: string;
  websiteUrl?: string;
  websiteDomain?: string;
  title: string;
  description?: string;
  provider?: 'YouTube' | string;
  contentType?: 'video' | string;
  previewImageUrl?: string;
  thumbnailUrl?: string;
  videoDurationSeconds: number;
  packageId?: string;
  packageName?: string;
  durationDays?: number;
  placement?: VideoAdPlacement;
  placements?: VideoAdPlacement[];
  allowedPlacements?: VideoAdPlacement[];
  priority?: number;
  rotationPriority?: number;
  paymentStatus: VideoAdPaymentStatus;
  approvalStatus: VideoAdApprovalStatus;
  displayStatus: VideoAdDisplayStatus;
  amountUgx: number;
  priceUgx?: number;
  paymentReference?: string;
  jjumaTransactionId?: string;
  paymentTransactionId?: string;
  paymentPhone?: string;
  impressionsCount: number;
  clicksCount: number;
  startAt?: string;
  expiresAt?: string;
  rejectionReason?: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicVideoAdvertisement {
  id: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  embedUrl: string;
  websiteUrl?: string;
  destinationUrl?: string;
  title: string;
  previewImageUrl?: string;
  thumbnailUrl?: string;
  videoDurationSeconds: number;
  placement?: VideoAdPlacement;
  placements?: VideoAdPlacement[];
  priority?: number;
  rotationPriority?: number;
  expiresAt?: string;
}

export interface VideoAdPaymentRecord {
  id: string;
  adId?: string;
  advertisementId?: string;
  advertiserId?: string;
  userId?: string;
  packageId: string;
  packageName?: string;
  amountUgx: number;
  currency: 'UGX' | string;
  paymentReference?: string;
  reference?: string;
  jjumaTransactionId?: string;
  transactionId?: string;
  provider: 'jjuma_pay' | string;
  accountOrPhone?: string;
  status: 'pending' | 'successful' | 'failed' | string;
  verifiedAt?: string;
  createdAt: string;
}

export interface VideoAdAnalyticsSummary {
  totalAds: number;
  activeAds: number;
  pendingAds: number;
  rejectedAds: number;
  expiredAds: number;
  pausedAds?: number;
  totalImpressions: number;
  totalClicks: number;
  averageCtrPercent?: number;
  totalRevenueUgx: number;
  revenueByPackage: Array<{ packageId: string; packageName: string; amountUgx?: number; revenueUgx?: number; count: number }>;
  topAds?: Array<{
    id: string;
    title: string;
    impressionsCount: number;
    clicksCount: number;
    ctr?: number;
    ctrPercent: number;
    displayStatus: string;
  }>;
}

