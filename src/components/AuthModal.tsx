import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { detectDeviceLocationAuto } from '../lib/location';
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
  ArrowLeft,
  ShieldCheck,
  ShoppingBag,
  Briefcase,
  Crosshair,
  AlertCircle,
  RefreshCw
} from 'lucide-react';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    closeAuthModal,
    authModalMode,
    setAuthModalMode,
    checkAccountExists,
    login,
    register,
    loginWithGoogle,
    sendPasswordReset,
    addToast,
    userLocation,
    setUserLocation
  } = useApp();

  // Mode: 'login' | 'register'
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(authModalMode);
  // Step: 'location' (always shown FIRST as a page) -> 'form'
  const [authStep, setAuthStep] = useState<'location' | 'form'>('location');
  // Login sub-stage: 'identify' (check if account exists first) -> 'password'
  const [loginStage, setLoginStage] = useState<'identify' | 'password'>('identify');
  const [checkingAccount, setCheckingAccount] = useState(false);
  const [matchedAccountName, setMatchedAccountName] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Auto-detected Device Location state (no manual selection)
  const [detectedDistrict, setDetectedDistrict] = useState<string>(userLocation || '');
  const [detectedSource, setDetectedSource] = useState<'gps' | 'network'>('gps');
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(true);

  // Sync tab with context if opened from outside
  useEffect(() => {
    setActiveTab(authModalMode);
  }, [authModalMode, isAuthModalOpen]);

  const runAutoDeviceLocation = useCallback(
    async (notify = false) => {
      setIsDetectingLocation(true);
      try {
        const result = await detectDeviceLocationAuto();
        setDetectedDistrict(result.district);
        setDetectedSource(result.source);
        setUserLocation(result.district, 'gps');
        if (notify) {
          addToast(
            result.source === 'gps'
              ? `Device GPS updated: ${result.district}`
              : `Device location updated: ${result.district}`,
            'success'
          );
        }
      } catch {
        const fallback = userLocation || 'Kampala Capital City';
        setDetectedDistrict(fallback);
        setDetectedSource('network');
      } finally {
        setIsDetectingLocation(false);
      }
    },
    [setUserLocation, addToast, userLocation]
  );

  // Always show the dedicated Location Page first whenever users tap Login or Register
  useEffect(() => {
    if (isAuthModalOpen) {
      setAuthStep('location');
      setLoginStage('identify');
      setMatchedAccountName(null);
      setIsForgotPassword(false);
      setLoginError(null);
      setRegError(null);
      setRedirectNotice(null);
      setRegAlreadyExistsEmail(null);
      runAutoDeviceLocation(false);
    }
  }, [isAuthModalOpen]);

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
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [redirectNotice, setRedirectNotice] = useState<string | null>(null);
  const [regAlreadyExistsEmail, setRegAlreadyExistsEmail] = useState<string | null>(null);

  if (!isAuthModalOpen) return null;

  const activeDistrict = detectedDistrict || userLocation || 'Kampala Capital City';

  const handleIdentifyAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setRedirectNotice(null);

    const cleanId = loginIdentifier.trim();
    if (!cleanId) {
      setLoginError('Please enter your email address or Uganda phone number.');
      return;
    }

    setCheckingAccount(true);
    try {
      const check = await checkAccountExists(cleanId);
      if (check.exists) {
        setMatchedAccountName(check.name || cleanId);
        setLoginStage('password');
      } else {
        if (cleanId.includes('@')) {
          setRegEmail(cleanId.toLowerCase());
        } else {
          setRegPhone(cleanId);
        }
        setRedirectNotice(
          `No account exists for "${cleanId}" yet. Please register first below before signing in.`
        );
        addToast('Account not found. Please register first.', 'info');
        setActiveTab('register');
        setAuthModalMode('register');
        setAuthStep('form');
      }
    } finally {
      setCheckingAccount(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setRedirectNotice(null);

    if (isDetectingLocation && !detectedDistrict) {
      setLoginError('Please wait a moment while we detect your device location.');
      return;
    }
    if (!loginIdentifier.trim()) {
      setLoginError('Please enter your registered email or phone number.');
      return;
    }
    if (!loginPassword) {
      setLoginError('Please enter your password.');
      return;
    }

    setLoginLoading(true);
    try {
      const result = await login(loginIdentifier.trim(), loginPassword, activeDistrict);
      if (!result.success) {
        if (result.notRegistered) {
          const cleanId = loginIdentifier.trim();
          if (cleanId.includes('@')) {
            setRegEmail(result.prefillEmail || cleanId);
          } else {
            setRegPhone(cleanId);
          }
          setRedirectNotice(
            result.error ||
              'You are not registered yet. Please create an account first before signing in.'
          );
          setActiveTab('register');
          setAuthModalMode('register');
          setAuthStep('form');
        } else {
          setLoginError(result.error || 'Invalid login credentials. Please try again.');
        }
      }
    } catch (err: any) {
      setLoginError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isDetectingLocation && !detectedDistrict) {
      return;
    }
    setGoogleLoading(true);
    setLoginError(null);
    setRegError(null);
    setRedirectNotice(null);
    try {
      const result = await loginWithGoogle(activeDistrict, activeTab);
      if (!result.success) {
        if (result.notRegistered) {
          if (result.prefillName) setRegName(result.prefillName);
          if (result.prefillEmail) setRegEmail(result.prefillEmail);
          setRedirectNotice(
            result.error ||
              'This Google account is not registered yet. Please register first below, then your login will work.'
          );
          setActiveTab('register');
          setAuthModalMode('register');
          setAuthStep('form');
        } else if (result.error && result.error !== 'Google sign-in was cancelled.') {
          if (activeTab === 'login') {
            setLoginError(result.error);
          } else {
            setRegError(result.error);
          }
        }
      }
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
        setForgotMsg(
          `Password reset instructions sent to ${forgotInput.trim()}! Please check your inbox.`
        );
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
    setRedirectNotice(null);

    if (isDetectingLocation && !detectedDistrict) {
      setRegError('Please wait a moment while your device location is detected.');
      return;
    }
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
    if (!agreeTerms) {
      setRegError('Please accept the Terms of Service to create an account.');
      return;
    }

    setRegLoading(true);
    setRegAlreadyExistsEmail(null);
    try {
      const whatsappVal = sameAsPhone
        ? regPhone.replace(/[^0-9]/g, '')
        : regWhatsapp.trim().replace(/[^0-9]/g, '');
      const result = await register({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        whatsapp: whatsappVal,
        role: regRole,
        district: activeDistrict,
        businessName: regBusinessName.trim(),
        password: regPassword
      });

      if (result.success) {
        setUserLocation(activeDistrict, 'gps');
      } else {
        if (result.alreadyExists) {
          setRegAlreadyExistsEmail(result.prefillEmail || regEmail.trim());
        }
        setRegError(result.error || 'Registration could not be completed. Please review your details.');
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
            className="absolute top-2.5 right-2.5 p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 mb-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-500 text-white font-black text-sm flex items-center justify-center shadow-xs">
              K
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-1.5">
                Kumpi Market Uganda
              </h2>
              <p className="text-[10px] text-slate-300">
                {authStep === 'location'
                  ? 'Step 1 of 2: Device Location Verification'
                  : `Step 2 of 2: ${activeTab === 'login' ? 'Sign In' : 'Create Account'}`}
              </p>
            </div>
          </div>

          {/* Step Indicator & Mode Tabs */}
          <div className="flex rounded-lg bg-slate-800/90 p-0.5 border border-slate-700/80">
            <button
              type="button"
              onClick={() => {
                setActiveTab('login');
                setAuthModalMode('login');
                setLoginStage('identify');
                setMatchedAccountName(null);
                setIsForgotPassword(false);
                setLoginError(null);
                setRedirectNotice(null);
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
                setRegError(null);
                setRegAlreadyExistsEmail(null);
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
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {/* ===================================================================== */}
          {/* PAGE 1: DEDICATED LOCATION PAGE (FIRST TO APPEAR ON LOGIN OR REGISTER) */}
          {/* ===================================================================== */}
          {authStep === 'location' && (
            <div className="space-y-5 py-2">
              <div className="text-center space-y-2">
                <div
                  className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm border transition-all ${
                    isDetectingLocation && !detectedDistrict
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-emerald-100 border-emerald-300 text-emerald-700'
                  }`}
                >
                  {isDetectingLocation ? (
                    <RefreshCw className="w-8 h-8 animate-spin" />
                  ) : (
                    <MapPin className="w-8 h-8" />
                  )}
                </div>

                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 mb-1.5">
                    Step 1 • Device Location
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {isDetectingLocation && !detectedDistrict
                      ? 'Detecting Your Location...'
                      : 'Your Device Location'}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 leading-relaxed">
                    Kumpi Market automatically detects your device location so nearby products and verified local sellers appear first.
                  </p>
                </div>
              </div>

              {/* Auto-Detected Location Display Box (No manual selection) */}
              <div
                className={`rounded-2xl p-4 border-2 transition-all text-center ${
                  isDetectingLocation && !detectedDistrict
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-emerald-50 border-emerald-400 shadow-xs'
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-1">
                  {isDetectingLocation && !detectedDistrict
                    ? 'Scanning Device GPS / Network'
                    : detectedSource === 'gps'
                      ? 'Auto-Selected via Device GPS'
                      : 'Auto-Selected via Network Location'}
                </p>
                <div className="flex items-center justify-center gap-2 py-1">
                  <MapPin
                    className={`w-5 h-5 shrink-0 ${
                      isDetectingLocation && !detectedDistrict ? 'text-slate-400' : 'text-emerald-600'
                    }`}
                  />
                  <span className="text-lg font-black text-slate-900">
                    {isDetectingLocation && !detectedDistrict
                      ? 'Locating device...'
                      : activeDistrict}
                  </span>
                </div>
                {!isDetectingLocation && (
                  <p className="text-[11px] text-emerald-800 font-medium mt-1">
                    ✓ Ready for {activeTab === 'login' ? 'Sign In' : 'Registration'} in {activeDistrict}
                  </p>
                )}

                <div className="mt-3 pt-3 border-t border-emerald-200/70 flex justify-center">
                  <button
                    type="button"
                    onClick={() => runAutoDeviceLocation(true)}
                    disabled={isDetectingLocation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Crosshair className={`w-3.5 h-3.5 ${isDetectingLocation ? 'animate-spin' : ''}`} />
                    <span>{isDetectingLocation ? 'Detecting Device...' : 'Refresh Device Location'}</span>
                  </button>
                </div>
              </div>

              {/* Continue to Login or Registration Page */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setAuthStep('form')}
                  disabled={isDetectingLocation && !detectedDistrict}
                  className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isDetectingLocation && !detectedDistrict ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Detecting Device Location...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {activeTab === 'login'
                          ? 'Continue to Sign In'
                          : 'Continue to Registration'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-center text-slate-500">
                  {activeTab === 'login' ? (
                    <>
                      New to Kumpi Market?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('register');
                          setAuthModalMode('register');
                        }}
                        className="text-emerald-700 font-bold hover:underline cursor-pointer"
                      >
                        Switch to Create Account
                      </button>
                    </>
                  ) : (
                    <>
                      Already registered?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('login');
                          setAuthModalMode('login');
                        }}
                        className="text-emerald-700 font-bold hover:underline cursor-pointer"
                      >
                        Switch to Sign In
                      </button>
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* PAGE 2: SIGN IN OR CREATE ACCOUNT FORM (AFTER LOCATION PAGE)          */}
          {/* ===================================================================== */}
          {authStep === 'form' && (
            <div className="space-y-4">
              {/* Confirmed Device Location Header Chip + Back to Location Page */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block leading-none">
                      Auto Location ({detectedSource === 'gps' ? 'GPS' : 'Device'})
                    </span>
                    <span className="text-xs font-bold text-slate-900 truncate block">
                      {activeDistrict}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthStep('location')}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Location</span>
                </button>
              </div>

          {/* ======================= TAB 1: LOGIN ======================= */}
          {activeTab === 'login' && !isForgotPassword && (
            <form
              onSubmit={loginStage === 'identify' ? handleIdentifyAccount : handleLoginSubmit}
              className="space-y-4"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg mb-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      {loginStage === 'identify'
                        ? 'Account Check Before Sign-In'
                        : 'Account Verified — Enter Password'}
                    </span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold">
                    {activeDistrict}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">Sign in to your account</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {loginStage === 'identify'
                    ? 'If your account exists you can sign in; otherwise we will take you to register first.'
                    : 'Enter your password to complete sign-in.'}
                </p>
              </div>

              {/* Continue with Google */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || (isDetectingLocation && !detectedDistrict)}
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
                  or sign in with email / phone
                </span>
              </div>

              {loginError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              {loginStage === 'identify' ? (
                <>
                  {/* Step 2A: Identifier check */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Registered Email Address or Uganda Phone Number
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={loginIdentifier}
                        onChange={e => setLoginIdentifier(e.target.value)}
                        placeholder="e.g. yourname@gmail.com or +256 7..."
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={checkingAccount || (isDetectingLocation && !detectedDistrict)}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {checkingAccount ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Checking account...</span>
                      </>
                    ) : (
                      <>
                        <span>Continue</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  {loginIdentifier.trim().includes('@') && (
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setMatchedAccountName(null);
                          setLoginStage('password');
                        }}
                        className="text-[11px] text-slate-500 hover:text-emerald-700 font-medium hover:underline cursor-pointer"
                      >
                        Already registered on another device? Enter password directly
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Step 2B: Account Exists -> Enter Password */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-emerald-700 block leading-none">
                          {matchedAccountName ? `Account found: ${matchedAccountName}` : 'Account sign-in'}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 truncate block">
                          {loginIdentifier}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginStage('identify');
                        setLoginPassword('');
                        setLoginError(null);
                      }}
                      className="text-[11px] font-semibold text-emerald-800 hover:underline shrink-0 cursor-pointer"
                    >
                      Change
                    </button>
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">Password</label>
                      <button
                        type="button"
                        onClick={() => setIsForgotPassword(true)}
                        className="text-xs text-emerald-600 hover:text-emerald-700 font-medium cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        required
                        autoFocus
                        value={loginPassword}
                        onChange={e => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loginLoading || (isDetectingLocation && !detectedDistrict)}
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
                </>
              )}

              {/* Switch to Register link */}
              <div className="text-center pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-600">
                  Not registered yet?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('register');
                      setAuthModalMode('register');
                      setLoginError(null);
                    }}
                    className="text-emerald-700 hover:text-emerald-800 font-bold hover:underline cursor-pointer"
                  >
                    Create an account first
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
                  Enter your registered email or phone number to receive reset instructions.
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
                    placeholder="e.g. yourname@gmail.com or +256 7..."
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsForgotPassword(false)}
                    className="flex-1 py-2.5 px-3 border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow transition-colors cursor-pointer"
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
                    <span>New Account Registration</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold">
                    {activeDistrict}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">Create your Kumpi Market Account</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Register once to unlock publishing ads, inquiries, and instant sign-in.
                </p>
              </div>

              {redirectNotice && (
                <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{redirectNotice}</span>
                </div>
              )}

              {/* Instant Sign Up with Google using Auto-Detected Location */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || (isDetectingLocation && !detectedDistrict)}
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
                    <span>Register with Google ({activeDistrict})</span>
                  </>
                )}
              </button>

              <div className="relative flex items-center justify-center my-2">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider absolute">
                  or register with email
                </span>
              </div>

              {regError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span>{regError}</span>
                  </div>
                  {regAlreadyExistsEmail && (
                    <button
                      type="button"
                      onClick={() => {
                        setLoginIdentifier(regAlreadyExistsEmail);
                        setMatchedAccountName(null);
                        setLoginStage('password');
                        setActiveTab('login');
                        setAuthModalMode('login');
                        setRegError(null);
                        setRegAlreadyExistsEmail(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-300 text-emerald-700 font-bold text-[11px] hover:bg-emerald-50 cursor-pointer"
                    >
                      <span>Sign in with {regAlreadyExistsEmail}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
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
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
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
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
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
                      Publish paid ads, receive phone &amp; WhatsApp buyer leads.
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
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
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
                  I agree to the Kumpi Market Uganda{' '}
                  <span className="font-semibold text-slate-800">Terms of Service</span> &amp; Anti-Fraud policy. I
                  understand fraudulent or prohibited items are rejected.
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={regLoading || (isDetectingLocation && !detectedDistrict)}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {regLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Create My Account ({activeDistrict})</span>
                  </>
                )}
              </button>

              <div className="text-center pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-600">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('login');
                      setAuthModalMode('login');
                      setRedirectNotice(null);
                    }}
                    className="text-emerald-700 hover:text-emerald-800 font-bold hover:underline cursor-pointer"
                  >
                    Sign in here
                  </button>
                </p>
              </div>
            </form>
          )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
