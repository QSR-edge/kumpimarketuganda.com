import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement } from '../types';
import { api, isMockListingId } from '../lib/api';
import { ListingCard } from './ListingCard';
import { UGANDA_REGIONS } from '../data/districts';
import {
  Clock,
  RefreshCw,
  PlusCircle,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal
} from 'lucide-react';

type TimeRangeFilter = 'all' | '24h' | '7d' | '30d';

const getTimeMs = (v: any): number => {
  if (!v) return 0;
  const t = new Date(v).getTime();
  return isNaN(t) ? 0 : t;
};

export const RecentAdsView: React.FC = () => {
  const {
    categories,
    currentUser,
    refreshDataCounter,
    openUploadFlow,
    setCurrentView
  } = useApp();

  const [allListings, setAllListings] = useState<Advertisement[]>(() => {
    try {
      const cached = localStorage.getItem('findit_cached_listings');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((item: Advertisement) => item && !isMockListingId(item.id) && item.status === 'active' && (item as any).sellerSuspended !== true)
            .sort((a: Advertisement, b: Advertisement) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        }
      }
    } catch {}
    return [];
  });

  const [isLoading, setIsLoading] = useState(false);
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>(() => {
    try {
      const value = new URLSearchParams(window.location.search).get('period');
      return value === '24h' || value === '7d' || value === '30d' ? value : 'all';
    } catch { return 'all'; }
  });
  const [selectedCategory, setSelectedCategory] = useState(() => {
    try { return new URLSearchParams(window.location.search).get('category') || ''; }
    catch { return ''; }
  });
  const [selectedDistrict, setSelectedDistrict] = useState(() => {
    try { return new URLSearchParams(window.location.search).get('district') || ''; }
    catch { return ''; }
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [windowWidth, setWindowWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  // Keep recent-listing filters in the URL without creating history noise.
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      timeRange === 'all' ? url.searchParams.delete('period') : url.searchParams.set('period', timeRange);
      selectedCategory ? url.searchParams.set('category', selectedCategory) : url.searchParams.delete('category');
      selectedDistrict ? url.searchParams.set('district', selectedDistrict) : url.searchParams.delete('district');
      window.history.replaceState({ ...(window.history.state || {}), kmuRecentFilters: true }, '', url.toString());
    } catch {}
  }, [timeRange, selectedCategory, selectedDistrict]);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const itemsPerPage = windowWidth >= 1024 ? 16 : windowWidth >= 640 ? 12 : 8;

  const loadRecentAds = async (force = false) => {
    if (allListings.length === 0 || force) {
      setIsLoading(true);
    }
    try {
      const data = await api.getListings({ status: 'active' }, currentUser, force);
      if (Array.isArray(data)) {
        const sorted = [...data]
          .filter((item) => item && !isMockListingId(item.id))
          .sort((a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        setAllListings(sorted);
      }
    } catch {
      // keep cached fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadRecentAds(false);
  }, [refreshDataCounter, currentUser?.id]);

  useEffect(() => {
    setCurrentPage(1);
  }, [timeRange, selectedCategory, selectedDistrict]);

  const filteredAds = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      timeRange === '24h'
        ? now - 24 * 60 * 60 * 1000
        : timeRange === '7d'
          ? now - 7 * 24 * 60 * 60 * 1000
          : timeRange === '30d'
            ? now - 30 * 24 * 60 * 60 * 1000
            : 0;

    return allListings.filter((ad) => {
      if (cutoffMs > 0) {
        const createdMs = getTimeMs(ad.createdAt);
        if (createdMs < cutoffMs) return false;
      }
      if (selectedCategory && ad.categoryId !== selectedCategory) {
        return false;
      }
      if (selectedDistrict) {
        const d = (ad.district || '').toLowerCase().trim();
        const target = selectedDistrict.toLowerCase().trim();
        if (!d.includes(target) && !target.includes(d)) return false;
      }
      return true;
    });
  }, [allListings, timeRange, selectedCategory, selectedDistrict]);

  const totalPages = Math.max(1, Math.ceil(filteredAds.length / itemsPerPage));
  const paginatedAds = filteredAds.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-12 space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-orange-600 text-white flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                Recent Ads
              </h1>
              <span className="text-xs font-bold text-emerald-700 tabular-nums">
                · {filteredAds.length} live
              </span>
            </div>
            <p className="text-xs text-slate-600 font-medium mt-0.5 truncate">
              Newest advertisements across Uganda, ordered most recent first
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadRecentAds(true)}
            disabled={isLoading}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void openUploadFlow();
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Post an Ad</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-xl border border-slate-300 p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Time range tabs */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 pb-1 md:pb-0 min-w-0">
          <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-1 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Posted:</span>
          </span>
          {(
            [
              { id: 'all', label: 'All Recent' },
              { id: '24h', label: 'Last 24 Hours' },
              { id: '7d', label: 'This Week' },
              { id: '30d', label: 'This Month' }
            ] as { id: TimeRangeFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTimeRange(tab.id)}
              className={`min-h-[34px] px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                timeRange === tab.id
                  ? 'bg-orange-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Category & District Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 sm:flex sm:items-center gap-2.5">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter recent ads by category"
            className="min-h-[40px] bg-white border border-slate-300 text-slate-900 text-xs sm:text-sm font-semibold rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-600 cursor-pointer"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value)}
            aria-label="Filter recent ads by district"
            className="min-h-[40px] bg-white border border-slate-300 text-slate-900 text-xs sm:text-sm font-semibold rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-600 cursor-pointer"
          >
            <option value="">All Uganda</option>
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
      </div>

      {isLoading && paginatedAds.length === 0 ? (
        <div className="listing-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-300 overflow-hidden">
              <div className="w-full aspect-[4/3] bg-slate-100 border-b border-slate-200 animate-pulse" />
              <div className="p-3 sm:p-3.5 space-y-2.5">
                <div className="h-3 bg-slate-200 rounded w-2/5 animate-pulse" />
                <div className="h-4 bg-slate-200 rounded w-4/5 animate-pulse" />
                <div className="h-3.5 bg-slate-100 rounded w-3/5 animate-pulse" />
                <div className="h-4 bg-slate-200 rounded w-1/2 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : paginatedAds.length > 0 ? (
        <div className="space-y-5">
          <div className="listing-grid">
            {paginatedAds.map((ad) => (
              <ListingCard key={ad.id} listing={ad} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-700 font-semibold tabular-nums">
                Page {currentPage} of {totalPages} ({filteredAds.length} recent ads)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  disabled={currentPage <= 1}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold text-slate-900 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  disabled={currentPage >= totalPages}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold text-slate-900 flex items-center gap-1 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <Clock className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-900">No recent ads match your current filters.</p>
          <p className="text-xs text-slate-600">
            Try switching the time range back to All Recent or browse all categories.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {(timeRange !== 'all' || selectedCategory || selectedDistrict) && (
              <button
                type="button"
                onClick={() => {
                  setTimeRange('all');
                  setSelectedCategory('');
                  setSelectedDistrict('');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Show All Recent Ads
              </button>
            )}
            <button
              type="button"
              onClick={() => setCurrentView('home')}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
