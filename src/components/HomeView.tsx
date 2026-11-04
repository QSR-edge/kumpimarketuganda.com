import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, Category } from '../types';
import { api } from '../lib/api';
import { HeroSearch } from './HeroSearch';
import { ListingCard } from './ListingCard';
import { UGANDA_REGIONS } from '../data/districts';
import { sortListingsByRecommendation } from '../lib/recommendations';
import { isSameDistrict } from '../lib/location';
import { INITIAL_LISTINGS } from '../data/initialData';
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
  Flame,
  CheckCircle2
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
        return parsed;
      }
    }
  } catch {}
  return INITIAL_LISTINGS;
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

  const [recentListings, setRecentListings] = useState<Advertisement[]>(() => {
    const all = getInitialListings();
    const sorted = [...all].sort((a, b) => getTime(b?.createdAt) - getTime(a?.createdAt));
    return sorted.slice(0, 8);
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

  useEffect(() => {
    setSelectedDistrictFilter(userLocation || 'Kampala Capital City');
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
      {settings?.heroNotice && (
        <div className="hidden sm:block max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8">
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
            <div className="flex items-center gap-2 font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{settings.heroNotice}</span>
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
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="p-3 sm:p-3.5 rounded-xl bg-gradient-to-r from-emerald-900 via-slate-900 to-slate-900 text-white shadow-sm border border-emerald-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Navigation className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-emerald-300 font-semibold uppercase tracking-wider">
                  Location Feed
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {locationSource === 'gps' ? 'GPS Active' : 'District'}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 leading-tight mt-0.5">
                <span>Nearest to:</span>
                <span className="text-emerald-400 underline decoration-emerald-500 underline-offset-2">
                  {userLocation}
                </span>
              </p>
            </div>
          </div>

          {/* Quick Location Switcher & GPS trigger */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 font-medium hidden sm:inline">Area:</span>
            {['Kampala', 'Lira', 'Gulu', 'Jinja', 'Mbarara'].map((city) => (
              <button
                key={city}
                onClick={() => setUserLocation(city, 'manual')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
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
              className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              {isDetectingGps ? (
                <>
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>GPS...</span>
                </>
              ) : (
                <>
                  <Compass className="w-3.5 h-3.5" />
                  <span>Use GPS</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 3. Featured Products (Very compact, neat, and non-overlapping) */}
      {featuredListings.length > 0 && (
        <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <Sparkles className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <span>Featured Products</span>
                  <span className="text-[9px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded-full border border-amber-200 uppercase">
                    Featured
                  </span>
                </h2>
                <p className="text-[11px] text-slate-500">
                  Verified featured highlights across Uganda
                </p>
              </div>
            </div>

            <button
              onClick={() => setCurrentView('search')}
              className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
            >
              <span>Browse All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {featuredListings.map((ad) => (
              <ListingCard key={ad.id} listing={ad} compact={true} />
            ))}
          </div>
        </section>
      )}

      {/* 4. Products Nearest to You (Right below the Featured Products) */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
              <MapPin className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <span>Products Nearest to You in {userLocation}</span>
              </h2>
              <p className="text-xs text-slate-500">
                Local listings available right in {userLocation} right below featured products for fast physical inspection & immediate local pickup
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setSearchState(prev => ({ ...prev, district: userLocation }));
                setCurrentView('search');
              }}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
            >
              <span>View All in {userLocation}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {isLoading && nearestListings.length === 0 ? (
          <div className="listing-grid">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200 p-3 space-y-3 animate-pulse">
                <div className="w-full h-36 bg-slate-200 rounded-xl"></div>
                <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                <div className="h-3 bg-slate-100 rounded w-1/2"></div>
                <div className="h-5 bg-slate-200 rounded w-1/3"></div>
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
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-xs text-slate-500 space-y-2">
            <p className="font-semibold text-slate-700">No active local ads yet in {userLocation}.</p>
            <p>Be the first seller in {userLocation} to publish a listing, or switch your browsing location above.</p>
            <button
              onClick={() => setIsPostingAd(true)}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs shadow hover:bg-emerald-700 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post Listing in {userLocation}</span>
            </button>
          </div>
        )}
      </section>

      {/* 5. Popular Categories Section */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">Explore by Category</h2>
            <p className="text-[11px] text-slate-500">Find items and verified sellers in your sector</p>
          </div>

          <button
            onClick={() => setCurrentView('search')}
            className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
          >
            <span>View All</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-2.5">
          {(categories || []).slice(0, 12).map((cat) => {
            if (!cat) return null;
            const IconComponent = (cat.icon && CATEGORY_ICON_MAP[cat.icon]) || Tag;
            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryClick(cat.id)}
                className="p-3 rounded-lg bg-white border border-slate-200 hover:border-emerald-600 hover:shadow-sm transition-all text-left flex flex-col justify-between group cursor-pointer"
              >
                <div className="w-8 h-8 rounded-md bg-slate-100 group-hover:bg-emerald-50 text-slate-700 group-hover:text-emerald-700 flex items-center justify-center transition-colors mb-2">
                  <IconComponent className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-[11px] sm:text-xs text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1">
                    {cat.name || 'Category'}
                  </h3>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {cat.subcategories?.length || 0} subcategories
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 6. Recently Posted Advertisements across Uganda */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">Recent Advertisements Across Uganda</h2>
            <p className="text-[11px] text-slate-500">Fresh listings published today across all districts</p>
          </div>

          <button
            onClick={() => setCurrentView('search')}
            className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
          >
            <span>See More</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {isLoading && recentListings.length === 0 ? (
          <div className="listing-grid">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200 p-3 space-y-3 animate-pulse">
                <div className="w-full h-36 bg-slate-200 rounded-xl"></div>
                <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                <div className="h-3 bg-slate-100 rounded w-1/2"></div>
                <div className="h-5 bg-slate-200 rounded w-1/3"></div>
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

      {/* 7. Popular Listings by District Selector */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Explore by Specific District</h2>
            <p className="text-xs text-slate-500">Filter active listings by any of the 135+ Ugandan districts</p>
          </div>

          {/* District Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {['Kampala', 'Wakiso', 'Jinja', 'Mbarara', 'Gulu', 'Lira'].map((d) => (
                <button
                  key={d}
                  onClick={() => handleDistrictChange(d)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    (selectedDistrictFilter || '').toLowerCase().includes(d.toLowerCase())
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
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
              className="bg-white border border-slate-200 text-slate-800 text-xs font-medium rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-emerald-600 cursor-pointer shadow-xs"
            >
              <option value="" disabled>More Districts & Cities...</option>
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
          <div className="listing-grid">
            {districtListings.map((ad) => (
              <ListingCard key={ad.id} listing={ad} />
            ))}
          </div>
        ) : (
          <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
            No listings currently active in {selectedDistrictFilter}. Be the first to advertise there!
          </div>
        )}
      </section>

      {/* 6. How it works / Platform Transparency Banner */}
      <section className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-3xl p-8 md:p-12 shadow-xl grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-4">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
              Direct Marketplace Advantage
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              Sellers Advertise. Buyers Discover. Transact Directly.
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              FindIt Market gives you the reach of a national advertising platform with none of the middleman friction. Buyers call and message sellers directly on WhatsApp to inspect items in person.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <button
                onClick={() => setIsPostingAd(true)}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Post an Advertisement</span>
              </button>
              <button
                onClick={() => setIsHowItWorksOpen(true)}
                className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold transition-all border border-slate-700 cursor-pointer"
              >
                How It Works
              </button>
            </div>
          </div>

          <div className="md:col-span-5 grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
              <span className="text-2xl font-black text-emerald-400 tabular-nums">0%</span>
              <p className="text-xs font-bold text-white">Sales Commission</p>
              <p className="text-[11px] text-slate-400">Keep 100% of whatever price you agree upon</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
              <span className="text-2xl font-black text-amber-400 tabular-nums">1-Tap</span>
              <p className="text-xs font-bold text-white">Direct WhatsApp</p>
              <p className="text-[11px] text-slate-400">Buyers click to start chat instantly</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
              <span className="text-2xl font-black text-blue-400 tabular-nums">MoMo</span>
              <p className="text-xs font-bold text-white">Instant Listing Fee</p>
              <p className="text-[11px] text-slate-400">MTN & Airtel Money quick publishing</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
              <span className="text-2xl font-black text-rose-400 tabular-nums">Verified</span>
              <p className="text-xs font-bold text-white">Spam Free</p>
              <p className="text-[11px] text-slate-400">Paid model stops bulk bots and scammers</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
