import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, Category } from '../types';
import { api, isMockListingId } from '../lib/api';
import { HeroSearch } from './HeroSearch';
import { ListingCard } from './ListingCard';
import { UGANDA_REGIONS } from '../data/districts';
import { sortListingsByRecommendation } from '../lib/recommendations';
import { isSameDistrict } from '../lib/location';
import {
  Laptop,
  Smartphone,
  Car,
  Building2,
  Home,
  MapPin,
  Armchair,
  Wheat,
  Egg,
  Hammer,
  Briefcase,
  Wrench,
  Tag,
  ArrowRight,
  ShieldCheck,
  PhoneCall,
  Sparkles,
  PlusCircle,
  Navigation,
  Compass,
  Zap,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LayoutGrid
} from 'lucide-react';

const CATEGORY_ICON_MAP: Record<string, any> = {
  Laptop,
  Smartphone,
  Car,
  Building2,
  Home,
  MapPin,
  Armchair,
  Wheat,
  Egg,
  Hammer,
  Briefcase,
  Wrench
};

const getTime = (v: any): number => {
  if (!v) return 0;
  const t = new Date(v).getTime();
  return isNaN(t) ? 0 : t;
};

const getInitialListings = (): Advertisement[] => {
  try {
    const cached = localStorage.getItem('findit_cached_listings');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter(a => a && !isMockListingId(a.id));
      }
    }
  } catch {}
  return [];
};

export const HomeView: React.FC = () => {
  const {
    categories,
    setSearchState,
    setCurrentView,
    setIsPostingAd,
    setIsHowItWorksOpen,
    refreshDataCounter,
    settings,
    userLocation,
    locationSource,
    setUserLocation,
    detectGpsLocation,
    isDetectingGps,
    currentUser
  } = useApp();

  const [featuredListings, setFeaturedListings] = useState<Advertisement[]>(() => {
    const all = getInitialListings();
    const feat = all.filter(a => a && a.packageId === 'featured');
    return sortListingsByRecommendation(feat, userLocation || 'Kampala Capital City');
  });

  const [nearestListings, setNearestListings] = useState<Advertisement[]>(() => {
    const all = getInitialListings();
    const loc = userLocation || 'Kampala Capital City';
    const local = all.filter(a => a && isSameDistrict(a.district, loc) && a.packageId !== 'featured');
    return local.length > 0 ? local : all.filter(a => a && isSameDistrict(a.district, loc));
  });

  const [windowWidth, setWindowWidth] = useState<number>(() => (typeof window !== 'undefined' ? window.innerWidth : 1200));

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 4 rows downward: 6 on big screen (24), 4 on medium screen (16), 2 on phone screen (8)
  const itemsPerPage = windowWidth >= 1200 ? 24 : windowWidth >= 768 ? 16 : 8;
  const [districtPage, setDistrictPage] = useState(1);

  const [recentListings, setRecentListings] = useState<Advertisement[]>(() => {
    const all = getInitialListings();
    return [...all].sort((a, b) => getTime(b?.createdAt) - getTime(a?.createdAt));
  });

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

  const [isLoading, setIsLoading] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);

  useEffect(() => {
    setSelectedDistrictFilter(userLocation || 'Kampala Capital City');
    setDistrictPage(1);
  }, [userLocation]);

  useEffect(() => {
    let isCancelled = false;
    // If we already have items rendered, don't flash empty state
    if (recentListings.length === 0) {
      setIsLoading(true);
    }

    api.getListings({ status: 'active', nearDistrict: userLocation }, currentUser)
      .then((all) => {
        if (isCancelled || !Array.isArray(all)) return;
        try {
          localStorage.setItem('findit_cached_listings', JSON.stringify(all));
        } catch {}

        // 1. Featured products stay first at the very top (local featured lead)
        const featured = all.filter(a => a && a.packageId === 'featured');
        const prioritizedFeatured = sortListingsByRecommendation(featured, userLocation);
        setFeaturedListings(prioritizedFeatured);

        // 2. Nearest products to user appear right below featured products (newest first)
        const local = all.filter(a => a && isSameDistrict(a.district, userLocation) && a.packageId !== 'featured');
        const localSorted = [...local].sort((a, b) => getTime(b?.createdAt) - getTime(a?.createdAt));
        setNearestListings(localSorted.length > 0 ? localSorted : all.filter(a => a && isSameDistrict(a.district, userLocation)));

        // 3. Recent listings across Uganda (Newest first so freshly posted ads appear immediately)
        const sortedRecent = [...all].sort((a, b) => getTime(b?.createdAt) - getTime(a?.createdAt));
        setRecentListings(sortedRecent.slice(0, 8));

        // 4. District selector query (newest first)
        const target = (selectedDistrictFilter || userLocation || '').toLowerCase().trim();
        const distMatches = all.filter(a => {
          if (!a) return false;
          const d = (a.district || '').toLowerCase().trim();
          return !target || d === target || d.includes(target) || target.includes(d);
        });
        setDistrictListings([...distMatches].sort((a, b) => getTime(b?.createdAt) - getTime(a?.createdAt)));
      })
      .catch(() => {})
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [refreshDataCounter, userLocation, selectedDistrictFilter, currentUser?.id]);

  const handleCategoryClick = (catId: string) => {
    setSearchState(prev => ({ ...prev, category: catId }));
    setCurrentView('search');
  };

  const handleDistrictChange = (d: string) => {
    setSelectedDistrictFilter(d);
    setUserLocation(d, 'manual');
  };

  return (
    <div className="space-y-6 sm:space-y-7 pb-12">
      {/* 1. Hero Search Section */}
      <HeroSearch />

      {/* Hero Notice Banner if configured (hidden on phone mode for balanced UI) */}
      {(settings?.freePostingEnabled || settings?.freeRenewalEnabled || settings?.heroNotice) && (
        <div className="hidden sm:block max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8">
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
            <div className="flex items-center gap-2 font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {settings?.freePostingEnabled && settings?.freeRenewalEnabled
                  ? `Promo Active: Post new ads for FREE (30 days) AND claim free 30-day renewal for up to ${settings?.freeRenewalLimitPerUser ?? 1} expired product(s) in My Dashboard!`
                  : settings?.freePostingEnabled
                    ? 'Free Posting Active: Anyone can currently publish advertisements for FREE (UGX 0) for 30 days across Uganda with zero commission fees!'
                    : settings?.freeRenewalEnabled
                      ? `Free Renewal Promotion Active: Claim a free 30-day extension for up to ${settings?.freeRenewalLimitPerUser ?? 1} expired product(s) in My Dashboard!`
                      : settings?.heroNotice}
              </span>
            </div>
            <button
              onClick={() => setIsHowItWorksOpen(true)}
              className="text-emerald-700 underline font-bold shrink-0 hover:text-emerald-900 cursor-pointer self-start sm:self-auto text-[11px]"
            >
              Learn More
            </button>
          </div>
        </div>
      )}

      {/* 2. Interactive Location & Nearest Discovery Bar */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-8 w-full min-w-0">
        <div
          className="p-2.5 sm:p-3 rounded-xl bg-gradient-to-r from-emerald-900 via-slate-900 to-slate-900 text-white shadow-xs border border-emerald-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 w-full min-w-0 overflow-hidden"
          style={{ backgroundColor: '#064e3b', background: 'linear-gradient(90deg, #064e3b 0%, #0f172a 55%, #0f172a 100%)', color: '#ffffff' }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-7 h-7 rounded-lg bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Navigation className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-emerald-300 font-semibold uppercase tracking-wider">
                  Location Feed
                </span>
                <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {locationSource === 'gps' ? 'GPS Active' : 'District'}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-white flex items-center gap-1 leading-tight min-w-0">
                <span className="text-slate-300 font-normal shrink-0">Near:</span>
                <span className="text-emerald-400 underline decoration-emerald-500 underline-offset-2 truncate min-w-0">
                  {userLocation}
                </span>
              </p>
            </div>
          </div>

          {/* Quick Location Switcher & GPS trigger */}
          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0">
            <span className="text-[10px] text-slate-400 font-medium hidden sm:inline">Area:</span>
            {['Kampala', 'Lira', 'Gulu', 'Jinja', 'Mbarara'].map((city) => (
              <button
                key={city}
                onClick={() => setUserLocation(city, 'manual')}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                  (userLocation || '').toLowerCase().includes(city.toLowerCase())
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-2xs'
                    : 'bg-white/10 text-white hover:bg-white/20 border border-white/10'
                }`}
              >
                📍 {city}
              </button>
            ))}

            <button
              onClick={() => { void detectGpsLocation(); }}
              disabled={isDetectingGps}
              className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              {isDetectingGps ? (
                <>
                  <div className="w-2.5 h-2.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>GPS...</span>
                </>
              ) : (
                <>
                  <Compass className="w-3 h-3" />
                  <span>Use GPS</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 3. Featured Products */}
      {featuredListings.length > 0 && (
        <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-8 w-full min-w-0">
          <div className="bg-amber-50 border border-amber-300/90 rounded-2xl p-2.5 sm:p-4 shadow-xs w-full min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-2.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <div className="p-1.5 rounded-lg bg-amber-500 text-white shadow-2xs shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xs sm:text-sm font-extrabold text-amber-950 flex items-center gap-1.5 min-w-0">
                    <span className="truncate">Featured Products</span>
                    <span className="text-[8px] font-bold text-amber-950 bg-amber-300 px-1.5 py-0.5 rounded-full border border-amber-400 uppercase shrink-0">
                      Featured
                    </span>
                  </h2>
                  <p className="text-[9.5px] text-amber-900/80 font-semibold truncate">
                    Verified highlights across Uganda
                  </p>
                </div>
              </div>

              <button
                onClick={() => setCurrentView('search')}
                className="text-[10px] font-bold text-amber-900 hover:text-amber-950 bg-white/80 px-2 py-1 rounded-md border border-amber-300 flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Browse All</span>
                <ArrowRight className="w-3 h-3 shrink-0" />
              </button>
            </div>

            <div className="listing-grid">
              {featuredListings.map((ad) => (
                <ListingCard key={ad.id} listing={ad} compact={true} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Products Nearest to You */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-8 w-full min-w-0">
        <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-2.5 sm:p-4 shadow-xs w-full min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-2.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <div className="p-1.5 rounded-lg bg-emerald-600 text-white shadow-2xs shrink-0">
                <MapPin className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xs sm:text-sm md:text-base font-extrabold text-emerald-950 truncate">
                  Nearest to You in {userLocation}
                </h2>
                <p className="text-[9.5px] text-emerald-900/80 font-semibold truncate">
                  Direct physical inspection &amp; instant local pickup
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                setSearchState(prev => ({ ...prev, district: userLocation }));
                setCurrentView('search');
              }}
              className="text-[10px] font-bold text-emerald-800 hover:text-emerald-950 bg-white px-2 py-1 rounded-md border border-emerald-300 flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {isLoading && nearestListings.length === 0 ? (
            <div className="listing-grid">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-white rounded-lg border border-slate-200 p-2 space-y-2 animate-pulse">
                  <div className="w-full h-24 bg-slate-200 rounded"></div>
                  <div className="h-3 bg-slate-200 rounded w-3/4"></div>
                  <div className="h-2.5 bg-slate-100 rounded w-1/2"></div>
                  <div className="h-3.5 bg-slate-200 rounded w-1/3"></div>
                </div>
              ))}
            </div>
          ) : nearestListings.length > 0 ? (
            <div className="listing-grid">
              {nearestListings.map((ad) => (
                <ListingCard key={ad.id} listing={ad} />
              ))}
            </div>
          ) : (
            <div className="p-5 text-center bg-white rounded-xl border border-emerald-200 text-[11px] text-slate-700 space-y-1.5">
              <p className="font-bold text-slate-900">No active local ads yet in {userLocation}.</p>
              <p className="text-slate-700 font-medium">Be the first seller in {userLocation} to publish a listing, or switch your area above.</p>
              <button
                onClick={() => setIsPostingAd(true)}
                className="mt-1 inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-bold text-[10px] shadow-xs hover:bg-emerald-700 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Post Listing in {userLocation}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 5. Category Container (All Categories Inside) */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-8 w-full min-w-0">
        {(() => {
          const validCategories = (categories || []).filter(
            (cat): cat is Category => Boolean(cat && typeof cat.name === 'string' && cat.name.trim().length > 0)
          );
          return (
            <div className="bg-white border border-slate-300 rounded-2xl shadow-xs overflow-hidden w-full min-w-0">
              {/* Single Category Trigger Header */}
              <button
                type="button"
                onClick={() => setIsCategoriesOpen((prev) => !prev)}
                aria-expanded={isCategoriesOpen}
                className="w-full min-h-[52px] px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <LayoutGrid className="w-4 h-4 text-white shrink-0" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight truncate">
                      Category
                    </h2>
                    <div className="flex items-center gap-1.5 text-[10.5px] sm:text-xs text-slate-600 font-semibold min-w-0 truncate">
                      <span>{validCategories.length} categories</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">
                        {isCategoriesOpen ? 'Tap any category to browse' : 'Tap to view all categories'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-bold text-emerald-800 whitespace-nowrap">
                    {isCategoriesOpen ? 'Close' : 'All Categories'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-emerald-800 shrink-0 transition-transform duration-200 ${
                      isCategoriesOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {/* All Categories Inside This Container */}
              {isCategoriesOpen && (
                <div className="border-t border-slate-200 bg-slate-50/70 p-2.5 sm:p-3.5 space-y-2.5 w-full min-w-0">
                  <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 w-full min-w-0">
                    {validCategories.map((cat, idx) => {
                      const IconComponent = (cat.icon && CATEGORY_ICON_MAP[cat.icon]) || Tag;
                      const catThemes = [
                        'bg-emerald-100 text-emerald-700 border-emerald-200',
                        'bg-orange-100 text-orange-700 border-orange-200',
                        'bg-blue-100 text-blue-700 border-blue-200',
                        'bg-amber-100 text-amber-700 border-amber-200',
                        'bg-indigo-100 text-indigo-700 border-indigo-200',
                        'bg-rose-100 text-rose-700 border-rose-200',
                        'bg-teal-100 text-teal-700 border-teal-200',
                        'bg-purple-100 text-purple-700 border-purple-200'
                      ];
                      const iconTheme = catThemes[idx % catThemes.length];
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleCategoryClick(cat.id)}
                          className="w-full min-w-0 min-h-[44px] overflow-hidden p-2 sm:p-2.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50/30 transition-all text-left flex items-center gap-2 group cursor-pointer"
                        >
                          <div className={`w-8 h-8 rounded-lg border ${iconTheme} flex items-center justify-center transition-transform group-hover:scale-105 shrink-0`}>
                            <IconComponent className="w-4 h-4 shrink-0" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="font-bold text-[11px] sm:text-xs text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2 break-words leading-snug">
                              {cat.name}
                            </h3>
                            <span className="text-[9.5px] font-semibold text-slate-600 block mt-0.5 truncate">
                              {cat.subcategories?.length || 0} items
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[10.5px] text-slate-600 font-semibold truncate">
                      Browse all {validCategories.length} marketplace sectors
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentView('search')}
                      className="text-[11px] font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>View All Listings</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* 6. Recently Posted Advertisements across Uganda */}
      {(isLoading || recentListings.length > 0) && (
        <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-8 w-full min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
            <div className="min-w-0 flex-1">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">Recent Ads Across Uganda</h2>
              <p className="text-[9.5px] text-slate-700 font-semibold truncate">Fresh listings published today across all districts</p>
            </div>

            <button
              onClick={() => setCurrentView('search')}
              className="text-[10px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>See More</span>
              <ArrowRight className="w-3 h-3 shrink-0" />
            </button>
          </div>

          {isLoading && recentListings.length === 0 ? (
            <div className="listing-grid">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="bg-white rounded-lg border border-slate-200 p-2 space-y-2 animate-pulse">
                  <div className="w-full h-24 bg-slate-200 rounded"></div>
                  <div className="h-3 bg-slate-200 rounded w-3/4"></div>
                  <div className="h-2.5 bg-slate-100 rounded w-1/2"></div>
                  <div className="h-3.5 bg-slate-200 rounded w-1/3"></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="listing-grid">
              {recentListings.map((ad) => (
                <ListingCard key={ad.id} listing={ad} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 7. Popular Listings by District Selector */}
      <section id="district-listings-section" className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-8 w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 min-w-0">
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">Explore by Specific District</h2>
            <p className="text-[9.5px] text-slate-700 font-semibold truncate">Filter active listings by any of the 135+ Ugandan districts</p>
          </div>

          {/* District Filter Controls */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 w-full sm:w-auto min-w-0">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 w-full sm:w-auto max-w-full min-w-0">
              {['Kampala', 'Wakiso', 'Jinja', 'Mbarara', 'Gulu', 'Lira'].map((d) => (
                <button
                  key={d}
                  onClick={() => handleDistrictChange(d)}
                  className={`px-2 py-1 text-[9.5px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    (selectedDistrictFilter || '').toLowerCase().includes(d.toLowerCase())
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white border border-slate-300 text-slate-900 hover:bg-slate-50'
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
              className="w-full sm:w-auto max-w-full min-w-0 bg-white border border-slate-300 text-slate-900 text-[10.5px] font-bold rounded-md px-2 py-1.5 focus:outline-none focus:border-emerald-600 cursor-pointer shadow-2xs"
            >
              <option value="" disabled>More Districts...</option>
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
          <div className="space-y-3">
            <div className="listing-grid">
              {districtListings
                .slice((districtPage - 1) * itemsPerPage, districtPage * itemsPerPage)
                .map((ad) => (
                  <ListingCard key={ad.id} listing={ad} />
                ))}
            </div>

            {/* Pagination Controls */}
            {Math.ceil(districtListings.length / itemsPerPage) > 1 && (
              <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px]">
                <span className="text-slate-800 font-bold">
                  Showing <strong className="text-slate-950 font-black">{(districtPage - 1) * itemsPerPage + 1}</strong>–<strong className="text-slate-950 font-black">{Math.min(districtPage * itemsPerPage, districtListings.length)}</strong> of <strong className="text-slate-950 font-black">{districtListings.length}</strong> ads in {selectedDistrictFilter}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setDistrictPage(p => Math.max(1, p - 1));
                      document.getElementById('district-listings-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    disabled={districtPage <= 1}
                    className="px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-slate-900 flex items-center gap-0.5 transition-all cursor-pointer shadow-2xs"
                  >
                    <ChevronLeft className="w-3 h-3" />
                    <span>Prev</span>
                  </button>

                  <div className="flex items-center gap-0.5">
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
                            className={`w-6 h-6 rounded-md font-black text-[10px] transition-all cursor-pointer flex items-center justify-center ${
                              pg === districtPage
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-white border border-slate-300 text-slate-900 hover:bg-slate-50'
                            }`}
                          >
                            {pg}
                          </button>
                        );
                      }
                      if (pg === 2 && districtPage > 3) {
                        return <span key={pg} className="px-0.5 text-slate-700 font-black">..</span>;
                      }
                      if (pg === total - 1 && districtPage < total - 2) {
                        return <span key={pg} className="px-0.5 text-slate-700 font-black">..</span>;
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
                    className="px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-slate-900 flex items-center gap-0.5 transition-all cursor-pointer shadow-2xs"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-5 text-center bg-white rounded-xl border border-slate-200 text-[10.5px] text-slate-700 font-semibold">
            No listings currently active in {selectedDistrictFilter}. Be the first to advertise there!
          </div>
        )}
      </section>
    </div>
  );
};
