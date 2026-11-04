import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement } from '../types';
import { api } from '../lib/api';
import { ListingCard } from './ListingCard';
import { UGANDA_DISTRICTS, UGANDA_REGIONS } from './HeroSearch';
import { sortListingsByRecommendation } from '../lib/recommendations';
import { INITIAL_LISTINGS } from '../data/initialData';
import {
  Search,
  Filter,
  X,
  SlidersHorizontal,
  BookmarkPlus,
  RefreshCw,
  Sparkles,
  MapPin,
  Navigation,
  Compass
} from 'lucide-react';

export const SearchResultsView: React.FC = () => {
  const {
    searchState,
    setSearchState,
    resetSearch,
    categories,
    addSavedSearch,
    refreshDataCounter,
    currentUser,
    userLocation,
    locationSource,
    setUserLocation,
    detectGpsLocation,
    isDetectingGps
  } = useApp();

  const [listings, setListings] = useState<Advertisement[]>(() => {
    try {
      const cached = localStorage.getItem('findit_cached_listings');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map((item: Advertisement) => ({
            ...item,
            images: Array.isArray(item.images)
              ? item.images.map(img => (typeof img === 'string' ? img.replace('/src/assets/', '/assets/') : '/assets/images/hero_marketplace_uganda_1792597314940.jpg'))
              : ['/assets/images/hero_marketplace_uganda_1792597314940.jpg']
          }));
          return sortListingsByRecommendation(normalized, userLocation, searchState.sort);
        }
      }
    } catch {}
    return sortListingsByRecommendation(INITIAL_LISTINGS, userLocation, searchState.sort);
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  const fetchResults = async () => {
    if (listings.length === 0) {
      setIsLoading(true);
    }
    try {
      const data = await api.getListings({
        search: searchState.query,
        category: searchState.category,
        district: searchState.district,
        nearDistrict: userLocation,
        condition: searchState.condition,
        minPrice: searchState.minPrice,
        maxPrice: searchState.maxPrice,
        verifiedOnly: searchState.verifiedOnly,
        sort: searchState.sort
      }, currentUser);

      // Apply discovery recommendation priority (Featured first, products nearest to userLocation)
      const ranked = sortListingsByRecommendation(data, userLocation, searchState.sort);
      setListings(ranked);
    } catch (e) {
      // Silent error handling
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [
    searchState.query,
    searchState.category,
    searchState.district,
    searchState.condition,
    searchState.minPrice,
    searchState.maxPrice,
    searchState.verifiedOnly,
    searchState.sort,
    userLocation,
    refreshDataCounter
  ]);

  const hasActiveFilters =
    Boolean(searchState.query) ||
    Boolean(searchState.category) ||
    searchState.district !== 'all' ||
    searchState.condition !== 'all' ||
    searchState.minPrice !== undefined ||
    searchState.maxPrice !== undefined ||
    searchState.verifiedOnly;

  const handleSaveSearch = () => {
    const name = searchState.query
      ? `"${searchState.query}" in ${searchState.district === 'all' ? 'Uganda' : searchState.district}`
      : `Listings in ${searchState.district === 'all' ? 'All Districts' : searchState.district}`;

    addSavedSearch({
      name,
      query: searchState.query,
      category: searchState.category,
      district: searchState.district
    });
  };

  return (
    <div className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full min-w-0">
      {/* Top Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          {/* Main search text */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-5 relative">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchState.query}
              onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))}
              placeholder="Search by keywords, brand, model..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2 text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            {searchState.query && (
              <button
                onClick={() => setSearchState(prev => ({ ...prev, query: '' }))}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Dropdown */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-3">
            <select
              value={searchState.category}
              onChange={(e) => setSearchState(prev => ({ ...prev, category: e.target.value }))}
              aria-label="Filter listings by category"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600"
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
          <div className="col-span-1 sm:col-span-1 lg:col-span-2">
            <select
              value={searchState.district}
              onChange={(e) => setSearchState(prev => ({ ...prev, district: e.target.value }))}
              aria-label="Filter listings by district"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600 cursor-pointer"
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

          {/* Action buttons */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-2 flex items-center gap-2">
            <button
              onClick={() => setIsFilterDrawerOpen(!isFilterDrawerOpen)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                isFilterDrawerOpen || searchState.minPrice || searchState.maxPrice || searchState.verifiedOnly
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>

            <button
              onClick={handleSaveSearch}
              title="Save this search alert"
              className="p-2 border border-slate-200 hover:border-emerald-600 hover:text-emerald-700 rounded-xl text-slate-600 transition-colors"
            >
              <BookmarkPlus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Expandable Advanced Filter Panel */}
        {isFilterDrawerOpen && (
          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-4 animate-in slide-in-from-top-2 duration-150">
            {/* Condition */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Condition
              </label>
              <select
                value={searchState.condition}
                onChange={(e) => setSearchState(prev => ({ ...prev, condition: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-medium"
              >
                <option value="all">Any Condition</option>
                <option value="new">Brand New</option>
                <option value="used_like_new">Used - Like New</option>
                <option value="used_good">Used - Good</option>
                <option value="used_fair">Used - Fair</option>
              </select>
            </div>

            {/* Min Price */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Min Price (UGX)
              </label>
              <input
                type="number"
                value={searchState.minPrice || ''}
                onChange={(e) =>
                  setSearchState(prev => ({
                    ...prev,
                    minPrice: e.target.value ? Number(e.target.value) : undefined
                  }))
                }
                placeholder="e.g. 50000"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-medium"
              />
            </div>

            {/* Max Price */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Max Price (UGX)
              </label>
              <input
                type="number"
                value={searchState.maxPrice || ''}
                onChange={(e) =>
                  setSearchState(prev => ({
                    ...prev,
                    maxPrice: e.target.value ? Number(e.target.value) : undefined
                  }))
                }
                placeholder="e.g. 5000000"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-medium"
              />
            </div>

            {/* Verified & Sort */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Sort Order
              </label>
              <select
                value={searchState.sort}
                onChange={(e) => setSearchState(prev => ({ ...prev, sort: e.target.value as any }))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-medium"
              >
                <option value="relevance">Relevance & Promoted</option>
                <option value="newest">Newest First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="views">Most Viewed</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Active Filter Chips & Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-slate-900">
            {searchState.category
              ? categories.find(c => c.id === searchState.category)?.name
              : 'All Verified Listings'}
          </h2>
          <span className="text-xs text-slate-500 font-semibold tabular-nums">
            ({listings.length} results)
          </span>
          <div className="hidden md:flex items-center gap-1.5 text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
            <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
            <span>Nearest to <strong>{userLocation}</strong> • Featured products at top</span>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            onClick={resetSearch}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear all filters</span>
          </button>
        )}
      </div>

      {/* Listings Grid */}
      {isLoading ? (
        <div className="py-24 text-center">
          <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-slate-500">Searching active marketplace records...</p>
        </div>
      ) : listings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto">
          <Search className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900">No matching advertisements found</h3>
          <p className="text-xs text-slate-500 mt-1 mb-5 leading-relaxed">
            Try adjusting your search keywords, broadening the district selector, or removing price limits.
          </p>
          <div className="flex justify-center gap-3">
            <button
              onClick={resetSearch}
              className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors"
            >
              Reset Filters
            </button>
            <button
              onClick={handleSaveSearch}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors"
            >
              Save Alert for New Matches
            </button>
          </div>
        </div>
      ) : (
        <div className="listing-grid">
          {listings.map((ad) => (
            <ListingCard key={ad.id} listing={ad} />
          ))}
        </div>
      )}
    </div>
  );
};
