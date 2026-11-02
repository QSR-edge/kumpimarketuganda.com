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
    <section className="relative bg-slate-900 text-white overflow-hidden py-5 sm:py-7 md:py-9">
      {/* Background Subtle Gradient & Scrim */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 opacity-95 pointer-events-none" />
      <div
        className="absolute inset-0 opacity-15 bg-cover bg-center mix-blend-overlay pointer-events-none"
        style={{ backgroundImage: `url('/assets/images/hero_marketplace_uganda_1792597314940.jpg')` }}
      />

      <div className="relative max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 text-center">
        {/* Official Brand Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 text-xs font-bold mb-2.5 sm:mb-3 shadow-2xs">
          <img
            src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
            alt="Kumpi Market Uganda Logo"
            className="w-4 h-4 object-contain rounded"
          />
          <span>Kumpi Market Uganda • Buy &amp; Sell. Connect. Grow.</span>
        </div>

        {/* Headline */}
        <h1 className="text-xl xs:text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white max-w-3xl mx-auto text-balance leading-tight">
          Buy &amp; Sell. Connect. Grow.
        </h1>
        <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto font-normal leading-normal">
          Anyone can post • Connect directly with buyers &amp; sellers across Uganda with zero commission.
        </p>

        {/* Search Bar Form */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-4 sm:mt-5 bg-white p-2 rounded-xl shadow-xl max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 text-slate-800"
        >
          {/* Keyword Input */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-5 flex items-center px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 focus-within:border-emerald-600 focus-within:bg-white transition-colors">
            <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
            <input
              type="text"
              value={searchState.query}
              onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))}
              placeholder="What are you looking for? (e.g. Laptop, Cow, Plot)"
              className="w-full bg-transparent text-xs sm:text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none"
            />
          </div>

          {/* Category Dropdown */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-3 flex items-center px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 focus-within:border-emerald-600 focus-within:bg-white transition-colors">
            <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-1.5" />
            <select
              value={searchState.category}
              onChange={(e) => setSearchState(prev => ({ ...prev, category: e.target.value }))}
              aria-label="Filter by category"
              className="w-full bg-transparent text-xs sm:text-sm font-medium text-slate-800 focus:outline-none truncate cursor-pointer"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* District Dropdown */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-2 flex items-center px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 focus-within:border-emerald-600 focus-within:bg-white transition-colors">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-1.5" />
            <select
              value={searchState.district}
              onChange={(e) => setSearchState(prev => ({ ...prev, district: e.target.value }))}
              aria-label="Filter by district"
              className="w-full bg-transparent text-xs sm:text-sm font-medium text-slate-800 focus:outline-none truncate cursor-pointer"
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
          </div>

          {/* Search Button */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-2">
            <button
              type="submit"
              className="w-full h-full min-h-[38px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs sm:text-sm text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <span>Search</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {/* Popular Quick Suggestions (Functional button tabs) */}
        <div className="mt-3 sm:mt-5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-xs text-slate-300">
          <span className="text-slate-400 font-medium text-xs">Quick Discovery:</span>
          <button
            onClick={() => handleQuickSuggestion('MacBook', 'cat_electronics', 'Kampala')}
            className="px-2.5 py-1 rounded-md text-xs bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            📍 Kampala: MacBook Pro
          </button>
          <button
            onClick={() => handleQuickSuggestion('Tractor', 'cat_vehicles', 'Lira')}
            className="px-2.5 py-1 rounded-md text-xs bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 transition-colors cursor-pointer"
          >
            📍 Lira: Farm Tractor
          </button>
          <button
            onClick={() => handleQuickSuggestion('Sunflower', 'cat_agriculture', 'Lira')}
            className="px-2.5 py-1 rounded-md text-xs bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            📍 Lira: Sunflower Seeds
          </button>
          <button
            onClick={() => handleQuickSuggestion('Toyota RAV4', 'cat_vehicles', 'Kampala')}
            className="px-2.5 py-1 rounded-md text-xs bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            📍 Kampala: Toyota RAV4
          </button>
          <button
            onClick={() => handleQuickSuggestion('Coffee Beans', 'cat_agriculture', 'Mbarara')}
            className="px-2.5 py-1 rounded-md text-xs bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            Organic Coffee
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
        <div className="mt-4 sm:mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setIsPricingOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-bold transition-all shadow-sm cursor-pointer group"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform" />
            <span>Explore All 6 Visibility Packages (Standard, Featured, Boosted, Urgent, Business Pro)</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </button>
        </div>
      </div>
    </section>
  );
};
