import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement } from '../types';
import { api, isMockListingId } from '../lib/api';
import { HeroSearch } from './HeroSearch';
import { BoostedBannerCarousel } from './BoostedBannerCarousel';
import { ListingCard } from './ListingCard';
import { UGANDA_REGIONS } from '../data/districts';
import { sortListingsByRecommendation } from '../lib/recommendations';
import { isSameDistrict } from '../lib/location';
import {
  MapPin,
  ArrowRight,
  ShieldCheck,
  PlusCircle,
  ChevronLeft,
  ChevronRight,
  Star
} from 'lucide-react';

const getTime = (v: any): number => {
  if (!v) return 0;
  const t = new Date(v).getTime();
  return isNaN(t) ? 0 : t;
};

let initialListingsCache: Advertisement[] | null = null;

const getInitialListings = (): Advertisement[] => {
  if (initialListingsCache) return initialListingsCache;
  try {
    const cached = localStorage.getItem('findit_cached_listings');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        initialListingsCache = parsed.filter(a => a && !isMockListingId(a.id) && a.status === 'active' && (a as any).sellerSuspended !== true);
        return initialListingsCache;
      }
    }
  } catch {}
  return [];
};

const ListingCardSkeleton: React.FC = () => (
  <div className="bg-white border border-slate-300 overflow-hidden flex flex-col rounded-lg w-full min-w-0 h-full" aria-hidden="true">
    <div className="w-full aspect-[4/3] bg-slate-100 border-b border-slate-200 animate-pulse" />
    <div className="p-2 sm:p-2.5 space-y-2">
      <div className="h-2.5 w-2/5 rounded bg-slate-200 animate-pulse" />
      <div className="h-3.5 w-4/5 rounded bg-slate-200 animate-pulse" />
      <div className="h-3.5 w-3/5 rounded bg-slate-100 animate-pulse" />
      <div className="h-4 w-1/2 rounded bg-slate-200 animate-pulse mt-2" />
    </div>
  </div>
);

const ListingGridSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="listing-grid" aria-label="Loading listings">
    {Array.from({ length: count }, (_, index) => <ListingCardSkeleton key={index} />)}
  </div>
);

export const HomeView: React.FC = () => {
  const {
    setSearchState,
    setCurrentView,
    openUploadFlow,
    setIsHowItWorksOpen,
    refreshDataCounter,
    settings,
    userLocation,
    setUserLocation,
    currentUser
  } = useApp();

  const [allListings, setAllListings] = useState<Advertisement[]>(() => getInitialListings());
  const [featuredListings, setFeaturedListings] = useState<Advertisement[]>(() => {
    const all = getInitialListings();
    const feat = all.filter(a => a && (a.packageId === 'featured' || Boolean(a.isFeatured)));
    return sortListingsByRecommendation(feat, userLocation || 'Kampala Capital City');
  });

  const [nearestListings, setNearestListings] = useState<Advertisement[]>(() => {
    const all = getInitialListings();
    const loc = userLocation || 'Kampala Capital City';
    const local = all.filter(a => a && isSameDistrict(a.district, loc) && a.packageId !== 'featured' && !a.isFeatured);
    return local.length > 0 ? local : all.filter(a => a && isSameDistrict(a.district, loc));
  });

  const [windowWidth, setWindowWidth] = useState<number>(() => (typeof window !== 'undefined' ? window.innerWidth : 1200));

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const itemsPerPage = windowWidth >= 1200 ? 24 : windowWidth >= 768 ? 16 : 8;
  const [districtPage, setDistrictPage] = useState(1);
  const [featuredPage, setFeaturedPage] = useState(1);
  const [nearestPage, setNearestPage] = useState(1);

  const [selectedDistrictFilter, setSelectedDistrictFilter] = useState<string>(userLocation || 'Kampala Capital City');

  const [districtListings, setDistrictListings] = useState<Advertisement[]>(() => {
    const all = getInitialListings();
    const target = (userLocation || 'Kampala Capital City').toLowerCase().trim();
    const distMatches = all.filter(a => {
      if (!a) return false;
      const d = (a.district || '').toLowerCase().trim();
      return !target || d === target || d.includes(target) || target.includes(d);
    });
    return [...distMatches].sort((a, b) => getTime(b?.createdAt) - getTime(a?.createdAt));
  });

  const [isLoading, setIsLoading] = useState(() => getInitialListings().length === 0);

  useEffect(() => {
    setSelectedDistrictFilter(userLocation || 'Kampala Capital City');
    setDistrictPage(1);
  }, [userLocation]);

  useEffect(() => {
    let isCancelled = false;
    if (allListings.length === 0) {
      setIsLoading(true);
    }

    api.getListings({ status: 'active', nearDistrict: userLocation }, currentUser)
      .then((all) => {
        if (isCancelled || !Array.isArray(all)) return;
        try {
          localStorage.setItem('findit_cached_listings', JSON.stringify(all));
        } catch {}
        setAllListings(all);
      })
      .catch(() => {})
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [refreshDataCounter, currentUser?.id]);

  useEffect(() => {
    const featured = allListings.filter(a => a && (a.packageId === 'featured' || Boolean(a.isFeatured)));
    setFeaturedListings(sortListingsByRecommendation(featured, userLocation));

    const local = allListings.filter(a => a && isSameDistrict(a.district, userLocation) && a.packageId !== 'featured' && !a.isFeatured);
    const localSorted = [...local].sort((a, b) => getTime(b?.createdAt) - getTime(a?.createdAt));
    setNearestListings(localSorted.length > 0 ? localSorted : allListings.filter(a => a && isSameDistrict(a.district, userLocation)));

    const target = (selectedDistrictFilter || userLocation || '').toLowerCase().trim();
    const distMatches = allListings.filter(a => {
      if (!a) return false;
      const d = (a.district || '').toLowerCase().trim();
      return !target || d === target || d.includes(target) || target.includes(d);
    });
    setDistrictListings([...distMatches].sort((a, b) => getTime(b?.createdAt) - getTime(a?.createdAt)));
  }, [allListings, userLocation, selectedDistrictFilter]);

  const handleDistrictChange = (d: string) => {
    setSelectedDistrictFilter(d);
    setUserLocation(d, 'manual');
  };

  return (
    <div className="space-y-5 sm:space-y-7 pb-10">
      {/* 1. Hero Search Section */}
      <HeroSearch />

      {/* Promo Notice Strip (only when configured) */}
      {(settings?.freePostingEnabled || settings?.freeRenewalEnabled || settings?.heroNotice) && (
        <div className="hidden sm:block max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8">
          <div className="px-3.5 py-2.5 bg-white border border-emerald-300 rounded-lg text-slate-900 text-xs flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 font-semibold min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="truncate">
                {settings?.freePostingEnabled && settings?.freeRenewalEnabled
                  ? `Promo Active: Post new ads for FREE (30 days) and claim free renewal for up to ${settings?.freeRenewalLimitPerUser ?? 1} expired ad(s) in My Dashboard.`
                  : settings?.freePostingEnabled
                    ? 'Free Posting Active: Publish advertisements for FREE (UGX 0) for 30 days across Uganda.'
                    : settings?.freeRenewalEnabled
                      ? `Free Renewal Active: Extend up to ${settings?.freeRenewalLimitPerUser ?? 1} expired product(s) for 30 days in My Dashboard.`
                      : settings?.heroNotice}
              </span>
            </div>
            <button
              onClick={() => setIsHowItWorksOpen(true)}
              className="text-emerald-700 font-bold shrink-0 hover:underline cursor-pointer text-[11px]"
            >
              Details
            </button>
          </div>
        </div>
      )}
 
      {/* 2. Jumia-Style Automatic Rotating Homepage Promotional Banner */}
      <BoostedBannerCarousel listings={allListings} />

      {/* 3. Featured Products (Direct flat grid with crisp section header — left aligned, page by page) */}
      {featuredListings.length > 0 ? (
        <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full min-w-0 text-left">
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-300/80 min-w-0 text-left">
            <div className="flex items-center gap-2 min-w-0 flex-1 text-left">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" />
              <div className="min-w-0 flex-1 text-left">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate text-left">
                  Featured Products
                </h2>
                <p className="text-[11px] text-slate-600 font-medium truncate text-left">
                  Top promoted listings across Uganda
                </p>
              </div>
            </div>

            <button
              onClick={() => setCurrentView('search')}
              className="text-xs font-bold text-slate-800 hover:text-emerald-800 bg-white px-2.5 py-1.5 rounded-lg border border-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Browse All</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          <div className="space-y-4">
            <div className="listing-grid">
              {featuredListings
                .slice((featuredPage - 1) * itemsPerPage, featuredPage * itemsPerPage)
                .map((ad) => (
                  <ListingCard key={ad.id} listing={ad} compact={true} />
                ))}
            </div>

            {Math.ceil(featuredListings.length / itemsPerPage) > 1 && (
              <div className="pt-3 border-t border-slate-300/80 flex items-center justify-between text-xs">
                <span className="text-slate-700 font-semibold tabular-nums">
                  Page <strong className="text-slate-950">{featuredPage}</strong> of <strong className="text-slate-950">{Math.ceil(featuredListings.length / itemsPerPage)}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setFeaturedPage(p => Math.max(1, p - 1))}
                    disabled={featuredPage <= 1}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    onClick={() => setFeaturedPage(p => Math.min(Math.ceil(featuredListings.length / itemsPerPage), p + 1))}
                    disabled={featuredPage >= Math.ceil(featuredListings.length / itemsPerPage)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : isLoading ? (
        <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full min-w-0">
          <div className="h-5 w-40 bg-slate-200 rounded mb-3 animate-pulse" />
          <ListingGridSkeleton />
        </section>
      ) : null}

      {/* 3. Nearest to You (Page by page left-aligned) */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full min-w-0 text-left">
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-300/80 min-w-0 text-left">
          <div className="flex items-center gap-2 min-w-0 flex-1 text-left">
            <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
            <div className="min-w-0 flex-1 text-left">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate text-left">
                Nearest in {userLocation}
              </h2>
              <p className="text-[11px] text-slate-600 font-medium truncate text-left">
                Direct local pickup and physical inspection
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setSearchState(prev => ({ ...prev, district: userLocation }));
              setCurrentView('search');
            }}
            className="text-xs font-bold text-emerald-800 hover:text-emerald-950 bg-white px-2.5 py-1.5 rounded-lg border border-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {isLoading && nearestListings.length === 0 ? (
          <ListingGridSkeleton />
        ) : nearestListings.length > 0 ? (
          <div className="space-y-4">
            <div className="listing-grid">
              {nearestListings
                .slice((nearestPage - 1) * itemsPerPage, nearestPage * itemsPerPage)
                .map((ad) => (
                  <ListingCard key={ad.id} listing={ad} />
                ))}
            </div>

            {Math.ceil(nearestListings.length / itemsPerPage) > 1 && (
              <div className="pt-3 border-t border-slate-300/80 flex items-center justify-between text-xs">
                <span className="text-slate-700 font-semibold tabular-nums">
                  Page <strong className="text-slate-950">{nearestPage}</strong> of <strong className="text-slate-950">{Math.ceil(nearestListings.length / itemsPerPage)}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setNearestPage(p => Math.max(1, p - 1))}
                    disabled={nearestPage <= 1}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    onClick={() => setNearestPage(p => Math.min(Math.ceil(nearestListings.length / itemsPerPage), p + 1))}
                    disabled={nearestPage >= Math.ceil(nearestListings.length / itemsPerPage)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-5 text-center bg-white rounded-lg border border-slate-300 text-xs text-slate-700 space-y-2">
            <p className="font-bold text-slate-900">No active local ads yet in {userLocation}.</p>
            <p className="text-slate-600">Be the first seller in {userLocation} to publish a listing, or pick another district below.</p>
            <button
              onClick={() => void openUploadFlow()}
              className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white rounded-lg font-bold text-xs hover:bg-emerald-800 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post Listing in {userLocation}</span>
            </button>
          </div>
        )}
      </section>

      {/* 4. Explore by District */}
      <section id="district-listings-section" className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full min-w-0 text-left">
        <div className="flex flex-col md:flex-row md:items-center justify-start gap-3 pb-2.5 mb-3 border-b border-slate-300/80 min-w-0 text-left">
          <div className="min-w-0 text-left">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate text-left">
              Explore by District
            </h2>
            <p className="text-[11px] text-slate-600 font-medium truncate text-left">
              Browse active ads across all 135+ Ugandan districts
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-start gap-2 w-full md:w-auto min-w-0 text-left">
            <div className="flex items-center justify-start gap-1 overflow-x-auto pb-0.5 sm:pb-0 w-full sm:w-auto max-w-full min-w-0 text-left">
              {['Kampala', 'Wakiso', 'Jinja', 'Mbarara', 'Gulu', 'Lira'].map((d) => (
                <button
                  key={d}
                  onClick={() => handleDistrictChange(d)}
                  className={`px-2.5 py-1.5 min-h-[34px] text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 text-left ${
                    (selectedDistrictFilter || '').toLowerCase().includes(d.toLowerCase())
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <select
              value={selectedDistrictFilter}
              onChange={(e) => handleDistrictChange(e.target.value)}
              aria-label="Select any Uganda district"
              className="w-full sm:w-48 max-w-full min-w-0 min-h-[36px] bg-white border border-slate-300 text-slate-900 text-xs font-bold rounded-md px-2.5 py-1.5 focus:outline-none focus:border-emerald-700 cursor-pointer"
            >
              <option value="" disabled>All Districts...</option>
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

        {districtListings.length > 0 ? (
          <div className="space-y-4">
            <div className="listing-grid">
              {districtListings
                .slice((districtPage - 1) * itemsPerPage, districtPage * itemsPerPage)
                .map((ad) => (
                  <ListingCard key={ad.id} listing={ad} />
                ))}
            </div>

            {Math.ceil(districtListings.length / itemsPerPage) > 1 && (
              <div className="pt-3 border-t border-slate-300/80 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
                <span className="text-slate-700 font-semibold tabular-nums">
                  Showing <strong className="text-slate-950">{(districtPage - 1) * itemsPerPage + 1}</strong>–<strong className="text-slate-950">{Math.min(districtPage * itemsPerPage, districtListings.length)}</strong> of <strong className="text-slate-950">{districtListings.length}</strong> in {selectedDistrictFilter}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setDistrictPage(p => Math.max(1, p - 1));
                      document.getElementById('district-listings-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    disabled={districtPage <= 1}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.ceil(districtListings.length / itemsPerPage) }, (_, i) => i + 1).map((pg) => {
                      const total = Math.ceil(districtListings.length / itemsPerPage);
                      if (pg === 1 || pg === total || Math.abs(pg - districtPage) <= 1) {
                        return (
                          <button
                            key={pg}
                            onClick={() => {
                              setDistrictPage(pg);
                              document.getElementById('district-listings-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            className={`w-8 h-8 rounded-md font-bold text-xs cursor-pointer flex items-center justify-center tabular-nums ${
                              pg === districtPage
                                ? 'bg-emerald-700 text-white'
                                : 'bg-white border border-slate-300 text-slate-900 hover:bg-slate-50'
                            }`}
                          >
                            {pg}
                          </button>
                        );
                      }
                      if (pg === 2 && districtPage > 3) {
                        return <span key={pg} className="px-1 text-slate-600 font-bold">..</span>;
                      }
                      if (pg === total - 1 && districtPage < total - 2) {
                        return <span key={pg} className="px-1 text-slate-600 font-bold">..</span>;
                      }
                      return null;
                    })}
                  </div>

                  <button
                    onClick={() => {
                      setDistrictPage(p => Math.min(Math.ceil(districtListings.length / itemsPerPage), p + 1));
                      document.getElementById('district-listings-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    disabled={districtPage >= Math.ceil(districtListings.length / itemsPerPage)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : isLoading ? (
          <ListingGridSkeleton />
        ) : (
          <div className="p-6 text-center bg-white rounded-lg border border-slate-300 text-xs text-slate-700 font-semibold">
            No listings currently active in {selectedDistrictFilter}. Be the first to advertise there!
          </div>
        )}
      </section>
    </div>
  );
};
