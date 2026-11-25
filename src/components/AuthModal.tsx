import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { detectDeviceLocationAuto } from '../lib/location';
import { ALL_DISTRICTS } from '../data/districts';
import {
  scanAndStandardizeImageFile,
  STANDARD_IMAGE_WIDTH,
  STANDARD_IMAGE_HEIGHT
} from '../lib/imageStandard';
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
  Briefcase,
  Crosshair,
  AlertCircle,
  RefreshCw,
  Upload,
  IdCard,
  Camera,
  LogOut
} from 'lucide-react';

export const AuthModal: React.FC = () => {
  const {
    currentUser,
    isAuthModalOpen,
    closeAuthModal,
    authModalMode,
    setAuthModalMode,
    login,
    register,
    completeRegistrationOnboarding,
    loginWithGoogle,
    sendPasswordReset,
    logout,
    addToast,
    userLocation,
    setUserLocation
  } = useApp();

  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'complete_onboarding'>(authModalMode);
  const [authStep, setAuthStep] = useState<'location' | 'form'>(
    authModalMode === 'complete_onboarding' ? 'form' : 'location'
  );
  const [googleLoading, setGoogleLoading] = useState(false);

  // Auto-detected Device Location state
  const [detectedDistrict, setDetectedDistrict] = useState<string>(userLocation || 'Kampala Capital City');
  const [detectedSource, setDetectedSource] = useState<'gps' | 'network'>('gps');
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(true);

  useEffect(() => {
    setActiveTab(authModalMode);
    if (authModalMode === 'complete_onboarding') {
      setAuthStep('form');
    }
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

  // Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Forgot password state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotInput, setForgotInput] = useState('');
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);

  // Registration & One-Time Document Submission State
  const [accountType, setAccountType] = useState<'regular' | 'business'>('regular');
  const [regName, setRegName] = useState('');
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regOwnerFullName, setRegOwnerFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('+256 ');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [regWhatsapp, setRegWhatsapp] = useState('');
  const [regDistrict, setRegDistrict] = useState<string>(userLocation || 'Kampala Capital City');
  const [regAvatarDataUrl, setRegAvatarDataUrl] = useState<string>('');
  const [regNationalIdDataUrl, setRegNationalIdDataUrl] = useState<string>('');
  const [isProcessingAvatar, setIsProcessingAvatar] = useState(false);
  const [isProcessingIdDoc, setIsProcessingIdDoc] = useState(false);

  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [redirectNotice, setRedirectNotice] = useState<string | null>(null);
  const [regAlreadyExistsEmail, setRegAlreadyExistsEmail] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthModalOpen) {
      setAuthStep(authModalMode === 'complete_onboarding' ? 'form' : 'location');
      setIsForgotPassword(false);
      setLoginError(null);
      setRegError(null);
      setRedirectNotice(null);
      setRegAlreadyExistsEmail(null);
      if (authModalMode === 'complete_onboarding' && currentUser) {
        if (currentUser.email) setRegEmail(currentUser.email);
        if (currentUser.name && !regName) setRegName(currentUser.name);
        if (currentUser.name && !regOwnerFullName) setRegOwnerFullName(currentUser.name);
        if (currentUser.phone && regPhone === '+256 ') setRegPhone(currentUser.phone);
        if (currentUser.district) setRegDistrict(currentUser.district);
      }
      void runAutoDeviceLocation(false);
    }
  }, [isAuthModalOpen, authModalMode]);

  useEffect(() => {
    if (detectedDistrict && !currentUser?.district) {
      setRegDistrict(detectedDistrict);
    }
  }, [detectedDistrict, currentUser?.district]);

  if (!isAuthModalOpen) return null;

  const activeDistrict = regDistrict || detectedDistrict || userLocation || 'Kampala Capital City';

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'avatar' | 'kyc'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (kind === 'avatar') setIsProcessingAvatar(true);
    else setIsProcessingIdDoc(true);

    try {
      const standardized = await scanAndStandardizeImageFile(file);
      if (kind === 'avatar') {
        setRegAvatarDataUrl(standardized.dataUrl);
        addToast(
          `Profile photo scanned & standardized (${STANDARD_IMAGE_WIDTH}×${STANDARD_IMAGE_HEIGHT} JPEG).`,
          'success'
        );
      } else {
        setRegNationalIdDataUrl(standardized.dataUrl);
        addToast(
          `National ID scanned & standardized (${STANDARD_IMAGE_WIDTH}×${STANDARD_IMAGE_HEIGHT} JPEG).`,
          'success'
        );
      }
    } catch (err: any) {
      addToast(err?.message || 'File blocked or unreadable. Please choose a genuine JPG, PNG, or WebP photo.', 'error');
    } finally {
      if (kind === 'avatar') setIsProcessingAvatar(false);
      else setIsProcessingIdDoc(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setRedirectNotice(null);

    if (!loginEmail.trim() || !loginEmail.includes('@')) {
      setLoginError('Please enter your registered email address.');
      return;
    }
    if (!loginPassword) {
      setLoginError('Please enter your password.');
      return;
    }

    setLoginLoading(true);
    try {
      const result = await login(loginEmail.trim(), loginPassword);
      if (!result.success) {
        setLoginError(result.error || 'Invalid email or password. Please try again.');
      } else if (result.needsOnboarding) {
        if (result.prefillEmail) setRegEmail(result.prefillEmail);
        if (result.prefillName) {
          setRegName(result.prefillName);
          setRegOwnerFullName(result.prefillName);
        }
        setActiveTab('complete_onboarding');
        setAuthStep('form');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setLoginError(null);
    setRegError(null);
    setRedirectNotice(null);
    try {
      const result = await loginWithGoogle(activeDistrict, activeTab === 'register' ? 'register' : 'login');
      if (!result.success) {
        if (result.error && result.error !== 'Google sign-in was cancelled.') {
          if (activeTab === 'login') setLoginError(result.error);
          else setRegError(result.error);
        }
      } else if (result.needsOnboarding) {
        if (result.prefillEmail) setRegEmail(result.prefillEmail);
        if (result.prefillName) {
          setRegName(result.prefillName);
          setRegOwnerFullName(result.prefillName);
        }
        setActiveTab('complete_onboarding');
        setAuthStep('form');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotInput.trim() || !forgotInput.includes('@')) {
      setForgotMsg('Please enter your registered email address.');
      return;
    }
    const ok = await sendPasswordReset(forgotInput.trim());
    if (ok) {
      setForgotMsg(`Password reset link sent to ${forgotInput.trim()}! Please check your inbox and spam folder.`);
    }
  };

  const validateOnboardingFields = (): string | null => {
    if (accountType === 'regular') {
      if (!regName.trim() || regName.trim().length < 2) {
        return 'Please enter your full registered name as shown on your National ID.';
      }
    } else {
      if (!regBusinessName.trim() || regBusinessName.trim().length < 2) {
        return 'Please enter your registered Business Name.';
      }
      if (!regOwnerFullName.trim() || regOwnerFullName.trim().length < 2) {
        return "Please enter the Business Owner's full registered name as shown on National ID.";
      }
    }
    const digits = regPhone.replace(/[^0-9]/g, '');
    if (digits.length < 9) {
      return 'Please enter a valid Uganda phone number (e.g. +256 772 123 456).';
    }
    if (!regDistrict) {
      return 'Please select your district.';
    }
    if (!regAvatarDataUrl) {
      return 'Please upload a Profile Photo before activating your account.';
    }
    if (!regNationalIdDataUrl) {
      return 'Please upload a clear National ID photo before activating your account (one-time submission).';
    }
    if (isProcessingAvatar || isProcessingIdDoc) {
      return 'Please wait while your photos finish scanning and standardizing.';
    }
    if (!agreeTerms) {
      return 'Please accept the Terms of Service to continue.';
    }
    return null;
  };

  const handleRegisterOrCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRedirectNotice(null);
    setRegAlreadyExistsEmail(null);

    const validationErr = validateOnboardingFields();
    if (validationErr) {
      setRegError(validationErr);
      return;
    }

    const isCompletingExistingAuth = activeTab === 'complete_onboarding';
    if (!isCompletingExistingAuth) {
      if (!regEmail.trim() || !regEmail.includes('@')) {
        setRegError('Please provide a valid email address.');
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
    }

    setRegLoading(true);
    try {
      const whatsappVal = sameAsPhone
        ? regPhone.replace(/[^0-9]/g, '')
        : regWhatsapp.trim().replace(/[^0-9]/g, '');

      const onboardingPayload = {
        accountType,
        name: accountType === 'business' ? regOwnerFullName.trim() : regName.trim(),
        ownerFullName: accountType === 'business' ? regOwnerFullName.trim() : regName.trim(),
        businessName: accountType === 'business' ? regBusinessName.trim() : '',
        phone: regPhone.trim(),
        whatsapp: whatsappVal,
        district: regDistrict || activeDistrict,
        avatarUrl: regAvatarDataUrl,
        nationalIdUrl: regNationalIdDataUrl,
        email: (isCompletingExistingAuth ? currentUser?.email : regEmail)?.trim().toLowerCase() || ''
      };

      const result = isCompletingExistingAuth
        ? await completeRegistrationOnboarding(onboardingPayload)
        : await register({
            ...onboardingPayload,
            email: regEmail.trim().toLowerCase(),
            password: regPassword
          });

      if (result.success) {
        setUserLocation(regDistrict || activeDistrict, 'manual');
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

  const renderOnboardingFields = (isCompleting: boolean) => (
    <div className="space-y-4">
      {/* One-time notice */}
      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-950 flex items-start gap-2 leading-relaxed">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <span>
          <strong>One-Time Document Submission:</strong> Submit your details and National ID once to activate your permanent account. You will never be asked for your National ID again during normal logins on any device.
        </span>
      </div>

      {/* Account Type Selector: Regular Account vs Business Account */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1.5">
          Select Account Type <span className="text-rose-500">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setAccountType('regular')}
            className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
              accountType === 'regular'
                ? 'border-emerald-600 bg-emerald-50/90 ring-2 ring-emerald-500/20'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <User className={`w-4 h-4 ${accountType === 'regular' ? 'text-emerald-700' : 'text-slate-500'}`} />
              <span className={`text-xs font-bold ${accountType === 'regular' ? 'text-emerald-950' : 'text-slate-800'}`}>
                Regular Account
              </span>
            </div>
            <span className="text-[11px] text-slate-500 leading-snug">
              Personal buying &amp; selling across Uganda.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAccountType('business')}
            className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
              accountType === 'business'
                ? 'border-emerald-600 bg-emerald-50/90 ring-2 ring-emerald-500/20'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <Briefcase className={`w-4 h-4 ${accountType === 'business' ? 'text-emerald-700' : 'text-slate-500'}`} />
              <span className={`text-xs font-bold ${accountType === 'business' ? 'text-emerald-950' : 'text-slate-800'}`}>
                Business Account
              </span>
            </div>
            <span className="text-[11px] text-slate-500 leading-snug">
              Shop, dealer or company with badge verification.
            </span>
          </button>
        </div>
      </div>

      {/* Dynamic Name / Business Fields */}
      {accountType === 'regular' ? (
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Full Registered Name (as shown on National ID) <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              value={regName}
              onChange={e => setRegName(e.target.value)}
              placeholder="e.g. John Baptist Mugisha"
              className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Building className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={regBusinessName}
                onChange={e => setRegBusinessName(e.target.value)}
                placeholder="e.g. Kampala Gadget Masters Ltd"
                className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Owner&apos;s Full Registered Name (as shown on National ID) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={regOwnerFullName}
                onChange={e => setRegOwnerFullName(e.target.value)}
                placeholder="e.g. Sarah Namukasa"
                className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* Email + Password (only when creating email/password account directly) */}
      {!isCompleting && (
        <>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={regEmail}
                onChange={e => setRegEmail(e.target.value)}
                placeholder="e.g. mugisha@gmail.com"
                className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password (min 6 chars) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] pl-9 pr-9 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Confirm Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  value={regConfirmPassword}
                  onChange={e => setRegConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Phone & District */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Uganda Phone Number <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              required
              value={regPhone}
              onChange={e => setRegPhone(e.target.value)}
              placeholder="+256 772 123 456"
              className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            District <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={regDistrict}
              onChange={e => setRegDistrict(e.target.value)}
              required
              className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 cursor-pointer"
            >
              {ALL_DISTRICTS.map(d => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* WhatsApp toggle */}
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
            placeholder="e.g. +256 772 000 000"
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
        </div>
      )}

      {/* Required Profile Photo & National ID Photo (Scanned & Standardized) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {/* Profile Photo */}
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-emerald-700" />
              <span>Profile Photo *</span>
            </span>
            {regAvatarDataUrl && (
              <span className="text-[10px] font-bold text-emerald-700">✓ Ready</span>
            )}
          </div>

          {regAvatarDataUrl ? (
            <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-emerald-300 bg-white">
              <img src={regAvatarDataUrl} alt="Profile preview" className="w-full h-full object-contain" />
              <button
                type="button"
                onClick={() => setRegAvatarDataUrl('')}
                className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white hover:bg-rose-700 cursor-pointer shadow"
                title="Remove photo"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <label className={`flex flex-col items-center justify-center aspect-[4/3] rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-white text-center p-2 transition-colors ${isProcessingAvatar ? 'opacity-60' : 'cursor-pointer'}`}>
              {isProcessingAvatar ? (
                <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mb-1" />
              ) : (
                <Upload className="w-5 h-5 text-emerald-600 mb-1" />
              )}
              <span className="text-[11px] font-bold text-slate-700">
                {isProcessingAvatar ? 'Scanning...' : 'Upload Profile Photo'}
              </span>
              <span className="text-[10px] text-slate-400">JPG / PNG / WebP</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={isProcessingAvatar}
                onChange={e => void handlePhotoUpload(e, 'avatar')}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* National ID Photo */}
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <IdCard className="w-3.5 h-3.5 text-emerald-700" />
              <span>National ID Photo *</span>
            </span>
            {regNationalIdDataUrl && (
              <span className="text-[10px] font-bold text-emerald-700">✓ Ready</span>
            )}
          </div>

          {regNationalIdDataUrl ? (
            <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-emerald-300 bg-white">
              <img src={regNationalIdDataUrl} alt="National ID preview" className="w-full h-full object-contain" />
              <button
                type="button"
                onClick={() => setRegNationalIdDataUrl('')}
                className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white hover:bg-rose-700 cursor-pointer shadow"
                title="Remove National ID photo"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <label className={`flex flex-col items-center justify-center aspect-[4/3] rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-white text-center p-2 transition-colors ${isProcessingIdDoc ? 'opacity-60' : 'cursor-pointer'}`}>
              {isProcessingIdDoc ? (
                <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mb-1" />
              ) : (
                <IdCard className="w-5 h-5 text-emerald-600 mb-1" />
              )}
              <span className="text-[11px] font-bold text-slate-700">
                {isProcessingIdDoc ? 'Scanning ID...' : 'Upload National ID'}
              </span>
              <span className="text-[10px] text-slate-400">Private • Admin Review Only</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={isProcessingIdDoc}
                onChange={e => void handlePhotoUpload(e, 'kyc')}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      {/* Terms agreement */}
      <div className="flex items-start gap-2.5 pt-1">
        <input
          type="checkbox"
          id="agreeTerms"
          required
          checked={agreeTerms}
          onChange={e => setAgreeTerms(e.target.checked)}
          className="mt-0.5 w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
        />
        <label htmlFor="agreeTerms" className="text-xs text-slate-600 leading-snug cursor-pointer">
          I confirm my registration details and National ID belong to me, and I agree to the Kumpi Market Uganda{' '}
          <span className="font-semibold text-slate-800">Terms of Service</span> &amp; Anti-Fraud policy.
        </label>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div
        className="relative bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden border border-slate-200 transition-all max-h-[92vh] flex flex-col text-slate-800"
        onClick={e => e.stopPropagation()}
      >
        {/* Header / Tabs Banner */}
        <div className="bg-slate-900 text-white p-4 relative shrink-0">
          <button
            onClick={closeAuthModal}
            className="absolute top-3 right-3 p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white font-black text-sm flex items-center justify-center shadow-xs shrink-0">
              K
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-1.5">
                Kumpi Market Uganda
              </h2>
              <p className="text-[11px] text-slate-300">
                {activeTab === 'complete_onboarding'
                  ? 'One-Time Account Activation & Identity Verification'
                  : authStep === 'location'
                    ? 'Step 1 of 2: Device Location Verification'
                    : `Step 2 of 2: ${activeTab === 'login' ? 'Sign In' : 'Create Permanent Account'}`}
              </p>
            </div>
          </div>

          {activeTab !== 'complete_onboarding' && (
            <div className="flex rounded-xl bg-slate-800/90 p-1 border border-slate-700/80 gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('login');
                  setAuthModalMode('login');
                  setIsForgotPassword(false);
                  setLoginError(null);
                  setRedirectNotice(null);
                }}
                className={`flex-1 min-h-[38px] py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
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
                className={`flex-1 min-h-[38px] py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'register'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Register</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {/* STEP 1: DEVICE LOCATION */}
          {authStep === 'location' && activeTab !== 'complete_onboarding' && (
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
                    {isDetectingLocation && !detectedDistrict ? 'Detecting Your Location...' : 'Your Device Location'}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 leading-relaxed">
                    Kumpi Market detects your device location so nearby products and local sellers appear first. Returning accounts always keep their saved district.
                  </p>
                </div>
              </div>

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
                    {isDetectingLocation && !detectedDistrict ? 'Locating device...' : detectedDistrict}
                  </span>
                </div>
                <div className="mt-3 pt-3 border-t border-emerald-200/70 flex justify-center">
                  <button
                    type="button"
                    onClick={() => runAutoDeviceLocation(true)}
                    disabled={isDetectingLocation}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Crosshair className={`w-3.5 h-3.5 ${isDetectingLocation ? 'animate-spin' : ''}`} />
                    <span>{isDetectingLocation ? 'Detecting Device...' : 'Refresh Device Location'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setAuthStep('form')}
                  className="w-full min-h-[46px] py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{activeTab === 'login' ? 'Continue to Sign In' : 'Continue to Registration'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: FORMS */}
          {authStep === 'form' && (
            <div className="space-y-4">
              {activeTab !== 'complete_onboarding' && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block leading-none">
                        Detected Location ({detectedSource === 'gps' ? 'GPS' : 'Device'})
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate block">{detectedDistrict}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthStep('location')}
                    className="shrink-0 inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Location</span>
                  </button>
                </div>
              )}

              {/* ======================= TAB 1: SIGN IN ======================= */}
              {activeTab === 'login' && !isForgotPassword && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Sign in to your account</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Sign in with your registered Google account or Email &amp; Password to automatically restore your profile, listings, and dashboard across any device.
                    </p>
                  </div>

                  {/* Google Sign-In */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading}
                    className="w-full min-h-[44px] py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl border border-slate-300 shadow-xs transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <div className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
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
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Registered Email Address</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={e => setLoginEmail(e.target.value)}
                        placeholder="e.g. yourname@gmail.com"
                        className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotInput(loginEmail);
                          setIsForgotPassword(true);
                        }}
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
                        value={loginPassword}
                        onChange={e => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full min-h-[44px] pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="w-full min-h-[46px] py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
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

                  <div className="text-center pt-2 border-t border-slate-100">
                    <p className="text-xs text-slate-600">
                      New to Kumpi Market?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('register');
                          setAuthModalMode('register');
                          setLoginError(null);
                        }}
                        className="text-emerald-700 hover:text-emerald-800 font-bold hover:underline cursor-pointer"
                      >
                        Register one permanent account
                      </button>
                    </p>
                  </div>
                </form>
              )}

              {/* ======================= FORGOT PASSWORD ======================= */}
              {activeTab === 'login' && isForgotPassword && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Reset Your Password</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Enter your registered email address to receive a password reset link.
                    </p>
                  </div>

                  {forgotMsg && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium">
                      {forgotMsg}
                    </div>
                  )}

                  <form onSubmit={handleForgotPasswordSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Registered Email Address</label>
                      <input
                        type="email"
                        required
                        value={forgotInput}
                        onChange={e => setForgotInput(e.target.value)}
                        placeholder="e.g. yourname@gmail.com"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                    </div>

                    <div className="flex gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsForgotPassword(false)}
                        className="flex-1 min-h-[42px] py-2.5 px-3 border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
                      >
                        Back to Sign In
                      </button>
                      <button
                        type="submit"
                        className="flex-1 min-h-[42px] py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow transition-colors cursor-pointer"
                      >
                        Send Reset Link
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* ======================= TAB 2: REGISTER (NEW USER) ======================= */}
              {activeTab === 'register' && (
                <form onSubmit={handleRegisterOrCompleteSubmit} className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Create Permanent Account</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Register with Google or Email &amp; Password. One permanent account per email across all devices.
                    </p>
                  </div>

                  {redirectNotice && (
                    <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs font-medium flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>{redirectNotice}</span>
                    </div>
                  )}

                  {/* Step A: Google Sign-Up (redirects to complete_onboarding for new users) */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading}
                    className="w-full min-h-[44px] py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl border border-slate-300 shadow-xs transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <div className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                        </svg>
                        <span>Register with Google</span>
                      </>
                    )}
                  </button>

                  <div className="relative flex items-center justify-center my-2">
                    <div className="border-t border-slate-200 w-full" />
                    <span className="bg-white px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider absolute">
                      or register with email &amp; password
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
                            setLoginEmail(regAlreadyExistsEmail);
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

                  {renderOnboardingFields(false)}

                  <button
                    type="submit"
                    disabled={regLoading || isProcessingAvatar || isProcessingIdDoc}
                    className="w-full min-h-[46px] py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {regLoading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Submit Registration &amp; Activate Account</span>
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

              {/* ======================= TAB 3: COMPLETE ONBOARDING (POST-GOOGLE/EMAIL) ======================= */}
              {activeTab === 'complete_onboarding' && (
                <form onSubmit={handleRegisterOrCompleteSubmit} className="space-y-4">
                  <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-100 border border-slate-200">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                        Authenticated Account
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate block">
                        {currentUser?.email || regEmail}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setAuthModalMode('login');
                        setActiveTab('login');
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-[11px] font-semibold cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Switch Account</span>
                    </button>
                  </div>

                  {regError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span>{regError}</span>
                    </div>
                  )}

                  {renderOnboardingFields(true)}

                  <button
                    type="submit"
                    disabled={regLoading || isProcessingAvatar || isProcessingIdDoc}
                    className="w-full min-h-[46px] py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {regLoading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Complete One-Time Activation</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
