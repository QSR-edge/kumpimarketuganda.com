import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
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
  LayoutDashboard
} from 'lucide-react';

export const Header: React.FC = () => {
  const {
    currentUser,
    currentView,
    setCurrentView,
    setIsPostingAd,
    setIsHowItWorksOpen,
    setIsPricingOpen,
    favorites,
    resetSearch,
    openLoginModal,
    openRegisterModal,
    logout
  } = useApp();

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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 sm:gap-4 lg:gap-6 h-16">
          {/* Zone 1: Brand Wordmark & Official Logo */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              onClick={() => handleNav('home')}
              className="flex items-center gap-2.5 sm:gap-3 text-left focus:outline-none group cursor-pointer"
            >
              <img
                src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
                alt="Kumpi Market Uganda Logo"
                className="w-10 h-10 sm:w-11 sm:h-11 object-contain rounded-xl shadow-xs border border-slate-100 bg-white"
              />
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-base sm:text-lg font-black tracking-tight text-emerald-800 group-hover:text-emerald-900 transition-colors whitespace-nowrap">
                    Kumpi Market
                  </span>
                  <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-200">
                    Uganda
                  </span>
                </div>
                <span className="text-[10px] sm:text-[11px] text-amber-600 font-bold tracking-normal -mt-0.5">
                  Buy &amp; Sell. Connect. Grow.
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Clean Nav Links */}
          <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-600 shrink-0">
            <button
              onClick={() => handleNav('search')}
              className={`hover:text-emerald-700 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                currentView === 'search' ? 'text-emerald-700 font-semibold' : ''
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Browse Listings</span>
            </button>


            <button
              onClick={() => handleNav('wanted')}
              className={`hover:text-emerald-700 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                currentView === 'wanted' ? 'text-emerald-700 font-semibold' : ''
              }`}
            >
              <Bell className="w-4 h-4" />
              <span>Buyer Wanted</span>
            </button>

            <button
              onClick={() => setIsHowItWorksOpen(true)}
              className="hover:text-emerald-700 transition-colors whitespace-nowrap flex items-center gap-1.5"
            >
              <HelpCircle className="w-4 h-4" />
              <span>How It Works</span>
            </button>

            <button
              onClick={() => setIsPricingOpen(true)}
              className="hover:text-emerald-700 transition-colors whitespace-nowrap flex items-center gap-1.5"
            >
              <DollarSign className="w-4 h-4" />
              <span>Listing Fees</span>
            </button>
          </nav>

          {/* Zone 3: Primary Action & Role Switcher */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Direct My Dashboard Button visible to EVERYBODY on tablet/desktop */}
            <button
              onClick={() => handleNav('my_dashboard')}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                currentView === 'my_dashboard' || currentView === 'seller_dashboard'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
              title="My Dashboard: Manage your ads & renewals"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-emerald-600" />
              <span>My Dashboard</span>
            </button>

            {/* Quick Favorites icon */}
            <button
              onClick={() => handleNav('buyer_dashboard')}
              title="Saved Favorites"
              className="relative p-2 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <Bookmark className="w-5 h-5" />
              {favorites.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 text-[10px] font-bold bg-rose-500 text-white rounded-full flex items-center justify-center tabular-nums">
                  {favorites.length}
                </span>
              )}
            </button>

            {/* Authenticated User Menu or Guest Auth Buttons */}
            {currentUser ? (
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2 py-1.5 px-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors text-xs font-medium text-slate-700 shadow-2xs"
                >
                  <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs uppercase overflow-hidden border border-emerald-200">
                    {currentUser.avatarUrl ? (
                      <img src={currentUser.avatarUrl} alt={currentUser.name} className="w-full h-full object-cover" />
                    ) : (
                      currentUser.name.charAt(0)
                    )}
                  </div>
                  <div className="hidden sm:flex flex-col text-left">
                    <span className="font-bold text-slate-900 truncate max-w-[110px]">
                      {currentUser.name.split(' ')[0]}
                    </span>
                    <span className="text-[10px] text-slate-500 capitalize leading-tight">
                      {isAdminUser ? 'Administrator' : currentUser.role}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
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

                    {/* Log Out button */}
                    <div className="pt-2 mt-2 border-t border-slate-100 px-2">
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
              /* Unauthenticated Guest Actions */
              <div className="hidden sm:flex items-center gap-2">
                <button
                  onClick={openLoginModal}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Log In</span>
                </button>

                <button
                  onClick={openRegisterModal}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Register</span>
                </button>
              </div>
            )}

            {/* Primary CTA: Post an Ad */}
            <button
              onClick={() => setIsPostingAd(true)}
              className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] rounded-xl shadow-sm hover:shadow transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post an Ad</span>
            </button>

            {/* Responsive Menu Toggle (Visible below xl screens where full nav is packed away) */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="xl:hidden p-2 text-slate-600 hover:text-slate-900 focus:outline-none"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Drawer for Tablet & Mobile screens */}
      {isMobileMenuOpen && (
        <div className="xl:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3">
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
        </div>
      )}
    </header>
  );
};
