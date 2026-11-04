import React, { useState, useEffect } from 'react';
import { Advertisement } from '../types';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  X,
  Phone,
  MessageCircle,
  Heart,
  Share2,
  Flag,
  CheckCircle2,
  MapPin,
  Calendar,
  Eye,
  Send,
  ShieldAlert,
  ArrowRight,
  Copy,
  Check
} from 'lucide-react';
import { ListingCard } from './ListingCard';

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2ZM12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.16 12.04 20.16C10.56 20.16 9.13 19.76 7.89 19.03L7.59 18.85L4.47 19.67L5.3 16.63L5.1 16.31C4.31 15.05 3.8 13.51 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67ZM9.11 7.51C8.94 7.51 8.67 7.57 8.44 7.82C8.21 8.07 7.56 8.68 7.56 9.93C7.56 11.18 8.47 12.39 8.6 12.56C8.73 12.73 10.4 15.3 12.96 16.41C13.57 16.67 14.04 16.83 14.42 16.95C15.03 17.14 15.58 17.11 16.02 17.05C16.51 16.98 17.53 16.43 17.74 15.84C17.95 15.25 17.95 14.75 17.89 14.64C17.83 14.53 17.66 14.47 17.41 14.34C17.16 14.22 15.93 13.61 15.7 13.53C15.47 13.45 15.31 13.41 15.14 13.66C14.97 13.91 14.49 14.47 14.35 14.64C14.2 14.81 14.06 14.83 13.81 14.7C13.56 14.58 12.52 14.24 11.28 13.14C10.32 12.28 9.68 11.22 9.49 10.89C9.3 10.56 9.47 10.38 9.6 10.25C9.71 10.14 9.85 9.96 9.98 9.81C10.11 9.66 10.15 9.56 10.23 9.39C10.31 9.22 10.27 9.07 10.21 8.95C10.15 8.83 9.68 7.68 9.49 7.2C9.3 6.74 9.11 6.8 8.96 6.8C8.82 6.8 8.65 6.79 8.48 6.79L9.11 7.51Z"/>
  </svg>
);

const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24V15.563H7.078V12.073H10.125V9.413C10.125 6.388 11.917 4.717 14.658 4.717C15.97 4.717 17.344 4.953 17.344 4.953V7.931H15.83C14.339 7.931 13.875 8.862 13.875 9.819V12.073H17.203L16.671 15.563H13.875V24C19.612 23.094 24 18.1 24 12.073Z"/>
  </svg>
);

const TwitterXIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

export const ListingDetailModal: React.FC = () => {
  const {
    selectedListingId,
    setSelectedListingId,
    toggleFavorite,
    isFavorite,
    currentUser,
    setReportListingTarget,
    addToast
  } = useApp();

  const [listing, setListing] = useState<Advertisement | null>(null);
  const [similar, setSimilar] = useState<Advertisement[]>([]);
  const [sellerListings, setSellerListings] = useState<Advertisement[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [inquiryText, setInquiryText] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [isPhoneRevealed, setIsPhoneRevealed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!selectedListingId) {
      setListing(null);
      return;
    }

    setIsLoading(true);
    api.getListingDetails(selectedListingId, currentUser)
      .then((data) => {
        setListing(data.listing);
        setSimilar(data.similar || []);
        setSellerListings(data.sellerListings || []);
        setActiveImageIndex(0);
        setIsPhoneRevealed(false);
      })
      .catch((err) => {
        addToast(err.message || 'Failed to load listing', 'error');
        setSelectedListingId(null);
      })
      .finally(() => setIsLoading(false));
  }, [selectedListingId]);

  if (!selectedListingId) return null;

  const favorite = listing ? isFavorite(listing.id) : false;

  const getShareDetails = () => {
    if (!listing) return { url: '', text: '', title: '' };
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kumpimarket.ug';
    const url = `${origin}/?ad=${listing.id}`;
    const priceDisplay = listing.price ? Number(listing.price).toLocaleString() : 'Negotiable';
    const title = `${listing.title} - UGX ${priceDisplay}`;
    const text = `Check out this listing on Kumpi Market Uganda:\n*${listing.title}*\nPrice: UGX ${priceDisplay} (${listing.priceType || 'negotiable'})\nLocation: ${listing.district}${listing.town ? `, ${listing.town}` : ''}\n\n👉 View details:\n${url}`;
    return { url, text, title };
  };

  const handleCall = () => {
    if (!listing) return;
    setIsPhoneRevealed(true);
    api.trackContact(listing.id, 'phone').catch(() => {});
    window.location.href = `tel:${listing.sellerPhone}`;
  };

  const handleWhatsApp = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'whatsapp').catch(() => {});
    const rawPhone = listing.sellerWhatsapp || listing.sellerPhone || '';
    const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
    const seller = listing.sellerName || 'Seller';
    const title = listing.title || 'Listing';
    const text = encodeURIComponent(`Hello ${seller}, I am contacting you regarding your listing "${title}" on Kumpi Market Uganda. Is it still available?`);
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareWhatsApp = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'share').catch(() => {});
    const { text } = getShareDetails();
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    addToast('Opening WhatsApp to share ad...', 'info');
  };

  const handleShareFacebook = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'share').catch(() => {});
    const { url, title } = getShareDetails();
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(title)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer,width=620,height=520');
    addToast('Opening Facebook to share ad...', 'info');
  };

  const handleShareTwitter = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'share').catch(() => {});
    const { url, title } = getShareDetails();
    const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;
    window.open(twUrl, '_blank', 'noopener,noreferrer,width=620,height=520');
  };

  const handleCopyLink = () => {
    if (!listing) return;
    const { url } = getShareDetails();
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
    api.trackContact(listing.id, 'share').catch(() => {});
    addToast('Ad link copied to clipboard!', 'success');
  };

  const handleNativeShare = async () => {
    if (!listing) return;
    const { url, text, title } = getShareDetails();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text,
          url
        });
        api.trackContact(listing.id, 'share').catch(() => {});
        addToast('Shared successfully!', 'success');
        return;
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          handleCopyLink();
        }
        return;
      }
    }
    handleCopyLink();
  };

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryText.trim() || !listing) return;

    if (!currentUser) {
      addToast('Please sign in to send a message to the seller', 'info');
      return;
    }

    setIsSendingMessage(true);
    try {
      await api.createConversation(listing.id, inquiryText.trim(), currentUser);
      addToast('Inquiry sent to seller! Check your dashboard for replies.', 'success');
      setInquiryText('');
    } catch (err: any) {
      addToast(err.message || 'Failed to send inquiry', 'error');
    } finally {
      setIsSendingMessage(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-start justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-200">
      <div className="relative bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 my-8 overflow-hidden">
        {/* Top Sticky Bar inside modal */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium truncate min-w-0">
            <span className="truncate">{listing?.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{listing?.subcategory}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Quick Social Share in Top Bar */}
            <button
              onClick={handleShareWhatsApp}
              className="px-2 py-1 text-xs font-bold text-white bg-[#25D366] hover:bg-[#20ba59] rounded-md transition-colors flex items-center gap-1 cursor-pointer shadow-2xs shrink-0"
              title="Share ad to WhatsApp"
            >
              <WhatsAppIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            <button
              onClick={handleShareFacebook}
              className="px-2 py-1 text-xs font-bold text-white bg-[#1877F2] hover:bg-[#166fe5] rounded-md transition-colors flex items-center gap-1 cursor-pointer shadow-2xs shrink-0"
              title="Share ad to Facebook"
            >
              <FacebookIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Facebook</span>
            </button>

            <button
              onClick={handleCopyLink}
              className={`p-1.5 rounded-md transition-colors cursor-pointer shrink-0 ${
                copiedLink ? 'bg-emerald-100 text-emerald-700' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
              title="Copy direct link"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => listing && toggleFavorite(listing.id)}
              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
              title="Save to favorites"
            >
              <Heart className={`w-3.5 h-3.5 ${favorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>

            <button
              onClick={() => setSelectedListingId(null)}
              className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
              title="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isLoading || !listing ? (
          <div className="p-12 text-center text-slate-400">Loading advertisement details...</div>
        ) : (
          <div className="p-6 md:p-8 space-y-8">
            {/* Split Top Layout: Images left, Main Details right */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              {/* Left Column: Image Gallery */}
              <div className="md:col-span-7 space-y-3">
                <div className="aspect-[4/3] rounded-xl bg-slate-100 overflow-hidden border border-slate-200 relative">
                  <img
                    src={listing.images[activeImageIndex] || listing.images[0]}
                    alt={listing.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      if (!target.dataset.triedFallback) {
                        target.dataset.triedFallback = 'true';
                        target.src = '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
                      }
                    }}
                  />
                  {listing.packageId === 'featured' && (
                    <span className="absolute top-3 left-3 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-950 bg-amber-400 rounded shadow-sm">
                      Featured Ad
                    </span>
                  )}
                </div>

                {listing.images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {listing.images.map((img, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveImageIndex(idx)}
                        className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                          activeImageIndex === idx ? 'border-emerald-600 ring-2 ring-emerald-100' : 'border-slate-200 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img}
                          alt=""
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (!target.dataset.triedFallback) {
                              target.dataset.triedFallback = 'true';
                              target.src = '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
                            }
                          }}
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* View count & posting date */}
                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100 font-medium">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Posted {new Date(listing.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <Eye className="w-3.5 h-3.5" />
                    <span>{listing.viewsCount} views</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Title, Price, Direct Actions */}
              <div className="md:col-span-5 flex flex-col justify-between space-y-6">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium mb-1">
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{listing.district}{listing.town ? `, ${listing.town}` : ''}</span>
                    </div>
                    {listing.packageId === 'featured' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-amber-950 shrink-0 shadow-2xs">
                        Featured Ad 🔥
                      </span>
                    )}
                    {listing.packageId === 'urgent' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white shrink-0 shadow-2xs">
                        Urgent Deal 🚨
                      </span>
                    )}
                    {listing.packageId === 'boosted' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-600 text-white shrink-0 shadow-2xs">
                        Boosted ⚡
                      </span>
                    )}
                    {listing.packageId === 'business' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-700 text-white shrink-0 shadow-2xs">
                        Business Pro 💼
                      </span>
                    )}
                  </div>

                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
                    {listing.title}
                  </h1>

                  <div className="mt-4 pb-4 border-b border-slate-100">
                    <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      UGX {listing.price ? Number(listing.price).toLocaleString() : 'Negotiable'}
                    </div>
                    <div className="text-xs text-slate-500 font-medium mt-0.5">
                      {listing.priceType === 'negotiable' && 'Price is negotiable'}
                      {listing.priceType === 'fixed' && 'Fixed price'}
                      {listing.priceType === 'contact_for_price' && 'Contact seller for pricing details'}
                    </div>
                  </div>

                  {/* Seller Info Card */}
                  <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 text-sm">{listing.sellerName}</span>
                          {listing.sellerVerified && (
                            <span title="Verified Seller">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">Based in {listing.district}</p>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                        Seller
                      </span>
                    </div>

                    {/* Direct Contact Buttons */}
                    <div className="space-y-2 pt-1">
                      <button
                        onClick={handleCall}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-bold text-xs text-white bg-slate-900 hover:bg-slate-800 transition-colors shadow-sm"
                      >
                        <Phone className="w-4 h-4 text-emerald-400" />
                        <span>{isPhoneRevealed ? listing.sellerPhone : 'Call Seller (Show Number)'}</span>
                      </button>

                      {listing.sellerWhatsapp && (
                        <button
                          onClick={handleWhatsApp}
                          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Chat on WhatsApp</span>
                        </button>
                      )}
                    </div>

                    {/* Social Media Share Section */}
                    <div className="pt-3 mt-3 border-t border-slate-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Share this Advertisement:</span>
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">Post to your audience</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {/* WhatsApp Share Button */}
                        <button
                          type="button"
                          onClick={handleShareWhatsApp}
                          className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold text-white bg-[#25D366] hover:bg-[#20ba59] transition-all shadow-xs cursor-pointer active:scale-95"
                          title="Share to WhatsApp chat, group, or status"
                        >
                          <WhatsAppIcon className="w-4 h-4" />
                          <span>Post to WhatsApp</span>
                        </button>

                        {/* Facebook Share Button */}
                        <button
                          type="button"
                          onClick={handleShareFacebook}
                          className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold text-white bg-[#1877F2] hover:bg-[#166fe5] transition-all shadow-xs cursor-pointer active:scale-95"
                          title="Post to Facebook profile, page, or group"
                        >
                          <FacebookIcon className="w-4 h-4" />
                          <span>Post to Facebook</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 pt-0.5">
                        {/* Twitter / X */}
                        <button
                          type="button"
                          onClick={handleShareTwitter}
                          className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer"
                          title="Post on X (Twitter)"
                        >
                          <TwitterXIcon className="w-3.5 h-3.5" />
                        </button>

                        {/* Copy Link Button */}
                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
                            copiedLink
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {copiedLink ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="font-bold">Link Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                              <span>Copy Ad Link</span>
                            </>
                          )}
                        </button>

                        {/* Native Device Share Sheet */}
                        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                          <button
                            type="button"
                            onClick={handleNativeShare}
                            className="p-2 rounded-lg bg-slate-200/80 hover:bg-slate-300 text-slate-700 transition-colors cursor-pointer"
                            title="More share options (Instagram, Telegram, SMS)"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Safety Warning */}
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Safety First:</strong> Meet in a safe public place to inspect items before exchanging money. Never pay in advance before seeing the product or property.
                  </p>
                </div>
              </div>
            </div>

            {/* Specifications / Category Attributes */}
            {listing.attributes && Object.keys(listing.attributes).length > 0 && (
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
                  Attributes & Specifications
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {Object.entries(listing.attributes).map(([key, val]) => (
                    <div key={key} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-[11px] font-medium text-slate-400 capitalize block">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </span>
                      <span className="text-xs font-bold text-slate-800 block mt-0.5">
                        {String(val)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Description */}
            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2">
                Description
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {listing.description}
              </p>
            </div>

            {/* On-Platform Inquiry Form */}
            <div className="pt-6 border-t border-slate-200 bg-slate-50 -mx-6 md:-mx-8 p-6 md:p-8 rounded-b-2xl">
              <h3 className="text-sm font-bold text-slate-900 mb-1">
                Send a Direct Message to {listing.sellerName}
              </h3>
              <p className="text-xs text-slate-500 mb-3">
                Inquiries are sent directly to the seller's dashboard inbox.
              </p>
              <form onSubmit={handleSendInquiry} className="flex gap-2">
                <input
                  type="text"
                  value={inquiryText}
                  onChange={(e) => setInquiryText(e.target.value)}
                  placeholder={`Hi ${listing.sellerName}, is this still available? Can we negotiate?`}
                  className="flex-1 bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="submit"
                  disabled={isSendingMessage || !inquiryText.trim()}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>

              {/* Report button */}
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setReportListingTarget(listing)}
                  className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1 transition-colors"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report suspicious listing</span>
                </button>
              </div>
            </div>

            {/* Similar Listings */}
            {similar.length > 0 && (
              <div className="pt-6">
                <h3 className="text-sm font-bold text-slate-900 mb-4">
                  Similar Listings in {listing.categoryName}
                </h3>
                <div className="listing-grid">
                  {similar.map((ad) => (
                    <ListingCard key={ad.id} listing={ad} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
