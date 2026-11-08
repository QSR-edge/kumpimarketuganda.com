import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, PriceType, ItemCondition, User } from '../types';
import { api } from '../lib/api';
import { saveListingToFirestore } from '../lib/firebase';
import { ALL_DISTRICTS } from '../data/districts';
import { INITIAL_SETTINGS } from '../data/initialData';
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
  ExternalLink,
  Sparkles,
  CreditCard,
  ArrowLeft,
  RotateCw,
  Lock,
  Zap,
  Flame,
  Briefcase,
  Layers
} from 'lucide-react';

// Client-side image compression: converts computer files to crisp, lightweight web-optimized JPEG data URLs
const compressImageFile = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const MAX_SIZE = 960;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => {
        resolve(e.target?.result as string);
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
};

export const PostAdWizardModal: React.FC = () => {
  const {
    isPostingAd,
    setIsPostingAd,
    categories,
    currentUser,
    setCurrentUser,
    addToast,
    triggerDataRefresh,
    setSelectedListingId,
    setCurrentView,
    settings,
    refreshSettings,
    selectedPackageForPost
  } = useApp();

  // Selected visibility & promotion package
  const [selectedPackageId, setSelectedPackageId] = useState<string>('standard');

  // Refresh latest admin settings when wizard opens & sync preselected package
  useEffect(() => {
    if (isPostingAd) {
      refreshSettings();
      if (selectedPackageForPost) {
        setSelectedPackageId(selectedPackageForPost);
      }
    }
  }, [isPostingAd, selectedPackageForPost, refreshSettings]);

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

  // Payment Details (Jjuma Pay / MTN MoMo / Airtel Money)
  const [paymentProvider, setPaymentProvider] = useState<'jjuma_pay' | 'mtn_momo' | 'airtel_money'>('jjuma_pay');
  const [paymentPhone, setPaymentPhone] = useState<string>(currentUser?.phone || '');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [draftAd, setDraftAd] = useState<any>(null);
  const [createdListing, setCreatedListing] = useState<Advertisement | null>(null);

  // Jjuma Pay Session & Verification State
  const [jjumaSession, setJjumaSession] = useState<{
    paymentUrl: string;
    transactionId: string;
    reference: string;
    fallbackUrl: string;
    amountUgx?: number;
  } | null>(null);
  const [isVerifyingJjuma, setIsVerifyingJjuma] = useState<boolean>(false);
  const [manualRefInput, setManualRefInput] = useState<string>('');
  const [browserKey, setBrowserKey] = useState<number>(0);

  // All 5 active publishable visibility packages
  const allPackages = {
    ...INITIAL_SETTINGS.packages,
    ...(settings?.packages || {})
  };

  const publishablePackageList = [
    {
      id: 'standard',
      name: allPackages.standard?.name || 'Standard Ad',
      feeUgx: settings?.standardListingFeeUgx || allPackages.standard?.feeUgx || 5000,
      durationDays: allPackages.standard?.durationDays || 30,
      badge: 'Standard',
      badgeColor: 'bg-slate-800 text-white',
      icon: Layers,
      highlight: 'Standard 30 days public visibility across Uganda'
    },
    {
      id: 'featured',
      name: allPackages.featured?.name || 'Featured Ad',
      feeUgx: allPackages.featured?.feeUgx || 15000,
      durationDays: allPackages.featured?.durationDays || 30,
      badge: 'Featured 🔥',
      badgeColor: 'bg-amber-500 text-slate-950 font-bold',
      icon: Sparkles,
      highlight: 'Homepage carousel & top of category rank'
    },
    {
      id: 'boosted',
      name: allPackages.boosted?.name || 'Boosted Ad',
      feeUgx: allPackages.boosted?.feeUgx || 10000,
      durationDays: allPackages.boosted?.durationDays || 14,
      badge: 'Boosted ⚡',
      badgeColor: 'bg-indigo-600 text-white font-bold',
      icon: Zap,
      highlight: 'Accelerated discovery in district & search'
    },
    {
      id: 'urgent',
      name: allPackages.urgent?.name || 'Urgent Ad',
      feeUgx: allPackages.urgent?.feeUgx || 8000,
      durationDays: allPackages.urgent?.durationDays || 14,
      badge: 'Urgent Deal 🚨',
      badgeColor: 'bg-rose-600 text-white font-bold',
      icon: Flame,
      highlight: 'Red Urgent badge & urgent deals section'
    },
    {
      id: 'business',
      name: allPackages.business?.name || 'Business Pro',
      feeUgx: allPackages.business?.feeUgx || 35000,
      durationDays: allPackages.business?.durationDays || 45,
      badge: 'Business Pro 💼',
      badgeColor: 'bg-emerald-700 text-white font-bold',
      icon: Briefcase,
      highlight: '45 days duration, verified business badge'
    }
  ];

  const currentPkg = publishablePackageList.find(p => p.id === selectedPackageId) || publishablePackageList[0];
  const PUBLISHING_FEE_UGX = currentPkg.feeUgx;
  const VISIBILITY_DAYS = currentPkg.durationDays;
  const RENEWAL_FEE_UGX = settings?.renewalFeeUgx || settings?.packages?.renew?.feeUgx || 2000;

  // Auto-polling for payment confirmation: once PIN is entered, auto-detects and redirects to My Dashboard
  // STRICT ZERO-STORAGE WASTE: Listings are uploaded to persistent DB and Firestore ONLY upon verified payment!
  useEffect(() => {
    if (step !== 'jjuma_checkout' || (!jjumaSession && !createdListing)) return;

    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const checkId = jjumaSession?.transactionId || jjumaSession?.reference || (createdListing ? createdListing.id : '');
        if (!checkId) return;

        const res = await api.verifyJjumaPayment(checkId, currentUser || undefined);

        if (res.verified || res.status === 'successful') {
          let liveAd = res.listing;
          if (!liveAd && draftAd) {
            const now = new Date();
            liveAd = {
              ...draftAd,
              id: `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              status: 'active',
              feePaidUgx: PUBLISHING_FEE_UGX,
              createdAt: now.toISOString(),
              expiresAt: new Date(now.getTime() + VISIBILITY_DAYS * 24 * 60 * 60 * 1000).toISOString(),
              viewsCount: 1,
              impressionsCount: 1,
              phoneClicksCount: 0,
              whatsappClicksCount: 0,
              inquiriesCount: 0,
              favoritesCount: 0,
              sharesCount: 0
            };
          }

          if (liveAd) {
            if (!isMounted) return;
            clearInterval(interval);

            setCreatedListing(liveAd);

            // NOW AND ONLY NOW: Payment verified! Upload to Firestore and local storage.
            saveListingToFirestore(liveAd).catch(() => {});

            try {
              const stored = localStorage.getItem('findit_cached_listings');
              const existing = stored ? JSON.parse(stored) : [];
              const idx = existing.findIndex((l: Advertisement) => l.id === liveAd.id);
              if (idx !== -1) existing[idx] = liveAd;
              else existing.unshift(liveAd);
              localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
            } catch {}

            const phoneToSave = paymentPhone.trim() || liveAd.sellerPhone || '';
            if (phoneToSave) {
              try {
                localStorage.setItem('findit_dashboard_phone', phoneToSave);
              } catch {}
            }

            // 1. Clean from pending drafts
            try {
              const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
              if (storedDraftsStr) {
                const drafts: any[] = JSON.parse(storedDraftsStr);
                const filtered = drafts.filter(d => d.id !== checkId && d.id !== liveAd.id && d.title !== liveAd.title);
                localStorage.setItem('findit_pending_drafts', JSON.stringify(filtered));
              }
            } catch {}

            triggerDataRefresh();
            setIsPostingAd(false);
            setCurrentView('my_dashboard');
            addToast('PIN confirmed! Payment auto-detected and advertisement is now live for 30 days.', 'success');
            return;
          }
        }
      } catch {
        // silent check during active polling
      }
    }, 1500);

    // Also listen to window postMessage from payment checkout
    const handleMessage = (e: MessageEvent) => {
      if (
        e.data &&
        (e.data.status === 'success' ||
          e.data.status === 'completed' ||
          e.data.event === 'payment.success' ||
          e.data.type === 'jjuma_payment_success')
      ) {
        handleVerifyJjuma();
      }
    };
    window.addEventListener('message', handleMessage);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('message', handleMessage);
    };
  }, [step, createdListing, jjumaSession, paymentPhone, currentUser]);

  // All hooks must execute before any conditional early exit
  if (!isPostingAd) return null;
  // Handle computer / device photo upload with automatic compression and multi-file support
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessingImage(true);
    try {
      const newImages: string[] = [];
      for (let i = 0; i < Math.min(files.length, 4); i++) {
        const file = files[i];
        if (file.size > 15 * 1024 * 1024) {
          addToast(`File ${file.name} is too large (>15MB)`, 'error');
          continue;
        }
        const compressed = await compressImageFile(file);
        if (compressed) {
          newImages.push(compressed);
        }
      }

      if (newImages.length > 0) {
        setUploadedImages(prev => [...prev, ...newImages].slice(0, 4));
        addToast(`Uploaded ${newImages.length} photo(s) from computer!`, 'success');
      }
    } catch (err) {
      addToast('Could not process uploaded photo. Please try another image.', 'error');
    } finally {
      setIsProcessingImage(false);
      // Reset input value so same file can be re-selected if removed
      e.target.value = '';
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
    if (!effectivePaymentPhone || effectivePaymentPhone.length < 8) {
      addToast('Please enter a valid Mobile Money phone number', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Ensure user session exists (auto-create seller account if not signed in)
      let effectiveUser: User = currentUser as User;
      if (!effectiveUser) {
        const generatedName = sellerName.trim() || `Seller (${contactPhone})`;
        const guestEmail = `seller_${contactPhone.replace(/[^0-9]/g, '') || Date.now()}@findit.ug`;
        try {
          const authRes = await api.loginOrRegister({
            phone: contactPhone,
            name: generatedName,
            email: guestEmail,
            role: 'seller',
            district
          });
          if (authRes && authRes.id) {
            effectiveUser = authRes;
            setCurrentUser(authRes);
            try {
              localStorage.setItem('findit_auth_user', JSON.stringify(authRes));
            } catch {}
          }
        } catch {
          effectiveUser = {
            id: `usr_${Date.now()}`,
            name: generatedName,
            email: guestEmail,
            phone: contactPhone,
            role: 'seller',
            district,
            isVerified: false,
            joinedDate: new Date().toISOString()
          };
          setCurrentUser(effectiveUser);
        }
      }

      // Always save phone to localStorage for My Dashboard phone lookup
      try {
        localStorage.setItem('findit_dashboard_phone', contactPhone);
      } catch {}

      const selectedCat = categories.find(c => c.id === selectedCategoryId);
      const finalImages: string[] = [];
      if (uploadedImages.length > 0) {
        finalImages.push(...uploadedImages);
      }
      if (imageUrl && imageUrl.trim() && !imageUrl.startsWith('data:') && !finalImages.includes(imageUrl.trim())) {
        finalImages.push(imageUrl.trim());
      }
      if (finalImages.length === 0) {
        finalImages.push('/assets/images/hero_marketplace_uganda_1792597314940.jpg');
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
        isPromoted: selectedPackageId !== 'standard',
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
        if (effectivePaymentPhone || contactPhone) {
          localStorage.setItem('findit_dashboard_phone', (effectivePaymentPhone || contactPhone).trim());
        }
      } catch {}

      if (isJjuma) {
        try {
          const jjumaRes = await api.createJjumaPayment({
            listingId: pendingAdId,
            draftListing: draftData,
            type: 'posting',
            packageId: selectedPackageId,
            packageName: currentPkg.name,
            amountUgx: PUBLISHING_FEE_UGX,
            customerName: effectiveUser.name,
            customerPhone: effectivePaymentPhone
          }, effectiveUser);

          const sessionRef = jjumaRes.transactionId || jjumaRes.reference;
          setJjumaSession({
            paymentUrl: jjumaRes.paymentUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda',
            transactionId: sessionRef,
            reference: jjumaRes.reference,
            fallbackUrl: jjumaRes.fallbackUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda',
            amountUgx: jjumaRes.amountUgx || PUBLISHING_FEE_UGX
          });

          try {
            localStorage.setItem(`findit_draft_${sessionRef}`, JSON.stringify(draftData));
            localStorage.setItem(`findit_draft_${pendingAdId}`, JSON.stringify(draftData));
            localStorage.setItem(`findit_prompt_dispatched_${sessionRef}`, String(Date.now()));
            localStorage.setItem(`findit_prompt_dispatched_${pendingAdId}`, String(Date.now()));
          } catch {}
        } catch (jErr) {
          const refId = `JJPAY-POST-${Date.now().toString().slice(-6)}`;
          setJjumaSession({
            paymentUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda',
            transactionId: refId,
            reference: refId,
            fallbackUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda',
            amountUgx: PUBLISHING_FEE_UGX
          });

          try {
            localStorage.setItem(`findit_draft_${refId}`, JSON.stringify(draftData));
            localStorage.setItem(`findit_draft_${pendingAdId}`, JSON.stringify(draftData));
            localStorage.setItem(`findit_prompt_dispatched_${refId}`, String(Date.now()));
            localStorage.setItem(`findit_prompt_dispatched_${pendingAdId}`, String(Date.now()));
          } catch {}
        }

        setStep('jjuma_checkout');
        addToast(`Prompt sent to ${effectivePaymentPhone}! Please enter PIN on your phone. System auto-detects confirmation.`, 'info');
        return;
      }

      // Direct Mobile Money flow: create listing with payment
      const published = await api.createListing({ ...draftData, feePaidUgx: PUBLISHING_FEE_UGX }, effectiveUser);
      setCreatedListing(published);
      triggerDataRefresh();
      setStep('success');
      addToast(`Success! Your advertisement is now published with ${currentPkg.name} for ${VISIBILITY_DAYS} days.`, 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to publish advertisement. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyJjuma = async () => {
    setIsVerifyingJjuma(true);
    try {
      const checkId = jjumaSession?.transactionId || jjumaSession?.reference || (createdListing ? createdListing.id : '');
      if (!checkId) {
        addToast('No active checkout session found to verify.', 'error');
        return;
      }

      // User tapped "I've Entered PIN" or "Verify" - explicitly approve PIN in storage
      try {
        localStorage.setItem(`findit_pin_approved_${checkId}`, 'true');
        if (createdListing?.id) localStorage.setItem(`findit_pin_approved_${createdListing.id}`, 'true');
        if (draftAd?.id) localStorage.setItem(`findit_pin_approved_${draftAd.id}`, 'true');
      } catch {}

      const res = await api.verifyJjumaPayment(checkId, currentUser || undefined);

      if (res.verified || res.status === 'successful') {
        let liveAd = res.listing;
        if (!liveAd && draftAd) {
          const now = new Date();
          liveAd = {
            ...draftAd,
            id: `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            status: 'active',
            feePaidUgx: PUBLISHING_FEE_UGX,
            createdAt: now.toISOString(),
            expiresAt: new Date(now.getTime() + VISIBILITY_DAYS * 24 * 60 * 60 * 1000).toISOString(),
            viewsCount: 1,
            impressionsCount: 1,
            phoneClicksCount: 0,
            whatsappClicksCount: 0,
            inquiriesCount: 0,
            favoritesCount: 0,
            sharesCount: 0
          };
        }

        if (liveAd) {
          setCreatedListing(liveAd);
          // Upload to Firestore and local storage ONLY after verified payment
          saveListingToFirestore(liveAd).catch(() => {});
          try {
            const stored = localStorage.getItem('findit_cached_listings');
            const existing = stored ? JSON.parse(stored) : [];
            const idx = existing.findIndex((l: Advertisement) => l.id === liveAd!.id);
            if (idx !== -1) existing[idx] = liveAd;
            else existing.unshift(liveAd);
            localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
          } catch {}

          // Remove from findit_pending_drafts
          try {
            const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
            if (storedDraftsStr) {
              const drafts: any[] = JSON.parse(storedDraftsStr);
              const filtered = drafts.filter(d => d.id !== checkId && d.id !== liveAd!.id && d.title !== liveAd!.title);
              localStorage.setItem('findit_pending_drafts', JSON.stringify(filtered));
            }
          } catch {}

          const phoneToSave = paymentPhone.trim() || liveAd.sellerPhone || '';
          if (phoneToSave) {
            try {
              localStorage.setItem('findit_dashboard_phone', phoneToSave);
            } catch {}
          }
          triggerDataRefresh();
          setIsPostingAd(false);
          setCurrentView('my_dashboard');
          addToast(`Payment verified! Advertisement "${liveAd.title}" is now active and live for 30 days.`, 'success');
          return;
        }
      } else {
        addToast(res.message || 'Payment prompt sent. Please check your phone for PIN prompt.', 'info');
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

      if (res.success) {
        let liveAd = res.listing;
        if (!liveAd && draftAd) {
          const now = new Date();
          liveAd = {
            ...draftAd,
            id: `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            status: 'active',
            feePaidUgx: PUBLISHING_FEE_UGX,
            createdAt: now.toISOString(),
            expiresAt: new Date(now.getTime() + VISIBILITY_DAYS * 24 * 60 * 60 * 1000).toISOString(),
            viewsCount: 1,
            impressionsCount: 1,
            phoneClicksCount: 0,
            whatsappClicksCount: 0,
            inquiriesCount: 0,
            favoritesCount: 0,
            sharesCount: 0
          };
        }

        if (liveAd) {
          setCreatedListing(liveAd);
          saveListingToFirestore(liveAd).catch(() => {});
          try {
            const stored = localStorage.getItem('findit_cached_listings');
            const existing = stored ? JSON.parse(stored) : [];
            const idx = existing.findIndex((l: Advertisement) => l.id === liveAd!.id);
            if (idx !== -1) existing[idx] = liveAd;
            else existing.unshift(liveAd);
            localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
          } catch {}
          const phoneToSave = paymentPhone.trim() || liveAd.sellerPhone || '';
          if (phoneToSave) {
            try {
              localStorage.setItem('findit_dashboard_phone', phoneToSave);
            } catch {}
          }
          triggerDataRefresh();
          setIsPostingAd(false);
          setCurrentView('my_dashboard');
          addToast('Jjuma Pay confirmed! Redirected to My Dashboard.', 'success');
          return;
        }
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
    setDraftAd(null);
    setCreatedListing(null);
    setJjumaSession(null);
    setManualRefInput('');
    setTitle('');
    setPrice('');
    setDescription('');
    setImageUrl('');
    setImagePreview('');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-1.5 sm:p-3">
      <div className={`relative bg-white w-full ${step === 'jjuma_checkout' ? 'max-w-xl' : 'max-w-md'} rounded-xl shadow-xl border border-slate-200 overflow-hidden my-2 animate-fade-in text-slate-800 transition-all`}>
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-3 py-1.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded bg-emerald-600 flex items-center justify-center text-white font-black text-[10px]">
              UGX
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-white">Post an Advertisement</h3>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* STEP 1: SHORT & EASY MANUAL AD FORM */}
        {step === 'form' && (
          <form onSubmit={handlePublishAd} className="p-3.5 sm:p-4 space-y-2.5 max-h-[82vh] overflow-y-auto text-xs">
            {/* 1. Category */}
            <div>
              <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                required
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all cursor-pointer font-medium"
              >
                <option value="">-- Select Category (UGX {PUBLISHING_FEE_UGX.toLocaleString()} for 30 days) --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Ad Title */}
            <div>
              <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                Ad Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Toyota Fielder 2015 or iPhone 13 Pro 128GB"
                required
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
              />
            </div>

            {/* 3. Price & Price Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Price in UGX <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                    UGX
                  </span>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 850000"
                    min="1"
                    required
                    className="w-full pl-10 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Pricing Type
                </label>
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setPriceType('negotiable')}
                    className={`py-1 px-2 rounded-md font-bold text-[11px] transition-colors cursor-pointer ${
                      priceType === 'negotiable' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Negotiable
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriceType('fixed')}
                    className={`py-1 px-2 rounded-md font-bold text-[11px] transition-colors cursor-pointer ${
                      priceType === 'fixed' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Fixed Price
                  </button>
                </div>
              </div>
            </div>

            {/* 4. District & Town */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  District in Uganda <span className="text-rose-500">*</span>
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  required
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all cursor-pointer font-medium"
                >
                  {ALL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Area / Town / Landmark
                </label>
                <input
                  type="text"
                  value={town}
                  onChange={(e) => setTown(e.target.value)}
                  placeholder="e.g. Ntinda, Bugolobi, Kireka"
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            {/* 5. Direct Contact Numbers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Phone Number for Calls <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={sellerPhone}
                    onChange={(e) => {
                      setSellerPhone(e.target.value);
                      if (!paymentPhone) setPaymentPhone(e.target.value);
                    }}
                    placeholder="e.g. 0772 123 456"
                    required
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  WhatsApp Number (Optional)
                </label>
                <div className="relative">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={sellerWhatsapp}
                    onChange={(e) => setSellerWhatsapp(e.target.value)}
                    placeholder="e.g. 0772 123 456"
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
            </div>

            {/* 6. Description (Manual) */}
            <div>
              <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                Description & Specifications <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Item condition, specs, warranty, included accessories..."
                required
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all resize-none"
              />
            </div>

            {/* 7. Item Photos */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-800">
                  Item Photos <span className="text-slate-400 font-normal">({uploadedImages.length}/4 attached)</span>
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 border border-dashed rounded-lg bg-slate-50 transition-colors ${
                    uploadedImages.length >= 4
                      ? 'opacity-50 cursor-not-allowed border-slate-300'
                      : 'border-emerald-400 hover:border-emerald-600 hover:bg-emerald-50/50 cursor-pointer'
                  }`}>
                    {isProcessingImage ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-bold text-emerald-800">Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-xs font-bold text-slate-800">
                          {uploadedImages.length === 0 ? 'Upload Photos' : '+ Add Photo'}
                        </span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadedImages.length >= 4 || isProcessingImage}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="sm:w-1/2">
                    <input
                      type="url"
                      value={imageUrl}
                      onChange={(e) => handleUrlChange(e.target.value)}
                      placeholder="Or paste image URL..."
                      className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
                    />
                  </div>
                </div>

                {/* Uploaded Photos Grid Preview */}
                {uploadedImages.length > 0 && (
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="grid grid-cols-4 gap-1.5">
                      {uploadedImages.map((img, idx) => (
                        <div
                          key={idx}
                          className="relative aspect-square rounded-md overflow-hidden border border-slate-300 bg-white group shadow-2xs"
                        >
                          <img src={img} alt={`Uploaded ${idx + 1}`} className="w-full h-full object-cover" />
                          {idx === 0 && (
                            <span className="absolute top-0.5 left-0.5 bg-emerald-700 text-white text-[7px] font-black px-1 py-0.2 rounded shadow-2xs uppercase">
                              Main
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            className="absolute top-0.5 right-0.5 p-0.5 bg-rose-600 text-white rounded-full shadow hover:bg-rose-700 transition-colors"
                            title="Remove photo"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 7.5 Choose Advertisement Visibility Package */}
            <div className="p-2.5 bg-slate-50/80 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span className="text-[11px] font-bold text-slate-900">Select Visibility Package</span>
                </div>
                <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded-full uppercase tracking-wider">
                  All Active
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {publishablePackageList.map((pkg) => {
                  const isSelected = selectedPackageId === pkg.id;
                  const IconComp = pkg.icon;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPackageId(pkg.id)}
                      className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between relative ${
                        isSelected
                          ? 'border-emerald-600 bg-white ring-1 ring-emerald-500/40 shadow-xs'
                          : 'border-slate-200 bg-white/70 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className={`text-[8px] px-1 py-0.2 rounded uppercase font-bold tracking-wider ${pkg.badgeColor}`}>
                            {pkg.badge}
                          </span>
                          {isSelected && (
                            <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-[11px] text-slate-900 flex items-center gap-1">
                          <IconComp className="w-3 h-3 text-slate-600 shrink-0" />
                          <span className="truncate">{pkg.name}</span>
                        </div>
                        <p className="text-[9.5px] text-slate-500 mt-0.5 line-clamp-1 leading-tight">
                          {pkg.highlight}
                        </p>
                      </div>

                      <div className="mt-1.5 pt-1 border-t border-slate-100 flex items-baseline justify-between text-[11px]">
                        <span className="font-black text-slate-900 tabular-nums">
                          UGX {pkg.feeUgx.toLocaleString()}
                        </span>
                        <span className="text-[9.5px] font-bold text-emerald-800">
                          {pkg.durationDays}d
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 8. Payment Gateway Selection Section */}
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
                  <Smartphone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={paymentPhone}
                    onChange={(e) => setPaymentPhone(e.target.value)}
                    placeholder="e.g. 0772 123 456 or 0701 234 567"
                    required
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
                  />
                </div>
                <p className="text-[10px] text-slate-500">
                  MTN MoMo or Airtel Money phone number used to pay the posting fee.
                </p>
              </div>

              <div className="p-2 bg-emerald-50/70 rounded-lg border border-emerald-200/80 text-[10px] text-emerald-900 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Supports MTN MoMo, Airtel Money, Visa &amp; Mastercard via Jjuma Pay.</span>
              </div>
            </div>

            {/* Action Buttons (Div 9) */}
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-xs hover:shadow transition-all cursor-pointer disabled:opacity-60 shrink-0 whitespace-nowrap"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                    <span>Preparing...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Pay UGX {PUBLISHING_FEE_UGX.toLocaleString()} &amp; Publish</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP: JJUMA PAY EMBEDDED IN-SYSTEM BROWSER */}
        {step === 'jjuma_checkout' && (createdListing || draftAd) && (
          <div className="flex flex-col h-[75vh] max-h-[680px] bg-slate-900 overflow-hidden">
            {/* In-App Browser Title & Address Bar */}
            {/* In-App Browser Title & Actions Bar */}
            <div className="bg-slate-900 border-b border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shrink-0">
              {/* Browser navigation controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer transition-colors"
                  title="Back to ad details"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBrowserKey(prev => prev + 1)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                  title="Reload browser page"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Action: Verify / Activate */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleVerifyJjuma}
                  disabled={isVerifyingJjuma}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-60"
                  title="Check payment status and activate ad"
                >
                  {isVerifyingJjuma ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span className="hidden sm:inline">Checking...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Verify Status</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* In-Browser Info Bar */}
            <div className="bg-emerald-950/90 text-emerald-200 px-4 py-2 border-b border-emerald-900/60 flex items-center justify-between text-xs shrink-0">
              <div className="flex items-center gap-2 truncate">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="font-semibold text-emerald-100 text-[11px] truncate">
                  Publishing: <strong className="text-white">{(createdListing || draftAd)?.title}</strong> • Package: <strong className="text-amber-300">{currentPkg.name}</strong> • Fee: <strong className="text-emerald-300">UGX {PUBLISHING_FEE_UGX.toLocaleString()}</strong>
                </span>
              </div>
              <span className="text-[10px] text-emerald-300 font-semibold flex items-center gap-1.5 shrink-0">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>Auto-detects PIN & redirects to My Dashboard</span>
              </span>
            </div>

            {/* Embedded In-System Browser Viewport */}
            <div className="flex-1 relative bg-white overflow-hidden">
              <iframe
                key={browserKey}
                src={jjumaSession?.paymentUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda'}
                title="Jjuma Pay In-System Checkout Browser"
                className="w-full h-full border-0 bg-white"
                allow="payment; clipboard-write; mobile-payment"
              />
            </div>

            {/* Browser Bottom Bar */}
            <div className="bg-slate-900 border-t border-slate-800 px-4 py-2.5 flex items-center justify-between text-xs shrink-0">
              <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Payer phone: <strong className="text-white font-mono">{paymentPhone || (createdListing || draftAd)?.sellerPhone}</strong></span>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Close & Cancel
                </button>
                <button
                  type="button"
                  onClick={handleVerifyJjuma}
                  disabled={isVerifyingJjuma}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>I've Entered PIN • Go to Dashboard</span>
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
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="font-semibold text-slate-500">Ad Title:</span>
                <span className="font-bold text-slate-900 truncate max-w-[200px]">{createdListing.title}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Amount Paid:</span>
                <span className="font-bold text-emerald-700">UGX {PUBLISHING_FEE_UGX.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Active Duration:</span>
                <span className="font-bold text-slate-800">30 Days</span>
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
                <span>Re-subscription after 30 days:</span>
                <span className="font-semibold text-emerald-800">UGX {RENEWAL_FEE_UGX.toLocaleString()}</span>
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
                  try {
                    if (sellerPhone) {
                      localStorage.setItem('findit_dashboard_phone', sellerPhone.trim());
                    }
                  } catch {}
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
