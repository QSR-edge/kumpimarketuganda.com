import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, PriceType, ItemCondition, User } from '../types';
import { api } from '../lib/api';
import { saveListingToFirestore } from '../lib/firebase';
import { ALL_DISTRICTS } from '../data/districts';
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
  Lock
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
    setCurrentView
  } = useApp();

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

  const PUBLISHING_FEE_UGX = 5000;
  const VISIBILITY_DAYS = 30;
  const RENEWAL_FEE_UGX = 2000;

  // Auto-polling for payment confirmation: once PIN is entered, auto-detects and redirects to My Dashboard
  useEffect(() => {
    if (step !== 'jjuma_checkout' || !createdListing) return;

    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const checkId = jjumaSession?.transactionId || jjumaSession?.reference || createdListing.id;
        const res = await api.verifyJjumaPayment(checkId, currentUser || undefined);

        if (res.verified || res.status === 'successful') {
          if (!isMounted) return;
          clearInterval(interval);

          const updatedAd: Advertisement = {
            ...createdListing,
            status: 'active',
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            feePaidUgx: PUBLISHING_FEE_UGX
          };
          saveListingToFirestore(updatedAd).catch(() => {});

          try {
            const stored = localStorage.getItem('findit_cached_listings');
            const existing = stored ? JSON.parse(stored) : [];
            const idx = existing.findIndex((l: Advertisement) => l.id === updatedAd.id);
            if (idx !== -1) existing[idx] = updatedAd;
            else existing.unshift(updatedAd);
            localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
          } catch {}

          const phoneToSave = paymentPhone.trim() || createdListing.sellerPhone || '';
          if (phoneToSave) {
            try {
              localStorage.setItem('findit_dashboard_phone', phoneToSave);
            } catch {}
          }

          triggerDataRefresh();
          setIsPostingAd(false);
          setCurrentView('my_dashboard');
          addToast('PIN confirmed! Payment auto-detected and advertisement is now live for 30 days.', 'success');
          return;
        }

        const updated = await api.getListing(createdListing.id);
        if (updated && (updated.status === 'active' || (updated.feePaidUgx && updated.feePaidUgx >= PUBLISHING_FEE_UGX))) {
          if (!isMounted) return;
          clearInterval(interval);

          const phoneToSave = paymentPhone.trim() || createdListing.sellerPhone || '';
          if (phoneToSave) {
            try {
              localStorage.setItem('findit_dashboard_phone', phoneToSave);
            } catch {}
          }

          triggerDataRefresh();
          setIsPostingAd(false);
          setCurrentView('my_dashboard');
          addToast('Payment detected! Redirecting back to My Dashboard...', 'success');
        }
      } catch {
        // silent check during active polling
      }
    }, 2000);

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
      console.error('Image upload failed', err);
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

      // 2. Prepare listing data
      const isJjuma = paymentProvider === 'jjuma_pay';
      const listingData: Partial<Advertisement> & { paymentProvider?: string; paymentPhone?: string } = {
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
        packageId: 'standard',
        status: isJjuma ? 'awaiting_payment' : 'active',
        feePaidUgx: isJjuma ? 0 : PUBLISHING_FEE_UGX,
        paymentProvider,
        paymentPhone: effectivePaymentPhone
      };

      let publishedListing: Advertisement;
      try {
        publishedListing = await api.createListing(listingData, effectiveUser);
      } catch (createErr) {
        console.warn('api.createListing threw in modal, using in-modal Firestore fallback:', createErr);
        const now = new Date();
        const fallbackId = `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        publishedListing = {
          id: fallbackId,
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
          packageId: 'standard',
          status: isJjuma ? 'awaiting_payment' : 'active',
          isPromoted: false,
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          viewsCount: 1,
          impressionsCount: 5,
          phoneClicksCount: 0,
          whatsappClicksCount: 0,
          inquiriesCount: 0,
          favoritesCount: 0,
          sharesCount: 0,
          feePaidUgx: isJjuma ? 0 : PUBLISHING_FEE_UGX
        };
        saveListingToFirestore(publishedListing).catch(() => {});
        try {
          const stored = localStorage.getItem('findit_cached_listings');
          const existing = stored ? JSON.parse(stored) : [];
          localStorage.setItem('findit_cached_listings', JSON.stringify([publishedListing, ...existing]));
        } catch {}
      }
      setCreatedListing(publishedListing);

      // If user chose Jjuma Pay: create checkout session and advance to Jjuma payment step
      if (isJjuma) {
        try {
          const jjumaRes = await api.createJjumaPayment({
            listingId: publishedListing.id,
            type: 'posting',
            customerName: effectiveUser.name,
            customerPhone: effectivePaymentPhone
          }, effectiveUser);

          setJjumaSession({
            paymentUrl: jjumaRes.paymentUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda',
            transactionId: jjumaRes.transactionId || jjumaRes.reference,
            reference: jjumaRes.reference,
            fallbackUrl: jjumaRes.fallbackUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda',
            amountUgx: jjumaRes.amountUgx || PUBLISHING_FEE_UGX
          });
        } catch (jErr) {
          console.warn('Jjuma create error, using direct link:', jErr);
          setJjumaSession({
            paymentUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda',
            transactionId: `JJ-${Date.now()}`,
            reference: `REF-${Date.now()}`,
            fallbackUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda',
            amountUgx: PUBLISHING_FEE_UGX
          });
        }

        setStep('jjuma_checkout');
        addToast('Ad created! Please complete payment of UGX 5,000 via Jjuma Pay to activate for 30 days.', 'info');
        return;
      }

      // Direct MTN MoMo / Airtel Money flow
      triggerDataRefresh();
      setStep('success');
      addToast('Success! Your advertisement is now published and live for 30 days.', 'success');
    } catch (err: any) {
      console.error('Failed to post ad', err);
      addToast(err.message || 'Failed to publish advertisement. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyJjuma = async () => {
    if (!createdListing) return;
    setIsVerifyingJjuma(true);
    try {
      const checkId = jjumaSession?.transactionId || jjumaSession?.reference || createdListing.id;
      const res = await api.verifyJjumaPayment(checkId, currentUser || undefined);

      if (res.verified || res.status === 'successful') {
        const updatedAd: Advertisement = {
          ...createdListing,
          status: 'active',
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          feePaidUgx: PUBLISHING_FEE_UGX
        };
        setCreatedListing(updatedAd);
        saveListingToFirestore(updatedAd).catch(() => {});
        try {
          const stored = localStorage.getItem('findit_cached_listings');
          const existing = stored ? JSON.parse(stored) : [];
          const idx = existing.findIndex((l: Advertisement) => l.id === updatedAd.id);
          if (idx !== -1) existing[idx] = updatedAd;
          else existing.unshift(updatedAd);
          localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
        } catch {}

        const phoneToSave = paymentPhone.trim() || createdListing.sellerPhone || '';
        if (phoneToSave) {
          try {
            localStorage.setItem('findit_dashboard_phone', phoneToSave);
          } catch {}
        }
        triggerDataRefresh();
        setIsPostingAd(false);
        setCurrentView('my_dashboard');
        addToast('Payment verified via Jjuma Pay! Redirected to My Dashboard.', 'success');
        return;
      } else {
        addToast(res.message || 'Payment not yet confirmed. Please complete checkout on Jjuma Pay and click verify again.', 'info');
      }
    } catch (err: any) {
      addToast(err.message || 'Verification failed. Please retry.', 'error');
    } finally {
      setIsVerifyingJjuma(false);
    }
  };

  const handleManualConfirmJjuma = async () => {
    if (!createdListing) return;
    if (!manualRefInput.trim()) {
      addToast('Please enter your Jjuma reference or transaction ID', 'error');
      return;
    }
    setIsVerifyingJjuma(true);
    try {
      const res = await api.confirmJjumaManual({
        listingId: createdListing.id,
        reference: manualRefInput.trim(),
        type: 'posting'
      }, currentUser || undefined);

      if (res.success && res.listing) {
        setCreatedListing(res.listing);
        saveListingToFirestore(res.listing).catch(() => {});
        try {
          const stored = localStorage.getItem('findit_cached_listings');
          const existing = stored ? JSON.parse(stored) : [];
          const idx = existing.findIndex((l: Advertisement) => l.id === res.listing.id);
          if (idx !== -1) existing[idx] = res.listing;
          else existing.unshift(res.listing);
          localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
        } catch {}
        const phoneToSave = paymentPhone.trim() || createdListing.sellerPhone || '';
        if (phoneToSave) {
          try {
            localStorage.setItem('findit_dashboard_phone', phoneToSave);
          } catch {}
        }
        triggerDataRefresh();
        setIsPostingAd(false);
        setCurrentView('my_dashboard');
        addToast('Jjuma Pay confirmed! Redirected to My Dashboard.', 'success');
      }
    } catch (err: any) {
      addToast(err.message || 'Failed to confirm reference', 'error');
    } finally {
      setIsVerifyingJjuma(false);
    }
  };

  const handleClose = () => {
    setIsPostingAd(false);
    setStep('form');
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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className={`relative bg-white w-full ${step === 'jjuma_checkout' ? 'max-w-3xl' : 'max-w-xl'} rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-4 animate-fade-in text-slate-800 transition-all`}>
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold text-sm">
              UGX
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Post an Advertisement</h3>
              <p className="text-[11px] text-emerald-400 font-medium">
                UGX {PUBLISHING_FEE_UGX.toLocaleString()} publishing fee • Visible for {VISIBILITY_DAYS} days
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STEP 1: SHORT & EASY MANUAL AD FORM */}
        {step === 'form' && (
          <form onSubmit={handlePublishAd} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
            {/* Transparent Pricing Notice Banner */}
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
              <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  All categories are UGX {PUBLISHING_FEE_UGX.toLocaleString()} to publish.
                </p>
                <p className="text-emerald-800 text-[11px] leading-relaxed">
                  Your ad stays visible for <strong>{VISIBILITY_DAYS} days</strong>. After {VISIBILITY_DAYS} days, it becomes invisible and can be re-subscribed anytime in My Dashboard for only <strong>UGX {RENEWAL_FEE_UGX.toLocaleString()}</strong>.
                </p>
              </div>
            </div>

            {/* 1. Category */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all cursor-pointer font-medium"
              >
                <option value="">-- Select Category (UGX 5,000 for 30 days) --</option>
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
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
              />
            </div>

            {/* 3. Price & Price Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Price in UGX <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    UGX
                  </span>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 850000"
                    min="1"
                    required
                    className="w-full pl-12 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Pricing Type
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs">
                  <button
                    type="button"
                    onClick={() => setPriceType('negotiable')}
                    className={`py-1.5 px-2 rounded-lg font-bold transition-colors cursor-pointer ${
                      priceType === 'negotiable' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Negotiable
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriceType('fixed')}
                    className={`py-1.5 px-2 rounded-lg font-bold transition-colors cursor-pointer ${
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
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all cursor-pointer font-medium"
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
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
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
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={sellerPhone}
                    onChange={(e) => {
                      setSellerPhone(e.target.value);
                      if (!paymentPhone) setPaymentPhone(e.target.value);
                    }}
                    placeholder="e.g. 0772 123 456"
                    required
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  WhatsApp Number (Optional)
                </label>
                <div className="relative">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={sellerWhatsapp}
                    onChange={(e) => setSellerWhatsapp(e.target.value)}
                    placeholder="e.g. 0772 123 456"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
            </div>

            {/* 6. Description (Manual) */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Description & Specifications <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Enter details manually: item condition, specifications, warranty, included accessories, reason for selling..."
                required
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all resize-none"
              />
            </div>

            {/* 7. Item Photos (Computer Upload & Image Link) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-800">
                  Item Photos <span className="text-slate-400 font-normal">(Uploaded from your computer or phone)</span>
                </label>
                <span className="text-[11px] text-emerald-700 font-medium">
                  {uploadedImages.length}/4 photos attached
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <label className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 border border-dashed rounded-xl bg-slate-50 transition-colors ${
                    uploadedImages.length >= 4
                      ? 'opacity-50 cursor-not-allowed border-slate-300'
                      : 'border-emerald-400 hover:border-emerald-600 hover:bg-emerald-50/50 cursor-pointer'
                  }`}>
                    {isProcessingImage ? (
                      <>
                        <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-bold text-emerald-800">Optimizing & uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 text-emerald-600" />
                        <span className="text-xs font-bold text-slate-800">
                          {uploadedImages.length === 0 ? 'Choose Photos from Computer' : '+ Add Another Photo'}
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
                      placeholder="Or paste external image URL..."
                      className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                    />
                  </div>
                </div>

                {/* Uploaded Photos Grid Preview */}
                {uploadedImages.length > 0 && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="text-[11px] font-semibold text-slate-600 mb-2 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Photos saved & stored for this listing:</span>
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {uploadedImages.map((img, idx) => (
                        <div
                          key={idx}
                          className="relative aspect-square rounded-lg overflow-hidden border border-slate-300 bg-white group shadow-2xs"
                        >
                          <img src={img} alt={`Uploaded ${idx + 1}`} className="w-full h-full object-cover" />
                          {idx === 0 && (
                            <span className="absolute top-1 left-1 bg-emerald-700 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-2xs uppercase">
                              Main
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            className="absolute top-1 right-1 p-1 bg-rose-600 text-white rounded-full shadow hover:bg-rose-700 transition-colors"
                            title="Remove photo"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <p className="text-[11px] text-slate-400">
                  Tip: Photos uploaded from your computer are automatically optimized and permanently saved with your advertisement across Uganda.
                </p>
              </div>
            </div>

            {/* 8. Payment Gateway Selection Section Integrated in Form */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-900">Publishing Fee Payment (30 Days)</span>
                </div>
                <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  UGX {PUBLISHING_FEE_UGX.toLocaleString()}
                </span>
              </div>

              {/* Payment Method - Jjuma Pay Gateway */}
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentProvider('jjuma_pay')}
                  className="p-3 rounded-xl border border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-500/30 text-left transition-all cursor-pointer flex flex-col justify-between relative"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-7 h-7 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                      JP
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1">
                        <span>Jjuma Pay</span>
                      </div>
                      <div className="text-[9px] text-emerald-800 font-bold uppercase tracking-wider">Official Payment Gateway</div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-600">
                    MTN Mobile Money, Airtel Money, Visa & Mastercard supported (pay.jjuma.com)
                  </div>
                </button>
              </div>

              {/* Dedicated Payment Phone Number Field */}
              <div className="p-3.5 bg-white rounded-xl border border-emerald-200/90 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-emerald-600" />
                    <span>Payment Phone Number (Mobile Money)</span>
                    <span className="text-rose-500 font-bold">*</span>
                  </label>
                  {sellerPhone.trim() && paymentPhone !== sellerPhone.trim() && (
                    <button
                      type="button"
                      onClick={() => setPaymentPhone(sellerPhone.trim())}
                      className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                    >
                      Use contact phone ({sellerPhone.trim()})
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
                    className="w-full pl-9 pr-3 py-2.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white focus:border-emerald-500 transition-all"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Enter the <strong className="text-slate-700 font-semibold">MTN MoMo</strong> or <strong className="text-slate-700 font-semibold">Airtel Money</strong> phone number that will be used to pay the UGX {PUBLISHING_FEE_UGX.toLocaleString()} posting fee.
                </p>
              </div>

              <div className="p-2.5 bg-emerald-50/60 rounded-xl border border-emerald-200/80 text-[11px] text-emerald-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Official Jjuma Pay Gateway: </span>
                  <span>Supports MTN MoMo, Airtel Money, Visa & Mastercard. Direct link: </span>
                  <a
                    href="https://pay.jjuma.com/pay/kumpimarketuganda"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold underline text-emerald-800 hover:text-emerald-950"
                  >
                    pay.jjuma.com/pay/kumpimarketuganda
                  </a>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Preparing Payment...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {paymentProvider === 'jjuma_pay'
                        ? `Continue to Jjuma Pay (UGX ${PUBLISHING_FEE_UGX.toLocaleString()})`
                        : `Publish & Pay UGX ${PUBLISHING_FEE_UGX.toLocaleString()} (30 Days Live)`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP: JJUMA PAY EMBEDDED IN-SYSTEM BROWSER */}
        {step === 'jjuma_checkout' && createdListing && (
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
                  Publishing: <strong className="text-white">{createdListing.title}</strong> • Fee: <strong className="text-emerald-300">UGX {PUBLISHING_FEE_UGX.toLocaleString()}</strong>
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
                <span>Payer phone: <strong className="text-white font-mono">{paymentPhone || createdListing.sellerPhone}</strong></span>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Close & Save Draft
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
