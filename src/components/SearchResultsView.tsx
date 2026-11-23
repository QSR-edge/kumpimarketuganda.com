import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement } from '../types';
import { api, isMockListingId } from '../lib/api';
import { ListingCard } from './ListingCard';
import { UGANDA_DISTRICTS, UGANDA_REGIONS } from './HeroSearch';
import { sortListingsByRecommendation } from '../lib/recommendations';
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
  Compass,
  ChevronLeft,
  ChevronRight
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
          const normalized = parsed
            .filter((item: Advertisement) => item && !isMockListingId(item.id))
            .map((item: Advertisement) => ({
              ...item,
              images: Array.isArray(item.images)
                ? item.images.map(img => (typeof img === 'string' ? img.replace('/src/assets/', '/assets/') : '/assets/images/hero_marketplace_uganda_1792597314940.jpg'))
                : ['/assets/images/hero_marketplace_uganda_1792597314940.jpg']
            }));
          return sortListingsByRecommendation(normalized, userLocation, searchState.sort);
        }
      }
    } catch {}
    return [];
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [windowWidth, setWindowWidth] = useState<number>(() => (typeof window !== 'undefined' ? window.innerWidth : 1200));

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 4 rows downward: 6 on big screen (24), 4 on medium screen (16), 2 on phone screen (8)
  const itemsPerPage = windowWidth >= 1200 ? 24 : windowWidth >= 768 ? 16 : 8;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchState.query, searchState.category, searchState.district, searchState.minPrice, searchState.maxPrice, searchState.sort]);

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
    <div className="w-full bg-[#fff7ed] min-h-[calc(100vh-64px)] pb-12">
      <div className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 py-4 sm:py-6 w-full min-w-0">
        {/* Top Search & Filter Bar */}
        <div className="bg-white/95 rounded-2xl border border-orange-200 p-3.5 sm:p-5 shadow-2xs mb-5 border-t-4 border-t-orange-400">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3 items-center w-full min-w-0">
            {/* Main search text */}
            <div className="col-span-1 sm:col-span-2 lg:col-span-5 relative min-w-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-orange-600" />
              <input
                type="text"
                value={searchState.query}
                onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))}
                placeholder="Search by keywords, brand, model..."
                className="w-full min-w-0 min-h-[42px] bg-white border border-orange-300 rounded-xl pl-10 pr-9 py-2.5 text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-orange-500 focus:bg-white"
              />
            {searchState.query && (
              <button
                onClick={() => setSearchState(prev => ({ ...prev, query: '' }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Dropdown */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-3 min-w-0">
            <select
              value={searchState.category}
              onChange={(e) => setSearchState(prev => ({ ...prev, category: e.target.value }))}
              aria-label="Filter listings by category"
              className="w-full min-w-0 min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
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
          <div className="col-span-1 sm:col-span-1 lg:col-span-2 min-w-0">
            <select
              value={searchState.district}
              onChange={(e) => setSearchState(prev => ({ ...prev, district: e.target.value }))}
              aria-label="Filter listings by district"
              className="w-full min-w-0 min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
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
          <div className="col-span-1 sm:col-span-2 lg:col-span-2 flex items-center gap-2 min-w-0">
            <button
              onClick={() => setIsFilterDrawerOpen(!isFilterDrawerOpen)}
              className={`flex-1 min-h-[42px] flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                isFilterDrawerOpen || searchState.minPrice || searchState.maxPrice || searchState.verifiedOnly
                  ? 'border-emerald-700 bg-emerald-100 text-emerald-950 font-black'
                  : 'border-slate-300 text-slate-900 bg-white hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters</span>
            </button>

            <button
              onClick={handleSaveSearch}
              title="Save this search alert"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center p-2.5 border border-slate-300 bg-white hover:border-emerald-600 hover:text-emerald-700 rounded-xl text-slate-700 transition-colors cursor-pointer"
            >
              <BookmarkPlus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Expandable Advanced Filter Panel */}
        {isFilterDrawerOpen && (
          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-in slide-in-from-top-2 duration-150">
            {/* Condition */}
            <div>
              <label className="text-[11px] font-extrabold text-slate-900 uppercase tracking-wider block mb-1.5">
                Condition
              </label>
              <select
                value={searchState.condition}
                onChange={(e) => setSearchState(prev => ({ ...prev, condition: e.target.value }))}
                className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg p-2.5 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer"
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
              <label className="text-[11px] font-extrabold text-slate-900 uppercase tracking-wider block mb-1.5">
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
                className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg p-2.5 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-500"
              />
            </div>

            {/* Max Price */}
            <div>
              <label className="text-[11px] font-extrabold text-slate-900 uppercase tracking-wider block mb-1.5">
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
                className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg p-2.5 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-500"
              />
            </div>

            {/* Verified & Sort */}
            <div>
              <label className="text-[11px] font-extrabold text-slate-900 uppercase tracking-wider block mb-1.5">
                Sort Order
              </label>
              <select
                value={searchState.sort}
                onChange={(e) => setSearchState(prev => ({ ...prev, sort: e.target.value as any }))}
                className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg p-2.5 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer"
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

      {/* Active Filter Chips & Header with Light Orange Theme */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 bg-orange-100/90 text-orange-950 p-3.5 sm:p-4 rounded-xl shadow-2xs border border-orange-200">
        <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
          <h2 className="text-sm sm:text-base font-extrabold text-orange-950">
            {searchState.category
              ? categories.find(c => c.id === searchState.category)?.name
              : 'All Verified Listings'}
          </h2>
          <span className="text-xs text-orange-900 font-bold tabular-nums bg-orange-200/80 px-2.5 py-0.5 rounded-full border border-orange-300/60">
            {listings.length} results
          </span>
          <div className="hidden md:flex items-center gap-1.5 text-xs text-orange-900 bg-white/80 px-3 py-1 rounded-lg border border-orange-200 shadow-2xs">
            <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
            <span>Nearest to <strong>{userLocation}</strong> • Featured products at top</span>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            onClick={resetSearch}
            className="text-xs font-bold text-orange-800 hover:text-orange-950 bg-white hover:bg-orange-50 border border-orange-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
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
        <div className="space-y-5">
          <div className="listing-grid">
            {listings
              .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
              .map((ad) => (
                <ListingCard key={ad.id} listing={ad} />
              ))}
          </div>

          {/* Pagination: 4 rows downward then Next Page */}
          {Math.ceil(listings.length / itemsPerPage) > 1 && (
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <span className="text-slate-800 font-bold">
                Showing <strong className="text-slate-950 font-black">{(currentPage - 1) * itemsPerPage + 1}</strong>–<strong className="text-slate-950 font-black">{Math.min(currentPage * itemsPerPage, listings.length)}</strong> of <strong className="text-slate-950 font-black">{listings.length}</strong> listings
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setCurrentPage(p => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  disabled={currentPage <= 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-slate-900 flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.ceil(listings.length / itemsPerPage) }, (_, i) => i + 1).map((pg) => {
                    const total = Math.ceil(listings.length / itemsPerPage);
                    if (pg === 1 || pg === total || Math.abs(pg - currentPage) <= 1) {
                      return (
                        <button
                          key={pg}
                          onClick={() => {
                            setCurrentPage(pg);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`w-8 h-8 rounded-lg font-black text-xs transition-all cursor-pointer flex items-center justify-center ${
                            pg === currentPage
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-white border border-slate-300 text-slate-900 hover:bg-slate-50'
                          }`}
                        >
                          {pg}
                        </button>
                      );
                    }
                    if (pg === 2 && currentPage > 3) {
                      return <span key={pg} className="px-1 text-slate-700 font-black">...</span>;
                    }
                    if (pg === total - 1 && currentPage < total - 2) {
                      return <span key={pg} className="px-1 text-slate-700 font-black">...</span>;
                    }
                    return null;
                  })}
                </div>

                <button
                  onClick={() => {
                    setCurrentPage(p => Math.min(Math.ceil(listings.length / itemsPerPage), p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  disabled={currentPage >= Math.ceil(listings.length / itemsPerPage)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-slate-900 flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                >
                  <span>Next Page</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
