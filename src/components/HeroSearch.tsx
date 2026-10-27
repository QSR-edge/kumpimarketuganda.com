import React from 'react';
import { useApp } from '../context/AppContext';
import { Search, MapPin, Tag, ArrowRight } from 'lucide-react';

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
    <section className="relative bg-slate-900 text-white overflow-hidden py-14 md:py-20">
      {/* Background Subtle Gradient & Scrim */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 opacity-95 pointer-events-none" />
      <div
        className="absolute inset-0 opacity-15 bg-cover bg-center mix-blend-overlay pointer-events-none"
        style={{ backgroundImage: `url('/src/assets/images/hero_marketplace_uganda_1792597314940.jpg')` }}
      />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Headline */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white max-w-3xl mx-auto text-balance">
          Find What You Need. Connect With the Right Seller.
        </h1>
        <p className="mt-3.5 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto font-normal">
          Discover products, vehicles, agriculture, property, and services across Uganda. No middleman store markups — direct seller contact.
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
      </div>
    </section>
  );
};
