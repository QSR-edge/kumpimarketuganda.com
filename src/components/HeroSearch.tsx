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
    setCurrentView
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
    <section className="relative text-white py-4 sm:py-6 bg-[#022c22] border-b border-emerald-900">
      <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 text-center w-full min-w-0">
        {/* Compact Headline & Value Line */}
        <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
          Buy &amp; Sell Directly Across Uganda
        </h1>
        <p className="mt-1 text-xs sm:text-[13px] text-emerald-100/90 font-medium">
          135+ districts · Direct seller phone &amp; WhatsApp · Zero commission
        </p>

        {/* Crisp Search Bar Form */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-3.5 bg-white p-2 sm:p-2.5 rounded-xl border border-emerald-950/30 shadow-md max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 text-slate-900"
        >
          {/* Keyword Input */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-5 flex items-center min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-300 focus-within:border-emerald-700 focus-within:bg-white transition-colors min-w-0">
            <Search className="w-4 h-4 text-slate-500 shrink-0 mr-2" />
            <input
              type="text"
              value={searchState.query}
              onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))}
              placeholder="Search items (e.g. Laptop, Cow, Plot)..."
              className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          {/* Category Dropdown */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-3 flex items-center min-h-[42px] px-2.5 rounded-lg bg-slate-50 border border-slate-300 focus-within:border-emerald-700 focus-within:bg-white transition-colors min-w-0">
            <Tag className="w-3.5 h-3.5 text-slate-500 shrink-0 mr-1.5" />
            <select
              value={searchState.category}
              onChange={(e) => setSearchState(prev => ({ ...prev, category: e.target.value }))}
              aria-label="Filter by category"
              className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none truncate cursor-pointer"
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
          <div className="col-span-1 sm:col-span-1 lg:col-span-2 flex items-center min-h-[42px] px-2.5 rounded-lg bg-slate-50 border border-slate-300 focus-within:border-emerald-700 focus-within:bg-white transition-colors min-w-0">
            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mr-1.5" />
            <select
              value={searchState.district}
              onChange={(e) => setSearchState(prev => ({ ...prev, district: e.target.value }))}
              aria-label="Filter by district"
              className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none truncate cursor-pointer"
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
              className="w-full min-h-[42px] flex items-center justify-center gap-1.5 px-3 rounded-lg font-bold text-xs sm:text-sm text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Search</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {/* Clean Quick Search Shortcuts */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-emerald-100">
          <span className="font-semibold text-emerald-300 mr-0.5">Popular:</span>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('MacBook', 'cat_electronics', 'Kampala')}
            className="px-2.5 py-1 rounded-md border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Kampala · MacBook
          </button>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('Tractor', 'cat_vehicles', 'Lira')}
            className="px-2.5 py-1 rounded-md border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Lira · Tractor
          </button>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('Sunflower', 'cat_agriculture', 'Lira')}
            className="px-2.5 py-1 rounded-md border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Lira · Sunflower
          </button>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('Toyota RAV4', 'cat_vehicles', 'Kampala')}
            className="px-2.5 py-1 rounded-md border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Kampala · RAV4
          </button>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('Coffee Beans', 'cat_agriculture', 'Mbarara')}
            className="px-2.5 py-1 rounded-md border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Mbarara · Coffee
          </button>
        </div>
      </div>
    </section>
  );
};
