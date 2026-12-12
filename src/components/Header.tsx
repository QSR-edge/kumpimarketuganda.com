import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ProtectedKycImage } from './ProtectedKycImage';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  PlusCircle,
  User,
  ShieldCheck,
  HelpCircle,
  Menu,
  X,
  Compass,
  Bookmark,
  Bell,
  LogIn,
  LogOut,
  UserPlus,
  LayoutDashboard,
  Smartphone,
  Download,
  Clock,
  Shield,
  MessageCircle,
  Video
} from 'lucide-react';

export const Header: React.FC = () => {
  const {
    currentUser,
    needsOnboarding,
    currentView,
    setCurrentView,
    openDashboardTab,
    openUploadFlow,
    setIsHowItWorksOpen,
    setIsPricingOpen,
    setIsInstallModalOpen,
    openPrivacySafety,
    favorites,
    resetSearch,
    openLoginModal,
    openRegisterModal,
    setAuthModalMode,
    setIsAuthModalOpen,
    logout
  } = useApp();

  const { install: triggerInstall, isInstalled } = usePWAInstall();

  const handleInstallApp = async () => {
    const outcome = await triggerInstall();
    if (outcome === 'manual_needed') {
      setIsInstallModalOpen(true);
    }
  };

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const closeUserMenu = () => {
    setIsUserMenuOpen(false);
    if (!(window as any).__kumpiBackIsDismissing) {
      (window as any).__kumpiSkipNextPop = true;
      window.history.back();
    }
  };
  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
    if (!(window as any).__kumpiBackIsDismissing) {
      (window as any).__kumpiSkipNextPop = true;
      window.history.back();
    }
  };

  // Give the app-wide Back handler a history step to dismiss open header menus.
  useEffect(() => {
    if (isUserMenuOpen || isMobileMenuOpen) {
      window.history.pushState({ kumpiHeaderMenu: true }, '', window.location.href);
    }
  }, [isUserMenuOpen, isMobileMenuOpen]);

  const ADMIN_EMAIL = 'saviorquest3@gmail.com';
  const isAdminUser = Boolean(currentUser && currentUser.email?.toLowerCase().trim() === ADMIN_EMAIL);
  const canPostAds =
    !currentUser ||
    isAdminUser ||
    currentUser.role === 'admin' ||
    (currentUser.accountStatus !== 'banned' &&
      currentUser.accountStatus !== 'suspended' &&
      currentUser.permissions?.canPostAds !== false);

  const handleNav = (view: typeof currentView) => {
    if (view === 'search') {
      resetSearch();
    }
    setCurrentView(view);
    closeMobileMenu();
  };

  const isProductsPage = currentView === 'search';

  return (
    <header
      className={`kmu-sticky-header transition-colors duration-200 shadow-md ${
        isProductsPage
          ? 'bg-[#f97316] border-b border-[#ea580c] text-white'
          : 'bg-[#ea580c] border-b border-[#c2410c] text-white'
      }`}
      style={{
        backgroundColor: isProductsPage ? '#f97316' : '#ea580c',
        color: '#ffffff',
        borderBottom: `1px solid ${isProductsPage ? '#ea580c' : '#c2410c'}`
      }}
    >
      <div
        className={`max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 transition-colors ${
          isProductsPage ? 'bg-[#f97316] text-white' : 'bg-[#ea580c] text-white'
        }`}
        style={{ backgroundColor: isProductsPage ? '#f97316' : '#ea580c', color: '#ffffff' }}
      >
        <div className="h-14 sm:h-[60px] flex items-center justify-between gap-x-2 sm:gap-x-3">
          {/* Zone 1: Brand Wordmark & Official Logo */}
          <div className="flex items-center gap-2 flex-1 sm:flex-initial shrink min-w-0">
            <button
              onClick={() => handleNav('home')}
              className="flex items-center gap-2 text-left focus:outline-none group cursor-pointer min-w-0 max-w-full"
            >
              <img
                src="/brand-emblem.png"
                alt="Kumpi Market Uganda"
                width={36}
                height={36}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="w-8 h-8 sm:w-9 sm:h-9 aspect-square object-contain shrink-0 rounded-full bg-transparent animate-spin"
                style={{
                  animationDuration: '5s',
                  imageRendering: '-webkit-optimize-contrast'
                }}
              />
              <div className="flex flex-col min-w-0 justify-center">
                <span
                  className="text-sm sm:text-[15px] font-extrabold tracking-tight text-white group-hover:text-orange-100 transition-colors truncate"
                  style={{ color: '#ffffff' }}
                >
                  Kumpi Market Uganda
                </span>
                <span className="text-[10px] text-orange-100 font-medium tracking-normal -mt-0.5 truncate hidden xl:inline">
                  Buy &amp; Sell. Connect. Grow.
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Clean Nav Links - Shown on desktop/tablet, mobile drawer handles phone */}
          <nav className="hidden lg:flex items-center gap-1.5 xl:gap-2 text-xs font-semibold text-white/90 shrink">
            <button
              onClick={() => handleNav('search')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 shrink-0 text-xs font-bold cursor-pointer ${
                currentView === 'search'
                  ? 'bg-orange-950/80 text-white font-bold border border-orange-400/50 shadow-xs'
                  : 'hover:bg-white/15 text-white/95 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0 text-orange-200" />
              <span>Browse<span className="hidden xl:inline"> Listings</span></span>
            </button>

            <button
              onClick={() => handleNav('recent_ads')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 shrink-0 text-xs font-bold cursor-pointer ${
                currentView === 'recent_ads'
                  ? 'bg-orange-950/80 text-white font-bold border border-orange-400/50 shadow-xs'
                  : 'hover:bg-white/15 text-white/95 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0 text-orange-200" />
              <span>Recent Ads</span>
            </button>

            <button
              onClick={() => handleNav('wanted')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 shrink-0 text-xs font-bold cursor-pointer ${
                currentView === 'wanted'
                  ? 'bg-orange-950/80 text-white font-bold border border-orange-400/50 shadow-xs'
                  : 'hover:bg-white/15 text-white/95 hover:text-white'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0 text-orange-200" />
              <span><span className="hidden xl:inline">Buyer </span>Wanted</span>
            </button>

            <button
              onClick={() => setIsHowItWorksOpen(true)}
              className="px-2.5 py-1.5 rounded-lg hover:bg-white/15 text-white/95 hover:text-white transition-colors whitespace-nowrap flex items-center gap-1.5 shrink-0 text-xs font-bold cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-orange-200 shrink-0" />
              <span>How It Works</span>
            </button>
          </nav>

          {/* Zone 3: Primary Action & Role Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Direct My Dashboard Button (visible on md+ screens, mobile has it in bottom nav) */}
            <button
              onClick={() => handleNav('my_dashboard')}
              className={`hidden md:flex items-center gap-1.5 h-9 px-2.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                currentView === 'my_dashboard' || currentView === 'seller_dashboard'
                  ? 'bg-slate-950 text-white border-slate-900'
                  : 'bg-white hover:bg-orange-50 text-orange-950 border-white/80'
              }`}
              title="My Dashboard: Manage your ads & renewals"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              <span>My Dashboard</span>
            </button>



            {/* Quick Favorites icon (visible on md+ screens) */}
            <button
              onClick={() => handleNav('buyer_dashboard')}
              aria-label="Saved Favorites"
              title="Saved Favorites"
              className="hidden md:flex relative h-9 w-9 items-center justify-center text-white/90 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Bookmark className="w-4 h-4" />
              {favorites.length > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 text-[9px] font-extrabold bg-white text-orange-700 rounded flex items-center justify-center tabular-nums">
                  {favorites.length}
                </span>
              )}
            </button>

            {/* Authenticated User Menu or Guest Auth Buttons */}
            {currentUser ? (
              <div className="relative shrink-0" data-kumpi-back-layer={isUserMenuOpen ? 'profile-menu' : undefined}>
                <button
                  onClick={() => isUserMenuOpen ? closeUserMenu() : setIsUserMenuOpen(true)}
                  className="h-9 w-9 flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 active:bg-white/25 rounded-lg transition-colors shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/40"
                  aria-expanded={isUserMenuOpen}
                  aria-label="User profile menu"
                  title={`${currentUser.name} (${isAdminUser ? 'Admin' : currentUser.accountType === 'business' ? 'Business Account' : 'Regular Account'})`}
                >
                  <User className="w-4.5 h-4.5 stroke-[2.2]" />
                </button>

                {/* Click outside dismiss backdrop */}
                {isUserMenuOpen && (
                  <div
                    className="fixed inset-0 z-40 bg-transparent"
                    data-kumpi-back-close
                    onClick={() => setIsUserMenuOpen(false)}
                  />
                )}

                {isUserMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-fade-in">
                    {/* User profile banner */}
                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-xs overflow-hidden shrink-0">
                          <ProtectedKycImage
                            src={currentUser.avatarUrl}
                            alt={currentUser.name}
                            className="w-full h-full object-cover"
                            fallback={<span>{currentUser.name.charAt(0)}</span>}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{currentUser.businessName || currentUser.name}</p>
                          <p className="text-xs text-slate-700 font-medium truncate">{currentUser.email}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${
                              isAdminUser
                                ? 'bg-indigo-100 text-indigo-800'
                                : currentUser.accountType === 'business'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-800'
                            }`}>
                              {isAdminUser ? 'Admin' : currentUser.accountType === 'business' ? 'Business' : 'Regular'}
                            </span>
                            <span className="text-[10px] text-slate-700 font-semibold">• {currentUser.district}</span>
                          </div>
                        </div>
                      </div>
                      {needsOnboarding && (
                        <button
                          type="button"
                          onClick={() => {
                            closeUserMenu();
                            setAuthModalMode('complete_onboarding');
                            setIsAuthModalOpen(true);
                          }}
                          className="mt-2.5 w-full py-1.5 px-2.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold text-center cursor-pointer transition-colors"
                        >
                          Complete Account Profile &rarr;
                        </button>
                      )}
                    </div>

                    {/* Navigation links */}
                    <div className="py-1.5 border-b border-slate-100">
                      {/* Universal My Dashboard for all users */}
                      <button
                        onClick={() => {
                          openDashboardTab('listings');
                          closeUserMenu();
                        }}
                        className={`w-full text-left px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer ${
                          currentView === 'my_dashboard' || currentView === 'seller_dashboard'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <LayoutDashboard className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div className="flex flex-col">
                          <span>My Dashboard</span>
                          <span className="text-[10px] text-slate-400 font-normal">Manage your ads, validity & inquiries</span>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          openDashboardTab('inquiries');
                          closeUserMenu();
                        }}
                        className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-emerald-50/70 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div className="flex flex-col">
                          <span>Messages</span>
                          <span className="text-[10px] text-slate-400 font-normal">Fast in-app marketplace chats</span>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          handleNav('buyer_dashboard');
                          closeUserMenu();
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <User className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Saved Ads & Wanted Requests</span>
                      </button>

                      {isAdminUser && (
                        <button
                          onClick={() => {
                            handleNav('admin_dashboard');
                            closeUserMenu();
                          }}
                          className={`w-full text-left px-4 py-2 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                            currentView === 'admin_dashboard'
                              ? 'bg-indigo-50 text-indigo-700 font-bold'
                              : 'text-indigo-600 hover:bg-indigo-50'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span>Platform Admin Console</span>
                        </button>
                      )}
                    </div>

                    {/* Privacy & Safety + Install App buttons in user menu */}
                    <div className="pt-1.5 border-t border-slate-100 px-2 space-y-1">
                      <button
                        onClick={() => {
                          closeUserMenu();
                          openPrivacySafety('security');
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Privacy, Data &amp; Safety</span>
                      </button>
                      <button
                        onClick={async () => {
                          closeUserMenu();
                          await handleInstallApp();
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Get App (APK / Computer)</span>
                      </button>
                    </div>

                    {/* Log Out button */}
                    <div className="pt-1 mt-1 border-t border-slate-100 px-2">
                      <button
                        onClick={() => {
                          logout();
                          closeUserMenu();
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>Sign Out of Kumpi Market</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Unauthenticated Guest Actions */
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={openLoginModal}
                  className="h-9 flex items-center gap-1 px-2.5 text-xs font-bold text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  style={{ color: '#ffffff' }}
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0 text-orange-100" style={{ color: '#ffedd5' }} />
                  <span>Log In</span>
                </button>

                <button
                  onClick={openRegisterModal}
                  className="hidden sm:flex h-9 items-center gap-1 px-2.5 text-xs font-bold text-orange-950 bg-white hover:bg-orange-50 border border-white/90 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  style={{ backgroundColor: '#ffffff', color: '#431407' }}
                >
                  <UserPlus className="w-3.5 h-3.5 text-orange-700 shrink-0" />
                  <span>Register</span>
                </button>
              </div>
            )}

            {/* Primary CTA: Post an Ad */}
            <button
              onClick={() => void openUploadFlow()}
              title={canPostAds ? 'Post an Ad' : 'Ad posting is restricted on your account'}
              className={`hidden sm:flex h-9 items-center gap-1.5 px-3 text-xs font-bold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-white/20 ${
                canPostAds ? 'bg-slate-950 hover:bg-black' : 'bg-slate-700/80 opacity-75'
              }`}
              style={{ backgroundColor: canPostAds ? '#020617' : '#334155', color: '#ffffff' }}
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0 stroke-[2.5] text-amber-400" />
              <span>{canPostAds ? 'Post an Ad' : 'Posting Restricted'}</span>
            </button>

            {/* Responsive Menu Toggle for Phone & Tablet Screen */}
            <button
              onClick={() => isMobileMenuOpen ? closeMobileMenu() : setIsMobileMenuOpen(true)}
              data-kumpi-back-close={isMobileMenuOpen ? true : undefined}
              className="lg:hidden h-9 w-9 flex items-center justify-center text-white focus:outline-none rounded-lg shrink-0 cursor-pointer"
              style={{
                color: '#ffffff',
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.35)'
              }}
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5 text-white" /> : <Menu className="w-5 h-5 text-white stroke-[2.3]" />}
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Drawer for Tablet & Mobile screens */}
      {isMobileMenuOpen && (
        <div data-kumpi-back-layer="mobile-menu" className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3.5 pb-5 space-y-2 text-slate-900 shadow-lg">
          {/* Mobile Auth Banner */}
          {currentUser ? (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm uppercase shrink-0 overflow-hidden">
                  <ProtectedKycImage
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    className="w-full h-full object-cover"
                    fallback={<span>{currentUser.name.charAt(0)}</span>}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{currentUser.businessName || currentUser.name}</p>
                  <p className="text-[11px] text-slate-600 font-semibold truncate">
                    {isAdminUser ? 'Admin' : currentUser.accountType === 'business' ? 'Business Account' : 'Regular Account'} · {currentUser.district}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  logout();
                  closeMobileMenu();
                }}
                className="text-xs text-rose-600 font-semibold px-2.5 py-2 hover:bg-rose-50 rounded-lg shrink-0 cursor-pointer"
              >
                Log Out
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200">
              <button
                onClick={() => {
                  openLoginModal();
                  closeMobileMenu();
                }}
                className="py-2 px-3 text-center text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-lg cursor-pointer"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  openRegisterModal();
                  closeMobileMenu();
                }}
                className="py-2 px-3 text-center text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                Create Account
              </button>
            </div>
          )}

          <div className="space-y-0.5 pt-1">
            <button
              onClick={() => handleNav('home')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              onClick={() => handleNav('recent_ads')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                currentView === 'recent_ads' ? 'bg-orange-50 text-orange-700' : 'text-slate-700 hover:bg-slate-50 hover:text-emerald-700'
              }`}
            >
              <Clock className="w-4 h-4 text-orange-500 shrink-0" />
              <span>Recent Ads</span>
            </button>
            <button
              onClick={() => handleNav('search')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition-colors cursor-pointer"
            >
              Browse Listings
            </button>
            <button
              onClick={() => handleNav('wanted')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition-colors cursor-pointer"
            >
              Buyer Wanted Requests
            </button>
            <button
              onClick={() => {
                setIsHowItWorksOpen(true);
                closeMobileMenu();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition-colors cursor-pointer"
            >
              How It Works
            </button>
            <button
              onClick={() => {
                setIsPricingOpen(true);
                closeMobileMenu();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition-colors cursor-pointer"
            >
              Listing Packages &amp; Fees
            </button>
            <button
              onClick={() => handleNav('my_dashboard')}
              className={`w-full text-left py-2.5 px-3 text-sm font-bold flex items-center gap-2 rounded-lg transition-colors cursor-pointer ${
                currentView === 'my_dashboard' || currentView === 'seller_dashboard'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'text-slate-800 hover:bg-slate-50'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 text-emerald-600" />
              <span>My Dashboard</span>
            </button>

            <button
              onClick={() => {
                openPrivacySafety('privacy');
                closeMobileMenu();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-emerald-700 transition-colors cursor-pointer flex items-center gap-2"
            >
              <Shield className="w-4 h-4 text-emerald-600" />
              <span>Privacy &amp; Safety</span>
            </button>
            {isAdminUser && (
              <button
                onClick={() => handleNav('admin_dashboard')}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Admin Dashboard
              </button>
            )}
          </div>

          {!isInstalled && (
            <div className="pt-2 border-t border-slate-100">
              <button
                onClick={async () => {
                  closeMobileMenu();
                  await handleInstallApp();
                }}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <span>Get Android App (.apk)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
