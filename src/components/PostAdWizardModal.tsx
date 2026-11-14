import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, PriceType, ItemCondition, User } from '../types';
import { api, buildJjumaCheckoutUrl } from '../lib/api';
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
  Zap,
  Flame,
  Briefcase,
  Layers,
  Clipboard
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
  const [selectedPackageId, setSelectedPackageId] = useState<string>(selectedPackageForPost || 'standard');

  // Sync preselected package and account info when wizard modal opens or user updates
  useEffect(() => {
    if (isPostingAd) {
      if (selectedPackageForPost) {
        setSelectedPackageId(selectedPackageForPost);
      }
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

        if (res.verified && res.listing) {
          const liveAd = res.listing;
          if (!isMounted) return;
          clearInterval(interval);

          setCreatedListing(liveAd);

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

  // Reusable image processing function (works for file upload, paste, and drag & drop)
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

      for (let i = 0; i < files.length && newImages.length < limit; i++) {
        const file = files[i];
        if (!file.type || !file.type.startsWith('image/')) continue;
        if (file.size > 15 * 1024 * 1024) {
          addToast(`File ${file.name || 'image'} is too large (>15MB)`, 'error');
          continue;
        }
        const compressed = await compressImageFile(file);
        if (compressed) {
          newImages.push(compressed);
        }
      }

      if (newImages.length > 0) {
        setUploadedImages(prev => [...prev, ...newImages].slice(0, 4));
        addToast(`Added ${newImages.length} photo(s) from clipboard/upload!`, 'success');
      } else {
        addToast('No valid image detected to paste', 'info');
      }
    } catch {
      addToast('Could not process image. Please try another image.', 'error');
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
      if (text && (text.startsWith('data:image/') || /^https?:\/\/.*\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(text))) {
        const activeElem = document.activeElement as HTMLElement | null;
        const isStandardText = activeElem && (activeElem.tagName === 'TEXTAREA' || (activeElem.tagName === 'INPUT' && (activeElem as HTMLInputElement).type !== 'file'));
        if (!isStandardText || activeElem?.getAttribute('placeholder')?.includes('image URL')) {
          e.preventDefault();
          if (uploadedImages.length >= 4) {
            addToast('Maximum 4 photos reached', 'info');
            return;
          }
          setUploadedImages(prev => {
            if (prev.includes(text)) return prev;
            return [...prev, text].slice(0, 4);
          });
          setImageUrl('');
          addToast('Image pasted from clipboard URL!', 'success');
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
          if (text && (text.startsWith('data:image/') || text.startsWith('http://') || text.startsWith('https://'))) {
            setUploadedImages(prev => {
              if (prev.includes(text)) return prev;
              return [...prev, text].slice(0, 4);
            });
            addToast('Image pasted from clipboard!', 'success');
            found = true;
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
    const trimmed = imageUrl.trim();
    if (!trimmed) return;
    if (uploadedImages.length >= 4) {
      addToast('Maximum 4 photos allowed', 'info');
      return;
    }
    if (uploadedImages.includes(trimmed)) {
      addToast('This photo is already attached', 'info');
      return;
    }
    setUploadedImages(prev => [...prev, trimmed].slice(0, 4));
    setImageUrl('');
    addToast('Photo added!', 'success');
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
        const guestEmail = `seller_${contactPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;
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

      // Mobile Money Checkout Dispatch (MTN MoMo, Airtel Money, Jjuma Pay)
      // STRICT REQUIREMENT: No advertisement is ever stored in Firestore or made active before PIN is confirmed!
      const resolvedCustomerName = (sellerName.trim() || effectiveUser.name || currentUser?.name || '').trim();
      const rawAcctEmail = (effectiveUser.email && !effectiveUser.email.includes('guest@')
        ? effectiveUser.email
        : currentUser?.email && !currentUser.email.includes('guest@')
          ? currentUser.email
          : ''
      ).trim();
      const resolvedCustomerEmail = rawAcctEmail || effectiveUser.email || '';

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

        const sessionRef = jjumaRes.transactionId || jjumaRes.reference;
        const prefilledPaymentUrl = buildJjumaCheckoutUrl(
          jjumaRes.paymentUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda',
          {
            name: resolvedCustomerName,
            email: resolvedCustomerEmail,
            phone: effectivePaymentPhone,
            amount: jjumaRes.amountUgx || PUBLISHING_FEE_UGX
          }
        );
        const prefilledFallbackUrl = buildJjumaCheckoutUrl(
          jjumaRes.fallbackUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda',
          {
            name: resolvedCustomerName,
            email: resolvedCustomerEmail,
            phone: effectivePaymentPhone,
            amount: jjumaRes.amountUgx || PUBLISHING_FEE_UGX
          }
        );
        setJjumaSession({
          paymentUrl: prefilledPaymentUrl,
          transactionId: sessionRef,
          reference: jjumaRes.reference,
          fallbackUrl: prefilledFallbackUrl,
          amountUgx: jjumaRes.amountUgx || PUBLISHING_FEE_UGX
        });

        try {
          localStorage.setItem(`findit_draft_${sessionRef}`, JSON.stringify(draftData));
          localStorage.setItem(`findit_draft_${pendingAdId}`, JSON.stringify(draftData));
          localStorage.setItem(`findit_prompt_dispatched_${sessionRef}`, String(Date.now()));
          localStorage.setItem(`findit_prompt_dispatched_${pendingAdId}`, String(Date.now()));
        } catch {}
      } catch (jErr) {
        const refId = `MOMO-PAY-${Date.now().toString().slice(-6)}`;
        const prefilledFallbackUrl = buildJjumaCheckoutUrl('https://pay.jjuma.com/pay/kumpimarketuganda', {
          name: resolvedCustomerName,
          email: resolvedCustomerEmail,
          phone: effectivePaymentPhone,
          amount: PUBLISHING_FEE_UGX
        });
        setJjumaSession({
          paymentUrl: prefilledFallbackUrl,
          transactionId: refId,
          reference: refId,
          fallbackUrl: prefilledFallbackUrl,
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
      addToast(`Prompt sent to ${effectivePaymentPhone}! Please confirm PIN on your phone to complete payment.`, 'info');
      return;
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

      const res = await api.verifyJjumaPayment(checkId, currentUser || undefined);

      if (res.verified && res.listing) {
        setCreatedListing(res.listing);
        triggerDataRefresh();
        setStep('success');
        addToast(`Payment verified! Advertisement "${res.listing.title}" is now active and live for 30 days.`, 'success');
        return;
      } else {
        addToast(res.message || 'Payment is still awaiting PIN confirmation on your phone. Please confirm the prompt.', 'info');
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

            {/* 7. Item Photos with Copy & Paste Support */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-bold text-slate-800">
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
                      <label className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3 border border-emerald-500 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-2xs ${
                        uploadedImages.length >= 4 || isProcessingImage
                          ? 'opacity-50 cursor-not-allowed'
                          : 'cursor-pointer'
                      }`}>
                        {isProcessingImage ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span className="text-xs font-bold">Processing...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            <span className="text-xs font-bold">Upload File</span>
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

                      {/* Paste Image from Clipboard Button */}
                      <button
                        type="button"
                        onClick={handlePasteFromClipboard}
                        disabled={uploadedImages.length >= 4 || isProcessingImage}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3 border border-slate-300 rounded-lg bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                        title="Paste copied screenshot or image directly from clipboard (or press Ctrl+V anywhere)"
                      >
                        <Clipboard className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Paste Image (Ctrl+V)</span>
                      </button>
                    </div>

                    {/* Image URL input with direct Add button */}
                    <div className="flex items-center gap-1.5 sm:w-1/2">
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
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      {imageUrl.trim() && (
                        <button
                          type="button"
                          onClick={handleAddImageUrl}
                          className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shrink-0 cursor-pointer"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clipboard instructions / Drag helper */}
                  <div className="mt-2 text-center text-[10.5px] text-slate-500 flex items-center justify-center gap-1 flex-wrap">
                    <span>💡 Drag &amp; drop photos, or copy any image from WhatsApp / screenshot &amp; press</span>
                    <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-white border border-slate-300 rounded text-slate-700 font-bold">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-white border border-slate-300 rounded text-slate-700 font-bold">V</kbd>
                    <span>to paste instantly!</span>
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
                            className="absolute top-0.5 right-0.5 p-0.5 bg-rose-600 text-white rounded-full shadow hover:bg-rose-700 transition-colors cursor-pointer"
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

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Visibility packages">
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
                      className={`p-2.5 rounded-xl border-2 text-left transition-colors duration-100 cursor-pointer flex flex-col justify-between relative select-none ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/90 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80 shadow-2xs'
                      }`}
                    >
                      <div className="pointer-events-none w-full">
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-full uppercase font-bold tracking-wider ${pkg.badgeColor}`}>
                            {pkg.badge}
                          </span>
                          <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-600 text-white'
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

                      <div className="mt-2 pt-1.5 border-t border-slate-200/80 flex items-baseline justify-between text-xs pointer-events-none w-full">
                        <span className={`font-black text-xs tabular-nums ${isSelected ? 'text-emerald-800' : 'text-slate-900'}`}>
                          UGX {pkg.feeUgx.toLocaleString()}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/80 px-1.5 py-0.2 rounded whitespace-nowrap">
                          {pkg.durationDays} Days
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Selection Confirmation Chip */}
              <div className="mt-2 p-2.5 bg-emerald-100/80 rounded-xl border border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <span className="text-xs text-emerald-950 font-bold flex items-center gap-1.5 break-words">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Selected Package: <strong className="text-emerald-900">{currentPkg.name}</strong> ({VISIBILITY_DAYS} Days)</span>
                </span>
                <span className="font-black text-emerald-900 text-xs sm:text-sm tabular-nums">
                  UGX {PUBLISHING_FEE_UGX.toLocaleString()}
                </span>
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
            <div className="bg-emerald-950/90 text-emerald-200 px-4 py-2 border-b border-emerald-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="font-semibold text-emerald-100 text-xs break-words">
                  Publishing: <strong className="text-white">{(createdListing || draftAd)?.title}</strong> • Package: <strong className="text-amber-300">{currentPkg.name}</strong> • Fee: <strong className="text-emerald-300">UGX {PUBLISHING_FEE_UGX.toLocaleString()}</strong>
                </span>
              </div>
              <span className="text-xs text-emerald-300 font-semibold flex items-center gap-1.5 shrink-0">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Enter PIN on phone to activate</span>
              </span>
            </div>

            {/* Embedded In-System Browser Viewport */}
            <div className="flex-1 relative bg-white overflow-hidden">
              <iframe
                key={browserKey}
                src={
                  jjumaSession?.paymentUrl ||
                  buildJjumaCheckoutUrl('https://pay.jjuma.com/pay/kumpimarketuganda', {
                    name: sellerName.trim() || currentUser?.name,
                    email: currentUser?.email && !currentUser.email.includes('guest@') ? currentUser.email : '',
                    phone: paymentPhone.trim() || sellerPhone.trim() || currentUser?.phone,
                    amount: PUBLISHING_FEE_UGX
                  })
                }
                title="Jjuma Pay In-System Checkout Browser"
                className="w-full h-full border-0 bg-white"
                allow="payment; clipboard-write; mobile-payment"
              />
            </div>

            {/* Payment Verification & Status Bar (Hidden per focused selection) */}
            <div className="hidden bg-slate-900 border-t border-slate-800 p-3 shrink-0 space-y-2">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                {/* Phone & Status info */}
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-900/60 border border-emerald-600/50 flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <span>Payer: <span className="font-mono text-emerald-300">{paymentPhone || (createdListing || draftAd)?.sellerPhone}</span></span>
                      <span className="text-[10px] px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/30 font-semibold">UGX {PUBLISHING_FEE_UGX.toLocaleString()}</span>
                    </div>
                    <p className="text-[10.5px] text-slate-400">
                      Approve payment on your phone when prompted by MTN MoMo or Airtel Money.
                    </p>
                  </div>
                </div>

                {/* Direct Gateway Verification Button */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleVerifyJjuma}
                    disabled={isVerifyingJjuma}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all disabled:opacity-60"
                  >
                    {isVerifyingJjuma ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Verifying with Jjuma Pay...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>I Have Completed Payment</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrowserKey(prev => prev + 1)}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                    title="Reload payment page"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Security Banner */}
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span>Strict anti-fraud protection: Ads are published only after genuine payment is verified by Jjuma Pay.</span>
                </span>
                <button
                  type="button"
                  onClick={handleClose}
                  className="text-slate-400 hover:text-rose-400 font-medium hover:underline cursor-pointer"
                >
                  Cancel &amp; Close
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
