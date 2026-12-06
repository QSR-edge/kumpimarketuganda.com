import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { WantedRequest } from '../types';
import { api } from '../lib/api';
import { UGANDA_DISTRICTS, UGANDA_REGIONS } from './HeroSearch';
import {
  Bell,
  PlusCircle,
  MapPin,
  Tag,
  Phone,
  MessageCircle,
  Clock,
  CheckCircle2,
  X,
  Lock
} from 'lucide-react';
import { RestrictionAppealBanner } from './RestrictionAppealBanner';

export const WantedRequestsView: React.FC = () => {
  const {
    categories,
    currentUser,
    needsOnboarding,
    addToast,
    refreshDataCounter,
    openLoginModal,
    setAuthModalMode,
    setIsAuthModalOpen
  } = useApp();
  const [wantedList, setWantedList] = useState<WantedRequest[]>(() => {
    try {
      const cached = localStorage.getItem('findit_cached_wanted');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formDistrict, setFormDistrict] = useState('Kampala');
  const [budgetUgx, setBudgetUgx] = useState('');
  const [contactPhone, setContactPhone] = useState(currentUser?.phone || currentUser?.whatsapp || '');

  useEffect(() => {
    if (currentUser?.phone || currentUser?.whatsapp) {
      setContactPhone(currentUser.phone || currentUser.whatsapp || '');
    }
  }, [currentUser]);

  const loadRequests = async () => {
    if (wantedList.length === 0) {
      setIsLoading(true);
    }
    try {
      const data = await api.getWantedRequests({
        district: selectedDistrict,
        categoryId: selectedCategory
      });
      setWantedList(data);
      if (selectedDistrict === 'all' && !selectedCategory && Array.isArray(data)) {
        try {
          localStorage.setItem('findit_cached_wanted', JSON.stringify(data));
        } catch {}
      }
    } catch (e) {
      // Silent error handling
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, [selectedDistrict, selectedCategory, refreshDataCounter]);

  const handleOpenWantedModal = () => {
    if (!currentUser) {
      addToast('Please sign in or create an account to post a Wanted Request', 'info');
      openLoginModal();
      return;
    }
    if (needsOnboarding && currentUser.role !== 'admin') {
      addToast('Please complete your one-time registration first.', 'info');
      setAuthModalMode('complete_onboarding');
      setIsAuthModalOpen(true);
      return;
    }
    if (currentUser.role !== 'admin' && (currentUser.accountStatus === 'banned' || currentUser.accountStatus === 'suspended')) {
      addToast('Your account is currently restricted. Submit an appeal or contact support for assistance.', 'error');
      return;
    }
    if (currentUser.role !== 'admin' && currentUser.permissions?.canPostWanted === false) {
      addToast('Posting Wanted Requests is restricted on your account.', 'error');
      return;
    }
    setIsModalOpen(true);
  };

  const handleCreateWanted = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !formCategory || !formDistrict) {
      addToast('Please fill in title, category, and district', 'error');
      return;
    }

    if (!currentUser) {
      addToast('Please sign in to post a wanted request', 'info');
      openLoginModal();
      return;
    }
    if (needsOnboarding && currentUser.role !== 'admin') {
      addToast('Please complete your one-time registration first.', 'info');
      setAuthModalMode('complete_onboarding');
      setIsAuthModalOpen(true);
      return;
    }
    if (currentUser.role !== 'admin' && (currentUser.accountStatus === 'banned' || currentUser.accountStatus === 'suspended')) {
      addToast('Your account is restricted and cannot submit requests.', 'error');
      return;
    }
    if (currentUser.role !== 'admin' && currentUser.permissions?.canPostWanted === false) {
      addToast('Posting Wanted Requests is restricted on your account.', 'error');
      return;
    }

    try {
      const finalPhone = contactPhone.trim() || currentUser.phone || currentUser.whatsapp || '+256 700 000 000';
      await api.createWantedRequest(
        {
          title: title.trim(),
          description: description.trim(),
          categoryId: formCategory,
          district: formDistrict,
          budgetUgx: budgetUgx ? Number(budgetUgx) : undefined,
          buyerPhone: finalPhone,
          buyerWhatsapp: finalPhone
        },
        currentUser
      );
      addToast('Your Buyer Wanted Request is published! Relevant sellers can contact you.', 'success');
      setIsModalOpen(false);
      setTitle('');
      setDescription('');
      setBudgetUgx('');
      loadRequests();
    } catch (err: any) {
      addToast(err.message || 'Failed to submit request', 'error');
    }
  };

  const isRestrictedFromWanted = Boolean(
    currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostWanted === false)
  );
  const isRestrictedFromContacting = Boolean(
    currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canContactSellers === false)
  );

  const handleContactBuyer = (req: WantedRequest, channel: 'phone' | 'whatsapp') => {
    if (isRestrictedFromContacting) {
      addToast('Contacting buyers/sellers by phone or WhatsApp is currently restricted on your account.', 'error');
      return;
    }
    if (channel === 'phone') {
      window.location.href = `tel:${req.buyerPhone}`;
    } else {
      const cleanPhone = (req.buyerWhatsapp || req.buyerPhone).replace(/[^0-9]/g, '');
      const text = encodeURIComponent(`Hello ${req.buyerName}, I am contacting you regarding your Wanted request on Kumpi Market: "${req.title}". I have what you are looking for.`);
      window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-5 lg:px-8 py-4 sm:py-5 w-full min-w-0">
      <div className="mb-4">
        <RestrictionAppealBanner />
      </div>

      {/* Compact Header Banner */}
      <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 mb-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3.5 border border-slate-800">
        <div>
          <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block mb-0.5">
            Buyer Intent · Direct Leads
          </span>
          <h1 className="text-lg sm:text-2xl font-extrabold text-white">
            Buyer Wanted Requests
          </h1>
          <p className="text-xs text-slate-300 max-w-xl mt-1 leading-relaxed">
            Post what you need with your budget and district. Verified sellers and suppliers contact you directly.
          </p>
        </div>

        <button
          onClick={handleOpenWantedModal}
          className={`min-h-[40px] px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
            isRestrictedFromWanted
              ? 'bg-slate-700 text-slate-300 border border-slate-600'
              : 'bg-emerald-700 hover:bg-emerald-800 text-white'
          }`}
          title={isRestrictedFromWanted ? 'Posting Wanted Requests is restricted on your account' : 'Post a Wanted Request'}
        >
          {isRestrictedFromWanted ? <Lock className="w-4 h-4 text-rose-400" /> : <PlusCircle className="w-4 h-4" />}
          <span>{isRestrictedFromWanted ? 'Wanted Posting Restricted' : 'Post a Wanted Request'}</span>
        </button>
      </div>

      {/* Filter Row */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 mb-4 bg-white p-3 sm:p-3.5 rounded-xl border border-slate-300 w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto min-w-0">
          <select
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value)}
            className="w-full sm:w-auto min-w-0 min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer"
          >
            <option value="all">All Uganda / Districts</option>
            {UGANDA_REGIONS.map((group) => (
              <optgroup key={group.region} label={group.region}>
                {group.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full sm:w-auto min-w-0 min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer"
          >
            <option value="">All Categories</option>
            {categories
              .filter((c) => c && typeof c.name === 'string' && c.name.trim().length > 0)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>

        <span className="text-xs text-slate-800 font-bold tabular-nums">
          {wantedList.length} active wanted leads
        </span>
      </div>

      {/* Requests Feed */}
      {isLoading ? (
        <div className="py-20 text-center text-xs text-slate-700 font-bold">Loading buyer requests...</div>
      ) : wantedList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto">
          <Bell className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900">No active wanted requests found</h3>
          <p className="text-xs text-slate-700 mt-1 mb-4 font-medium">
            Be the first to post what you need, and local sellers will reach out.
          </p>
          <button
            onClick={handleOpenWantedModal}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold cursor-pointer"
          >
            Create Wanted Request
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {wantedList.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 hover:border-slate-300 hover:shadow-sm transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 font-semibold">
                  <span className="text-emerald-800 font-bold">{req.categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-0.5">
                    <MapPin className="w-3 h-3 text-slate-600" />
                    {req.district}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-0.5">
                    <Clock className="w-3 h-3 text-slate-600" />
                    {new Date(req.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900">{req.title}</h3>
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">{req.description}</p>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-700 font-medium">
                    Buyer: <strong className="text-slate-900 font-bold">{req.buyerName}</strong>
                  </span>
                  {req.budgetUgx && (
                    <span className="text-xs font-extrabold text-slate-900 tabular-nums bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200">
                      Budget: UGX {req.budgetUgx.toLocaleString()}
                    </span>
                  )}
                </div>
              </div>

              {/* Action buttons for Sellers to contact Buyer */}
              <div className="flex sm:flex-col items-center sm:items-end gap-2.5 shrink-0">
                <button
                  onClick={() => handleContactBuyer(req, 'phone')}
                  className={`w-full min-h-[40px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isRestrictedFromContacting
                      ? 'bg-slate-200 text-slate-500 border border-slate-300'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  {isRestrictedFromContacting ? (
                    <Lock className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{isRestrictedFromContacting ? 'Call Restricted' : 'Call Buyer'}</span>
                </button>

                <button
                  onClick={() => handleContactBuyer(req, 'whatsapp')}
                  className={`w-full min-h-[40px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isRestrictedFromContacting
                      ? 'bg-slate-100 text-slate-500 border border-slate-300'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {isRestrictedFromContacting ? (
                    <Lock className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <MessageCircle className="w-3.5 h-3.5" />
                  )}
                  <span>{isRestrictedFromContacting ? 'WhatsApp Restricted' : 'WhatsApp'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Post Wanted Request Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 my-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-base font-bold text-slate-900">Post a Buyer Wanted Request</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {isRestrictedFromWanted ? (
              <div className="p-5 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-3">
                <Lock className="w-8 h-8 text-rose-600 mx-auto" />
                <p className="text-sm font-black text-rose-950">Posting Wanted Requests Restricted</p>
                <p className="text-xs text-rose-800">
                  Your account permission to post Wanted Requests was disabled by an administrator. Submit an appeal from the restriction banner to request restoration.
                </p>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            ) : (
            <form onSubmit={handleCreateWanted} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-800 block mb-1">
                  What are you looking for? *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Need 40 bags of dry white maize or used Dell Core i7"
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-800 block mb-1">Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs sm:text-sm font-medium"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-800 block mb-1">District *</label>
                  <select
                    value={formDistrict}
                    onChange={(e) => setFormDistrict(e.target.value)}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs sm:text-sm font-medium cursor-pointer"
                  >
                    {UGANDA_REGIONS.map((group) => (
                      <optgroup key={group.region} label={group.region}>
                        {group.districts.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-800 block mb-1">
                  Your Phone / WhatsApp Number for Sellers *
                </label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="e.g. +256 772 123 456 or 0701234567"
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-800 block mb-1">
                  Budget (UGX, Optional)
                </label>
                <input
                  type="number"
                  value={budgetUgx}
                  onChange={(e) => setBudgetUgx(e.target.value)}
                  placeholder="e.g. 1500000"
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs sm:text-sm font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-800 block mb-1">
                  Specific Requirements or Details
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide specifications, required delivery timeline, inspection terms..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs sm:text-sm font-medium"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm cursor-pointer"
                >
                  Publish Wanted Request
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
