import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, PriceType, ItemCondition, User } from '../types';
import { api, setActiveCheckoutContext } from '../lib/api';
import {
  scanAndStandardizeImageFile,
  scanAndValidateImageUrl,
  STANDARD_IMAGE_WIDTH,
  STANDARD_IMAGE_HEIGHT,
} from '../lib/imageStandard';
import { ALL_DISTRICTS } from '../data/districts';
import { getPackagesForAccount, normalizePackagesMap } from '../lib/packages';
import {
  X,
  CheckCircle2,
  AlertCircle,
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
  RotateCw,
  Zap,
  Award,
  Briefcase,
  Layers,
  Clipboard,
  Gem,
  Sparkles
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
    setSelectedPackageForPost
  } = useApp();

  // Selected visibility & promotion package
  const [selectedPackageId, setSelectedPackageId] = useState<string>(selectedPackageForPost || 'standard');
  const [isAddOnBoost, setIsAddOnBoost] = useState<boolean>(false);
  const [isAddOnFeatured, setIsAddOnFeatured] = useState<boolean>(false);

  // Sync preselected package and account info when wizard modal opens or user updates
  useEffect(() => {
    if (isPostingAd) {
      setSelectedPackageId(selectedPackageForPost || 'standard');
      if (currentUser) {
        setSellerName(prev => prev || currentUser.name || '');
        setSellerPhone(prev => prev || currentUser.phone || '');
        setSellerWhatsapp(prev => prev || currentUser.whatsapp || currentUser.phone || '');
        setPaymentPhone(prev => prev || currentUser.phone || '');
        if (currentUser.district) {
          setDistrict(currentUser.district);
        }
      }
    }
  }, [isPostingAd, currentUser, selectedPackageForPost]);

  // State: 'form' | 'jjuma_checkout' | 'success'
  const [step, setStep] = useState<'form' | 'jjuma_checkout' | 'success'>('form');

  // Manual Form Fields (No pre-written information, short & easy)
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [price, setPrice] = useState<string>('');
  const [priceType, setPriceType] = useState<PriceType>('negotiable');
  const [condition, setCondition] = useState<ItemCondition>('used_good');
  const [district, setDistrict] = useState<string>(currentUser?.district || 'Kampala');
  const [town, setTown] = useState<string>('');
  const [sellerName, setSellerName] = useState<string>(currentUser?.name || '');
  const [sellerPhone, setSellerPhone] = useState<string>(currentUser?.phone || '');
  const [sellerWhatsapp, setSellerWhatsapp] = useState<string>(currentUser?.whatsapp || '');
  const [description, setDescription] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [imagePreview, setImagePreview] = useState<string>('');
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);
  const [isDraggingImage, setIsDraggingImage] = useState<boolean>(false);

  // Payment Details (Jjuma Pay / MTN MoMo / Airtel Money)
  const [paymentProvider, setPaymentProvider] = useState<'jjuma_pay' | 'mtn_momo' | 'airtel_money'>('jjuma_pay');
  const [paymentPhone, setPaymentPhone] = useState<string>(currentUser?.phone || '');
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
  }).map((pkg) => {
    const visual = packageVisualForId(pkg.id);
    const qty = Math.max(1, Number(pkg.listingQuantity || 1));
    return {
      id: pkg.id,
      name: pkg.name,
      feeUgx:
        pkg.id === 'standard' && settings?.standardListingFeeUgx !== undefined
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

  const isFreePosting = Boolean(settings?.freePostingEnabled);
  const currentPkg = publishablePackageList.find(p => p.id === selectedPackageId) || publishablePackageList[0];
  const normalizedPackages = normalizePackagesMap(settings?.packages, settings);
  const rawPkgObj = normalizedPackages[selectedPackageId];
  const boostPrice = rawPkgObj?.boostPriceUgx ?? 5000;
  const featuredPrice = rawPkgObj?.featuredPriceUgx ?? 10000;
  const isBusinessUser = currentUser?.accountType === 'business' || currentUser?.role === 'admin';

  const PUBLISHING_FEE_UGX = isFreePosting ? 0 : (
    (currentPkg?.feeUgx ?? 5000)
    + (isBusinessUser && isAddOnBoost ? boostPrice : 0)
    + (isBusinessUser && isAddOnFeatured ? featuredPrice : 0)
  );
  const VISIBILITY_DAYS = currentPkg?.durationDays || settings?.standardDurationDays || 30;
  const RENEWAL_FEE_UGX = settings?.renewalFeeUgx || settings?.packages?.renew?.feeUgx || 2000;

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

  // Global Clipboard Paste Listener: allows copying any screenshot/photo and pressing Ctrl+V anywhere
  useEffect(() => {
    if (!isPostingAd || step !== 'form') return;

    const handleWindowPaste = async (e: ClipboardEvent) => {
      const clipboardData = e.clipboardData;
      if (!clipboardData) return;

      // 1. Check for image files in clipboardData.items (e.g. copied screenshots, image data)
      const items = clipboardData.items;
      const imageFiles: File[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            imageFiles.push(file);
          }
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        await processImageFiles(imageFiles);
        return;
      }

      // 2. Check for image files directly in clipboardData.files
      if (clipboardData.files && clipboardData.files.length > 0) {
        const files = Array.from(clipboardData.files).filter(f => f.type && f.type.startsWith('image/'));
        if (files.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          await processImageFiles(files);
          return;
        }
      }

      // 3. Check for image URLs pasted
      const text = clipboardData.getData('text')?.trim();
      if (text && (text.startsWith('data:') || /^https?:\/\/.*\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(text))) {
        const activeElem = document.activeElement as HTMLElement | null;
        const isStandardText = activeElem && (activeElem.tagName === 'TEXTAREA' || (activeElem.tagName === 'INPUT' && (activeElem as HTMLInputElement).type !== 'file'));
        if (!isStandardText || activeElem?.getAttribute('placeholder')?.includes('image URL')) {
          e.preventDefault();
          if (uploadedImages.length >= 4) {
            addToast('Maximum 4 photos reached', 'info');
            return;
          }
          const check = scanAndValidateImageUrl(text);
          if (!check.ok) {
            addToast(check.error || 'Blocked unsafe image link', 'error');
            return;
          }
          setUploadedImages(prev => {
            if (prev.includes(check.url)) return prev;
            return [...prev, check.url].slice(0, 4);
          });
          setImageUrl('');
          addToast('Scanned & added image from clipboard URL!', 'success');
        }
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => {
      window.removeEventListener('paste', handleWindowPaste);
    };
  }, [isPostingAd, step, uploadedImages.length]);

  // All hooks must execute before any conditional early exit
  if (!isPostingAd) return null;
  // Handle computer / device photo upload with automatic compression and multi-file support
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await processImageFiles(files);
    e.target.value = '';
  };

  const handlePasteFromClipboard = async () => {
    if (uploadedImages.length >= 4) {
      addToast('Maximum 4 photos already attached', 'info');
      return;
    }
    setIsProcessingImage(true);
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const clipboardItems = await navigator.clipboard.read();
        let found = false;
        for (const item of clipboardItems) {
          const imgType = item.types.find(t => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const file = new File([blob], `pasted_image_${Date.now()}.png`, { type: imgType });
            await processImageFiles([file]);
            found = true;
            break;
          }
        }
        if (!found) {
          const text = (await navigator.clipboard.readText())?.trim();
          if (text && (text.startsWith('data:') || text.startsWith('http://') || text.startsWith('https://'))) {
            const check = scanAndValidateImageUrl(text);
            if (!check.ok) {
              addToast(check.error || 'Blocked unsafe image link', 'error');
              found = true;
            } else {
              setUploadedImages(prev => {
                if (prev.includes(check.url)) return prev;
                return [...prev, check.url].slice(0, 4);
              });
              addToast('Scanned & pasted image link from clipboard!', 'success');
              found = true;
            }
          }
        }
        if (!found) {
          addToast('No copied image found on clipboard. Copy an image (Right click -> Copy image or take screenshot) and press Paste.', 'info');
        }
      } else {
        addToast('Please press Ctrl+V (or Cmd+V) to paste your copied image', 'info');
      }
    } catch {
      addToast('Please press Ctrl+V (or Cmd+V) to paste your copied image directly', 'info');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleAddImageUrl = () => {
    const check = scanAndValidateImageUrl(imageUrl);
    if (!check.ok) {
      if (imageUrl.trim()) {
        addToast(check.error || 'Invalid or unsafe image URL', 'error');
      }
      return;
    }
    if (uploadedImages.length >= 4) {
      addToast('Maximum 4 photos allowed', 'info');
      return;
    }
    if (uploadedImages.includes(check.url)) {
      addToast('This photo is already attached', 'info');
      return;
    }
    setUploadedImages(prev => [...prev, check.url].slice(0, 4));
    setImageUrl('');
    addToast('Photo scanned & added!', 'success');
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

  const handleUrlChange = (val: string) => {
    setImageUrl(val);
  };

  const handlePublishAd = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedCategoryId) {
      addToast('Please select a category for your ad', 'error');
      return;
    }

    if (!title.trim() || title.trim().length < 3) {
      addToast('Please enter an ad title (at least 3 characters)', 'error');
      return;
    }

    if (!price || isNaN(Number(price)) || Number(price) <= 0) {
      addToast('Please enter a valid price in UGX', 'error');
      return;
    }

    if (!district) {
      addToast('Please choose a district in Uganda', 'error');
      return;
    }

    const contactPhone = sellerPhone.trim();
    if (!contactPhone || contactPhone.length < 8) {
      addToast('Please enter a valid phone number for buyers to reach you', 'error');
      return;
    }

    if (!description.trim() || description.trim().length < 6) {
      addToast('Please write a brief description of what you are selling', 'error');
      return;
    }

    const effectivePaymentPhone = paymentPhone.trim() || contactPhone;
    if (!isFreePosting && (!effectivePaymentPhone || effectivePaymentPhone.length < 8)) {
      addToast('Please enter a valid Mobile Money phone number', 'error');
      return;
    }

    if (isProcessingImage) {
      addToast('Please wait while your photo finishes scanning and standardizing.', 'info');
      return;
    }

    if (!currentUser?.id) {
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
    if (currentUser.accountStatus === 'suspended') {
      addToast(
        currentUser.suspensionReason
          ? `Your account is suspended: ${currentUser.suspensionReason}`
          : 'Your account is currently suspended. Contact support for assistance.',
        'error'
      );
      return;
    }
    if (currentUser.permissions?.canPostAds === false) {
      addToast('Posting advertisements has been restricted on your account.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const effectiveUser: User = currentUser;

      const selectedCat = categories.find(c => c.id === selectedCategoryId);
      const rawImages: string[] = [];
      if (uploadedImages.length > 0) {
        rawImages.push(...uploadedImages);
      }
      if (imageUrl && imageUrl.trim()) {
        const urlCheck = scanAndValidateImageUrl(imageUrl.trim());
        if (!urlCheck.ok) {
          throw new Error(urlCheck.error || 'Invalid image URL.');
        }
        if (!rawImages.includes(urlCheck.url)) {
          rawImages.push(urlCheck.url);
        }
      }
      if (rawImages.length === 0) {
        rawImages.push('/assets/images/hero_marketplace_uganda_1792597314940.jpg');
      }
      const finalImages = await api.uploadImagesToStorage(rawImages, 'ad');

      // If admin enabled Free Ad Posting, publish directly at UGX 0 without Mobile Money checkout
      if (isFreePosting) {
        const publishedFreeAd = await api.createListing(
          {
            categoryId: selectedCategoryId,
            categoryName: selectedCat ? selectedCat.name : 'General',
            subcategory: 'General',
            title: title.trim(),
            description: description.trim(),
            price: Number(price),
            priceType,
            condition,
            district,
            town: town.trim(),
            images: finalImages,
            attributes: {},
            sellerId: effectiveUser.id,
            sellerName: effectiveUser.name,
            sellerPhone: contactPhone,
            sellerWhatsapp: sellerWhatsapp.trim() || undefined,
            sellerVerified: effectiveUser.isVerified || false,
            packageId: selectedPackageId,
            status: settings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active',
            feePaidUgx: 0,
            isPromoted: true,
            isFeatured: selectedPackageId === 'featured' || (isBusinessUser && isAddOnFeatured),
            isFreeListing: true,
            paymentProvider: 'free_posting'
          },
          effectiveUser
        );
        setCreatedListing(publishedFreeAd);
        triggerDataRefresh();
        addToast(
          publishedFreeAd.status === 'pending_moderation'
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
        subcategory: 'General',
        title: title.trim(),
        description: description.trim(),
        price: Number(price),
        priceType,
        condition,
        district,
        town: town.trim(),
        images: finalImages,
        attributes: {},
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
      const resolvedCustomerName = (sellerName.trim() || effectiveUser.name || currentUser?.name || '').trim() || 'Kumpi Market Seller';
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

      try {
        const proxyCreated = await api.jjumaProxyCreate({
          packageId: selectedPackageId,
          type: 'posting',
          amountUgx: PUBLISHING_FEE_UGX,
          customerName: resolvedCustomerName,
          customerEmail: resolvedCustomerEmail,
          customerPhone: effectivePaymentPhone,
          description: `Kumpi Market ${currentPkg.name}: ${title.trim().slice(0, 45)}`
        });

        sessionRef = proxyCreated.transactionId;
        sessionRefCode = proxyCreated.reference;
        sessionAmount = proxyCreated.amountUgx || PUBLISHING_FEE_UGX;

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
            customerEmail: resolvedCustomerEmail,
            customerPhone: effectivePaymentPhone
          }, effectiveUser);

          sessionRef = jjumaRes.transactionId || jjumaRes.reference;
          sessionRefCode = jjumaRes.reference;
          sessionAmount = jjumaRes.amountUgx || PUBLISHING_FEE_UGX;
        } catch (createErr: any) {
          throw new Error(
            createErr?.message ||
              proxyErr?.message ||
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
      addToast(`Checkout ready for UGX ${sessionAmount.toLocaleString()}. Confirm payment to publish your ad.`, 'info');
      return;
    } catch (err: any) {
      addToast(err.message || 'Failed to prepare checkout. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTriggerJjumaPay = async () => {
    if (!jjumaSession?.transactionId) {
      addToast('Checkout session not ready yet. Please go back and try again.', 'error');
      return;
    }
    const cleanName = payerName.trim() || sellerName.trim() || 'Kumpi Market Seller';
    const cleanPhone = paymentPhone.trim() || sellerPhone.trim();
    if (!cleanPhone || cleanPhone.length < 8) {
      addToast('Please enter a valid Mobile Money phone number.', 'error');
      return;
    }

    setIsInitiatingPay(true);
    try {
      const amountToCharge = jjumaSession.amountUgx || PUBLISHING_FEE_UGX;
      const clientRequestId = `kmu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';
      const returnUrl = `${origin}/?kmu_pay_return=1&slug=${encodeURIComponent(jjumaSession.transactionId)}&ref=${encodeURIComponent(jjumaSession.reference)}`;

      const payRes = await api.jjumaProxyPay({
        slug: jjumaSession.transactionId,
        senderName: cleanName,
        senderEmail: payerEmail.trim() || undefined,
        senderPhone: cleanPhone,
        amount: amountToCharge,
        displayAmount: jjumaQuote?.totalToPay || amountToCharge,
        clientRequestId,
        redirectUrl: returnUrl
      });

      const draftWithPayInfo = {
        ...(draftAd || createdListing),
        jjumaTransactionId: jjumaSession.transactionId,
        jjumaReference: payRes.referenceCode || jjumaSession.reference,
        clientRequestId: payRes.clientRequestId || clientRequestId
      };
      setDraftAd(draftWithPayInfo);

      setActiveCheckoutContext({
        type: 'posting',
        slug: jjumaSession.transactionId,
        reference: jjumaSession.reference,
        referenceCode: payRes.referenceCode || jjumaSession.reference,
        clientRequestId: payRes.clientRequestId || clientRequestId,
        draftAd: draftWithPayInfo,
        feePaidUgx: amountToCharge,
        durationDays: VISIBILITY_DAYS
      });

      setPayFlowInfo({
        action: payRes.action,
        redirectRequired: payRes.redirectRequired,
        checkoutUrl: payRes.checkoutUrl,
        clientRequestId: payRes.clientRequestId || clientRequestId,
        referenceCode: payRes.referenceCode,
        message: payRes.message
      });

      if (payRes.verified) {
        const liveAd = await api.activateVerifiedDraftListing(
          draftWithPayInfo,
          amountToCharge,
          VISIBILITY_DAYS
        );
        setCreatedListing(liveAd);
        triggerDataRefresh();
        setStep('success');
        addToast(`Payment verified! Advertisement "${liveAd.title}" is now live.`, 'success');
        return;
      }

      addToast(
        payRes.message || `Payment prompt sent to ${cleanPhone}! Enter your Mobile Money PIN on your phone.`,
        'info'
      );
    } catch (err: any) {
      addToast(err?.message || 'Unable to start Jjuma Pay API checkout. Please verify your phone number and try again.', 'error');
    } finally {
      setIsInitiatingPay(false);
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

  const handleClose = () => {
    setIsPostingAd(false);
    setStep('form');
    setSelectedPackageId('standard');
    setSelectedPackageForPost('standard');
    setDraftAd(null);
    setCreatedListing(null);
    setJjumaSession(null);
    setManualRefInput('');
    setTitle('');
    setPrice('');
    setDescription('');
    setImageUrl('');
    setImagePreview('');
    setUploadedImages([]);
    setIsProcessingImage(false);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className={`relative bg-white w-full ${step === 'jjuma_checkout' ? 'max-w-xl' : 'max-w-lg'} rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-2 animate-fade-in text-slate-800 transition-all`}>
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-emerald-600 flex items-center justify-center text-white font-black text-[10px]">
              UGX
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">Post an Advertisement</h3>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: SHORT & EASY MANUAL AD FORM */}
        {step === 'form' && (
          <form onSubmit={handlePublishAd} className="p-4 sm:p-5 space-y-3.5 max-h-[84vh] overflow-y-auto text-xs sm:text-sm">
            {!currentUser?.id ? (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="font-semibold">
                  Sign in or register your permanent account to publish advertisements and track payments.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsPostingAd(false);
                    openLoginModal();
                  }}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                >
                  Sign In / Register
                </button>
              </div>
            ) : needsOnboarding || (!currentUser.onboardingCompleted && currentUser.role !== 'admin') ? (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="font-semibold">
                  Complete your required profile details (name, phone, region, district, and account type) before posting ads.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsPostingAd(false);
                    setAuthModalMode('complete_onboarding');
                    setIsAuthModalOpen(true);
                  }}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                >
                  Complete Profile
                </button>
              </div>
            ) : currentUser.accountStatus === 'suspended' ? (
              <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-xs font-semibold">
                Your account is currently suspended{currentUser.suspensionReason ? `: ${currentUser.suspensionReason}` : '.'}
              </div>
            ) : currentUser.permissions?.canPostAds === false ? (
              <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-xs font-semibold">
                Ad posting permission is currently disabled for your account.
              </div>
            ) : null}

            {isFreePosting && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-950 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Free Ad Posting is Active! Post your advertisement now for FREE (UGX 0).</span>
              </div>
            )}
            {/* 1. Category */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                required
                className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all cursor-pointer font-medium"
              >
                <option value="">
                  {isFreePosting
                    ? `-- Select Category (FREE for ${VISIBILITY_DAYS} days) --`
                    : `-- Select Category (UGX ${PUBLISHING_FEE_UGX.toLocaleString()} for ${VISIBILITY_DAYS} days) --`}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Ad Title */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Ad Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Toyota Fielder 2015 or iPhone 13 Pro 128GB"
                required
                className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
              />
            </div>

            {/* 3. Price & Price Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Price in UGX <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                    UGX
                  </span>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 850000"
                    min="1"
                    required
                    className="w-full min-h-[42px] pl-11 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Pricing Type
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl text-xs min-h-[42px]">
                  <button
                    type="button"
                    onClick={() => setPriceType('negotiable')}
                    className={`min-h-[34px] py-1.5 px-2.5 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                      priceType === 'negotiable' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Negotiable
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriceType('fixed')}
                    className={`min-h-[34px] py-1.5 px-2.5 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                      priceType === 'fixed' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Fixed Price
                  </button>
                </div>
              </div>
            </div>

            {/* 4. District & Town */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  District in Uganda <span className="text-rose-500">*</span>
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all cursor-pointer font-medium"
                >
                  {ALL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Area / Town / Landmark
                </label>
                <input
                  type="text"
                  value={town}
                  onChange={(e) => setTown(e.target.value)}
                  placeholder="e.g. Ntinda, Bugolobi, Kireka"
                  className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            {/* 5. Direct Contact Numbers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Phone Number for Calls <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={sellerPhone}
                    onChange={(e) => {
                      setSellerPhone(e.target.value);
                      if (!paymentPhone) setPaymentPhone(e.target.value);
                    }}
                    placeholder="e.g. 0772 123 456"
                    required
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  WhatsApp Number (Optional)
                </label>
                <div className="relative">
                  <MessageCircle className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={sellerWhatsapp}
                    onChange={(e) => setSellerWhatsapp(e.target.value)}
                    placeholder="e.g. 0772 123 456"
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
            </div>

            {/* 6. Description (Manual) */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Description &amp; Specifications <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Item condition, specs, warranty, included accessories..."
                required
                className="w-full px-3 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all resize-none"
              />
            </div>

            {/* 7. Item Photos with Copy & Paste Support */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                <label className="block text-xs font-bold text-slate-800">
                  Item Photos <span className="text-slate-500 font-normal">({uploadedImages.length}/4 attached)</span>
                </label>
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded-md flex items-center gap-1">
                  <Clipboard className="w-2.5 h-2.5" />
                  <span>Copy &amp; Paste (Ctrl+V) Supported</span>
                </span>
              </div>

              <div className="space-y-2">
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`p-3 border-2 border-dashed rounded-xl transition-all ${
                    isDraggingImage
                      ? 'border-emerald-600 bg-emerald-50 scale-[1.01]'
                      : 'border-slate-300 hover:border-emerald-400 bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Upload from Computer / Phone Button */}
                      <label className={`flex-1 sm:flex-none min-h-[40px] flex items-center justify-center gap-1.5 py-2.5 px-3.5 border border-emerald-500 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-2xs ${
                        uploadedImages.length >= 4 || isProcessingImage
                          ? 'opacity-50 cursor-not-allowed'
                          : 'cursor-pointer'
                      }`}>
                        {isProcessingImage ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span className="text-xs font-bold">Scanning &amp; Standardizing...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            <span className="text-xs font-bold">Upload File</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          multiple
                          disabled={uploadedImages.length >= 4 || isProcessingImage}
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>

                      {/* Paste Image from Clipboard Button */}
                      <button
                        type="button"
                        onClick={handlePasteFromClipboard}
                        disabled={uploadedImages.length >= 4 || isProcessingImage}
                        className="flex-1 sm:flex-none min-h-[40px] flex items-center justify-center gap-1.5 py-2.5 px-3.5 border border-slate-300 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                        title="Paste copied screenshot or image directly from clipboard (or press Ctrl+V anywhere)"
                      >
                        <Clipboard className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Paste Image (Ctrl+V)</span>
                      </button>
                    </div>

                    {/* Image URL input with direct Add button */}
                    <div className="flex items-center gap-2 sm:w-1/2">
                      <input
                        type="url"
                        value={imageUrl}
                        onChange={(e) => handleUrlChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddImageUrl();
                          }
                        }}
                        placeholder="Or paste image URL / link..."
                        className="w-full min-h-[40px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      {imageUrl.trim() && (
                        <button
                          type="button"
                          onClick={handleAddImageUrl}
                          className="min-h-[40px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shrink-0 cursor-pointer"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Security Scan & Standard Format helper */}
                  <div className="mt-2 text-center text-[10.5px] text-slate-600 flex items-center justify-center gap-1.5 flex-wrap">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      All files are scanned for safety and standardized to {STANDARD_IMAGE_WIDTH}×{STANDARD_IMAGE_HEIGHT} JPEG. Press
                    </span>
                    <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-white border border-slate-300 rounded text-slate-700 font-bold">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-white border border-slate-300 rounded text-slate-700 font-bold">V</kbd>
                    <span>to paste!</span>
                  </div>
                </div>

                {/* Uploaded Photos Grid Preview (4:3 Uncropped Standard) */}
                {uploadedImages.length > 0 && (
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="grid grid-cols-4 gap-1.5">
                      {uploadedImages.map((img, idx) => (
                        <div
                          key={idx}
                          className="relative aspect-[4/3] rounded-md overflow-hidden border border-slate-300 bg-slate-100 group shadow-2xs"
                        >
                          <img src={img} alt={`Uploaded ${idx + 1}`} className="w-full h-full object-contain" />
                          {idx === 0 && (
                            <span className="absolute top-1 left-1 bg-emerald-700 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">
                              Main
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            className="absolute top-1 right-1 p-0.5 bg-rose-600 text-white rounded hover:bg-rose-700 transition-colors cursor-pointer"
                            title="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 7.5 Choose Advertisement Visibility Package */}
            <div className="pt-2 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">
                  Select Visibility Package
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {publishablePackageList.length} tiers available
                </span>
              </div>

              <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Visibility packages">
                {publishablePackageList.map((pkg) => {
                  const isSelected = selectedPackageId === pkg.id;
                  const IconComp = pkg.icon;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedPackageId(pkg.id);
                      }}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between relative select-none ${
                        isSelected
                          ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                          : 'border-slate-300 bg-white hover:border-slate-400'
                      }`}
                    >
                      <div className="pointer-events-none w-full">
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-bold tracking-wide ${pkg.badgeColor}`}>
                            {pkg.badge}
                          </span>
                          <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-300 bg-white'
                          }`}>
                            {isSelected && (
                              <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                            )}
                          </span>
                        </div>
                        <div className="font-extrabold text-xs text-slate-900 flex items-center gap-1 break-words">
                          <IconComp className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-emerald-700' : 'text-slate-600'}`} />
                          <span className="break-words leading-tight">{pkg.name}</span>
                        </div>
                        <p className="text-[10.5px] text-slate-600 mt-1 leading-snug break-words">
                          {pkg.highlight}
                        </p>
                      </div>

                      <div className="mt-2 pt-1.5 border-t border-slate-200 flex items-baseline justify-between text-xs pointer-events-none w-full">
                        <span className={`font-extrabold text-xs tabular-nums ${isSelected ? 'text-emerald-800' : 'text-slate-900'}`}>
                          {isFreePosting ? (
                            <span className="flex items-center gap-1">
                              <span className="text-emerald-700">FREE</span>
                              <span className="text-[9.5px] font-medium text-slate-400 line-through">
                                UGX {pkg.feeUgx.toLocaleString()}
                              </span>
                            </span>
                          ) : (
                            <>UGX {pkg.feeUgx.toLocaleString()}</>
                          )}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-600 whitespace-nowrap">
                          {isFreePosting ? (settings?.standardDurationDays || 30) : pkg.durationDays}d
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Optional Business Add-ons (Boosting and Featured) - Applies strictly to Business Accounts / Business Packages */}
              {isBusinessUser && !isFreePosting && (
                <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/90 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      Business Promotion Add-ons
                    </span>
                    <span className="text-[10px] uppercase font-extrabold tracking-wider bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded">
                      Business Special
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      isAddOnBoost ? 'bg-white border-amber-500 ring-1 ring-amber-500 shadow-sm' : 'bg-white/70 border-slate-200 hover:border-slate-300'
                    }`}>
                      <input
                        type="checkbox"
                        checked={isAddOnBoost}
                        onChange={(e) => setIsAddOnBoost(e.target.checked)}
                        className="mt-0.5 w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-slate-900">Add Boosting</span>
                          <span className="text-xs font-black text-amber-700 tabular-nums">+UGX {boostPrice.toLocaleString()}</span>
                        </div>
                        <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                          Accelerated discovery in location and related search matching
                        </p>
                      </div>
                    </label>

                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      isAddOnFeatured ? 'bg-white border-amber-500 ring-1 ring-amber-500 shadow-sm' : 'bg-white/70 border-slate-200 hover:border-slate-300'
                    }`}>
                      <input
                        type="checkbox"
                        checked={isAddOnFeatured}
                        onChange={(e) => setIsAddOnFeatured(e.target.checked)}
                        className="mt-0.5 w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-slate-900">Add Featured</span>
                          <span className="text-xs font-black text-amber-700 tabular-nums">+UGX {featuredPrice.toLocaleString()}</span>
                        </div>
                        <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                          Homepage priority showcase and top of category search
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* Active Selection Summary */}
              <div className="px-3 py-2 bg-emerald-50 rounded-lg border border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <span className="text-xs text-emerald-950 font-semibold flex items-center gap-1.5 break-words">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Selected: <strong className="text-emerald-950">{currentPkg.name}</strong> ({VISIBILITY_DAYS} Days)</span>
                </span>
                <span className="font-extrabold text-emerald-900 text-xs sm:text-sm tabular-nums">
                  {isFreePosting ? 'FREE (UGX 0)' : `UGX ${PUBLISHING_FEE_UGX.toLocaleString()}`}
                </span>
              </div>
            </div>

            {/* 8. Payment Gateway Selection Section (or Free Posting Confirmation) */}
            {isFreePosting ? (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-300 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-extrabold text-emerald-950">
                      Free Ad Posting Enabled — No Payment Required
                    </span>
                  </div>
                  <span className="text-xs font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-300 tabular-nums">
                    FREE (UGX 0)
                  </span>
                </div>
                <p className="text-[11px] text-emerald-900">
                  Admin has enabled free posting across Uganda. Click below to publish your {currentPkg.name} immediately for {VISIBILITY_DAYS} days at zero cost.
                </p>
              </div>
            ) : (
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-[11px] font-bold text-slate-900">
                      {currentPkg.name} ({VISIBILITY_DAYS} Days)
                    </span>
                  </div>
                  <span className="text-xs font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 tabular-nums">
                    UGX {PUBLISHING_FEE_UGX.toLocaleString()}
                  </span>
                </div>

                {/* Dedicated Payment Phone Number Field */}
                <div className="p-2.5 bg-white rounded-lg border border-emerald-200 shadow-2xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-slate-900 flex items-center gap-1">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Payment Phone (Mobile Money)</span>
                      <span className="text-rose-500 font-bold">*</span>
                    </label>
                    {sellerPhone.trim() && paymentPhone !== sellerPhone.trim() && (
                      <button
                        type="button"
                        onClick={() => setPaymentPhone(sellerPhone.trim())}
                        className="text-[9.5px] font-bold text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                      >
                        Use {sellerPhone.trim()}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Smartphone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={paymentPhone}
                      onChange={(e) => setPaymentPhone(e.target.value)}
                      placeholder="e.g. 0772 123 456 or 0701 234 567"
                      required
                      className="w-full min-h-[42px] pl-9 pr-3 py-2 text-xs sm:text-sm font-medium bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    MTN MoMo or Airtel Money phone number used to pay the posting fee.
                  </p>
                </div>

                <div className="p-2.5 bg-emerald-50/70 rounded-xl border border-emerald-200/80 text-[11px] text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Supports MTN MoMo, Airtel Money, Visa &amp; Mastercard via Jjuma Pay.</span>
                </div>
              </div>
            )}

            {/* Action Buttons (Div 9) */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] flex items-center justify-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs hover:shadow transition-all cursor-pointer disabled:opacity-60 shrink-0 whitespace-nowrap"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                    <span>{isFreePosting ? 'Publishing Free Ad...' : 'Preparing...'}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {isFreePosting
                        ? 'Publish Ad for Free'
                        : `Pay UGX ${PUBLISHING_FEE_UGX.toLocaleString()} & Publish`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP: JJUMA PAY SECURE IN-APP CHECKOUT */}
        {step === 'jjuma_checkout' && (createdListing || draftAd) && (
          <div className="flex flex-col bg-white overflow-hidden max-h-[84vh]">
            {/* Top Bar */}
            <div className="bg-slate-900 border-b border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setStep('form')}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleVerifyJjuma}
                disabled={isVerifyingJjuma}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-60"
              >
                {isVerifyingJjuma ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Checking...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verify Payment Status</span>
                  </>
                )}
              </button>
            </div>

            {/* Summary Banner */}
            <div className="bg-emerald-950 text-emerald-100 px-4 py-2.5 border-b border-emerald-900/60 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <span className="font-semibold break-words">
                Ad: <strong className="text-white">{(createdListing || draftAd)?.title}</strong> • {currentPkg.name}
              </span>
              <span className="font-black text-emerald-300 tabular-nums">
                UGX {(jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()}
              </span>
            </div>

            {/* Checkout Body */}
            <div className="p-4 space-y-3.5 overflow-y-auto text-xs text-slate-800">
              {/* Fee Quote Breakdown */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">{currentPkg.name} ({VISIBILITY_DAYS} Days)</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    UGX {(jjumaQuote?.amount || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()}
                  </span>
                </div>
                {jjumaQuote && jjumaQuote.processingFee > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Gateway Processing Fee</span>
                    <span className="font-semibold text-slate-700 tabular-nums">
                      UGX {jjumaQuote.processingFee.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                  <span className="font-bold text-slate-900">Total to Pay</span>
                  <span className="text-sm font-black text-emerald-700 tabular-nums">
                    UGX {(jjumaQuote?.totalToPay || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Autofilled Payer Details */}
              <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2.5">
                <div className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Payer Checkout Details (Auto-filled)</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Money Phone</label>
                    <input
                      type="tel"
                      value={paymentPhone}
                      onChange={(e) => setPaymentPhone(e.target.value)}
                      placeholder="e.g. 0772 123 456"
                      className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Email (Receipt)</label>
                    <input
                      type="email"
                      value={payerEmail}
                      onChange={(e) => setPayerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Active API Mobile Money PIN Prompt Status */}
              {payFlowInfo ? (
                <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping shrink-0" />
                    <span className="text-xs font-bold text-amber-950">Waiting for Mobile Money PIN Confirmation</span>
                  </div>
                  <p className="text-[11px] text-amber-900 leading-relaxed">
                    {payFlowInfo.message || `Check ${paymentPhone} and enter your Mobile Money PIN. This screen auto-detects confirmation.`}
                  </p>
                </div>
              ) : null}

              {/* Primary Pay Button */}
              <button
                type="button"
                onClick={handleTriggerJjumaPay}
                disabled={isInitiatingPay}
                className="w-full min-h-[44px] py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                {isInitiatingPay ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Connecting to Jjuma Pay...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {payFlowInfo
                        ? `Resend Payment Prompt (UGX ${(jjumaQuote?.totalToPay || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()})`
                        : `Pay UGX ${(jjumaQuote?.totalToPay || jjumaSession?.amountUgx || PUBLISHING_FEE_UGX).toLocaleString()} Now`}
                    </span>
                  </>
                )}
              </button>

              {/* API Payment Status Verification Action */}
              <div className="flex items-center justify-center pt-2 border-t border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={handleVerifyJjuma}
                  disabled={isVerifyingJjuma}
                  className="text-slate-700 hover:text-emerald-700 font-bold cursor-pointer flex items-center gap-1.5 py-1.5"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${isVerifyingJjuma ? 'animate-spin' : ''}`} />
                  <span>I Have Completed Payment — Verify Now</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PUBLISHED CONFIRMATION RECEIPT */}
        {step === 'success' && createdListing && (
          <div className="p-6 text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <h3 className="text-xl font-extrabold text-slate-900">
                Your Ad is Published and Live!
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Your advertisement is now visible to buyers across Uganda.
              </p>
            </div>

            {/* Receipt Summary Card */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2 text-left max-w-md mx-auto">
              <div className="flex justify-between items-start gap-3 pb-2 border-b border-slate-200">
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
              <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-[11px] text-slate-500">
                <span>Re-subscription after {VISIBILITY_DAYS} days:</span>
                <span className="font-semibold text-emerald-800">
                  {settings?.freeRenewalEnabled
                    ? `Free Promo Active (up to ${settings?.freeRenewalLimitPerUser ?? 1} ad(s))`
                    : `UGX ${RENEWAL_FEE_UGX.toLocaleString()}`}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setSelectedListingId(createdListing.id);
                  handleClose();
                }}
                className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
              >
                View Live Ad
              </button>

              <button
                onClick={() => {
                  handleClose();
                  setCurrentView('my_dashboard');
                }}
                className="w-full sm:w-auto px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Go to My Dashboard</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
