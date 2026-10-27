import React from 'react';
import { useApp } from '../context/AppContext';
import { Search, MapPin, Tag, ArrowRight, PlusCircle, MessageCircle, ShieldCheck } from 'lucide-react';

import { UGANDA_DISTRICTS, UGANDA_REGIONS, ALL_DISTRICTS } from '../data/districts';

export { UGANDA_DISTRICTS, UGANDA_REGIONS, ALL_DISTRICTS };

export const HeroSearch: React.FC = () => {
  const {
    categories,
    searchState,
    setSearchState,
    setCurrentView,
    userLocation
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
    <section className="relative bg-slate-900 text-white overflow-hidden py-12 md:py-16">
      {/* Background Subtle Gradient & Scrim */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 opacity-95 pointer-events-none" />
      <div
        className="absolute inset-0 opacity-15 bg-cover bg-center mix-blend-overlay pointer-events-none"
        style={{ backgroundImage: `url('/src/assets/images/hero_marketplace_uganda_1792597314940.jpg')` }}
      />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Official Brand Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 text-xs font-bold mb-4 shadow-sm">
          <img
            src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
            alt="Kumpi Market Uganda Logo"
            className="w-5 h-5 object-contain rounded"
          />
          <span>Kumpi Market Uganda • Buy &amp; Sell. Connect. Grow.</span>
        </div>

        {/* Headline */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white max-w-3xl mx-auto text-balance">
          Buy &amp; Sell. Connect. Grow.
        </h1>
        <p className="mt-3 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto font-normal">
          Anyone can post • Buyers connect directly with sellers across Uganda with zero middleman markups.
        </p>

        {/* Search Bar Form */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-8 bg-white p-2.5 sm:p-3 rounded-2xl shadow-2xl max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 text-slate-800"
        >
          {/* Keyword Input */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-5 flex items-center px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus-within:border-emerald-600 focus-within:bg-white transition-colors">
            <Search className="w-5 h-5 text-slate-400 shrink-0 mr-2.5" />
            <input
              type="text"
              value={searchState.query}
              onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))}
              placeholder="What are you looking for? (e.g. Laptop, Cow, Plot)"
              className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none"
            />
          </div>

          {/* Category Dropdown */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-3 flex items-center px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus-within:border-emerald-600 focus-within:bg-white transition-colors">
            <Tag className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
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
          <div className="col-span-1 sm:col-span-1 lg:col-span-2 flex items-center px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus-within:border-emerald-600 focus-within:bg-white transition-colors">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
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
              className="w-full h-full min-h-[44px] flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-md transition-all cursor-pointer whitespace-nowrap"
            >
              <span>Search</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Popular Quick Suggestions (Functional button tabs) */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
          <span className="text-slate-400 font-medium">Quick Discovery:</span>
          <button
            onClick={() => handleQuickSuggestion('MacBook', 'cat_electronics', 'Kampala')}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            📍 Kampala: MacBook Pro
          </button>
          <button
            onClick={() => handleQuickSuggestion('Tractor', 'cat_vehicles', 'Lira')}
            className="px-2.5 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 transition-colors cursor-pointer"
          >
            📍 Lira: Farm Tractor
          </button>
          <button
            onClick={() => handleQuickSuggestion('Sunflower', 'cat_agriculture', 'Lira')}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            📍 Lira: Sunflower Seeds
          </button>
          <button
            onClick={() => handleQuickSuggestion('Toyota RAV4', 'cat_vehicles', 'Kampala')}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            📍 Kampala: Toyota RAV4
          </button>
          <button
            onClick={() => handleQuickSuggestion('Coffee Beans', 'cat_agriculture', 'Mbarara')}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            Organic Coffee
          </button>
        </div>

        {/* Official Poster 5 Core Pillars */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-5 gap-2.5 max-w-4xl mx-auto">
          <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <PlusCircle className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold text-white">Post Your Ad</span>
            <span className="text-[10px] text-slate-400">Easy 2-min post</span>
          </div>

          <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <Search className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold text-white">Find What You Need</span>
            <span className="text-[10px] text-slate-400">Across 136+ districts</span>
          </div>

          <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-8 h-8 rounded-full bg-sky-500 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <MessageCircle className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold text-white">Contact Sellers</span>
            <span className="text-[10px] text-slate-400">Direct phone &amp; WhatsApp</span>
          </div>

          <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold text-white">Deal Directly</span>
            <span className="text-[10px] text-slate-400">No middleman fees</span>
          </div>

          <div className="col-span-2 sm:col-span-1 flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <div className="w-8 h-8 rounded-full bg-rose-600 flex items-center justify-center text-white mb-1.5 shadow-xs">
              <MapPin className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold text-white">Across Uganda</span>
            <span className="text-[10px] text-slate-400">All regions covered</span>
          </div>
        </div>
      </div>
    </section>
  );
};
