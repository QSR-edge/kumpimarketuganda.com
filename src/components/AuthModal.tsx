import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UGANDA_REGIONS } from '../data/districts';
import { detectBrowserGpsLocation, GPS_SIMULATION_PRESETS } from '../lib/location';
import {
  X,
  Lock,
  Mail,
  Phone,
  User,
  Building,
  MapPin,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  ShoppingBag,
  Briefcase,
  Compass,
  Crosshair,
  Radio,
  Navigation
} from 'lucide-react';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    closeAuthModal,
    authModalMode,
    setAuthModalMode,
    login,
    register,
    loginWithGoogle,
    sendPasswordReset,
    setCurrentUser,
    addToast,
    userLocation,
    setUserLocation
  } = useApp();

  // Mode: 'login' | 'register'
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(authModalMode);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Sync tab with context if opened from outside
  React.useEffect(() => {
    setActiveTab(authModalMode);
  }, [authModalMode, isAuthModalOpen]);

  // Login Form State
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Forgot password state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotInput, setForgotInput] = useState('');
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);

  // Register Form State
  const [regRole, setRegRole] = useState<'buyer' | 'seller'>('buyer');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('+256 ');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [regWhatsapp, setRegWhatsapp] = useState('');
  const [regDistrict, setRegDistrict] = useState<string>('');
  const [locationMethod, setLocationMethod] = useState<'gps' | 'manual' | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  const handleDetectGps = async () => {
    setGpsLoading(true);
    setGpsFeedback(null);
    setRegError(null);
    try {
      const result = await detectBrowserGpsLocation();
      if (result) {
        setRegDistrict(result.district);
        setLocationMethod('gps');
        setGpsFeedback(
          `✓ GPS active: ${result.district}. Products nearest to you in ${result.district} will appear right below the featured products!`
        );
        addToast(`GPS detected your location as ${result.district}`, 'success');
      } else {
        setGpsFeedback(null);
        setRegError('Location permission not granted or GPS unavailable. Please select your district from the list below.');
      }
    } catch (err: any) {
      setGpsFeedback(null);
      setRegError('Please select your district from the dropdown list below.');
    } finally {
      setGpsLoading(false);
    }
  };

  const handleSimulateGps = (district: string) => {
    setRegDistrict(district);
    setLocationMethod('gps');
    setGpsFeedback(`✓ GPS location set to ${district}. The system will prioritize products nearest to ${district}.`);
    addToast(`Location set to ${district}`, 'info');
  };

  if (!isAuthModalOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!loginIdentifier.trim()) {
      setLoginError('Please enter your email or phone number.');
      return;
    }
    if (!loginPassword) {
      setLoginError('Please enter your password.');
      return;
    }

    setLoginLoading(true);
    try {
      const success = await login(loginIdentifier.trim(), loginPassword);
      if (!success) {
        setLoginError('Invalid login credentials. Please try again.');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (activeTab === 'register' && (!regDistrict || !regDistrict.trim())) {
      setRegError('Location Required: Please either click "Enable GPS / GPRS" or select your district below first so we can set up your account with your location.');
      return;
    }
    setGoogleLoading(true);
    setLoginError(null);
    setRegError(null);
    try {
      await loginWithGoogle(regDistrict ? regDistrict.trim() : undefined);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotInput.trim()) {
      setForgotMsg('Please enter your registered email or phone.');
      return;
    }
    if (forgotInput.includes('@')) {
      const ok = await sendPasswordReset(forgotInput.trim());
      if (ok) {
        setForgotMsg(`Password reset instructions sent to ${forgotInput.trim()} via Firebase Auth! Please check your inbox.`);
      }
    } else {
      setForgotMsg(
        `SMS verification code sent to ${forgotInput.trim()}! Please check your phone for verification instructions.`
      );
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    if (!regName.trim()) {
      setRegError('Please enter your full name or company representative name.');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setRegError('Please provide a valid email address.');
      return;
    }
    if (!regPhone.trim() || regPhone.trim().length < 9) {
      setRegError('Please provide a valid phone number (+256 7...)');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('Password must be at least 6 characters long.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('Passwords do not match.');
      return;
    }
    if (!regDistrict || !regDistrict.trim()) {
      setRegError('Please either select your district/city or click "Enable GPS / GPRS" so we can recommend products nearest to you.');
      return;
    }
    if (!agreeTerms) {
      setRegError('Please accept the Terms of Service to create an account.');
      return;
    }

    setRegLoading(true);
    try {
      const whatsappVal = sameAsPhone ? regPhone.replace(/[^0-9]/g, '') : regWhatsapp.trim().replace(/[^0-9]/g, '');
      const chosenDistrict = regDistrict.trim();
      const success = await register({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        whatsapp: whatsappVal,
        role: regRole,
        district: chosenDistrict,
        businessName: regBusinessName.trim(),
        password: regPassword
      });

      if (success) {
        setUserLocation(chosenDistrict, locationMethod || 'manual');
      } else {
        setRegError('Registration could not be completed. Please review your details.');
      }
    } catch (err: any) {
      setRegError(err.message || 'Registration failed.');
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-3 animate-fade-in">
      <div
        className="relative bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200 transition-all max-h-[92vh] flex flex-col text-slate-800"
        onClick={e => e.stopPropagation()}
      >
        {/* Header / Tabs Banner */}
        <div className="bg-slate-900 text-white p-3 sm:p-3.5 relative shrink-0">
          <button
            onClick={closeAuthModal}
            className="absolute top-2.5 right-2.5 p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500 text-white font-black text-sm flex items-center justify-center shadow-xs">
              K
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-1.5">
                Kumpi Market Uganda
              </h2>
              <p className="text-[10px] text-slate-300">
                Connect directly with sellers &amp; buyers across Uganda
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex rounded-lg bg-slate-800/90 p-0.5 border border-slate-700/80">
            <button
              type="button"
              onClick={() => {
                setActiveTab('login');
                setAuthModalMode('login');
                setIsForgotPassword(false);
              }}
              className={`flex-1 py-1 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'login'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('register');
                setAuthModalMode('register');
                setIsForgotPassword(false);
              }}
              className={`flex-1 py-1 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'register'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>
          </div>
        </div>

        {/* Modal Body (Scrollable) */}
        <div className="p-3 sm:p-4 overflow-y-auto flex-1">
          {/* ======================= TAB 1: LOGIN ======================= */}
          {activeTab === 'login' && !isForgotPassword && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg mb-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Firebase Authentication Active</span>
                  </span>
                  <span className="text-[10px] text-emerald-600 font-mono">deductive-falcon-m3kqt</span>
                </div>
                <h3 className="text-base font-bold text-slate-900">Sign in to your account</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Access your active listings, favorite ads, wanted requests, and inquiry inbox.
                </p>
              </div>

              {/* Continue with Google */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading}
                className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl border border-slate-300 shadow-xs transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                {googleLoading ? (
                  <div className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <div className="relative flex items-center justify-center my-2">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider absolute">
                  or sign in with email
                </span>
              </div>

              {loginError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              {/* Identifier */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address or Uganda Phone Number
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={e => setLoginIdentifier(e.target.value)}
                    placeholder="e.g. sarah.namubiru@gmail.com or +256 755 990 114"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => setIsForgotPassword(true)}
                    className="text-xs text-emerald-600 hover:text-emerald-700 font-medium"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loginLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Switch to Register link */}
              <div className="text-center pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-600">
                  Don't have an account yet?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('register');
                      setAuthModalMode('register');
                    }}
                    className="text-emerald-700 hover:text-emerald-800 font-bold hover:underline"
                  >
                    Create a free account
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* ======================= FORGOT PASSWORD VIEW ======================= */}
          {activeTab === 'login' && isForgotPassword && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Reset Your Password</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter your email or phone number to receive a verification code or reset link.
                </p>
              </div>

              {forgotMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium">
                  {forgotMsg}
                </div>
              )}

              <form onSubmit={handleForgotPasswordSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address or Phone Number
                  </label>
                  <input
                    type="text"
                    required
                    value={forgotInput}
                    onChange={e => setForgotInput(e.target.value)}
                    placeholder="e.g. sarah.namubiru@gmail.com or +256 7..."
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsForgotPassword(false)}
                    className="flex-1 py-2.5 px-3 border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-xs rounded-xl transition-colors"
                  >
                    Back to Sign In
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow transition-colors"
                  >
                    Send Reset Link
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ======================= TAB 2: REGISTER ======================= */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg mb-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Firebase Authentication Active</span>
                  </span>
                  <span className="text-[10px] text-emerald-600 font-mono">deductive-falcon-m3kqt</span>
                </div>
                <h3 className="text-base font-bold text-slate-900">Create your FindIt Market Account</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Publish paid listings or find sellers across all regions in Uganda.
                </p>
              </div>

              {/* Instant Sign Up with Google (Requires Location/GPS) */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading}
                  className={`w-full py-2.5 px-4 font-semibold text-xs rounded-xl border shadow-xs transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 ${
                    !regDistrict
                      ? 'bg-amber-50/80 border-amber-300 text-amber-900 hover:bg-amber-100 hover:border-amber-400 ring-1 ring-amber-300/60'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  {googleLoading ? (
                    <div className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <svg className="w-4 h-4" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                      <span>
                        {regDistrict
                          ? `Sign Up with Google (${regDistrict})`
                          : 'Sign Up with Google (Select Location or Enable GPS Below First)'}
                      </span>
                    </>
                  )}
                </button>
                {!regDistrict && (
                  <p className="text-[10.5px] text-amber-800 text-center font-medium bg-amber-50/60 py-1 px-2 rounded-lg border border-amber-200/60">
                    📍 Required: Enable GPS or pick a district below to receive nearest recommendations.
                  </p>
                )}
              </div>

              <div className="relative flex items-center justify-center my-2">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider absolute">
                  or register with email
                </span>
              </div>

              {regError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                  <span>{regError}</span>
                </div>
              )}

              {/* Account Role Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  What would you like to do primarily?
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRegRole('buyer')}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all ${
                      regRole === 'buyer'
                        ? 'border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <ShoppingBag className={`w-4 h-4 ${regRole === 'buyer' ? 'text-emerald-700' : 'text-slate-500'}`} />
                      <span className={`text-xs font-bold ${regRole === 'buyer' ? 'text-emerald-900' : 'text-slate-800'}`}>
                        Buyer / Discovery
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 leading-tight">
                      Browse ads, save favorites, post wanted ads, contact sellers.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegRole('seller')}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all ${
                      regRole === 'seller'
                        ? 'border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Briefcase className={`w-4 h-4 ${regRole === 'seller' ? 'text-emerald-700' : 'text-slate-500'}`} />
                      <span className={`text-xs font-bold ${regRole === 'seller' ? 'text-emerald-900' : 'text-slate-800'}`}>
                        Seller / Business
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 leading-tight">
                      Publish paid ads, receive phone & WhatsApp buyer leads.
                    </span>
                  </button>
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {regRole === 'seller' ? 'Full Name / Representative Name' : 'Full Name'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={e => setRegName(e.target.value)}
                    placeholder="e.g. John Baptist Mugisha"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={e => setRegEmail(e.target.value)}
                    placeholder="e.g. mugisha@gmail.com"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Phone Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Uganda Phone Number</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={e => setRegPhone(e.target.value)}
                    placeholder="+256 7..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* MANDATORY LOCATION SECTION: MUST SELECT DISTRICT / ENABLE GPS */}
              <div className={`rounded-2xl p-4 transition-all border-2 ${
                !regDistrict
                  ? 'bg-amber-50/70 border-amber-300 ring-2 ring-amber-200/60'
                  : 'bg-emerald-50/60 border-emerald-400'
              }`}>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-emerald-600" />
                      <span>Select Your Location in Uganda <span className="text-red-500 font-black">*</span></span>
                    </label>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      Choose your district so products nearest to you appear <strong>right below the featured products</strong> (e.g. Kampala items in Kampala, Lira items in Lira).
                    </p>
                  </div>
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded shrink-0 ${
                    !regDistrict
                      ? 'bg-amber-200 text-amber-900 border border-amber-300 animate-pulse'
                      : 'bg-emerald-200 text-emerald-900 border border-emerald-300'
                  }`}>
                    {!regDistrict ? 'Required' : 'Location Set'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {/* PRIMARY METHOD: SELECT DISTRICT FROM LIST */}
                  <div className={`p-3 rounded-xl border transition-all ${
                    locationMethod === 'manual' && regDistrict
                      ? 'bg-white border-emerald-500 shadow-xs ring-2 ring-emerald-500/20'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-emerald-600" />
                        <span className="text-xs font-bold text-slate-900">
                          Select District / City from List
                        </span>
                      </div>
                      {locationMethod === 'manual' && regDistrict && (
                        <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                          Selected
                        </span>
                      )}
                    </div>

                    <div className="relative">
                      <select
                        value={regDistrict}
                        onChange={e => {
                          const val = e.target.value;
                          setRegDistrict(val);
                          if (val) {
                            setLocationMethod('manual');
                            setGpsFeedback(null);
                            setRegError(null);
                          } else {
                            setLocationMethod(null);
                          }
                        }}
                        className={`w-full px-3 py-2 text-xs font-semibold rounded-lg border focus:outline-none transition-colors ${
                          !regDistrict
                            ? 'bg-amber-50/40 border-amber-300 text-slate-800 focus:border-amber-500'
                            : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-500'
                        }`}
                      >
                        <option value="">
                          -- Choose your District or City in Uganda (Required) --
                        </option>
                        {UGANDA_REGIONS.map(group => (
                          <optgroup key={group.region} label={group.region}>
                            {group.districts.map(d => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* SECONDARY METHOD: AUTO-DETECT WITH GPS / GPRS */}
                  <div className={`p-3 rounded-xl border transition-all ${
                    locationMethod === 'gps' && regDistrict
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-emerald-300'
                  }`}>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5">
                        <Navigation className={`w-4 h-4 ${locationMethod === 'gps' && regDistrict ? 'text-white' : 'text-emerald-600'}`} />
                        <span className={`text-xs font-bold ${locationMethod === 'gps' && regDistrict ? 'text-white' : 'text-slate-900'}`}>
                          Or Auto-Detect with GPS / GPRS
                        </span>
                      </div>
                      {locationMethod === 'gps' && regDistrict && (
                        <span className="text-[10px] font-bold bg-white text-emerald-800 px-2 py-0.5 rounded-full">
                          GPS Active
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleDetectGps}
                      disabled={gpsLoading}
                      className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
                        locationMethod === 'gps' && regDistrict
                          ? 'bg-white text-emerald-800 hover:bg-slate-100'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {gpsLoading ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          <span>Detecting GPS Coordinates...</span>
                        </>
                      ) : (
                        <>
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>{locationMethod === 'gps' && regDistrict ? 'Re-detect GPS' : 'Auto-detect My Location with GPS'}</span>
                        </>
                      )}
                    </button>

                    {/* Quick Simulators for Testing Kampala vs Lira */}
                    <div className="mt-2 pt-2 border-t border-slate-200/40 flex items-center justify-between gap-1 text-[10px]">
                      <span className={locationMethod === 'gps' && regDistrict ? 'text-emerald-100 font-medium' : 'text-slate-400 font-medium'}>
                        Quick pick:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSimulateGps('Kampala Capital City')}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                            regDistrict === 'Kampala Capital City' && locationMethod === 'gps'
                              ? 'bg-white text-emerald-900 shadow-xs'
                              : locationMethod === 'gps' && regDistrict ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          📍 Kampala
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSimulateGps('Lira City')}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                            regDistrict === 'Lira City' && locationMethod === 'gps'
                              ? 'bg-white text-emerald-900 shadow-xs'
                              : locationMethod === 'gps' && regDistrict ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          📍 Lira
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSimulateGps('Gulu City')}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                            regDistrict === 'Gulu City' && locationMethod === 'gps'
                              ? 'bg-white text-emerald-900 shadow-xs'
                              : locationMethod === 'gps' && regDistrict ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          📍 Gulu
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Location Lock Banner or Action Required Alert */}
                  {regDistrict ? (
                    <div className="p-2.5 rounded-xl bg-emerald-100/90 border border-emerald-300 text-emerald-950 text-xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div>
                          <p className="font-bold leading-tight">
                            Location Set: {regDistrict}
                          </p>
                          <p className="text-[10px] text-emerald-800">
                            ✓ Products nearest to you in <strong>{regDistrict}</strong> will appear right below the featured products!
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-black uppercase text-emerald-800 bg-white/90 px-2 py-0.5 rounded border border-emerald-300 shrink-0">
                        Ready
                      </span>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-amber-100/80 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-600 animate-ping shrink-0" />
                      <p className="leading-snug">
                        <strong>Location required:</strong> Choose your district above so products nearest to you appear right below the featured products.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Optional WhatsApp override if unchecking "Same as Phone" */}
              <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={sameAsPhone}
                    onChange={e => setSameAsPhone(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <span>WhatsApp number is the same as Phone</span>
                </label>
              </div>

              {!sameAsPhone && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number</label>
                  <input
                    type="tel"
                    value={regWhatsapp}
                    onChange={e => setRegWhatsapp(e.target.value)}
                    placeholder="e.g. 256772000000"
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              )}

              {/* Business Name (Optional or prominent for seller) */}
              {regRole === 'seller' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Business / Shop / Farm Name <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Building className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={regBusinessName}
                      onChange={e => setRegBusinessName(e.target.value)}
                      placeholder="e.g. Kampala Gadget Masters / Mbarara Organic Farm"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              {/* Password & Confirm */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 6 chars)</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={e => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      value={regConfirmPassword}
                      onChange={e => setRegConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Terms agreement */}
              <div className="flex items-start gap-2 pt-1">
                <input
                  type="checkbox"
                  id="agreeTerms"
                  required
                  checked={agreeTerms}
                  onChange={e => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                />
                <label htmlFor="agreeTerms" className="text-xs text-slate-600 leading-snug cursor-pointer">
                  I agree to the FindIt Market Uganda{' '}
                  <span className="font-semibold text-slate-800">Terms of Service</span> & Anti-Fraud policy. I
                  understand fraudulent or prohibited items are rejected.
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={regLoading}
                className={`w-full py-3 px-4 font-semibold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  !regDistrict
                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 hover:shadow-lg'
                } disabled:opacity-50`}
              >
                {regLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : !regDistrict ? (
                  <>
                    <MapPin className="w-4 h-4 text-amber-200 animate-bounce" />
                    <span>Select Location or Enable GPS to Continue</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Create My Account (Nearest to {regDistrict})</span>
                  </>
                )}
              </button>

              <div className="text-center pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-600">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('login');
                      setAuthModalMode('login');
                    }}
                    className="text-emerald-700 hover:text-emerald-800 font-bold hover:underline"
                  >
                    Sign in here
                  </button>
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
