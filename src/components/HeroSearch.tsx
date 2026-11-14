import React from 'react';
import { useApp } from '../context/AppContext';
import { Search, MapPin, Tag, ArrowRight, PlusCircle, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';

import { UGANDA_DISTRICTS, UGANDA_REGIONS, ALL_DISTRICTS } from '../data/districts';

export { UGANDA_DISTRICTS, UGANDA_REGIONS, ALL_DISTRICTS };

export const HeroSearch: React.FC = () => {
  const {
    categories,
    searchState,
    setSearchState,
    setCurrentView,
    userLocation,
    setIsPricingOpen
  } = useApp();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentView('search');
  };

  const handleQuickSuggestion = (term: string, catId?: string, district?: string) => {
    setSearchState(prev => ({
      ...prev,
      query: term,
      category: catId || prev.category,
      district: district || prev.district
    }));
    setCurrentView('search');
  };

  return (
    <section
      className="relative text-white overflow-hidden py-5 sm:py-7 md:py-9 shadow-md"
      style={{
        backgroundColor: '#022c22',
        background: 'linear-gradient(135deg, #022c22 0%, #064e3b 45%, #0f172a 100%)'
      }}
    >
      {/* Background Subtle Texture Image (low opacity, no washed-out mix-blend) */}
      <div
        className="absolute inset-0 opacity-10 bg-cover bg-center pointer-events-none"
        style={{
          backgroundImage: `url('/assets/images/hero_marketplace_uganda_1792597314940.jpg')`,
          filter: 'brightness(0.6)'
        }}
      />
      {/* Dark vignette gradient overlay for guaranteed text legibility */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 pointer-events-none" />

      <div className="relative max-w-5xl mx-auto px-2.5 sm:px-6 lg:px-8 text-center z-10 w-full min-w-0">
        {/* Official Brand Badge */}
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-400/50 text-emerald-200 text-[10px] font-bold mb-2 shadow-sm max-w-full min-w-0 overflow-hidden">
          <img
            src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
            alt="Kumpi Market Uganda Logo"
            className="w-3.5 h-3.5 object-contain rounded shrink-0"
          />
          <span className="truncate min-w-0">Kumpi Market Uganda • Buy &amp; Sell</span>
        </div>

        {/* Headline */}
        <h1 className="text-lg xs:text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-white max-w-3xl mx-auto text-balance leading-tight drop-shadow-sm">
          Buy &amp; Sell. Connect. Grow.
        </h1>
        <p className="mt-1 text-[10px] sm:text-xs text-emerald-100 max-w-xl mx-auto font-medium leading-normal drop-shadow-xs">
          Anyone can post • Connect directly with buyers &amp; sellers across Uganda with zero commission.
        </p>

        {/* Search Bar Form */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-3 sm:mt-4 bg-white p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl shadow-xl max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-1.5 text-slate-800 border border-emerald-500/20"
        >
          {/* Keyword Input */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-5 flex items-center px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-1 focus-within:ring-emerald-500/20 transition-all min-w-0">
            <Search className="w-3.5 h-3.5 text-emerald-700 shrink-0 mr-1.5" />
            <input
              type="text"
              value={searchState.query}
              onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))}
              placeholder="Search items (e.g. Laptop, Cow, Plot)..."
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          {/* Category Dropdown */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-3 flex items-center px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-300 focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-1 focus-within:ring-emerald-500/20 transition-all min-w-0">
            <Tag className="w-3 h-3 text-emerald-700 shrink-0 mr-1" />
            <select
              value={searchState.category}
              onChange={(e) => setSearchState(prev => ({ ...prev, category: e.target.value }))}
              aria-label="Filter by category"
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-900 focus:outline-none truncate cursor-pointer"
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

          {/* District Dropdown */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-2 flex items-center px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-300 focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-1 focus-within:ring-emerald-500/20 transition-all min-w-0">
            <MapPin className="w-3 h-3 text-emerald-700 shrink-0 mr-1" />
            <select
              value={searchState.district}
              onChange={(e) => setSearchState(prev => ({ ...prev, district: e.target.value }))}
              aria-label="Filter by district"
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-900 focus:outline-none truncate cursor-pointer"
            >
              <option value="all">All Uganda</option>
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
          </div>

          {/* Search Button */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-2 min-w-0">
            <button
              type="submit"
              className="w-full h-full min-h-[36px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-sm transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
              style={{ backgroundColor: '#059669', color: '#ffffff' }}
            >
              <span>Search</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {/* Popular Quick Suggestions (Functional button tabs) */}
        <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center justify-center gap-1 text-[9.5px] text-emerald-100">
          <span className="text-emerald-200 font-semibold text-[9.5px] drop-shadow-xs">Quick:</span>
          <button
            onClick={() => handleQuickSuggestion('MacBook', 'cat_electronics', 'Kampala')}
            className="px-2 py-0.5 rounded text-[9.5px] bg-white/20 hover:bg-white/30 text-white font-medium border border-white/25 transition-colors cursor-pointer drop-shadow-xs"
          >
            📍 Kampala: MacBook
          </button>
          <button
            onClick={() => handleQuickSuggestion('Tractor', 'cat_vehicles', 'Lira')}
            className="px-2 py-0.5 rounded text-[9.5px] bg-emerald-500/30 hover:bg-emerald-500/40 text-emerald-200 border border-emerald-400/50 transition-colors cursor-pointer font-bold drop-shadow-xs"
          >
            📍 Lira: Tractor
          </button>
          <button
            onClick={() => handleQuickSuggestion('Sunflower', 'cat_agriculture', 'Lira')}
            className="px-2 py-0.5 rounded text-[9.5px] bg-white/20 hover:bg-white/30 text-white font-medium border border-white/25 transition-colors cursor-pointer drop-shadow-xs"
          >
            📍 Lira: Sunflower
          </button>
          <button
            onClick={() => handleQuickSuggestion('Toyota RAV4', 'cat_vehicles', 'Kampala')}
            className="px-2 py-0.5 rounded text-[9.5px] bg-white/20 hover:bg-white/30 text-white font-medium border border-white/25 transition-colors cursor-pointer drop-shadow-xs"
          >
            📍 Kampala: RAV4
          </button>
          <button
            onClick={() => handleQuickSuggestion('Coffee Beans', 'cat_agriculture', 'Mbarara')}
            className="px-2 py-0.5 rounded text-[9.5px] bg-white/20 hover:bg-white/30 text-white font-medium border border-white/25 transition-colors cursor-pointer drop-shadow-xs"
          >
            Coffee
          </button>
        </div>

        {/* Official Poster 5 Core Pillars (hidden on phone mode to balance the UI) */}
        <div className="hidden sm:grid mt-4 sm:mt-7 pt-3 sm:pt-5 border-t border-slate-800/80 sm:grid-cols-5 gap-2 sm:gap-2.5 max-w-4xl mx-auto">
          <div className="flex flex-col items-center text-center p-2 sm:p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <span className="text-xs font-bold text-white">Post Your Ad</span>
            <span className="text-[10px] text-slate-400 leading-tight">Easy 2-min post</span>
          </div>

          <div className="flex flex-col items-center text-center p-2 sm:p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-500 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <span className="text-xs font-bold text-white">Find What You Need</span>
            <span className="text-[10px] text-slate-400 leading-tight">Across 136+ districts</span>
          </div>

          <div className="flex flex-col items-center text-center p-2 sm:p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-sky-500 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <span className="text-xs font-bold text-white">Contact Sellers</span>
            <span className="text-[10px] text-slate-400 leading-tight">Direct phone &amp; WhatsApp</span>
          </div>

          <div className="flex flex-col items-center text-center p-2 sm:p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-purple-600 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <span className="text-xs font-bold text-white">Deal Directly</span>
            <span className="text-[10px] text-slate-400 leading-tight">No middleman fees</span>
          </div>

          <div className="col-span-2 sm:col-span-1 flex flex-col items-center text-center p-2 sm:p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-rose-600 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <span className="text-xs font-bold text-white">Across Uganda</span>
            <span className="text-[10px] text-slate-400 leading-tight">All regions covered</span>
          </div>
        </div>

        {/* Visibility Packages Quick Bar */}
        <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPricingOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white text-[10px] sm:text-xs font-bold transition-all shadow-xs cursor-pointer max-w-full text-center group"
          >
            <Sparkles className="w-3 h-3 text-amber-400 group-hover:scale-110 transition-transform shrink-0" />
            <span className="sm:hidden">Explore Visibility Packages (from UGX 5,000)</span>
            <span className="hidden sm:inline">Explore All 6 Visibility Packages (Standard, Featured, Boosted, Urgent, Business Pro)</span>
            <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        </div>
      </div>
    </section>
  );
};
