import type { WithdrawalTariffBand } from './lib/withdrawalTariff';

export type { WithdrawalTariffBand };
export type UserRole = 'guest' | 'buyer' | 'seller' | 'worker' | 'admin';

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
  referredBy?: string;
  ambassadorSuspended?: boolean;
  ambassadorBalance?: number;
  ambassadorPendingBalance?: number;
  ambassadorTotalEarned?: number;
  hasWalletPin?: boolean;
  walletPinUpdatedAt?: string;
  cvProfile?: Record<string, any>;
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

export interface PackagePrivileges {
  freeReposting?: boolean;
  freeEditingAndReplacement?: boolean;
  priorityPlacement?: boolean;
  featuredBadge?: boolean;
  storefrontHighlight?: boolean;
  urgentLeadAlerts?: boolean;
  maxImagesPerListing?: number;
  customNotes?: string;
}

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
  privileges?: PackagePrivileges;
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
  intesaReference?: string;
  jjumaTransactionId?: string;
  jjumaReference?: string;
  isFreeListing?: boolean;
  freeRenewalCount?: number;
  freeRenewalPromoId?: string;
  freeRenewalClaimedAt?: string;
  subscriptionId?: string;
  coveredBySubscription?: boolean;
  subscriptionPackageId?: string;
}

export type EligibleSubscriptionTier = 'bronze' | 'business_pro' | 'business_golden' | 'diamond';

export interface SubscriptionPaymentHistoryEntry {
  id: string;
  type: 'purchase' | 'renewal' | 'upgrade' | 'admin_grant' | 'admin_extend' | 'admin_adjustment';
  packageId: string;
  packageName: string;
  amountUgx: number;
  paymentReference: string;
  transactionId?: string;
  provider?: string;
  purchasedAt: string;
  previousExpiresAt?: string;
  newExpiresAt: string;
  listingLimit?: number;
  notes?: string;
}

export interface SubscriptionActivityCounts {
  uploads: number;
  edits: number;
  deletes: number;
  replaces: number;
  reposts: number;
  lastActivityAt?: string;
}

export interface PackageSubscription {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  userPhone?: string;
  packageId: string;
  packageName: string;
  paymentReference: string;
  transactionId?: string;
  amountUgx: number;
  listingLimit: number;
  purchaseDate: string;
  expiresAt: string;
  status: 'active' | 'expired' | 'cancelled' | 'upgraded';
  privileges?: PackagePrivileges;
  history: SubscriptionPaymentHistoryEntry[];
  activity?: SubscriptionActivityCounts;
  createdAt: string;
  updatedAt: string;
}

export interface UserSubscriptionSummary {
  hasSubscription: boolean;
  subscription: PackageSubscription | null;
  history: PackageSubscription[];
  isActive: boolean;
  isExpired: boolean;
  isExpiringSoon: boolean;
  remainingDays: number;
  maxSlots: number;
  usedSlots: number;
  availableSlots: number;
  activeListingIds: string[];
  privileges: PackagePrivileges;
}

export interface SubscriptionAuditLog {
  id: string;
  subscriptionId: string;
  userId: string;
  userName?: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  packageId: string;
  packageName: string;
  details: string;
  timestamp: string;
}

export interface AdminSubscriptionOverview {
  stats: {
    totalSubscribers: number;
    uniqueSubscribers: number;
    activeSubscriptions: number;
    expiredSubscriptions: number;
    expiringSoonCount: number;
    totalPackageRevenueUgx: number;
    totalActiveSubscribedListings: number;
  };
  byPackage: Array<{
    packageId: string;
    packageName: string;
    activeCount: number;
    expiredCount: number;
    expiringSoonCount: number;
    revenueUgx: number;
    activeListingsCount: number;
    activityCount: number;
  }>;
  subscriptions: Array<PackageSubscription & {
    remainingDays: number;
    isExpiringSoon: boolean;
    usedSlots: number;
    availableSlots: number;
    activeListingsCount: number;
    totalProductsCount: number;
  }>;
  auditLogs: SubscriptionAuditLog[];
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
  provider: 'mtn_momo' | 'airtel_money' | 'card' | 'jjuma_pay' | 'intesapay';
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

export interface ChatMessageAttachment {
  id: string;
  key: string;
  kind: 'image';
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  size: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  attachment?: ChatMessageAttachment;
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

export interface AmbassadorReferral {
  id: string;
  referrerId: string;
  referredUserId: string;
  referredUserName: string;
  referredUserEmail?: string;
  referredUserPhone?: string;
  joinedAt: string;
  successfulPurchasesCount?: number;
  totalSpentUgx?: number;
  totalCommissionGeneratedUgx?: number;
}

export interface AmbassadorCommission {
  id: string;
  referrerId: string;
  referredUserId: string;
  referredUserName: string;
  paymentId?: string;
  packageId?: string;
  packageName: string;
  packageFeeUgx: number;
  commissionPercent: number;
  commissionUgx: number;
  status: 'pending' | 'approved' | 'paid' | 'cancelled';
  createdAt: string;
}

export interface AmbassadorWithdrawal {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  network?: 'mtn_momo' | 'airtel_money';
  amountUgx: number;
  baseFeeUgx?: number;
  markupPercent?: number;
  kumpiMarkupUgx?: number;
  feeUgx?: number;
  netAmountUgx?: number;
  tariffBandLabel?: string;
  status: 'pending' | 'approved' | 'processing' | 'paid' | 'rejected' | 'failed' | 'cancelled';
  payoutStatus?: string;
  jjumaFailureReason?: string;
  jjumaFeeUgx?: number;
  jjumaTestMode?: boolean;
  transactionRef?: string;
  jjumaReference?: string;
  adminNote?: string;
  requestedAt: string;
  processedAt?: string;
}

export interface AmbassadorStats {
  totalReferrals: number;
  successfulPurchasesCount?: number;
  availableBalanceUgx: number;
  pendingBalanceUgx: number;
  totalEarnedUgx: number;
  totalWithdrawnUgx: number;
  commissionRatePercent: number;
  minWithdrawalUgx: number;
  withdrawalFeeUgx: number;
  withdrawalMarkupPercent?: number;
  withdrawalTariffBands?: WithdrawalTariffBand[];
  minTariffUgx?: number;
  maxTariffUgx?: number;
  hasWalletPin?: boolean;
  programEnabled: boolean;
  requireManualApproval?: boolean;
  jjumaWithdrawalConfigured?: boolean;
}

export interface AmbassadorAuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  timestamp: string;
}

export interface AdminAmbassadorOverview {
  totalAmbassadors: number;
  totalReferrals: number;
  totalCommissionsPaidUgx: number;
  totalSuccessfulPurchases?: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsTotalUgx: number;
  ambassadors: Array<{
    user: User;
    referralCount: number;
    successfulPurchasesCount?: number;
    totalEarnedUgx: number;
    currentBalanceUgx: number;
    pendingBalanceUgx?: number;
    withdrawalsCount: number;
    status: string;
  }>;
  referrals: AmbassadorReferral[];
  commissions: AmbassadorCommission[];
  withdrawals: AmbassadorWithdrawal[];
  auditLogs?: AmbassadorAuditLog[];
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
  hostedCheckoutEnabled?: boolean;
  freePostingEnabled?: boolean;
  freeRenewalEnabled?: boolean;
  freeRenewalLimitPerUser?: number;
  freeRenewalPromoId?: string;
  heroNotice: string;
  freeBoostEnabled?: boolean;
  jjumaDirectPayEnabled?: boolean;
  intesaPayDirectEnabled?: boolean;
  jjumaHostedCheckoutUrl?: string;
  boostPriceUgx?: number;
  boostBannerDurationDays?: number;
  boostBannerRotationSeconds?: number;
  packages: Record<string, PromotionPackage>;
  ambassadorCommissionPercent?: number;
  ambassadorMinWithdrawalUgx?: number;
  ambassadorWithdrawalFeeUgx?: number;
  withdrawalMarkupPercent?: number;
  withdrawalTariffBands?: WithdrawalTariffBand[];
  ambassadorQualifyingPackages?: string[];
  ambassadorRequireManualApproval?: boolean;
  ambassadorProgramEnabled?: boolean;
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

export interface CallbackRequest { id: string; type: 'callback_request'; buyerId: string; buyerName: string; buyerPhone: string; sellerId: string; listingId: string; listingTitle: string; message: string; status: 'pending' | 'contacted' | 'completed'; createdAt: string; updatedAt: string; }

export interface PrivacyRequest {
  id: string;
  userId?: string;
  email: string;
  name: string;
  phone?: string;
  type: 'deletion' | 'data_request' | 'privacy' | 'complaint' | 'contact' | 'phone_change';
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





export type SuggestionCategory = 'new_feature' | 'improvement' | 'bug_report' | 'other';
export type SuggestionStatus = 'under_review' | 'planned' | 'in_progress' | 'completed' | 'declined';
export interface UserSuggestion { id: string; userId: string; userName: string; category: SuggestionCategory; title: string; description: string; status: SuggestionStatus; createdAt: string; updatedAt: string; adminResponse?: string; }
