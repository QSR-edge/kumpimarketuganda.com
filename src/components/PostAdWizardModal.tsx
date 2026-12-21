import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, PriceType, ItemCondition, User } from '../types';
import { api, getSafeJjumaHostedUrl, setActiveCheckoutContext } from '../lib/api';
import {
  scanAndStandardizeImageFile,
  scanAndValidateImageUrl,
  STANDARD_IMAGE_WIDTH,
  STANDARD_IMAGE_HEIGHT,
} from '../lib/imageStandard';
import { ALL_DISTRICTS } from '../data/districts';
import {
  getPackagesForAccount,
  isEligibleSubscriptionPackage,
  isFreePostingEnabled,
  normalizePackagesMap,
  resolveSubscriptionTierId
} from '../lib/packages';
import {
  X,
  Check,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Upload,
  Phone,
  MessageCircle,
  Receipt,
  ShieldCheck,
  Smartphone,
  Info,
  Calendar,
  DollarSign,
  Tag,
  MapPin,
  FileText,
  Star,
  CreditCard,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Zap,
  Award,
  Briefcase,
  Layers,
  Clipboard,
  Gem,
  Sparkles,
  ExternalLink
} from 'lucide-react';

export const PostAdWizardModal: React.FC = () => {
  const {
    isPostingAd,
    setIsPostingAd,
    categories,
    currentUser,
    needsOnboarding,
    openLoginModal,
    setAuthModalMode,
    setIsAuthModalOpen,
    addToast,
    triggerDataRefresh,
    setSelectedListingId,
    setCurrentView,
    settings,
    selectedPackageForPost,
    setSelectedPackageForPost,
    userSubscription,
    refreshUserSubscription,
    replacingListing,
    setReplacingListing,
    editingListing,
    setEditingListing
  } = useApp();

  // Selected visibility & promotion package
  const [selectedPackageId, setSelectedPackageId] = useState<string>(selectedPackageForPost || 'standard');
  const [isAddOnBoost, setIsAddOnBoost] = useState<boolean>(false);
  const [isAddOnFeatured, setIsAddOnFeatured] = useState<boolean>(false);

  const accountPhone = (currentUser?.phone || currentUser?.whatsapp || '').trim();
  const accountWhatsapp = (currentUser?.whatsapp || currentUser?.phone || '').trim();

  // Sync preselected package and account info when wizard modal opens or user updates
  useEffect(() => {
    if (isPostingAd) {
      if (editingListing) {
        setSelectedCategoryId(editingListing.categoryId || '');
        setSelectedSubcategory(editingListing.subcategory || '');
        setCategoryAttributes(editingListing.attributes || {});
        setTitle(editingListing.title || '');
        setPrice(String(editingListing.price ?? ''));
        setQuantityAvailable(String(editingListing.quantityAvailable ?? 1));
        setPriceType(editingListing.priceType || 'negotiable');
        setCondition(editingListing.condition || 'used_good');
        setDistrict(editingListing.district || currentUser?.district || 'Kampala');
        setTown(editingListing.town || '');
        setSellerName(editingListing.sellerName || currentUser?.name || '');
        setSellerPhone(accountPhone || editingListing.sellerPhone || '');
        setSellerWhatsapp(accountWhatsapp || editingListing.sellerWhatsapp || accountPhone || '');
        setPaymentPhone(prev => prev || accountPhone || editingListing.sellerPhone || '');
        setDescription(editingListing.description || '');
        setUploadedImages(Array.isArray(editingListing.images) ? editingListing.images : []);
        setSelectedPackageId(editingListing.packageId || selectedPackageForPost || 'standard');
        setFormPage(2);
      } else if (replacingListing) {
        setSelectedCategoryId(replacingListing.categoryId || '');
        setSelectedSubcategory(replacingListing.subcategory || '');
        setCategoryAttributes(replacingListing.attributes || {});
        setTitle('');
        setPrice('');
        setQuantityAvailable('1');
        setPriceType(replacingListing.priceType || 'negotiable');
        setCondition('used_good');
        setDistrict(replacingListing.district || currentUser?.district || 'Kampala');
        setTown(replacingListing.town || '');
        setSellerName(replacingListing.sellerName || currentUser?.name || '');
        setSellerPhone(accountPhone || replacingListing.sellerPhone || '');
        setSellerWhatsapp(accountWhatsapp || replacingListing.sellerWhatsapp || accountPhone || '');
        setPaymentPhone(prev => prev || accountPhone || replacingListing.sellerPhone || '');
        setDescription('');
        setUploadedImages([]);
        setSelectedPackageId(userSubscription?.subscription?.packageId || replacingListing.packageId || 'standard');
        setFormPage(1);
      } else {
        const activeSubPkgId = userSubscription?.isActive ? userSubscription.subscription?.packageId : undefined;
        setSelectedPackageId(selectedPackageForPost || activeSubPkgId || 'standard');
        if (currentUser) {
          setSellerName(prev => prev || currentUser.name || '');
          setSellerPhone(prev => prev || accountPhone);
          setSellerWhatsapp(prev => prev || accountWhatsapp);
          setPaymentPhone(prev => prev || accountPhone);
          if (currentUser.district) {
            setDistrict(currentUser.district);
          }
        }
      }
    }
  }, [isPostingAd, currentUser?.id, accountPhone, accountWhatsapp, currentUser?.name, currentUser?.district, selectedPackageForPost, editingListing?.id, replacingListing?.id, userSubscription?.subscription?.packageId]);

  // State: 'form' | 'jjuma_checkout' | 'success'
  const [step, setStep] = useState<'form' | 'jjuma_checkout' | 'success'>('form');
  const [hostedCheckoutOpen, setHostedCheckoutOpen] = useState<boolean>(false);
  const [formPage, setFormPage] = useState<number>(1); // 1: Category, 2: Upload Description, 3: Item Photo, 4: Package, 5: Payment

  // Manual Form Fields (No pre-written information, short & easy)
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('');
  const [categoryAttributes, setCategoryAttributes] = useState<Record<string, any>>({});
  const selectedCategory = categories.find((category) => category.id === selectedCategoryId);
  const isJobVacancyPost = selectedCategoryId === 'cat_jobs' && selectedSubcategory === 'Job Vacancies';
  const [title, setTitle] = useState<string>('');
  const [price, setPrice] = useState<string>('');
  const [quantityAvailable, setQuantityAvailable] = useState<string>('1');
  const [priceType, setPriceType] = useState<PriceType>('negotiable');
  const [condition, setCondition] = useState<ItemCondition>('used_good');
  const [district, setDistrict] = useState<string>(currentUser?.district || 'Kampala');
  const [town, setTown] = useState<string>('');
  const [sellerName, setSellerName] = useState<string>(currentUser?.name || '');
  const [sellerPhone, setSellerPhone] = useState<string>(accountPhone);
  const [sellerWhatsapp, setSellerWhatsapp] = useState<string>(accountWhatsapp);
  const [description, setDescription] = useState<string>('');
  const [imagePreview, setImagePreview] = useState<string>('');
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);
  const [isDraggingImage, setIsDraggingImage] = useState<boolean>(false);

  // Payment Details (Jjuma Pay / MTN MoMo / Airtel Money)
  const [paymentProvider, setPaymentProvider] = useState<'jjuma_pay' | 'mtn_momo' | 'airtel_money'>('jjuma_pay');
  const [paymentPhone, setPaymentPhone] = useState<string>(accountPhone);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [draftAd, setDraftAd] = useState<any>(null);
  const [createdListing, setCreatedListing] = useState<Advertisement | null>(null);

  // Jjuma Pay Session & Verification State
  const [jjumaSession, setJjumaSession] = useState<{
    paymentUrl?: string;
    transactionId: string;
    reference: string;
    fallbackUrl?: string;
    amountUgx?: number;
  } | null>(null);
  const [jjumaQuote, setJjumaQuote] = useState<{
    amount: number;
    processingFee: number;
    totalToPay: number;
  } | null>(null);
  const [payerName, setPayerName] = useState<string>(currentUser?.name || '');
  const [payerEmail, setPayerEmail] = useState<string>(
    currentUser?.email && !currentUser.email.includes('guest@') ? currentUser.email : ''
  );
  const [isInitiatingPay, setIsInitiatingPay] = useState<boolean>(false);
  const [payFlowInfo, setPayFlowInfo] = useState<{
    action?: string;
    redirectRequired?: boolean;
    checkoutUrl?: string;
    clientRequestId?: string;
    referenceCode?: string;
    message?: string;
  } | null>(null);
  const [isVerifyingJjuma, setIsVerifyingJjuma] = useState<boolean>(false);
  const [manualRefInput, setManualRefInput] = useState<string>('');
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [validationBanner, setValidationBanner] = useState<string>('');
  const formScrollRef = useRef<HTMLDivElement | null>(null);
  const checkoutScrollRef = useRef<HTMLDivElement | null>(null);

  const clearFieldError = (fieldKey: string) => {
    setValidationErrors(prev => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      if (Object.keys(next).length === 0) {
        setValidationBanner('');
      }
      return next;
    });
  };

  const scrollFormTop = () => {
    formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollCheckoutTop = () => {
    checkoutScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const packageVisualForId = (pkgId: string) => {
    switch (pkgId) {
      case 'featured':
        return { icon: Star, badgeColor: 'bg-amber-400 text-slate-950 font-extrabold' };
      case 'agent':
      case 'bronze':
        return { icon: Award, badgeColor: 'bg-amber-800 text-white font-bold' };
      case 'business_pro':
      case 'business':
        return { icon: Briefcase, badgeColor: 'bg-emerald-700 text-white font-extrabold' };
      case 'business_golden':
        return { icon: Award, badgeColor: 'bg-amber-500 text-slate-950 font-extrabold' };
      case 'diamond':
        return { icon: Gem, badgeColor: 'bg-emerald-950 text-amber-300 font-extrabold' };
      default:
        return { icon: Layers, badgeColor: 'bg-slate-800 text-white font-bold' };
    }
  };

  const publishablePackageList = getPackagesForAccount(settings, currentUser, {
    includeRenewal: false,
    includeInactive: false
  })
    // Free Posting keeps Standard visible as the only available package.
    // Other packages remain configured and return when the setting is disabled.
    .filter((pkg) => !isFreePostingEnabled(settings) || pkg.id === 'standard')
    .map((pkg) => {
    const visual = packageVisualForId(pkg.id);
    const qty = Math.max(1, Number(pkg.listingQuantity || 1));
    return {
      id: pkg.id,
      name: pkg.name,
      feeUgx: isFreePostingEnabled(settings)
        ? 0
        : pkg.id === 'standard' && settings?.standardListingFeeUgx !== undefined
          ? Number(pkg.feeUgx ?? settings.standardListingFeeUgx)
          : Number(pkg.feeUgx || 0),
      durationDays: Number(pkg.durationDays || settings?.standardDurationDays || 30),
      listingQuantity: qty,
      badge: pkg.badge || pkg.name,
      badgeColor: visual.badgeColor,
      icon: visual.icon,
      highlight:
        qty > 1
          ? `${pkg.tagline} (Single-product or up to ${qty} items)`
          : pkg.tagline
    };
  });

  const isFreePosting = isFreePostingEnabled(settings);
  const isFreeBoost = Boolean(settings?.freeBoostEnabled);
  const currentPkg = publishablePackageList.find(p => p.id === selectedPackageId) || publishablePackageList[0];
  const normalizedPackages = normalizePackagesMap(settings?.packages, settings);
  const rawPkgObj = normalizedPackages[selectedPackageId];
  const rawBoostPrice = typeof rawPkgObj?.boostPriceUgx === 'number'
    ? rawPkgObj.boostPriceUgx
    : (typeof settings?.boostPriceUgx === 'number' ? settings.boostPriceUgx : 5000);
  const boostPrice = isFreeBoost ? 0 : Math.max(0, Number(rawBoostPrice));
  const rawFeaturedPrice = typeof rawPkgObj?.featuredPriceUgx === 'number' ? rawPkgObj.featuredPriceUgx : 10000;
  const featuredPrice = Math.max(0, Number(rawFeaturedPrice));
  const isBusinessUser = currentUser?.accountType === 'business' || currentUser?.role === 'admin';

  const activeSub = userSubscription?.isActive ? userSubscription.subscription : null;
  const activeSubTier = activeSub ? resolveSubscriptionTierId(activeSub.packageId) : null;
  const selectedPkgTier = resolveSubscriptionTierId(selectedPackageId);
  const isCoveredByActiveSubscription = Boolean(
    activeSub &&
      (editingListing ||
        replacingListing ||
        ((userSubscription?.availableSlots ?? 0) > 0 &&
          activeSubTier &&
          selectedPkgTier === activeSubTier))
  );

  const basePackageFee = isFreePosting || isCoveredByActiveSubscription || editingListing || replacingListing
    ? 0
    : Math.max(0, Number(currentPkg?.feeUgx ?? 5000));
  const PUBLISHING_FEE_UGX =
    basePackageFee +
    (isAddOnBoost ? boostPrice : 0) +
    (!isFreePosting && !isCoveredByActiveSubscription && isAddOnFeatured ? featuredPrice : 0);
  const isTotalZeroCost = PUBLISHING_FEE_UGX === 0;
  const VISIBILITY_DAYS = isCoveredByActiveSubscription && activeSub
    ? Math.max(1, userSubscription?.remainingDays || currentPkg?.durationDays || 30)
    : (currentPkg?.durationDays || settings?.standardDurationDays || 30);
  const RENEWAL_FEE_UGX = settings?.renewalFeeUgx ?? 2000;

  useEffect(() => {
    if (!isPostingAd) {
      setIsAddOnBoost(false);
      setIsAddOnFeatured(false);
      return;
    }
    if (publishablePackageList.length > 0 && !publishablePackageList.some((p) => p.id === selectedPackageId)) {
      setSelectedPackageId(publishablePackageList[0].id);
    }
  }, [isPostingAd, publishablePackageList.length, selectedPackageId]);

  // Auto-polling for payment confirmation: once payment/PIN completes, auto-detects and activates listing
  useEffect(() => {
    if (step !== 'jjuma_checkout' || !jjumaSession) return;
    // Start polling automatically once payment prompt/redirect has been triggered or session created
    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const slug = jjumaSession.transactionId;
        const ref = payFlowInfo?.referenceCode || jjumaSession.reference;
        if (!slug && !ref) return;

        const res = await api.jjumaProxyStatus({
          slug,
          ref,
          clientRequestId: payFlowInfo?.clientRequestId
        });

        if (res?.verified) {
          if (!isMounted) return;
          clearInterval(interval);

          const baseDraft = draftAd || createdListing;
          const liveAd =
            res.listing ||
            (await api.activateVerifiedDraftListing(
              {
                ...baseDraft,
                jjumaTransactionId: baseDraft?.jjumaTransactionId || slug,
                jjumaReference: res.referenceCode || ref || baseDraft?.jjumaReference,
                clientRequestId: payFlowInfo?.clientRequestId || baseDraft?.clientRequestId
              },
              jjumaSession.amountUgx || PUBLISHING_FEE_UGX,
              VISIBILITY_DAYS
            ));

          if (activeSubTier === null && isEligibleSubscriptionPackage(selectedPackageId)) {
            await api.activateSubscription({
              packageId: selectedPackageId,
              mode: userSubscription?.hasSubscription ? 'upgrade' : 'purchase',
              transactionId: slug,
              jjumaTransactionId: slug,
              paymentReference: res.referenceCode || ref,
              jjumaReference: res.referenceCode || ref,
              clientRequestId: payFlowInfo?.clientRequestId
            }, currentUser).catch(() => {});
          }
          await refreshUserSubscription();
          setCreatedListing(liveAd);
          triggerDataRefresh();
          setStep('success');
          addToast(`Payment verified! Advertisement "${liveAd.title}" is now live for ${VISIBILITY_DAYS} days.`, 'success');
        }
      } catch {
        // silent check during active polling
      }
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [step, jjumaSession, payFlowInfo, draftAd, createdListing, paymentPhone, PUBLISHING_FEE_UGX, VISIBILITY_DAYS]);

  const handleClose = () => {
    setIsPostingAd(false);
    setReplacingListing(null);
    setEditingListing(null);
    setStep('form');
    setFormPage(1);
    setSelectedPackageId('standard');
    setSelectedPackageForPost('standard');
    setSelectedCategoryId('');
    setSelectedSubcategory('');
    setCategoryAttributes({});
    setDraftAd(null);
    setCreatedListing(null);
    setJjumaSession(null);
    setManualRefInput('');
    setTitle('');
    setPrice('');
    setDescription('');
    setImagePreview('');
    setUploadedImages([]);
    setIsProcessingImage(false);
    setSellerPhone(accountPhone);
    setSellerWhatsapp(accountWhatsapp);
    setPaymentPhone(accountPhone);
    setValidationErrors({});
    setValidationBanner('');
  };

  // Close modal on Escape key press
  useEffect(() => {
    if (!isPostingAd) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPostingAd]);

  // All hooks must execute before any conditional early exit
  if (!isPostingAd) return null;

  const isPostingRestricted = Boolean(
    currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
  );

  if (isPostingRestricted) {
    return (
      <div
        className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
        onClick={handleClose}
      >
        <div
          className="w-full max-w-md bg-white rounded-2xl border border-rose-200 shadow-2xl p-5 text-center space-y-4 my-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-black text-slate-900">Ad Posting Restricted</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {currentUser?.accountStatus === 'banned' || currentUser?.accountStatus === 'suspended'
                ? `Your account is currently ${currentUser.accountStatus}${currentUser.suspensionReason ? `: ${currentUser.suspensionReason}` : '.'}`
                : 'Your administrator has restricted advertisement posting on your account. You can submit an appeal from your dashboard.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  // Reusable image scanning & standardization function (works for file upload, paste, and drag & drop)
  const processImageFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setIsProcessingImage(true);
    try {
      const newImages: string[] = [];
      const currentCount = uploadedImages.length;
      const limit = Math.max(0, 4 - currentCount);
      if (limit === 0) {
        addToast('Maximum 4 photos already attached', 'info');
        return;
      }

      let lastScanError = '';
      for (let i = 0; i < files.length && newImages.length < limit; i++) {
        const file = files[i];
        try {
          const standardized = await scanAndStandardizeImageFile(file);
          newImages.push(standardized.dataUrl);
        } catch (scanErr: any) {
          lastScanError = scanErr?.message || `Blocked invalid file "${file?.name || 'file'}".`;
          addToast(lastScanError, 'error');
        }
      }

      if (newImages.length > 0) {
        setUploadedImages(prev => [...prev, ...newImages].slice(0, 4));
        clearFieldError('images');
        addToast(
          `Scanned & standardized ${newImages.length} photo(s) to ${STANDARD_IMAGE_WIDTH}×${STANDARD_IMAGE_HEIGHT} JPEG!`,
          'success'
        );
      } else if (!lastScanError) {
        addToast('No valid photograph detected.', 'info');
      }
    } catch (err: any) {
      addToast(err?.message || 'Could not process image. Please choose a real photo.', 'error');
    } finally {
      setIsProcessingImage(false);
    }
  };



  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImage(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImage(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImage(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processImageFiles(e.dataTransfer.files);
    }
  };

  const handleRemoveImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await processImageFiles(files);
    e.target.value = '';
  };

  const collectPageErrors = (page: number): { errors: Record<string, string>; summary: string; firstMessage: string } => {
    const errors: Record<string, string> = {};
    const missingLabels: string[] = [];

    if (page === 1) {
      if (!selectedCategoryId) {
        errors.category = 'Please choose a category for your advertisement.';
        missingLabels.push('Category');
      }
    } else if (page === 2) {
      if (!title.trim() || title.trim().length < 3) {
        errors.title = !title.trim() ? 'Ad title is required.' : 'Ad title must be at least 3 characters.';
        missingLabels.push('Ad Title');
      }
      if (!isJobVacancyPost && (!price || isNaN(Number(price)) || Number(price) <= 0)) {
        errors.price = 'Enter a valid price greater than UGX 0.';
        missingLabels.push('Price (UGX)');
      }
      if ((selectedCategory?.subcategories?.length || 0) > 0 && !selectedSubcategory) {
        errors.subcategory = 'Please select the most suitable subcategory.';
        missingLabels.push('Subcategory');
      }
      (selectedCategory?.fields || []).forEach((field) => {
        const value = categoryAttributes[field.name];
        if (field.required && (!['employerName','responsibilities','applicationDeadline','applicationInstructions'].includes(field.name) || isJobVacancyPost) && (value === undefined || value === null || String(value).trim() === '')) {
          errors[`attribute_${field.name}`] = `${field.label} is required.`;
          missingLabels.push(field.label);
        }
      });
      const qtyNum = Number(quantityAvailable);
      if (!quantityAvailable || isNaN(qtyNum) || qtyNum < 1) {
        errors.quantityAvailable = 'Quantity must be at least 1.';
        missingLabels.push('Quantity');
      }
      if (!district) {
        errors.district = 'Select a district in Uganda.';
        missingLabels.push('District');
      }
      const contactPhone = sellerPhone.trim();
      if (!contactPhone || contactPhone.length < 8) {
        errors.sellerPhone = !contactPhone
          ? 'Contact phone number is required.'
          : 'Enter a valid phone number (at least 8 digits).';
        missingLabels.push('Phone Number');
      }
      if (isJobVacancyPost && (!sellerWhatsapp.trim() || sellerWhatsapp.replace(/\\D/g, '').length < 8)) {
        errors.sellerWhatsapp = 'Enter a valid WhatsApp number so applicants can submit their documents.';
        missingLabels.push('WhatsApp Number');
      }
      if (isJobVacancyPost) {
        const requiredJobFields: Array<[string, string]> = [
          ['employerName', 'Employer / Company Name'],
          ['employmentType', 'Employment Type'],
          ['experience', 'Experience Required'],
          ['qualification', 'Qualifications / Skills'],
          ['salary', 'Salary / Benefits (or state Not Disclosed)'],
          ['schedule', 'Work Schedule'],
          ['responsibilities', 'Main Job Responsibilities'],
          ['applicationDeadline', 'Application Deadline'],
          ['applicationInstructions', 'How to Apply']
        ];
        requiredJobFields.forEach(([key, label]) => {
          if (!String(categoryAttributes[key] || '').trim()) {
            errors[`attribute_${key}`] = `${label} is required for a job vacancy.`;
            missingLabels.push(label);
          }
        });
      }
      if (!description.trim() || description.trim().length < 6) {
        errors.description = !description.trim()
          ? 'Description is required.'
          : 'Write at least 6 characters describing your item.';
        missingLabels.push('Description');
      }
    } else if (page === 3) {
      if (isProcessingImage) {
        errors.images = 'Please wait until your photo finishes processing.';
        missingLabels.push('Photo processing');
      } else if (!isJobVacancyPost && uploadedImages.length === 0) {
        errors.images = 'Please attach at least 1 item photo before continuing.';
        missingLabels.push('Item Photo');
      }
    } else if (page === 4) {
      if (!isFreePosting && !isCoveredByActiveSubscription && !editingListing && !replacingListing && publishablePackageList.length > 0 && !selectedPackageId) {
        errors.packageId = 'Please select a visibility package.';
        missingLabels.push('Package');
      }
    } else if (page === 5) {
      if (!isTotalZeroCost && !isFreePosting) {
        if (paymentProvider !== 'mtn_momo' && paymentProvider !== 'airtel_money') {
          errors.paymentProvider = 'Please select MTN MoMo or Airtel Money.';
          missingLabels.push('Mobile Money Network');
        }
        const effectivePaymentPhone = paymentPhone.trim() || sellerPhone.trim();
        if (!effectivePaymentPhone || effectivePaymentPhone.length < 8) {
          errors.paymentPhone = 'Enter a valid Mobile Money phone number (at least 8 digits).';
          missingLabels.push('Mobile Money Phone');
        }
      }
    }

    const errorValues = Object.values(errors);
    const firstMessage = errorValues[0] || '';
    const summary =
      missingLabels.length > 1
        ? `Please complete all required fields: ${missingLabels.join(', ')}.`
        : firstMessage;

    return { errors, summary, firstMessage };
  };

  const handleNextPage = () => {
    const { errors, summary, firstMessage } = collectPageErrors(formPage);
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      setValidationBanner(summary);
      scrollFormTop();
      addToast(summary || firstMessage, 'error');
      return;
    }

    setValidationErrors({});
    setValidationBanner('');

    if (formPage < 4) {
      setFormPage(formPage + 1);
    } else if (formPage === 4) {
      if (!isTotalZeroCost && !isFreePosting) {
        if (!paymentPhone.trim()) {
          setPaymentPhone(accountPhone || sellerPhone.trim());
        }
        setFormPage(5);
      }
    }
  };

  const handlePrevPage = () => {
    if (formPage > 1) {
      setValidationErrors({});
      setValidationBanner('');
      setFormPage(formPage - 1);
    }
  };

  const handlePublishAd = async (e: React.FormEvent) => {
    e.preventDefault();

    const pagesToCheck = !isTotalZeroCost && !isFreePosting ? [1, 2, 3, 4, 5] : [1, 2, 3, 4];
    for (const pg of pagesToCheck) {
      const { errors, summary, firstMessage } = collectPageErrors(pg);
      if (Object.keys(errors).length > 0) {
        setFormPage(pg);
        setValidationErrors(errors);
        setValidationBanner(summary);
        scrollFormTop();
        addToast(summary || firstMessage, 'error');
        return;
      }
    }

    setValidationErrors({});
    setValidationBanner('');

    const contactPhone = sellerPhone.trim() || accountPhone;
    const effectivePaymentPhone = paymentPhone.trim() || accountPhone || contactPhone;
    if (effectivePaymentPhone && !paymentPhone.trim()) {
      setPaymentPhone(effectivePaymentPhone);
    }

    if (!currentUser?.id) {
      setValidationBanner('Please sign in or register an account before publishing your advertisement.');
      scrollFormTop();
      addToast('Please sign in or register an account before posting an advertisement.', 'error');
      setIsPostingAd(false);
      openLoginModal();
      return;
    }
    if (needsOnboarding || (!currentUser.onboardingCompleted && currentUser.role !== 'admin')) {
      addToast('Please complete your required profile details (name, phone, region, district, and account type) before posting ads.', 'error');
      setIsPostingAd(false);
      setAuthModalMode('complete_onboarding');
      setIsAuthModalOpen(true);
      return;
    }
    if (currentUser.role !== 'admin' && (currentUser.accountStatus === 'banned' || currentUser.accountStatus === 'suspended')) {
      addToast(
        currentUser.suspensionReason
          ? `Your account is ${currentUser.accountStatus}: ${currentUser.suspensionReason}`
          : `Your account is currently ${currentUser.accountStatus}. Contact support or submit an appeal.`,
        'error'
      );
      return;
    }
    if (currentUser.role !== 'admin' && currentUser.permissions?.canPostAds === false) {
      addToast('Posting advertisements has been restricted on your account.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const effectiveUser: User = currentUser;

      const selectedCat = categories.find(c => c.id === selectedCategoryId);
      if (!isJobVacancyPost && uploadedImages.length === 0) {
        addToast('Please attach at least one valid item photo before posting', 'error');
        setIsSubmitting(false);
        setFormPage(3);
        return;
      }
      const finalImages = uploadedImages.length ? await api.uploadImagesToStorage(uploadedImages, 'ad') : [];

      // Edit existing product (free for active package holders / owners)
      if (editingListing) {
        const editedAd = await api.updateListing(
          editingListing.id,
          {
            categoryId: selectedCategoryId,
            categoryName: selectedCat ? selectedCat.name : editingListing.categoryName || 'General',
            title: title.trim(),
            description: description.trim(),
            price: isJobVacancyPost ? 0 : Number(price),
            quantityAvailable: isJobVacancyPost ? 1 : Math.max(1, Number(quantityAvailable) || 1),
            priceType: isJobVacancyPost ? 'contact_for_price' : priceType,
            condition,
            district,
            town: town.trim(),
            subcategory: selectedSubcategory || 'General',
            attributes: categoryAttributes,
            images: finalImages,
            sellerName: sellerName.trim() || effectiveUser.name,
            sellerPhone: contactPhone,
            sellerWhatsapp: sellerWhatsapp.trim() || undefined,
          },
          effectiveUser
        );
        await refreshUserSubscription();
        setCreatedListing(editedAd);
        triggerDataRefresh();
        addToast(`"${editedAd.title}" updated successfully!`, 'success');
        setStep('success');
        return;
      }

      // Replace existing subscription product atomically for UGX 0 (keeps slot occupied cleanly)
      if (replacingListing) {
        const replaceRes = await api.replaceSubscriptionListing(
          replacingListing.id,
          {
            categoryId: selectedCategoryId,
            categoryName: selectedCat ? selectedCat.name : 'General',
            subcategory: selectedSubcategory || 'General',
            title: title.trim(),
            description: description.trim(),
            price: isJobVacancyPost ? 0 : Number(price),
            quantityAvailable: isJobVacancyPost ? 1 : Math.max(1, Number(quantityAvailable) || 1),
            priceType: isJobVacancyPost ? 'contact_for_price' : priceType,
            condition,
            district,
            town: town.trim(),
            images: finalImages,
            attributes: categoryAttributes,
            sellerName: sellerName.trim() || effectiveUser.name,
            sellerPhone: contactPhone,
            sellerWhatsapp: sellerWhatsapp.trim() || undefined,
          },
          effectiveUser
        );
        await refreshUserSubscription();
        setCreatedListing(replaceRes.listing);
        triggerDataRefresh();
        addToast(`"${replacingListing.title}" replaced with "${replaceRes.listing.title}" for FREE!`, 'success');
        setStep('success');
        return;
      }

      // If total payable amount is UGX 0 (Active Subscription Slot, Free Posting, or UGX 0 package), publish directly without checkout
      if (isTotalZeroCost) {
        const subPriv = userSubscription?.privileges || {};
        const publishedFreeAd = await api.createListing(
          {
            categoryId: selectedCategoryId,
            categoryName: selectedCat ? selectedCat.name : 'General',
            subcategory: selectedSubcategory || 'General',
            title: title.trim(),
            description: description.trim(),
            price: isJobVacancyPost ? 0 : Number(price),
            quantityAvailable: isJobVacancyPost ? 1 : Math.max(1, Number(quantityAvailable) || 1),
            priceType: isJobVacancyPost ? 'contact_for_price' : priceType,
            condition,
            district,
            town: town.trim(),
            images: finalImages,
            attributes: categoryAttributes,
            sellerId: effectiveUser.id,
            sellerName: effectiveUser.name,
            sellerPhone: contactPhone,
            sellerWhatsapp: sellerWhatsapp.trim() || undefined,
            sellerVerified: effectiveUser.isVerified || false,
            packageId: isCoveredByActiveSubscription && activeSub ? activeSub.packageId : selectedPackageId,
            subscriptionId: isCoveredByActiveSubscription && activeSub ? activeSub.id : undefined,
            subscriptionPackageId: isCoveredByActiveSubscription && activeSub ? activeSub.packageId : undefined,
            coveredBySubscription: isCoveredByActiveSubscription,
            status: settings?.autoApprovePaidListings === false && !isCoveredByActiveSubscription ? 'pending_moderation' : 'active',
            feePaidUgx: 0,
            isPromoted: isCoveredByActiveSubscription ? Boolean(subPriv.priorityPlacement ?? true) : true,
            isFeatured: isCoveredByActiveSubscription
              ? Boolean(subPriv.featuredBadge)
              : (selectedPackageId === 'featured' || (isBusinessUser && isAddOnFeatured)),
            isBoosted: isAddOnBoost,
            boostedAt: isAddOnBoost ? new Date().toISOString() : undefined,
            boostDurationDays: isAddOnBoost ? (settings?.boostBannerDurationDays || 14) : undefined,
            boostExpiresAt: isAddOnBoost ? new Date(Date.now() + (settings?.boostBannerDurationDays || 14) * 24 * 60 * 60 * 1000).toISOString() : undefined,
            isBannerActive: isAddOnBoost ? true : false,
            bannerClickCount: 0,
            bannerViewCount: 0,
            isFreeListing: !isCoveredByActiveSubscription,
            paymentProvider: isCoveredByActiveSubscription ? 'package_subscription' : 'free_posting'
          },
          effectiveUser
        );
        await refreshUserSubscription();
        setCreatedListing(publishedFreeAd);
        triggerDataRefresh();
        addToast(
          isCoveredByActiveSubscription
            ? `"${publishedFreeAd.title}" published under your ${activeSub?.packageName} subscription!`
            : publishedFreeAd.status === 'pending_moderation'
              ? 'Your free ad was submitted and is awaiting admin approval!'
              : 'Your free advertisement is now live across Uganda!',
          'success'
        );
        setStep('success');
        return;
      }

      // 2. Prepare pending listing draft (saved as 'awaiting_payment', NOT uploaded publicly until PIN entered)
      const isJjuma = paymentProvider === 'jjuma_pay';
      const pendingAdId = `ad_pending_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const draftData = {
        id: pendingAdId,
        categoryId: selectedCategoryId,
        categoryName: selectedCat ? selectedCat.name : 'General',
        subcategory: selectedSubcategory || 'General',
        title: title.trim(),
        description: description.trim(),
        price: isJobVacancyPost ? 0 : Number(price),
        quantityAvailable: isJobVacancyPost ? 1 : Math.max(1, Number(quantityAvailable) || 1),
        priceType: isJobVacancyPost ? 'contact_for_price' : priceType,
        condition,
        district,
        town: town.trim(),
        images: finalImages,
        attributes: categoryAttributes,
        sellerId: effectiveUser.id,
        sellerName: effectiveUser.name,
        sellerPhone: contactPhone,
        sellerWhatsapp: sellerWhatsapp.trim() || undefined,
        sellerVerified: effectiveUser.isVerified || false,
        packageId: selectedPackageId,
        status: 'awaiting_payment' as const, // PENDING PAYMENT: Not published publicly until PIN is confirmed
        feePaidUgx: 0,
        isPromoted: true,
        isFeatured: selectedPackageId === 'featured' || (isBusinessUser && isAddOnFeatured),
        isBoosted: isAddOnBoost,
        boostedAt: isAddOnBoost ? new Date().toISOString() : undefined,
        boostDurationDays: isAddOnBoost ? (settings?.boostBannerDurationDays || 14) : undefined,
        boostExpiresAt: isAddOnBoost ? new Date(Date.now() + (settings?.boostBannerDurationDays || 14) * 24 * 60 * 60 * 1000).toISOString() : undefined,
        isBannerActive: isAddOnBoost ? true : false,
        bannerClickCount: 0,
        bannerViewCount: 0,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + VISIBILITY_DAYS * 24 * 60 * 60 * 1000).toISOString(),
        viewsCount: 0,
        impressionsCount: 0,
        phoneClicksCount: 0,
        whatsappClicksCount: 0,
        inquiriesCount: 0,
        favoritesCount: 0,
        sharesCount: 0,
        paymentProvider,
        paymentPhone: effectivePaymentPhone
      };

      setDraftAd(draftData);
      setCreatedListing(draftData as any);

      // Save into findit_pending_drafts so it immediately appears in My Dashboard with 'Pending Payment' status
      try {
        const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
        const storedDrafts: any[] = storedDraftsStr ? JSON.parse(storedDraftsStr) : [];
        const updatedDrafts = [draftData, ...storedDrafts.filter(d => d.id !== pendingAdId && d.title !== draftData.title)];
        localStorage.setItem('findit_pending_drafts', JSON.stringify(updatedDrafts));
        localStorage.setItem('findit_current_draft', JSON.stringify(draftData));
      } catch {}

      // Mobile Money Checkout Dispatch (Jjuma Pay Dynamic Session)
      // STRICT REQUIREMENT: No advertisement is ever saved or made active before payment is verified!
      const resolvedCustomerName = (sellerName.trim() || effectiveUser.name || currentUser?.name || '').trim() || 'Kumpi Market Uganda Seller';
      const rawAcctEmail = (effectiveUser.email && !effectiveUser.email.includes('guest@')
        ? effectiveUser.email
        : currentUser?.email && !currentUser.email.includes('guest@')
          ? currentUser.email
          : ''
      ).trim();
      const resolvedCustomerEmail = rawAcctEmail || '';

      setPayerName(resolvedCustomerName);
      setPayerEmail(resolvedCustomerEmail);
      setPayFlowInfo(null);
      setJjumaQuote(null);

      let sessionRef = '';
      let sessionRefCode = '';
      let sessionAmount = PUBLISHING_FEE_UGX;
      let sessionCheckoutUrl = '';
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';

      try {
        const proxyCreated = await api.jjumaProxyCreate({
          packageId: selectedPackageId,
          type: 'posting',
          amountUgx: PUBLISHING_FEE_UGX,
          customerName: resolvedCustomerName,
          customerEmail: resolvedCustomerEmail || undefined,
          customerPhone: effectivePaymentPhone,
          redirectUrl: `${origin}/?kmu_pay_return=1`,
          cancelUrl: `${origin}/?kmu_pay_return=1&status=cancelled`,
          description: `Kumpi Market Uganda ${currentPkg.name}: ${title.trim().slice(0, 45)}`
        });

        sessionRef = proxyCreated.transactionId;
        sessionRefCode = proxyCreated.reference;
        sessionAmount = proxyCreated.amountUgx || PUBLISHING_FEE_UGX;
        sessionCheckoutUrl = getSafeJjumaHostedUrl(
          proxyCreated.paymentUrl || proxyCreated.checkoutUrl,
          sessionRef
        );

        // Fetch live processing fee quote in parallel (non-blocking)
        api
          .jjumaProxyQuote(sessionRef, sessionAmount)
          .then((q) => {
            setJjumaQuote({
              amount: q.amount,
              processingFee: q.processingFee,
              totalToPay: q.totalToPay
            });
          })
          .catch(() => {});
      } catch (proxyErr: any) {
        // Fallback to /api/payments/jjuma/create API endpoint
        try {
          const jjumaRes = await api.createJjumaPayment({
            listingId: pendingAdId,
            draftListing: draftData,
            type: 'posting',
            packageId: selectedPackageId,
            packageName: currentPkg.name,
            amountUgx: PUBLISHING_FEE_UGX,
            customerName: resolvedCustomerName,
            customerEmail: resolvedCustomerEmail || undefined,
            customerPhone: effectivePaymentPhone,
            redirectUrl: `${origin}/?kmu_pay_return=1`,
            cancelUrl: `${origin}/?kmu_pay_return=1&status=cancelled`
          }, effectiveUser);

          sessionRef = jjumaRes.transactionId || jjumaRes.reference;
          sessionRefCode = jjumaRes.reference;
          sessionAmount = jjumaRes.amountUgx || PUBLISHING_FEE_UGX;
          sessionCheckoutUrl = getSafeJjumaHostedUrl(
            jjumaRes.paymentUrl || jjumaRes.checkoutUrl,
            sessionRef
          );
        } catch (createErr: any) {
          throw new Error(
            proxyErr?.message ||
              createErr?.message ||
              'Unable to initialize Jjuma Pay API session. Please check your internet connection and try again.'
          );
        }
      }

      const draftWithSession = {
        ...draftData,
        feePaidUgx: sessionAmount,
        jjumaTransactionId: sessionRef,
        jjumaReference: sessionRefCode
      };

      setDraftAd(draftWithSession);
      setCreatedListing(draftWithSession as any);
      setJjumaSession({
        paymentUrl: sessionCheckoutUrl,
        transactionId: sessionRef,
        reference: sessionRefCode,
        amountUgx: sessionAmount
      });

      // Persist draft + active checkout context so returning from gateway URL auto-activates ad
      setActiveCheckoutContext({
        type: 'posting',
        slug: sessionRef,
        reference: sessionRefCode,
        draftAd: draftWithSession,
        feePaidUgx: sessionAmount,
        durationDays: VISIBILITY_DAYS
      });

      try {
        const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
        const storedDrafts: any[] = storedDraftsStr ? JSON.parse(storedDraftsStr) : [];
        const updatedDrafts = [
          draftWithSession,
          ...storedDrafts.filter((d) => d.id !== pendingAdId && d.title !== draftWithSession.title)
        ];
        localStorage.setItem('findit_pending_drafts', JSON.stringify(updatedDrafts));
        localStorage.setItem('findit_current_draft', JSON.stringify(draftWithSession));
        localStorage.setItem(`findit_draft_${sessionRef}`, JSON.stringify(draftWithSession));
        localStorage.setItem(`findit_draft_${pendingAdId}`, JSON.stringify(draftWithSession));
      } catch {}

      setStep('jjuma_checkout');
      setHostedCheckoutOpen(Boolean(sessionCheckoutUrl));
      addToast(`Secure checkout opened for UGX ${sessionAmount.toLocaleString()}. Complete payment to publish your ad.`, 'info');
      return;
    } catch (err: any) {
      addToast(err.message || 'Failed to prepare checkout. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenHostedCheckout = () => {
    if (!jjumaSession?.transactionId) {
      setValidationBanner('Checkout session is not ready yet. Please go back and try again.');
      scrollCheckoutTop();
      return;
    }
    // Hosted checkout must use the payment_url returned by POST /api/v1/payments/create.
    // Never reuse a URL returned by the separate direct-payment action.
    const hostedUrl = getSafeJjumaHostedUrl(jjumaSession.paymentUrl, jjumaSession.transactionId);
    if (!hostedUrl) {
      addToast('Hosted Checkout link is unavailable right now. Please try again.', 'error');
      return;
    }
    const amountToCharge = jjumaSession.amountUgx || PUBLISHING_FEE_UGX;
    setActiveCheckoutContext({
      type: 'posting',
      slug: jjumaSession.transactionId,
      reference: jjumaSession.reference,
      referenceCode: payFlowInfo?.referenceCode || jjumaSession.reference,
      clientRequestId: payFlowInfo?.clientRequestId,
      draftAd: draftAd || createdListing,
      feePaidUgx: amountToCharge,
      durationDays: VISIBILITY_DAYS
    });
    setHostedCheckoutOpen(true);
  };

  const [isIntesaPaying, setIsIntesaPaying] = useState(false);

  const handleIntesaPayCollect = async () => {
    if (!paymentPhone || paymentPhone.length < 8) {
      setValidationErrors({ paymentPhone: 'Enter a valid MTN or Airtel phone number' });
      return;
    }
    setIsIntesaPaying(true);
    try {
      const amountToCharge = jjumaQuote?.totalToPay || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX;
      const res = await api.intesapayCollect({
        amountUgx: amountToCharge,
        customerName: currentUser?.name || 'Kumpi Market Uganda Member',
        customerPhone: paymentPhone,
        description: `Kumpi Market Uganda Ad Posting: ${title || 'Listing'}`,
        packageId: selectedPackageId || 'standard',
        type: 'posting',
      }, currentUser || undefined);

      if (res.success && res.transactionId) {
        setPayFlowInfo({
          message: res.message || `PIN prompt sent to ${paymentPhone}. Please enter your Mobile Money PIN.`,
          clientRequestId: res.transactionId,
          referenceCode: res.reference,
        });
        addToast(res.message || 'IntesaPay PIN prompt sent!', 'info');

        const pollRef = res.reference || res.transactionId;
        let attempts = 0;
        const interval = setInterval(async () => {
          attempts++;
          try {
            const stRes = await api.intesapayStatus(pollRef, currentUser || undefined);
            if (stRes.verified) {
              clearInterval(interval);
              setIsIntesaPaying(false);
              addToast('IntesaPay payment verified successfully! Publishing ad...', 'success');
              const baseDraft = draftAd || createdListing;
              const liveAd = await api.activateVerifiedDraftListing(
                {
                  ...baseDraft,
                  intesaReference: res.reference,
                  jjumaReference: res.reference,
                  clientRequestId: res.transactionId
                },
                jjumaSession?.amountUgx || PUBLISHING_FEE_UGX,
                VISIBILITY_DAYS
              );
              if (activeSubTier === null && isEligibleSubscriptionPackage(selectedPackageId)) {
                await api.activateSubscription({
                  packageId: selectedPackageId,
                  mode: userSubscription?.hasSubscription ? 'upgrade' : 'purchase',
                  transactionId: res.transactionId,
                  paymentReference: res.reference,
                  userName: currentUser?.name,
                  userEmail: currentUser?.email,
                  userPhone: currentUser?.phone
                }, currentUser || undefined).catch(() => {});
              }
              setIsSubmitting(false);
              setStep('success');
              setCreatedListing(liveAd);
              addToast(`Payment verified! Advertisement "${liveAd.title}" is now active and live for ${VISIBILITY_DAYS} days.`, 'success');
            } else if (['failed', 'cancelled', 'expired', 'rejected'].includes(stRes.status)) {
              clearInterval(interval);
              setIsIntesaPaying(false);
              addToast(stRes.message || `Payment ${stRes.status}.`, 'error');
            }
          } catch {}
          if (attempts >= 30) {
            clearInterval(interval);
            setIsIntesaPaying(false);
          }
        }, 3000);
      }
    } catch (err: any) {
      addToast(err.message || 'IntesaPay collection failed.', 'error');
      setIsIntesaPaying(false);
    }
  };

  const handleVerifyJjuma = async () => {
    setIsVerifyingJjuma(true);
    try {
      const slug = jjumaSession?.transactionId || (createdListing as any)?.jjumaTransactionId || '';
      const ref = payFlowInfo?.referenceCode || jjumaSession?.reference || (createdListing as any)?.jjumaReference || '';
      if (!slug && !ref) {
        addToast('No active checkout session found to verify.', 'error');
        return;
      }

      const res = await api.jjumaProxyStatus({
        slug: slug || undefined,
        ref: ref || undefined,
        clientRequestId: payFlowInfo?.clientRequestId
      });

      if (res?.verified) {
        const baseDraft = draftAd || createdListing;
        const liveAd =
          res.listing ||
          (await api.activateVerifiedDraftListing(
            {
              ...baseDraft,
              jjumaTransactionId: baseDraft?.jjumaTransactionId || slug,
              jjumaReference: res.referenceCode || ref || baseDraft?.jjumaReference,
              clientRequestId: payFlowInfo?.clientRequestId || baseDraft?.clientRequestId
            },
            jjumaSession?.amountUgx || PUBLISHING_FEE_UGX,
            VISIBILITY_DAYS
          ));
        if (activeSubTier === null && isEligibleSubscriptionPackage(selectedPackageId)) {
          await api.activateSubscription({
            packageId: selectedPackageId,
            mode: userSubscription?.hasSubscription ? 'upgrade' : 'purchase',
            transactionId: slug,
            jjumaTransactionId: slug,
            paymentReference: res.referenceCode || ref,
            jjumaReference: res.referenceCode || ref,
            clientRequestId: payFlowInfo?.clientRequestId
          }, currentUser).catch(() => {});
        }
        await refreshUserSubscription();
        setCreatedListing(liveAd);
        triggerDataRefresh();
        setStep('success');
        addToast(`Payment verified! Advertisement "${liveAd.title}" is now active and live for ${VISIBILITY_DAYS} days.`, 'success');
        return;
      } else {
        addToast(res?.message || 'Payment is still awaiting confirmation. Complete payment or enter your PIN on your phone, then check again.', 'info');
      }
    } catch (err: any) {
      addToast(err.message || 'Verification failed. Please retry.', 'error');
    } finally {
      setIsVerifyingJjuma(false);
    }
  };

  const handleManualConfirmJjuma = async () => {
    if (!manualRefInput.trim()) {
      addToast('Please enter your Jjuma reference or transaction ID', 'error');
      return;
    }
    setIsVerifyingJjuma(true);
    try {
      const checkId = jjumaSession?.transactionId || jjumaSession?.reference || manualRefInput.trim();
      const res = await api.confirmJjumaManual({
        listingId: checkId,
        reference: manualRefInput.trim(),
        type: 'posting'
      }, currentUser || undefined);

      if (res.success && res.listing) {
        const liveAd = res.listing;
        setCreatedListing(liveAd);
          try {
            const stored = localStorage.getItem('findit_cached_listings');
            const existing = stored ? JSON.parse(stored) : [];
            const idx = existing.findIndex((l: Advertisement) => l.id === liveAd!.id);
            if (idx !== -1) existing[idx] = liveAd;
            else existing.unshift(liveAd);
            localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
          } catch {}
          triggerDataRefresh();
          setIsPostingAd(false);
          setCurrentView('my_dashboard');
          addToast('Jjuma Pay confirmed! Redirected to My Dashboard.', 'success');
          return;
      } else {
        addToast(res.message || 'Payment reference could not be confirmed.', 'error');
      }
    } catch (err: any) {
      addToast(err.message || 'Manual confirmation failed.', 'error');
    } finally {
      setIsVerifyingJjuma(false);
    }
  };

  const totalPages = isFreePosting || isTotalZeroCost ? 4 : 5;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
      className="fixed inset-0 z-[80] overflow-y-auto bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative bg-white w-full ${
          step === 'jjuma_checkout' ? 'max-w-md' : 'max-w-lg'
        } rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88dvh] my-auto text-slate-800`}
      >
        {/* Compact Modal Header */}
        <div className="shrink-0 bg-slate-900 text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-black text-[10px] shrink-0">
              UGX
            </div>
            <h3 className="text-sm font-bold text-white truncate">
              {editingListing
                ? 'Edit Product'
                : replacingListing
                  ? 'Replace Product'
                  : 'Post an Ad'}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {(replacingListing || editingListing || isCoveredByActiveSubscription) && step === 'form' && (
          <div className="shrink-0 px-4 sm:px-5 py-1.5 bg-emerald-50 border-b border-emerald-200 text-emerald-950 text-[11px] font-bold flex items-center justify-between gap-2">
            <span className="truncate">
              {replacingListing
                ? `Replacing "${replacingListing.title}" — UGX 0 (${activeSub?.packageName || 'Subscription'})`
                : editingListing
                  ? `Editing "${editingListing.title}" — Free Update (UGX 0)`
                  : `${activeSub?.packageName} Active (${userSubscription?.availableSlots}/${userSubscription?.maxSlots} slots · UGX 0)`}
            </span>
          </div>
        )}

        {/* STEP: PAGE BY PAGE WIZARD FORM */}
        {step === 'form' && (
          <form onSubmit={handlePublishAd} noValidate className="flex flex-col flex-1 min-h-0 overflow-hidden text-xs">
            {/* Fixed Compact Step Indicator Header */}
            <div className="shrink-0 px-3 py-1.5 border-b border-slate-200 bg-slate-50/80 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-4 h-4 rounded-full bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                    {formPage}
                  </span>
                  <span className="font-extrabold text-slate-900 text-[11.5px] truncate">
                    {formPage === 1 && 'Select Category'}
                    {formPage === 2 && 'Product Details'}
                    {formPage === 3 && 'Item Photos'}
                    {formPage === 4 && 'Visibility Package'}
                    {formPage === 5 && 'Mobile Money Payment'}
                  </span>
                </div>
                <span className="text-[10.5px] font-semibold text-slate-500 shrink-0 tabular-nums">
                  {formPage} / {totalPages}
                </span>
              </div>

              <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${totalPages}, minmax(0, 1fr))` }}>
                {Array.from({ length: totalPages }, (_, idx) => {
                  const stepNum = idx + 1;
                  const isActive = stepNum === formPage;
                  const isDone = stepNum < formPage;
                  return (
                    <div
                      key={stepNum}
                      className={`h-1 rounded-full transition-colors ${
                        isActive ? 'bg-emerald-600' : isDone ? 'bg-emerald-300' : 'bg-slate-200'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Scrollable Compact Form Body */}
            <div ref={formScrollRef} className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 space-y-2">
              {/* Inline Missing-Field Warning Summary */}
              {validationBanner && (
                <div
                  role="alert"
                  className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-[11px] flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-rose-900">Missing or Incomplete Information</div>
                    <p className="text-rose-800 font-medium leading-snug mt-0.5">{validationBanner}</p>
                  </div>
                </div>
              )}

              {!currentUser?.id && (
                <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-[11px] flex items-center justify-between gap-2">
                  <span className="font-semibold leading-snug">
                    Sign in to publish your advertisement.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPostingAd(false);
                      openLoginModal();
                    }}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {/* PAGE 1: CATEGORY */}
              {formPage === 1 && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    Choose Ad Category <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => {
                      setSelectedCategoryId(e.target.value);
                      setSelectedSubcategory('');
                      setCategoryAttributes({});
                      clearFieldError('category');
                    }}
                    aria-invalid={Boolean(validationErrors.category)}
                    className={`w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all cursor-pointer font-medium ${
                      validationErrors.category ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                    }`}
                  >
                    <option value="">-- Select Category --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {validationErrors.category ? (
                    <p className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{validationErrors.category}</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Pick the category that best fits what you are selling.
                    </p>
                  )}
                </div>
              )}

              {/* PAGE 2: UPLOAD DESCRIPTION & DETAILS */}
              {formPage === 2 && (
                <div className="space-y-2.5">
                  {(selectedCategory?.subcategories?.length || 0) > 0 && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">Subcategory <span className="text-rose-600">*</span></label>
                      <select value={selectedSubcategory} onChange={(e) => { setSelectedSubcategory(e.target.value); clearFieldError('subcategory'); }} aria-invalid={Boolean(validationErrors.subcategory)} className={`w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 border rounded-xl ${validationErrors.subcategory ? 'border-rose-500' : 'border-slate-300'}`}>
                        <option value="">Choose a subcategory</option>
                        {selectedCategory?.subcategories.map((sub) => <option key={sub} value={sub}>{sub}</option>)}
                      </select>
                      {validationErrors.subcategory && <p className="mt-1 text-[10.5px] font-semibold text-rose-700">{validationErrors.subcategory}</p>}
                    </div>
                  )}
                  {(selectedCategory?.fields || []).filter((field) => !['employerName','responsibilities','applicationDeadline','applicationInstructions'].includes(field.name) || isJobVacancyPost).length > 0 && (
                    <section className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5 space-y-2">
                      <div>
                        <h4 className="text-[11px] font-extrabold text-emerald-950">Category-specific details</h4>
                        <p className="text-[10px] text-slate-600">These details help buyers understand this item.</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {selectedCategory?.fields.filter((field) => !['employerName','responsibilities','applicationDeadline','applicationInstructions'].includes(field.name) || isJobVacancyPost).map((field) => (
                          <div key={field.name} className="min-w-0">
                            <label className="block text-[10.5px] font-bold text-slate-800 mb-1">{field.label}{(field.required || (isJobVacancyPost && ['employmentType','experience','qualification','salary','schedule'].includes(field.name))) && <span className="text-rose-600"> *</span>}</label>
                            {field.type === 'select' ? (
                              <select value={String(categoryAttributes[field.name] ?? '')} onChange={(e) => { setCategoryAttributes((prev) => ({ ...prev, [field.name]: e.target.value })); clearFieldError(`attribute_${field.name}`); }} aria-invalid={Boolean(validationErrors[`attribute_${field.name}`])} className={`w-full min-h-[38px] px-2 py-1.5 text-[11px] bg-white border rounded-lg ${validationErrors[`attribute_${field.name}`] ? 'border-rose-500' : 'border-slate-300'}`}>
                                <option value="">Select {field.label}</option>
                                {(field.options || []).map((option) => <option key={option} value={option}>{option}</option>)}
                              </select>
                            ) : (
                              <input type={field.type === 'number' ? 'number' : 'text'} min={field.type === 'number' ? '0' : undefined} value={String(categoryAttributes[field.name] ?? '')} onChange={(e) => { setCategoryAttributes((prev) => ({ ...prev, [field.name]: e.target.value })); clearFieldError(`attribute_${field.name}`); }} aria-invalid={Boolean(validationErrors[`attribute_${field.name}`])} placeholder={field.unit ? `Enter ${field.label.toLowerCase()} (${field.unit})` : `Enter ${field.label.toLowerCase()}`} className={`w-full min-h-[38px] px-2 py-1.5 text-[11px] bg-white border rounded-lg ${validationErrors[`attribute_${field.name}`] ? 'border-rose-500' : 'border-slate-300'}`} />
                            )}
                            {validationErrors[`attribute_${field.name}`] && <p className="mt-1 text-[10px] text-rose-700">{validationErrors[`attribute_${field.name}`]}</p>}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-1">
                      {isJobVacancyPost ? "Job Title" : "Ad Title"} <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        clearFieldError('title');
                      }}
                      aria-invalid={Boolean(validationErrors.title)}
                      placeholder={isJobVacancyPost ? "e.g. Accountant, Sales Executive, Driver" : "e.g. Toyota Fielder 2015 or iPhone 13 Pro"}
                      className={`w-full min-h-[40px] px-3 py-1.5 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white ${
                        validationErrors.title ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                      }`}
                    />
                    {validationErrors.title && (
                      <p className="mt-1 text-[10.5px] font-semibold text-rose-700 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{validationErrors.title}</span>
                      </p>
                    )}
                  </div>

                  {!isJobVacancyPost && (<> 
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        {isJobVacancyPost ? 'Salary details are entered above' : <>Price (UGX) <span className="text-rose-600">*</span></>}
                      </label>
                      <input
                        type="number"
                        value={price}
                        onChange={(e) => {
                          setPrice(e.target.value);
                          clearFieldError('price');
                        }}
                        aria-invalid={Boolean(validationErrors.price)}
                        placeholder="e.g. 850000"
                        min="1"
                        className={`w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 border rounded-xl font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                          validationErrors.price ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                        }`}
                      />
                      {validationErrors.price && (
                        <p className="mt-1 text-[10.5px] font-semibold text-rose-700 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{validationErrors.price}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        Quantity <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        value={quantityAvailable}
                        onChange={(e) => {
                          setQuantityAvailable(e.target.value);
                          clearFieldError('quantityAvailable');
                        }}
                        aria-invalid={Boolean(validationErrors.quantityAvailable)}
                        placeholder="e.g. 1"
                        min="1"
                        className={`w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 border rounded-xl font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                          validationErrors.quantityAvailable ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                        }`}
                      />
                      {validationErrors.quantityAvailable && (
                        <p className="mt-1 text-[10.5px] font-semibold text-rose-700 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{validationErrors.quantityAvailable}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-1">Pricing Type</label>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPriceType('negotiable')}
                        className={`min-h-[34px] rounded-lg font-bold cursor-pointer ${priceType === 'negotiable' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600'}`}
                      >
                        Negotiable
                      </button>
                      <button
                        type="button"
                        onClick={() => setPriceType('fixed')}
                        className={`min-h-[34px] rounded-lg font-bold cursor-pointer ${priceType === 'fixed' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600'}`}
                      >
                        Fixed Price
                      </button>
                    </div>
                  </div>


                  </>)}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        District <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={district}
                        onChange={(e) => {
                          setDistrict(e.target.value);
                          clearFieldError('district');
                        }}
                        aria-invalid={Boolean(validationErrors.district)}
                        className={`w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 border rounded-xl font-medium ${
                          validationErrors.district ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                        }`}
                      >
                        {ALL_DISTRICTS.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                      {validationErrors.district && (
                        <p className="mt-1 text-[10.5px] font-semibold text-rose-700 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{validationErrors.district}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">Area / Town</label>
                      <input
                        type="text"
                        value={town}
                        onChange={(e) => setTown(e.target.value)}
                        placeholder="e.g. Ntinda"
                        className={`w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 border rounded-xl ${validationErrors.sellerWhatsapp ? "border-rose-500" : "border-slate-300"}`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        Phone <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="tel"
                        value={sellerPhone}
                        onChange={(e) => {
                          setSellerPhone(e.target.value);
                          clearFieldError('sellerPhone');
                          if (!paymentPhone) setPaymentPhone(e.target.value);
                        }}
                        aria-invalid={Boolean(validationErrors.sellerPhone)}
                        placeholder="0772 123 456"
                        className={`w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 border rounded-xl ${
                          validationErrors.sellerPhone ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                        }`}
                      />
                      {validationErrors.sellerPhone && (
                        <p className="mt-1 text-[10.5px] font-semibold text-rose-700 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{validationErrors.sellerPhone}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">WhatsApp {isJobVacancyPost ? <span className="text-rose-600">*</span> : '(Opt.)'}</label>
                      <input
                        type="tel"
                        value={sellerWhatsapp}
                        onChange={(e) => { setSellerWhatsapp(e.target.value); clearFieldError("sellerWhatsapp"); }}
                        aria-invalid={Boolean(validationErrors.sellerWhatsapp)}
                        placeholder="0772 123 456"
                        className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-xl"
                      />
                      {validationErrors.sellerWhatsapp && <p className="mt-1 text-[10px] text-rose-700">{validationErrors.sellerWhatsapp}</p>}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-1">
                      {isJobVacancyPost ? "Job Description" : "Description & Specs"} <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      value={description}
                      onChange={(e) => {
                        setDescription(e.target.value);
                        clearFieldError('description');
                      }}
                      aria-invalid={Boolean(validationErrors.description)}
                      rows={3}
                      placeholder={isJobVacancyPost ? 'Describe the role, duties, required skills, benefits and application process...' : 'Describe condition, features, warranty...'}
                      className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-xl resize-none ${
                        validationErrors.description ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                      }`}
                    />
                    {validationErrors.description && (
                      <p className="mt-1 text-[10.5px] font-semibold text-rose-700 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{validationErrors.description}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* PAGE 3: ITEM PHOTO */}
              {formPage === 3 && (
                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-slate-800">
                    {isJobVacancyPost ? 'Company / Job Image (Optional)' : <>Item Photos <span className="text-rose-600">*</span></>}{' '}
                    <span className="text-slate-500 font-normal">({uploadedImages.length}/4 attached)</span>
                  </label>
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`p-3 border-2 border-dashed rounded-xl text-center space-y-2 transition-colors ${
                      validationErrors.images
                        ? 'border-rose-500 bg-rose-50/50'
                        : isDraggingImage
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-slate-300 hover:border-emerald-400 bg-slate-50/70'
                    }`}
                  >
                    <label className="inline-flex items-center justify-center gap-2 min-h-[40px] py-2 px-4 border border-emerald-500 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isProcessingImage ? 'Processing Photo...' : (isJobVacancyPost ? 'Add Company / Job Image' : 'Select Photos from Device')}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        multiple
                        disabled={uploadedImages.length >= 4 || isProcessingImage}
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[10.5px] text-slate-500">
                      Auto-standardized to {STANDARD_IMAGE_WIDTH}×{STANDARD_IMAGE_HEIGHT} JPEG.
                    </p>
                  </div>

                  {validationErrors.images && (
                    <p className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{validationErrors.images}</span>
                    </p>
                  )}

                  {uploadedImages.length > 0 && (
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {uploadedImages.map((img, idx) => (
                        <div key={idx} className="relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-300 bg-slate-100">
                          <img src={img} alt={`Item preview ${idx + 1}`} className="w-full h-full object-contain" />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            className="absolute top-1 right-1 p-0.5 bg-rose-600 text-white rounded hover:bg-rose-700 cursor-pointer"
                            aria-label="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* PAGE 4: PACKAGE */}
              {formPage === 4 && (
                <div className="space-y-2.5">
                  {isCoveredByActiveSubscription && activeSub ? (
                    <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-center space-y-1.5">
                      <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center mx-auto shadow-xs">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <h4 className="text-xs sm:text-sm font-black text-emerald-950 uppercase tracking-wide">
                        Covered by {activeSub.packageName} (UGX 0)
                      </h4>
                      <p className="text-[11px] text-emerald-900 leading-snug">
                        {replacingListing
                          ? `Replacing "${replacingListing.title}" uses your existing slot at UGX 0.`
                          : editingListing
                            ? 'Saving updates to this listing is free while your package is active.'
                            : `${userSubscription?.availableSlots} of ${userSubscription?.maxSlots} slots available (${userSubscription?.remainingDays} days left).`}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {isFreePosting && (
                        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-center space-y-1">
                          <div className="flex items-center justify-center gap-2 text-emerald-800">
                            <Sparkles className="w-4 h-4" />
                            <h4 className="text-xs font-black uppercase tracking-wide">Free Posting Active</h4>
                          </div>
                          <p className="text-[11px] text-emerald-900 leading-snug">
                            Only the Standard package is available. Your ad will be published free for {VISIBILITY_DAYS} days.
                          </p>
                        </div>
                      )}
                      <span className="block text-[11px] font-extrabold text-slate-900">
                        {isFreePosting ? 'Select Free Posting Package' : 'Select Visibility Package'} <span className="text-rose-600">*</span>
                      </span>
                      <div className="space-y-2">
                        {publishablePackageList.map((pkg) => {
                          const isSelected = selectedPackageId === pkg.id;
                          const IconComp = pkg.icon;
                          return (
                            <button
                              key={pkg.id}
                              type="button"
                              onClick={() => {
                                setSelectedPackageId(pkg.id);
                                clearFieldError('packageId');
                              }}
                              className={`w-full p-2.5 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between gap-2.5 ${
                                isSelected
                                  ? 'border-emerald-700 bg-emerald-50/80 ring-2 ring-emerald-600'
                                  : 'border-slate-300 bg-white hover:border-slate-400'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <IconComp className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                  <span className="font-bold text-xs text-slate-900">{pkg.name}</span>
                                  <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-bold ${pkg.badgeColor}`}>
                                    {pkg.badge}
                                  </span>
                                </div>
                                <p className="text-[10.5px] text-slate-600 mt-0.5 line-clamp-1">{pkg.highlight}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-xs font-black text-emerald-800 tabular-nums">
                                  {isFreePosting ? 'FREE (UGX 0)' : `UGX ${pkg.feeUgx.toLocaleString()}`}
                                </div>
                                {isFreePosting && (
                                  <div className="text-[10px] text-slate-500 font-semibold line-through">
                                    UGX {Number(settings?.standardListingFeeUgx ?? 2000).toLocaleString()}
                                  </div>
                                )}
                                <div className="text-[10px] text-slate-500 font-semibold">{pkg.durationDays} days</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      {validationErrors.packageId && (
                        <p className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{validationErrors.packageId}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* PAGE 5: PAYMENT (MTN & AIRTEL NETWORK SELECTION) */}
              {formPage === 5 && !isFreePosting && !isTotalZeroCost && (
                <div className="space-y-2.5">
                  <div className="px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700">Total Publishing Fee</span>
                    <span className="text-sm font-black text-emerald-700 tabular-nums">
                      UGX {PUBLISHING_FEE_UGX.toLocaleString()}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-800">
                      Select Mobile Money Network <span className="text-rose-600">*</span>
                    </label>
                    <div
                      className={`grid grid-cols-2 gap-2.5 p-1 rounded-xl ${
                        validationErrors.paymentProvider ? 'ring-2 ring-rose-500 bg-rose-50/40' : ''
                      }`}
                    >
                      <button
                        type="button"
                        aria-label="MTN MoMo"
                        aria-pressed={paymentProvider === 'mtn_momo'}
                        onClick={() => {
                          setPaymentProvider('mtn_momo');
                          clearFieldError('paymentProvider');
                        }}
                        className={`relative min-h-[54px] py-1.5 px-2 rounded-xl bg-[#004f71] text-[#ffcb05] flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden ${
                          paymentProvider === 'mtn_momo'
                            ? 'ring-2 ring-yellow-400 ring-offset-1 shadow-md'
                            : 'opacity-85 hover:opacity-100 border border-[#003b55]'
                        }`}
                      >
                        {paymentProvider === 'mtn_momo' && (
                          <span className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-[#ffcb05] text-[#003852] flex items-center justify-center shadow-xs">
                            <Check className="w-2 h-2 stroke-[3]" />
                          </span>
                        )}
                        <span className="text-xs font-black leading-none tracking-tight text-[#ffcb05]">MoMo</span>
                        <span className="text-[9px] font-bold leading-tight mt-0.5 text-[#ffcb05]">from MTN</span>
                      </button>

                      <button
                        type="button"
                        aria-label="Airtel Money"
                        aria-pressed={paymentProvider === 'airtel_money'}
                        onClick={() => {
                          setPaymentProvider('airtel_money');
                          clearFieldError('paymentProvider');
                        }}
                        className={`relative min-h-[54px] py-1.5 px-2 rounded-xl bg-[#da1715] text-white flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden ${
                          paymentProvider === 'airtel_money'
                            ? 'ring-2 ring-red-500 ring-offset-1 shadow-md'
                            : 'opacity-85 hover:opacity-100 border border-[#b31210]'
                        }`}
                      >
                        {paymentProvider === 'airtel_money' && (
                          <span className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-white text-[#da1715] flex items-center justify-center shadow-xs">
                            <Check className="w-2 h-2 stroke-[3]" />
                          </span>
                        )}
                        <span className="text-xs font-bold leading-none tracking-tight text-white lowercase">airtel</span>
                        <span className="text-[9px] font-normal leading-tight mt-0.5 text-white/95 lowercase">money</span>
                      </button>
                    </div>
                    {validationErrors.paymentProvider && (
                      <p className="text-[10.5px] font-semibold text-rose-700 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{validationErrors.paymentProvider}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-800">
                      {paymentProvider === 'airtel_money' ? 'Airtel Money' : 'MTN Mobile Money'} Phone Number{' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="tel"
                      value={paymentPhone}
                      onChange={(e) => {
                        setPaymentPhone(e.target.value);
                        clearFieldError('paymentPhone');
                      }}
                      aria-invalid={Boolean(validationErrors.paymentPhone)}
                      placeholder={paymentProvider === 'airtel_money' ? 'e.g. 0701 234 567' : 'e.g. 0772 123 456'}
                      className={`w-full min-h-[40px] px-3 py-1.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-900 ${
                        validationErrors.paymentPhone ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                      }`}
                    />
                    {validationErrors.paymentPhone ? (
                      <p className="text-[10.5px] font-semibold text-rose-700 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{validationErrors.paymentPhone}</span>
                      </p>
                    ) : (
                      <p className="text-[10.5px] text-slate-500">
                        You will receive a PIN prompt on this phone to authorize payment.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {((formPage === 4 && (isFreePosting || isTotalZeroCost || isCoveredByActiveSubscription || Boolean(editingListing) || Boolean(replacingListing))) || formPage === 5 || (formPage === 4 && publishablePackageList.length === 0)) && (
              <div role="note" className="mx-3 mb-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed font-semibold text-amber-950">
                  Your ads may be removed if they violate our Community Guidelines.{' '}
                  <button type="button" onClick={() => setCurrentView('community_guidelines')} className="underline underline-offset-2 font-black">Read the guidelines</button>
                </p>
              </div>
            )}

            {/* Sticky Compact Navigation Buttons */}
            <div className="shrink-0 px-3 py-2 border-t border-slate-200 bg-white flex items-center justify-between gap-2">
              {formPage > 1 ? (
                <button
                  type="button"
                  onClick={handlePrevPage}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              )}

              {((formPage === 4 && (isFreePosting || isTotalZeroCost || isCoveredByActiveSubscription || Boolean(editingListing) || Boolean(replacingListing))) || (formPage === 5) || (formPage === 4 && publishablePackageList.length === 0)) ? (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[36px] px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {editingListing
                          ? 'Save Changes (UGX 0)'
                          : replacingListing
                            ? 'Replace Product (UGX 0)'
                            : isCoveredByActiveSubscription
                              ? `Publish Free (UGX 0)`
                              : isFreePosting || isTotalZeroCost
                                ? 'Publish Ad Free'
                                : `Pay UGX ${PUBLISHING_FEE_UGX.toLocaleString()} & Publish`}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNextPage}
                  className="min-h-[36px] px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>
        )}

        {step === 'jjuma_checkout' && hostedCheckoutOpen && jjumaSession?.paymentUrl && (
          <div className="fixed inset-x-0 bottom-0 top-[64px] z-[120] flex flex-col overflow-hidden bg-white">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2.5 shadow-sm">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-sm font-black text-white">K</div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-black text-slate-950">Kumpi Market Uganda</div>
                  <div className="text-[10px] font-semibold text-slate-500">Secure Jjuma payment</div>
                </div>
              </div>
              <button type="button" onClick={() => setHostedCheckoutOpen(false)} className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700">Back to Kumpi</button>
            </header>
            <iframe title="Jjuma secure hosted payment" src={jjumaSession.paymentUrl} className="min-h-0 flex-1 border-0 bg-white" allow="payment *; clipboard-read; clipboard-write" referrerPolicy="strict-origin-when-cross-origin" />
          </div>
        )}

        {/* STEP: JJUMA PAY SECURE IN-APP CHECKOUT */}
        {step === 'jjuma_checkout' && (createdListing || draftAd) && (
          <div className="flex flex-col flex-1 min-h-0 bg-white overflow-hidden">
            {/* Top Bar */}
            <div className="bg-slate-900 border-b border-slate-800 px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setValidationErrors({});
                  setValidationBanner('');
                  setStep('form');
                }}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleVerifyJjuma}
                disabled={isVerifyingJjuma}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-60"
              >
                {isVerifyingJjuma ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Checking...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verify Payment</span>
                  </>
                )}
              </button>
            </div>

            {/* Summary Banner */}
            <div className="bg-emerald-950 text-emerald-100 px-3.5 py-2 border-b border-emerald-900/60 flex items-center justify-between gap-2 text-xs shrink-0">
              <span className="font-semibold truncate">
                <strong className="text-white">{(createdListing || draftAd)?.title}</strong> · {currentPkg.name}
              </span>
              <span className="font-black text-emerald-300 tabular-nums shrink-0">
                UGX {(jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()}
              </span>
            </div>

            {/* Checkout Body */}
            <div ref={checkoutScrollRef} className="flex-1 min-h-0 p-3 space-y-2 overflow-y-auto text-xs text-slate-800">
              {validationBanner && (
                <div
                  role="alert"
                  className="p-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-[11px] flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-semibold">{validationBanner}</span>
                </div>
              )}

              {/* Fee Quote Breakdown */}
              <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">{currentPkg.name} ({VISIBILITY_DAYS}d)</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    UGX {(jjumaQuote?.amount || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()}
                  </span>
                </div>
                {jjumaQuote && jjumaQuote.processingFee > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Processing Fee</span>
                    <span className="font-semibold text-slate-700 tabular-nums">
                      UGX {jjumaQuote.processingFee.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                  <span className="font-bold text-slate-900">Total to Pay</span>
                  <span className="text-sm font-black text-emerald-700 tabular-nums">
                    UGX {(jjumaQuote?.totalToPay || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Autofilled Phone Number */}
              <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  <span>Mobile Money Number for Payment</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    MoMo / Airtel Phone Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="tel"
                    value={paymentPhone}
                    onChange={(e) => {
                      setPaymentPhone(e.target.value);
                      clearFieldError('checkoutPhone');
                    }}
                    placeholder="e.g. 0772 123 456"
                    className={`w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      validationErrors.checkoutPhone ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                    }`}
                  />
                </div>
              </div>

              {/* Active API Mobile Money PIN Prompt Status */}
              {payFlowInfo && (
                <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    <span className="text-[11px] font-bold text-amber-950">Waiting for PIN Confirmation</span>
                  </div>
                  <p className="text-[11px] text-amber-900 leading-snug">
                    {payFlowInfo.message || `Check ${paymentPhone} and enter your Mobile Money PIN.`}
                  </p>
                </div>
              )}
            </div>

            {/* Sticky Payment Footer: keep both gateway modes visible.
                Direct API remains safely unavailable until JJuma restores its documented flow. */}
            <div className="shrink-0 border-t border-slate-200 bg-white px-3 py-2 space-y-1.5">
              {settings?.intesaPayDirectEnabled !== false && (
                <button
                  type="button"
                  onClick={handleIntesaPayCollect}
                  disabled={isInitiatingPay || isIntesaPaying}
                  className="w-full min-h-[38px] py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>
                    {isIntesaPaying
                      ? 'Waiting for Mobile Money PIN...'
                      : `Pay UGX ${(jjumaQuote?.totalToPay || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()} via IntesaPay Direct (MTN/Airtel)`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenHostedCheckout}
                disabled={isInitiatingPay || isIntesaPaying}
                className="w-full min-h-[38px] py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                <ExternalLink className="w-4 h-4" />
                <span>
                  {`Pay UGX ${(jjumaQuote?.totalToPay || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()} via Jjuma Hosted Checkout`}
                </span>
              </button>

              <div className="flex items-center justify-center text-[11px]">
                <button
                  type="button"
                  onClick={handleVerifyJjuma}
                  disabled={isVerifyingJjuma}
                  className="text-slate-700 hover:text-emerald-700 font-bold cursor-pointer flex items-center gap-1.5 py-1"
                >
                  <RotateCw className={`w-3 h-3 ${isVerifyingJjuma ? 'animate-spin' : ''}`} />
                  <span>I Have Completed Payment — Verify Now</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PUBLISHED CONFIRMATION RECEIPT */}
        {step === 'success' && createdListing && (
          <div className="overflow-y-auto p-4 text-center space-y-3.5">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Your Ad is Published and Live!
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Your advertisement is now visible to buyers across Uganda.
              </p>
            </div>

            {/* Receipt Summary Card */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] space-y-1.5 text-left">
              <div className="flex justify-between items-start gap-2 pb-1.5 border-b border-slate-200">
                <span className="font-semibold text-slate-500 shrink-0">Ad Title:</span>
                <span className="font-bold text-slate-900 break-words text-right">{createdListing.title}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Amount Paid:</span>
                <span className="font-bold text-emerald-700">
                  {createdListing.isFreeListing || Number(createdListing.feePaidUgx || 0) === 0
                    ? 'FREE (UGX 0)'
                    : `UGX ${Number(createdListing.feePaidUgx || PUBLISHING_FEE_UGX).toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Active Duration:</span>
                <span className="font-bold text-slate-800">{VISIBILITY_DAYS} Days</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Visible Until:</span>
                <span className="font-bold text-slate-900">
                  {new Date(createdListing.expiresAt).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                </span>
              </div>
              <div className="flex justify-between items-center pt-1.5 border-t border-slate-200 text-[10.5px] text-slate-500">
                <span>Renewal after {VISIBILITY_DAYS}d:</span>
                <span className="font-semibold text-emerald-800">
                  {settings?.freeRenewalEnabled
                    ? `Free Promo (up to ${settings?.freeRenewalLimitPerUser ?? 1})`
                    : `UGX ${RENEWAL_FEE_UGX.toLocaleString()}`}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedListingId(createdListing.id);
                  handleClose();
                }}
                className="min-h-[40px] px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
              >
                View Live Ad
              </button>

              <button
                type="button"
                onClick={() => {
                  handleClose();
                  setCurrentView('my_dashboard');
                }}
                className="min-h-[40px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                My Dashboard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
