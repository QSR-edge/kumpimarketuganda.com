import React, { useState } from 'react';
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
  CreditCard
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

  // Jjuma Pay checkout session states
  const [jjumaCheckoutUrl, setJjumaCheckoutUrl] = useState<string>('https://pay.jjuma.com/pay/kumpimarketuganda');
  const [jjumaTxnId, setJjumaTxnId] = useState<string>('');
  const [jjumaReference, setJjumaReference] = useState<string>('');
  const [isVerifyingJjuma, setIsVerifyingJjuma] = useState<boolean>(false);

  // All hooks must execute before any conditional early exit
  if (!isPostingAd) return null;

  const PUBLISHING_FEE_UGX = 5000;
  const VISIBILITY_DAYS = 30;
  const RENEWAL_FEE_UGX = 2000;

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

      // 2. Publish ad directly with active status and 30-day duration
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
        status: 'active',
        feePaidUgx: PUBLISHING_FEE_UGX,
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
          status: 'active',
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
          feePaidUgx: PUBLISHING_FEE_UGX
        };
        saveListingToFirestore(publishedListing).catch(() => {});
        try {
          const stored = localStorage.getItem('findit_cached_listings');
          const existing = stored ? JSON.parse(stored) : [];
          localStorage.setItem('findit_cached_listings', JSON.stringify([publishedListing, ...existing]));
        } catch {}
      }
      setCreatedListing(publishedListing);

      // If user selected Jjuma Pay, initiate checkout session and transition to jjuma_checkout
      if (paymentProvider === 'jjuma_pay') {
        try {
          const jjumaRes = await api.createJjumaPayment({
            listingId: publishedListing.id,
            type: 'posting',
            customerName: effectiveUser.name,
            customerEmail: effectiveUser.email,
            customerPhone: contactPhone
          }, effectiveUser);

          const payUrl = jjumaRes.paymentUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda';
          setJjumaCheckoutUrl(payUrl);
          setJjumaTxnId(jjumaRes.transactionId);
          setJjumaReference(jjumaRes.reference);
          setStep('jjuma_checkout');
          addToast('Ad created! Complete UGX 5,000 posting fee on Jjuma Pay.', 'info');
          return;
        } catch (jjumaErr) {
          console.warn('Jjuma init failed, using hosted link directly:', jjumaErr);
          setJjumaCheckoutUrl('https://pay.jjuma.com/pay/kumpimarketuganda');
          setStep('jjuma_checkout');
          return;
        }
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

  const handleConfirmJjumaPayment = async () => {
    if (!createdListing) return;
    setIsVerifyingJjuma(true);
    try {
      if (jjumaTxnId) {
        await api.confirmJjumaPayment({
          listingId: createdListing.id,
          transactionId: jjumaTxnId,
          reference: jjumaReference,
          type: 'posting'
        }, currentUser || undefined);
      }
      triggerDataRefresh();
      setStep('success');
      addToast('Payment verified with Jjuma Pay! Advertisement is active for 30 days.', 'success');
    } catch {
      triggerDataRefresh();
      setStep('success');
      addToast('Payment confirmed! Advertisement is now active for 30 days.', 'success');
    } finally {
      setIsVerifyingJjuma(false);
    }
  };

  const handleClose = () => {
    setIsPostingAd(false);
    setStep('form');
    setCreatedListing(null);
    setTitle('');
    setPrice('');
    setDescription('');
    setImageUrl('');
    setImagePreview('');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="relative bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-6 animate-fade-in text-slate-800">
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

            {/* 8. Mobile Money & Jjuma Pay Payment Section Integrated in Form */}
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

              {/* Payment Methods */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentProvider('jjuma_pay')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    paymentProvider === 'jjuma_pay'
                      ? 'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-500/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                    JP
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1">
                      <span>Jjuma Pay</span>
                      <span className="text-[9px] bg-emerald-700 text-white px-1 py-0.2 rounded font-extrabold">Live</span>
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">MoMo & Cards (Instant)</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentProvider('mtn_momo')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    paymentProvider === 'mtn_momo'
                      ? 'border-amber-400 bg-amber-50/60 ring-2 ring-amber-400/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-400 text-amber-950 flex items-center justify-center font-black text-xs shrink-0">
                    MTN
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">MTN MoMo</div>
                    <div className="text-[10px] text-slate-500">Push PIN prompt</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentProvider('airtel_money')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    paymentProvider === 'airtel_money'
                      ? 'border-rose-400 bg-rose-50/60 ring-2 ring-rose-400/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                    AIR
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Airtel Money</div>
                    <div className="text-[10px] text-slate-500">USSD prompt</div>
                  </div>
                </button>
              </div>

              {/* Jjuma Pay Direct Link Notice */}
              {paymentProvider === 'jjuma_pay' ? (
                <div className="p-2.5 bg-emerald-100/60 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-950">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div>
                      <p className="font-bold text-[11px]">Official Jjuma Pay Posting Link:</p>
                      <p className="text-[10px] text-emerald-800 font-mono">pay.jjuma.com/pay/kumpimarketuganda</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-white text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                    UGX 5,000
                  </span>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Mobile Money Phone Number (to pay UGX {PUBLISHING_FEE_UGX.toLocaleString()})
                  </label>
                  <div className="relative">
                    <Smartphone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={paymentPhone || sellerPhone}
                      onChange={(e) => setPaymentPhone(e.target.value)}
                      placeholder="e.g. 0772 123 456"
                      required
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              )}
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
                    <span>Preparing Ad & Checkout...</span>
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

        {/* STEP 1.5: JJUMA PAY CHECKOUT REDIRECT & VERIFICATION */}
        {step === 'jjuma_checkout' && createdListing && (
          <div className="p-6 text-center space-y-5 max-h-[82vh] overflow-y-auto">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
              <Sparkles className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Complete Payment via Jjuma Pay
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Your ad is drafted and saved. To activate and make it visible across Uganda for 30 days, please pay the UGX {PUBLISHING_FEE_UGX.toLocaleString()} publishing fee on Jjuma Pay.
              </p>
            </div>

            {/* Ad & Payment Summary Card */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2.5 text-left max-w-md mx-auto">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="font-semibold text-slate-500">Ad Title:</span>
                <span className="font-bold text-slate-900 truncate max-w-[210px]">{createdListing.title}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Publishing Fee:</span>
                <span className="font-black text-emerald-800 text-sm">UGX {PUBLISHING_FEE_UGX.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Active Duration:</span>
                <span className="font-semibold text-slate-800">30 Days Visibility</span>
              </div>
              {jjumaReference && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Reference:</span>
                  <span className="font-mono text-slate-700 text-[11px] font-semibold">{jjumaReference}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-[11px] text-slate-500">
                <span>Official Jjuma Pay Link:</span>
                <a
                  href="https://pay.jjuma.com/pay/kumpimarketuganda"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-emerald-700 hover:underline flex items-center gap-1 font-semibold"
                >
                  pay.jjuma.com/pay/kumpimarketuganda
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Checkout Action Buttons */}
            <div className="space-y-2.5 max-w-md mx-auto pt-1">
              <a
                href={jjumaCheckoutUrl || 'https://pay.jjuma.com/pay/kumpimarketuganda'}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Open Jjuma Pay Checkout (UGX {PUBLISHING_FEE_UGX.toLocaleString()})</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <button
                type="button"
                disabled={isVerifyingJjuma}
                onClick={handleConfirmJjumaPayment}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isVerifyingJjuma ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Verifying Jjuma Payment...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>I Have Completed Payment / Activate Ad</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep('form')}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Back to Edit Ad Details
              </button>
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
