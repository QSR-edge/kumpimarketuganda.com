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
  ArrowRight
} from 'lucide-react';
import { ListingCard } from './ListingCard';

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

  const handleCall = () => {
    if (!listing) return;
    setIsPhoneRevealed(true);
    api.trackContact(listing.id, 'phone').catch(() => {});
    window.location.href = `tel:${listing.sellerPhone}`;
  };

  const handleWhatsApp = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'whatsapp').catch(() => {});
    const cleanPhone = (listing.sellerWhatsapp || listing.sellerPhone).replace(/[^0-9]/g, '');
    const text = encodeURIComponent(`Hello ${listing.sellerName}, I am contacting you regarding your listing "${listing.title}" on Kumpi Market Uganda. Is it still available?`);
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleShare = () => {
    if (!listing) return;
    navigator.clipboard.writeText(window.location.href);
    api.trackContact(listing.id, 'share').catch(() => {});
    addToast('Listing link copied to clipboard!', 'success');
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
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span>{listing?.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span>{listing?.subcategory}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
              title="Share listing"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => listing && toggleFavorite(listing.id)}
              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition-colors"
              title="Save to favorites"
            >
              <Heart className={`w-4 h-4 ${favorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
            <button
              onClick={() => setSelectedListingId(null)}
              className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
              title="Close modal"
            >
              <X className="w-5 h-5" />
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
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{listing.district}{listing.town ? `, ${listing.town}` : ''}</span>
                  </div>

                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
                    {listing.title}
                  </h1>

                  <div className="mt-4 pb-4 border-b border-slate-100">
                    <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      UGX {listing.price.toLocaleString()}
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
                          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Chat on WhatsApp</span>
                        </button>
                      )}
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
