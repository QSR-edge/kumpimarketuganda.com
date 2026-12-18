import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement } from '../types';
import { api, isMockListingId, normalizeImageUrl } from '../lib/api';
import { ListingCard } from './ListingCard';
import { UGANDA_DISTRICTS, UGANDA_REGIONS } from './HeroSearch';
import { sortListingsByRecommendation } from '../lib/recommendations';
import {
  Search,
  X,
  SlidersHorizontal,
  BookmarkPlus,
  MapPin,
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
          let normalized = parsed
            .filter((item: Advertisement) => item && !isMockListingId(item.id) && item.status === 'active' && (item as any).sellerSuspended !== true)
            .map((item: Advertisement) => ({
              ...item,
              images: Array.isArray(item.images) && item.images.length > 0
                ? item.images.map(normalizeImageUrl)
                : [normalizeImageUrl(undefined)]
            }));
          if (searchState.category && searchState.category !== 'all') {
            const catQ = String(searchState.category).toLowerCase().trim();
            normalized = normalized.filter((l: Advertisement) => l.categoryId === searchState.category || (l.categoryName || '').toLowerCase() === catQ);
          }
          if (searchState.district && searchState.district !== 'all' && !searchState.district.toLowerCase().includes('all')) {
            const distQ = searchState.district.toLowerCase().trim();
            normalized = normalized.filter((l: Advertisement) => {
              const adDist = (l.district || '').toLowerCase();
              const adTown = (l.town || '').toLowerCase();
              return adDist === distQ || adDist.includes(distQ) || distQ.includes(adDist) || adTown.includes(distQ);
            });
          }
          if (searchState.condition && searchState.condition !== 'all') {
            normalized = normalized.filter((l: Advertisement) => l.condition === searchState.condition);
          }
          if (searchState.minPrice !== undefined && !isNaN(Number(searchState.minPrice))) {
            normalized = normalized.filter((l: Advertisement) => l.price >= Number(searchState.minPrice));
          }
          if (searchState.maxPrice !== undefined && !isNaN(Number(searchState.maxPrice))) {
            normalized = normalized.filter((l: Advertisement) => l.price <= Number(searchState.maxPrice));
          }
          if (searchState.verifiedOnly) {
            normalized = normalized.filter((l: Advertisement) => Boolean(l.sellerVerified));
          }
          if (searchState.query && searchState.query.trim()) {
            const tokens = searchState.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
            normalized = normalized.filter((l: Advertisement) => {
              const hay = `${l.title || ''} ${l.description || ''} ${l.categoryName || ''} ${l.subcategory || ''} ${l.district || ''} ${l.town || ''} ${l.sellerName || ''} ${Object.values(l.attributes || {}).join(' ')}`.toLowerCase();
              return tokens.every(tok => hay.includes(tok));
            });
          }
          return sortListingsByRecommendation(normalized, userLocation, searchState.sort);
        }
      }
    } catch {}
    return [];
  });
  // Restore shareable search/filter state from the URL on direct visits and refresh.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if ([...params.keys()].length) {
        setSearchState(prev => ({
          ...prev,
          query: params.get('q') ?? prev.query,
          category: params.get('category') ?? prev.category,
          district: params.get('district') ?? prev.district,
          condition: params.get('condition') ?? prev.condition,
          minPrice: params.has('min') ? Number(params.get('min')) : prev.minPrice,
          maxPrice: params.has('max') ? Number(params.get('max')) : prev.maxPrice,
          verifiedOnly: params.get('verified') === '1' ? true : params.has('verified') ? false : prev.verifiedOnly,
          sort: params.get('sort') ?? prev.sort
        }));
      }
    } catch {}
  }, []);

  // Keep filters shareable without adding a browser-history entry for every keystroke.
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const values: Record<string, string | undefined> = {
        q: searchState.query?.trim() || undefined,
        category: searchState.category && searchState.category !== 'all' ? searchState.category : undefined,
        district: searchState.district && searchState.district !== 'all' ? searchState.district : undefined,
        condition: searchState.condition && searchState.condition !== 'all' ? searchState.condition : undefined,
        min: searchState.minPrice !== undefined ? String(searchState.minPrice) : undefined,
        max: searchState.maxPrice !== undefined ? String(searchState.maxPrice) : undefined,
        verified: searchState.verifiedOnly ? '1' : undefined,
        sort: searchState.sort && searchState.sort !== 'recommended' ? searchState.sort : undefined
      };
      Object.entries(values).forEach(([key, value]) => value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
      window.history.replaceState({ ...(window.history.state || {}), kmuSearch: true }, '', url.toString());
    } catch {}
  }, [searchState]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [windowWidth, setWindowWidth] = useState<number>(() => (typeof window !== 'undefined' ? window.innerWidth : 1200));

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 4 rows downward: 4 on desktop (16), 3 on tablet (12), 2 on mobile (8)
  const itemsPerPage = windowWidth >= 1024 ? 16 : windowWidth >= 640 ? 12 : 8;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchState.query, searchState.category, searchState.district, searchState.minPrice, searchState.maxPrice, searchState.sort]);

  const fetchResults = async () => {
    if (listings.length === 0) {
      setIsLoading(true);
    }
    try {
      const data = await api.getListings({
        search: searchState.query?.trim() || undefined,
        category: searchState.category && searchState.category !== 'all' ? searchState.category : undefined,
        district: searchState.district && searchState.district !== 'all' && !searchState.district.toLowerCase().includes('all') ? searchState.district : undefined,
        nearDistrict: userLocation,
        condition: searchState.condition && searchState.condition !== 'all' ? searchState.condition : undefined,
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
    <div className="w-full bg-[#e9eef4] min-h-[calc(100vh-60px)] pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 w-full min-w-0">
        {/* Top Search & Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-300 p-3 sm:p-4 mb-5">
          <div className="grid grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3 items-center w-full min-w-0">
            {/* Main search text + responsive Search button */}
            <div className="col-span-2 lg:col-span-5 flex flex-row items-center gap-2 min-w-0">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-orange-600 pointer-events-none" />
                <input
                  type="text"
                  value={searchState.query}
                  onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setCurrentPage(1);
                      void fetchResults();
                    }
                  }}
                  placeholder="Search by keywords, brand, model..."
                  className="w-full min-w-0 min-h-[42px] bg-white border border-orange-300 rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-orange-500 focus:bg-white"
                />
                {searchState.query && (
                  <button
                    type="button"
                    onClick={() => setSearchState(prev => ({ ...prev, query: '' }))}
                    aria-label="Clear search query"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 cursor-pointer p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setCurrentPage(1);
                  void fetchResults();
                }}
                className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap shadow-2xs"
                style={{ backgroundColor: '#047857', color: '#ffffff' }}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span>Search</span>
              </button>
            </div>

          {/* Category Dropdown */}
          <div className="col-span-1 lg:col-span-3 min-w-0">
            <select
              value={searchState.category}
              onChange={(e) => setSearchState(prev => ({ ...prev, category: e.target.value }))}
              aria-label="Filter listings by category"
              className="w-full min-w-0 min-h-[42px] bg-white border border-slate-300 rounded-xl px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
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
          <div className="col-span-1 lg:col-span-2 min-w-0">
            <select
              value={searchState.district}
              onChange={(e) => setSearchState(prev => ({ ...prev, district: e.target.value }))}
              aria-label="Filter listings by district"
              className="w-full min-w-0 min-h-[42px] bg-white border border-slate-300 rounded-xl px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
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
          <div className="col-span-2 lg:col-span-2 flex items-center gap-2 min-w-0">
            <button
              onClick={() => setIsFilterDrawerOpen(!isFilterDrawerOpen)}
              className={`flex-1 min-h-[42px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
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
              className="h-[42px] w-[42px] flex items-center justify-center p-2 border border-slate-300 bg-white hover:border-emerald-600 hover:text-emerald-700 rounded-xl text-slate-700 transition-colors cursor-pointer shrink-0"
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

      {/* Active Filter Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4 pb-2.5 border-b border-slate-300/80">
        <div className="flex items-baseline gap-2 flex-wrap min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            {searchState.category
              ? categories.find(c => c.id === searchState.category)?.name
              : 'All Verified Listings'}
          </h2>
          <span className="text-xs text-slate-700 font-bold tabular-nums">
            · {listings.length} results
          </span>
          <span className="hidden md:inline-flex items-center gap-1 text-xs text-slate-600 font-medium">
            <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>Near <strong>{userLocation}</strong> · Featured first</span>
          </span>
        </div>

        {hasActiveFilters && (
          <button
            onClick={resetSearch}
            className="text-xs font-bold text-slate-800 hover:text-slate-950 bg-white hover:bg-slate-50 border border-slate-300 px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear filters</span>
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

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setCurrentPage(p => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  disabled={currentPage <= 1}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-slate-900 flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-1.5">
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
                          className={`w-9 h-9 rounded-lg font-black text-xs transition-all cursor-pointer flex items-center justify-center tabular-nums ${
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
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-slate-900 flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                >
                  <span>Next Page</span>
                  <ChevronRight className="w-4 h-4" />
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
