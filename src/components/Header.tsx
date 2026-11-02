import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  PlusCircle,
  User,
  ShieldCheck,
  Briefcase,
  HelpCircle,
  DollarSign,
  Menu,
  X,
  ChevronDown,
  Compass,
  Bookmark,
  Bell,
  LogIn,
  LogOut,
  UserPlus,
  LayoutDashboard,
  Sparkles,
  Smartphone,
  Download
} from 'lucide-react';

export const Header: React.FC = () => {
  const {
    currentUser,
    currentView,
    setCurrentView,
    setIsPostingAd,
    setIsHowItWorksOpen,
    setIsPricingOpen,
    setIsInstallModalOpen,
    favorites,
    resetSearch,
    openLoginModal,
    openRegisterModal,
    logout
  } = useApp();

  const { install: triggerInstall, isInstalled, isIOS } = usePWAInstall();

  const handleInstallApp = async () => {
    const outcome = await triggerInstall();
    if (outcome === 'manual_needed') {
      setIsInstallModalOpen(true);
    }
  };

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const ADMIN_EMAIL = 'saviorquest3@gmail.com';
  const isAdminUser = Boolean(currentUser && currentUser.email?.toLowerCase().trim() === ADMIN_EMAIL);

  const handleNav = (view: typeof currentView) => {
    if (view === 'search') {
      resetSearch();
    }
    setCurrentView(view);
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
      {/* 1. Mobile High-Visibility Sticky Install Bar - 100% visible on phone screens */}
      {!isInstalled && (
        <div
          className="text-white px-3 py-1.5 flex items-center justify-between text-xs font-semibold shadow-xs"
          style={{ backgroundColor: '#064e3b' }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm shrink-0">📲</span>
            <span className="truncate text-[11px] sm:text-xs font-bold text-white drop-shadow-xs">
              Install Kumpi Market App on Phone
            </span>
          </div>
          <button
            onClick={handleInstallApp}
            className="ml-2 px-3 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] rounded-lg shadow-sm shrink-0 flex items-center gap-1 active:scale-95 cursor-pointer uppercase tracking-tight"
            style={{ backgroundColor: '#f59e0b', color: '#020617' }}
          >
            <Download className="w-3 h-3 stroke-[2.5]" />
            <span>Install</span>
          </button>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-2 sm:gap-x-4 gap-y-1.5 py-2">
          {/* Zone 1: Brand Wordmark & Official Logo */}
          <div className="flex items-center gap-2 shrink-0 min-w-0 order-1">
            <button
              onClick={() => handleNav('home')}
              className="flex items-center gap-2 text-left focus:outline-none group cursor-pointer min-w-0"
            >
              <img
                src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
                alt="Kumpi Market Uganda"
                className="w-8 h-8 sm:w-10 sm:h-10 object-contain shrink-0 rounded-lg drop-shadow-2xs"
                style={{ imageRendering: '-webkit-optimize-contrast' }}
              />
              <div className="flex flex-col min-w-0">
                <span className="text-xs xs:text-sm sm:text-base font-black tracking-tight text-emerald-900 group-hover:text-emerald-700 transition-colors whitespace-nowrap truncate max-w-[125px] xs:max-w-none">
                  Kumpi Market Uganda
                </span>
                <span className="text-[9px] sm:text-[10px] text-emerald-700 font-semibold tracking-normal -mt-0.5 truncate hidden xs:inline">
                  Buy &amp; Sell. Connect. Grow.
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Clean Nav Links - Sleek app-bar category pills on mobile, elegant navbar on desktop */}
          <nav className="order-3 xl:order-2 w-full xl:w-auto flex items-center gap-1.5 sm:gap-2 text-xs font-semibold text-slate-600 shrink-0 pt-1.5 pb-0.5 xl:py-0 border-t border-slate-100 xl:border-0 overflow-x-auto no-scrollbar">
            <button
              onClick={() => handleNav('search')}
              className={`px-3 py-1 rounded-full xl:rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                currentView === 'search'
                  ? 'bg-emerald-100 text-emerald-800 font-bold border border-emerald-300/60'
                  : 'bg-slate-100 xl:bg-transparent hover:bg-slate-200 xl:hover:bg-slate-50 text-slate-700 hover:text-emerald-700'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>Browse Listings</span>
            </button>

            <button
              onClick={() => handleNav('wanted')}
              className={`px-3 py-1 rounded-full xl:rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                currentView === 'wanted'
                  ? 'bg-emerald-100 text-emerald-800 font-bold border border-emerald-300/60'
                  : 'bg-slate-100 xl:bg-transparent hover:bg-slate-200 xl:hover:bg-slate-50 text-slate-700 hover:text-emerald-700'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>Buyer Wanted</span>
            </button>

            <button
              onClick={() => setIsHowItWorksOpen(true)}
              className="px-3 py-1 rounded-full xl:rounded-md bg-slate-100 xl:bg-transparent hover:bg-slate-200 xl:hover:bg-slate-50 text-slate-700 hover:text-emerald-700 transition-colors whitespace-nowrap flex items-center gap-1.5 shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>How It Works</span>
            </button>

            <button
              onClick={() => setIsPricingOpen(true)}
              className="px-3 py-1 rounded-full xl:rounded-md bg-amber-50 xl:bg-transparent hover:bg-amber-100 xl:hover:bg-amber-50 text-amber-900 xl:text-slate-700 hover:text-emerald-700 border border-amber-200 xl:border-0 transition-colors whitespace-nowrap flex items-center gap-1.5 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Visibility Packages</span>
            </button>
          </nav>

          {/* Zone 3: Primary Action & Role Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 order-2 xl:order-3">
            {/* Direct My Dashboard Button (visible on sm+ screens, mobile has it in bottom nav) */}
            <button
              onClick={() => handleNav('my_dashboard')}
              className={`hidden sm:flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                currentView === 'my_dashboard' || currentView === 'seller_dashboard'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
              title="My Dashboard: Manage your ads & renewals"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>My Dashboard</span>
            </button>

            {/* Quick Favorites icon (visible on sm+ screens) */}
            <button
              onClick={() => handleNav('buyer_dashboard')}
              title="Saved Favorites"
              className="hidden sm:flex relative p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Bookmark className="w-4 h-4" />
              {favorites.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 text-[9px] font-bold bg-rose-500 text-white rounded-full flex items-center justify-center tabular-nums">
                  {favorites.length}
                </span>
              )}
            </button>

            {/* Authenticated User Menu or Guest Auth Buttons */}
            {currentUser ? (
              <div className="relative shrink-0">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-1 sm:gap-1.5 py-1 px-1.5 sm:py-1.5 sm:px-2.5 rounded-lg sm:rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors text-[10px] sm:text-xs font-medium text-slate-700 shadow-2xs shrink-0"
                >
                  <div className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-[10px] sm:text-xs uppercase overflow-hidden border border-emerald-200 shrink-0">
                    {currentUser.avatarUrl ? (
                      <img src={currentUser.avatarUrl} alt={currentUser.name} className="w-full h-full object-cover" />
                    ) : (
                      currentUser.name.charAt(0)
                    )}
                  </div>
                  <div className="hidden md:flex flex-col text-left">
                    <span className="font-bold text-slate-900 truncate max-w-[90px] lg:max-w-[110px]">
                      {currentUser.name.split(' ')[0]}
                    </span>
                    <span className="text-[9px] text-slate-500 capitalize leading-tight">
                      {isAdminUser ? 'Admin' : currentUser.role}
                    </span>
                  </div>
                  <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0" />
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-fade-in">
                    {/* User profile banner */}
                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-xs overflow-hidden">
                          {currentUser.avatarUrl ? (
                            <img src={currentUser.avatarUrl} alt={currentUser.name} className="w-full h-full object-cover" />
                          ) : (
                            currentUser.name.charAt(0)
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{currentUser.name}</p>
                          <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${
                              isAdminUser ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {isAdminUser ? 'Admin' : currentUser.role}
                            </span>
                            <span className="text-[10px] text-slate-400">• {currentUser.district}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Navigation links */}
                    <div className="py-1.5 border-b border-slate-100">
                      {/* Universal My Dashboard for all users */}
                      <button
                        onClick={() => {
                          handleNav('my_dashboard');
                          setIsUserMenuOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 transition-colors ${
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
                          handleNav('buyer_dashboard');
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
                      >
                        <User className="w-4 h-4 text-blue-600" />
                        <span>Saved Ads & Wanted Requests</span>
                      </button>

                      {isAdminUser && (
                        <button
                          onClick={() => {
                            handleNav('admin_dashboard');
                            setIsUserMenuOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2 text-xs font-semibold flex items-center gap-2.5 transition-colors ${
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

                    {/* Install App button in user menu */}
                    <div className="pt-1.5 border-t border-slate-100 px-2">
                      <button
                        onClick={async () => {
                          setIsUserMenuOpen(false);
                          await handleInstallApp();
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Install App (Home Screen)</span>
                      </button>
                    </div>

                    {/* Log Out button */}
                    <div className="pt-1 mt-1 border-t border-slate-100 px-2">
                      <button
                        onClick={() => {
                          logout();
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-rose-500" />
                        <span>Sign Out of FindIt Market</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Unauthenticated Guest Actions - ALWAYS visible on phone and desktop */
              <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
                <button
                  onClick={openLoginModal}
                  className="flex items-center gap-0.5 sm:gap-1 px-1.5 xs:px-2 sm:px-2.5 py-1 sm:py-1.5 text-[10px] xs:text-[11px] sm:text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span>Log In</span>
                </button>

                <button
                  onClick={openRegisterModal}
                  className="hidden xs:flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-700 shrink-0" />
                  <span>Register</span>
                </button>
              </div>
            )}

            {/* Direct 1-Tap Install App Button (if not already installed) */}
            {!isInstalled && (
              <button
                onClick={handleInstallApp}
                className="flex items-center gap-1 px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-black text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-[0.98] rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer uppercase tracking-tight"
                style={{ backgroundColor: '#f59e0b', color: '#020617' }}
                title="Install Kumpi Market App to your home screen"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Install</span>
              </button>
            )}

            {/* Primary CTA: Post an Ad */}
            <button
              onClick={() => setIsPostingAd(true)}
              className="flex items-center gap-1 px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
              style={{ backgroundColor: '#059669', color: '#ffffff' }}
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
              <span className="hidden xs:inline">Post an Ad</span>
              <span className="xs:hidden">+ Ad</span>
            </button>

            {/* Responsive Menu Toggle */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="xl:hidden p-1 sm:p-1.5 text-slate-600 hover:text-slate-900 focus:outline-none rounded-lg hover:bg-slate-100 shrink-0"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Drawer for Tablet & Mobile screens */}
      {isMobileMenuOpen && (
        <div className="xl:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3">
          {/* Top Drawer Install App Action (1-Tap Home Screen) */}
          {!isInstalled && (
            <button
              onClick={async () => {
                setIsMobileMenuOpen(false);
                await handleInstallApp();
              }}
              className="w-full p-3 rounded-xl text-left flex items-center justify-between transition-all cursor-pointer shadow-sm border border-emerald-400/60"
              style={{ backgroundColor: '#064e3b', color: '#ffffff' }}
            >
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="App Icon"
                  className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain shrink-0 shadow-xs"
                />
                <div>
                  <div className="text-xs font-black text-white flex items-center gap-1.5">
                    <span>Install Kumpi Market App</span>
                    <span className="text-[9px] font-black bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded-full uppercase">1-Tap</span>
                  </div>
                  <p className="text-[10px] text-emerald-100">Add to home screen for instant phone access</p>
                </div>
              </div>
              <div
                className="px-3 py-1.5 rounded-lg font-black text-xs uppercase tracking-tight flex items-center gap-1 shrink-0 shadow-xs"
                style={{ backgroundColor: '#f59e0b', color: '#020617' }}
              >
                <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Install</span>
              </div>
            </button>
          )}

          {/* Mobile Auth Banner */}
          {currentUser ? (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs uppercase">
                  {currentUser.name.charAt(0)}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">{currentUser.name}</p>
                  <p className="text-[11px] text-slate-500 capitalize">{currentUser.role} • {currentUser.district}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  logout();
                  setIsMobileMenuOpen(false);
                }}
                className="text-xs text-rose-600 font-semibold p-1.5 hover:bg-rose-50 rounded-lg"
              >
                Log Out
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200">
              <button
                onClick={() => {
                  openLoginModal();
                  setIsMobileMenuOpen(false);
                }}
                className="py-2 px-3 text-center text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-lg shadow-2xs"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  openRegisterModal();
                  setIsMobileMenuOpen(false);
                }}
                className="py-2 px-3 text-center text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs"
              >
                Create Account
              </button>
            </div>
          )}

          <button
            onClick={() => handleNav('home')}
            className="w-full text-left py-2 text-sm font-medium text-slate-700 hover:text-emerald-700"
          >
            Home
          </button>
          <button
            onClick={() => handleNav('search')}
            className="w-full text-left py-2 text-sm font-medium text-slate-700 hover:text-emerald-700"
          >
            Browse Listings
          </button>
          <button
            onClick={() => handleNav('wanted')}
            className="w-full text-left py-2 text-sm font-medium text-slate-700 hover:text-emerald-700"
          >
            Buyer Wanted Requests
          </button>
          <button
            onClick={() => {
              setIsHowItWorksOpen(true);
              setIsMobileMenuOpen(false);
            }}
            className="w-full text-left py-2 text-sm font-medium text-slate-700 hover:text-emerald-700"
          >
            How It Works
          </button>
          <button
            onClick={() => {
              setIsPricingOpen(true);
              setIsMobileMenuOpen(false);
            }}
            className="w-full text-left py-2 text-sm font-medium text-slate-700 hover:text-emerald-700"
          >
            Listing Packages & Fees
          </button>
          <button
            onClick={() => handleNav('my_dashboard')}
            className={`w-full text-left py-2.5 px-3 text-sm font-bold flex items-center gap-2 rounded-xl transition-colors ${
              currentView === 'my_dashboard' || currentView === 'seller_dashboard'
                ? 'bg-emerald-50 text-emerald-800'
                : 'text-slate-800 hover:bg-slate-50'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 text-emerald-600" />
            <span>My Dashboard</span>
          </button>
          {isAdminUser && (
            <button
              onClick={() => handleNav('admin_dashboard')}
              className="w-full text-left py-2 text-sm font-medium text-indigo-600 font-semibold"
            >
              Admin Dashboard
            </button>
          )}

          {/* Prominent Install App CTA in Mobile Drawer */}
          <div className="pt-3 border-t border-slate-100">
            <button
              onClick={async () => {
                setIsMobileMenuOpen(false);
                await handleInstallApp();
              }}
              className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
              <span>Install App on Home Screen</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
