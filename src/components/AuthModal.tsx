import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { detectDeviceLocationAuto } from '../lib/location';
import { UGANDA_REGIONS, ALL_DISTRICTS } from '../data/districts';
import { inferRegionFromDistrict } from '../lib/packages';
import { GMAIL_ONLY_ERROR, isAllowedGmailEmail } from '../lib/sanitize';
import { LiquidLoadingOverlay } from './LiquidLoadingOverlay';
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
  Briefcase,
  Crosshair,
  AlertCircle,
  RefreshCw,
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
    setUserLocation,
    openPrivacySafety
  } = useApp();

  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'complete_onboarding'>(authModalMode);
  const [authStep, setAuthStep] = useState<'location' | 'form'>('form');
  const [googleLoading, setGoogleLoading] = useState(false);
  const loginAttemptRef = useRef(false);
  const googleAttemptRef = useRef(false);

  // Auto-detected Device Location state
  const [detectedDistrict, setDetectedDistrict] = useState<string>(userLocation || 'Kampala Capital City');
  const [detectedSource, setDetectedSource] = useState<'gps' | 'network'>('gps');
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(true);

  useEffect(() => {
    setActiveTab(authModalMode);
    setAuthStep('form');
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
  const [forgotLoading, setForgotLoading] = useState(false);

  // Simple Registration State (Google Sign-In first -> Name, Email, Phone, Region/District, Account Type)
  const [accountType, setAccountType] = useState<'regular' | 'business'>('regular');
  const [regName, setRegName] = useState('');
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regOwnerFullName, setRegOwnerFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('+256 ');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [regWhatsapp, setRegWhatsapp] = useState('');
  const [regRegion, setRegRegion] = useState<string>(() =>
    inferRegionFromDistrict(userLocation || 'Kampala Capital City')
  );
  const [regDistrict, setRegDistrict] = useState<string>(userLocation || 'Kampala Capital City');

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
      setAuthStep('form');
      setIsForgotPassword(false);
      setForgotMsg(null);
      setLoginError(null);
      setRegError(null);
      setRedirectNotice(null);
      setRegAlreadyExistsEmail(null);
      void runAutoDeviceLocation(false);
    }
  }, [isAuthModalOpen, authModalMode]);

  useEffect(() => {
    if (isAuthModalOpen && authModalMode === 'complete_onboarding' && currentUser) {
      if (currentUser.email) setRegEmail(currentUser.email);
      if (currentUser.name && !regName) setRegName(currentUser.name);
      if (currentUser.name && !regOwnerFullName) setRegOwnerFullName(currentUser.name);
      if (currentUser.businessName && !regBusinessName) setRegBusinessName(currentUser.businessName);
      if (currentUser.accountType === 'business') setAccountType('business');
      const registeredPhone = currentUser.phone || currentUser.whatsapp || '';
      if (registeredPhone && (regPhone === '+256 ' || !regPhone.trim())) setRegPhone(registeredPhone);
      if (currentUser.district) {
        setRegDistrict(currentUser.district);
        setRegRegion(currentUser.region || inferRegionFromDistrict(currentUser.district));
      }
    }
  }, [isAuthModalOpen, authModalMode, currentUser?.id, currentUser?.email, currentUser?.phone, currentUser?.whatsapp]);

  useEffect(() => {
    if (detectedDistrict && !currentUser?.district) {
      setRegDistrict(detectedDistrict);
      setRegRegion(inferRegionFromDistrict(detectedDistrict));
    }
  }, [detectedDistrict, currentUser?.district]);

  if (!isAuthModalOpen) return null;

  const activeDistrict = regDistrict || detectedDistrict || userLocation || 'Kampala Capital City';
  const regionGroup = UGANDA_REGIONS.find((g) => g.region === regRegion) || UGANDA_REGIONS[0];
  const districtsForRegion = regionGroup?.districts || ALL_DISTRICTS;

  const handleRegionChange = (nextRegion: string) => {
    setRegRegion(nextRegion);
    const grp = UGANDA_REGIONS.find((g) => g.region === nextRegion);
    if (grp && grp.districts.length > 0 && !grp.districts.includes(regDistrict)) {
      setRegDistrict(grp.districts[0]);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginAttemptRef.current) return;
    setLoginError(null);
    setRedirectNotice(null);

    if (!loginEmail.trim() || !isAllowedGmailEmail(loginEmail)) {
      setLoginError(GMAIL_ONLY_ERROR);
      return;
    }
    if (!loginPassword) {
      setLoginError('Please enter your password.');
      return;
    }

    loginAttemptRef.current = true;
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
      loginAttemptRef.current = false;
    }
  };

  const handleGoogleSignIn = async () => {
    if (googleAttemptRef.current) return;
    googleAttemptRef.current = true;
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
      googleAttemptRef.current = false;
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg(null);
    if (!forgotInput.trim() || !isAllowedGmailEmail(forgotInput)) {
      setForgotMsg(GMAIL_ONLY_ERROR);
      return;
    }
    setForgotLoading(true);
    try {
      const ok = await sendPasswordReset(forgotInput.trim());
      if (ok) {
        setForgotMsg(
          `If ${forgotInput.trim()} was registered with Email & Password, a reset link has been sent (check Inbox & Spam). If you originally signed up with Google, Firebase does not send password emails—tap "Continue with Google" below instead.`
        );
      } else {
        setForgotMsg('Could not send reset email. Please check your connection and Gmail address.');
      }
    } finally {
      setForgotLoading(false);
    }
  };

  const validateOnboardingFields = (): string | null => {
    const chosenName = accountType === 'business'
      ? (regOwnerFullName.trim() || regName.trim())
      : regName.trim();
    if (!chosenName || chosenName.length < 2) {
      return 'Please enter your full name.';
    }
    if (accountType === 'business' && regBusinessName.trim() && regBusinessName.trim().length < 2) {
      return 'Please enter a valid Business Name.';
    }
    const digits = regPhone.replace(/[^0-9]/g, '');
    if (digits.length < 9) {
      return 'Please enter a valid Uganda phone number (e.g. +256 772 123 456).';
    }
    if (!regRegion) {
      return 'Please select your region in Uganda.';
    }
    if (!regDistrict) {
      return 'Please select your district.';
    }
    if (!agreeTerms) {
      return 'Please accept the Terms & Conditions and Privacy Policy to continue.';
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
      if (!regEmail.trim() || !isAllowedGmailEmail(regEmail)) {
        setRegError(GMAIL_ONLY_ERROR);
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
    } else if (!isAllowedGmailEmail(currentUser?.email || regEmail)) {
      setRegError(GMAIL_ONLY_ERROR);
      return;
    }

    setRegLoading(true);
    try {
      const whatsappVal = sameAsPhone
        ? regPhone.replace(/[^0-9]/g, '')
        : regWhatsapp.trim().replace(/[^0-9]/g, '');

      const resolvedName = accountType === 'business'
        ? (regOwnerFullName.trim() || regName.trim())
        : regName.trim();
      const resolvedDistrict = regDistrict || activeDistrict;
      const resolvedRegion = regRegion || inferRegionFromDistrict(resolvedDistrict);

      const onboardingPayload = {
        accountType,
        name: resolvedName,
        ownerFullName: resolvedName,
        businessName: accountType === 'business' ? (regBusinessName.trim() || resolvedName) : '',
        phone: regPhone.trim(),
        whatsapp: whatsappVal,
        region: resolvedRegion,
        district: resolvedDistrict,
        avatarUrl: currentUser?.avatarUrl || '',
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
        setUserLocation(resolvedDistrict, 'manual');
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
    <div className="space-y-2.5">
      {/* Account Type Selector: Regular Account vs Business Account */}
      <div>
        <label className="block text-[11px] font-bold text-slate-800 mb-1">
          Account Type <span className="text-rose-500">*</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setAccountType('regular')}
            className={`p-2 rounded-xl border text-left flex flex-col gap-0.5 transition-all cursor-pointer ${
              accountType === 'regular'
                ? 'border-emerald-600 bg-emerald-50/90 ring-1 ring-emerald-500/30'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <User className={`w-3.5 h-3.5 shrink-0 ${accountType === 'regular' ? 'text-emerald-700' : 'text-slate-500'}`} />
              <span className={`text-[11px] font-bold ${accountType === 'regular' ? 'text-emerald-950' : 'text-slate-800'}`}>
                Regular
              </span>
            </div>
            <span className="text-[10px] text-slate-500 leading-tight line-clamp-1">
              Standard, Featured &amp; Bronze
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAccountType('business')}
            className={`p-2 rounded-xl border text-left flex flex-col gap-0.5 transition-all cursor-pointer ${
              accountType === 'business'
                ? 'border-emerald-600 bg-emerald-50/90 ring-1 ring-emerald-500/30'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Briefcase className={`w-3.5 h-3.5 shrink-0 ${accountType === 'business' ? 'text-emerald-700' : 'text-slate-500'}`} />
              <span className={`text-[11px] font-bold ${accountType === 'business' ? 'text-emerald-950' : 'text-slate-800'}`}>
                Business
              </span>
            </div>
            <span className="text-[10px] text-slate-500 leading-tight line-clamp-1">
              Pro, Golden &amp; Diamond
            </span>
          </button>
        </div>
      </div>

      {/* Full Name (+ optional Business Name if Business Account) */}
      <div>
        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
          Full Name <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            required
            value={accountType === 'business' ? (regOwnerFullName || regName) : regName}
            onChange={(e) => {
              setRegName(e.target.value);
              setRegOwnerFullName(e.target.value);
            }}
            placeholder="e.g. John Baptist Mugisha"
            className="w-full min-h-[42px] pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
        </div>
      </div>

      {accountType === 'business' && (
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Business / Shop Name (Optional)
          </label>
          <div className="relative">
            <Building className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={regBusinessName}
              onChange={(e) => setRegBusinessName(e.target.value)}
              placeholder="e.g. Kampala Gadget Masters Ltd"
              className="w-full min-h-[42px] pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>
        </div>
      )}

      {/* Email Address */}
      {isCompleting ? (
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-3.5 h-3.5 text-emerald-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              readOnly
              value={currentUser?.email || regEmail}
              className="w-full min-h-[42px] pl-8 pr-2.5 py-1.5 text-xs bg-slate-100 text-slate-700 font-semibold border border-slate-200 rounded-xl cursor-not-allowed"
            />
          </div>
        </div>
      ) : (
        <>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Gmail Address (@gmail.com) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={regEmail}
                onChange={e => setRegEmail(e.target.value)}
                placeholder="e.g. mugisha@gmail.com"
                className="w-full min-h-[42px] pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  placeholder="Min 6 chars"
                  className="w-full min-h-[42px] pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Confirm <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  value={regConfirmPassword}
                  onChange={e => setRegConfirmPassword(e.target.value)}
                  placeholder="Repeat"
                  className="w-full min-h-[42px] pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Phone Number */}
      <div>
        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
          Phone Number <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="tel"
            required
            value={regPhone}
            onChange={e => setRegPhone(e.target.value)}
            placeholder="+256 772 123 456"
            className="w-full min-h-[42px] pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Region & District */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Region <span className="text-rose-500">*</span>
          </label>
          <select
            value={regRegion}
            onChange={(e) => handleRegionChange(e.target.value)}
            required
            className="w-full min-h-[42px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 cursor-pointer"
          >
            {UGANDA_REGIONS.map((grp) => (
              <option key={grp.region} value={grp.region}>
                {grp.region}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            District <span className="text-rose-500">*</span>
          </label>
          <select
            value={regDistrict}
            onChange={(e) => setRegDistrict(e.target.value)}
            required
            className="w-full min-h-[42px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 cursor-pointer"
          >
            {districtsForRegion.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
            {!districtsForRegion.includes(regDistrict) && regDistrict && (
              <option value={regDistrict}>{regDistrict}</option>
            )}
          </select>
        </div>
      </div>

      {/* WhatsApp toggle */}
      <div className="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
        <label className="flex items-center gap-2 cursor-pointer font-medium">
          <input
            type="checkbox"
            checked={sameAsPhone}
            onChange={e => setSameAsPhone(e.target.checked)}
            className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
          />
          <span>WhatsApp same as Phone</span>
        </label>
      </div>

      {!sameAsPhone && (
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">WhatsApp Number</label>
          <input
            type="tel"
            value={regWhatsapp}
            onChange={e => setRegWhatsapp(e.target.value)}
            placeholder="e.g. +256 772 000 000"
            className="w-full min-h-[42px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
        </div>
      )}

      {/* Terms & Privacy agreement */}
      <div className="flex items-start gap-2 pt-0.5">
        <input
          type="checkbox"
          id="agreeTerms"
          required
          checked={agreeTerms}
          onChange={e => setAgreeTerms(e.target.checked)}
          className="mt-0.5 w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
        />
        <label htmlFor="agreeTerms" className="text-[11px] text-slate-600 leading-snug cursor-pointer">
          I agree to Kumpi Market Uganda{' '}
          <button
            type="button"
            onClick={() => openPrivacySafety('terms')}
            className="font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            Terms
          </button>{' '}
          &amp;{' '}
          <button
            type="button"
            onClick={() => openPrivacySafety('privacy')}
            className="font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            Privacy Policy
          </button>.
        </label>
      </div>
    </div>
  );

  return (
    <div
      onClick={closeAuthModal}
      className="fixed inset-0 z-[80] overflow-y-auto bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 max-h-[88dvh] flex flex-col my-auto text-slate-800"
        onClick={e => e.stopPropagation()}
      >
        {/* Compact Header / Tabs Banner */}
        <div className="bg-slate-900 text-white px-5 py-3.5 relative shrink-0">
          <button
            type="button"
            onClick={closeAuthModal}
            className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2.5 pr-8 mb-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white font-black text-sm flex items-center justify-center shadow-xs shrink-0">
              K
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-tight text-white truncate">
                Kumpi Market Uganda
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {activeTab === 'complete_onboarding'
                  ? 'Complete Profile Setup'
                  : activeTab === 'login'
                    ? 'Sign in with Google or Gmail'
                    : 'Create your permanent account'}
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
                className={`flex-1 min-h-[38px] py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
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
                className={`flex-1 min-h-[38px] py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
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
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0">
          {/* STEP 1: DEVICE LOCATION */}
          {authStep === 'location' && activeTab !== 'complete_onboarding' && (
            <div className="space-y-3 py-1">
              <div className="text-center space-y-1.5">
                <div
                  className={`mx-auto w-11 h-11 rounded-xl flex items-center justify-center shadow-xs border transition-all ${
                    isDetectingLocation && !detectedDistrict
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-emerald-100 border-emerald-300 text-emerald-700'
                  }`}
                >
                  {isDetectingLocation ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <MapPin className="w-5 h-5" />
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {isDetectingLocation && !detectedDistrict ? 'Detecting Location...' : 'Your Device Location'}
                  </h3>
                </div>
              </div>

              <div
                className={`rounded-xl p-3 border text-center ${
                  isDetectingLocation && !detectedDistrict
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-emerald-50 border-emerald-300'
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-0.5">
                  {isDetectingLocation && !detectedDistrict
                    ? 'Scanning Device Location'
                    : detectedSource === 'gps'
                      ? 'Auto-Selected via GPS'
                      : 'Auto-Selected via Network'}
                </p>
                <div className="flex items-center justify-center gap-1.5 py-0.5">
                  <MapPin
                    className={`w-4 h-4 shrink-0 ${
                      isDetectingLocation && !detectedDistrict ? 'text-slate-400' : 'text-emerald-600'
                    }`}
                  />
                  <span className="text-sm font-black text-slate-900">
                    {isDetectingLocation && !detectedDistrict ? 'Locating...' : detectedDistrict}
                  </span>
                </div>
                <div className="mt-2 pt-2 border-t border-emerald-200/70 flex justify-center">
                  <button
                    type="button"
                    onClick={() => runAutoDeviceLocation(true)}
                    disabled={isDetectingLocation}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Crosshair className={`w-3 h-3 ${isDetectingLocation ? 'animate-spin' : ''}`} />
                    <span>{isDetectingLocation ? 'Detecting...' : 'Refresh Location'}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAuthStep('form')}
                className="w-full min-h-[42px] py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{activeTab === 'login' ? 'Continue to Sign In' : 'Continue to Registration'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* STEP 2: FORMS */}
          {authStep === 'form' && (
            <div className="space-y-2.5">
              {activeTab !== 'complete_onboarding' && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-700 block leading-none">
                        Location ({detectedSource === 'gps' ? 'GPS' : 'Device'})
                      </span>
                      <span className="text-[11px] font-bold text-slate-900 truncate block">{detectedDistrict}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthStep('location')}
                    className="shrink-0 inline-flex items-center gap-1 min-h-[28px] px-2 py-1 rounded-lg text-[11px] font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Change</span>
                  </button>
                </div>
              )}

              {/* ======================= TAB 1: SIGN IN ======================= */}
              {activeTab === 'login' && !isForgotPassword && (
                <form onSubmit={handleLoginSubmit} className="space-y-2.5">
                  {/* Google Sign-In */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading}
                    className="w-full min-h-[42px] py-2 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl border border-slate-300 shadow-2xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <div className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                        </svg>
                        <span>Continue with Google</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2 my-1">
                    <div className="h-px bg-slate-200 flex-1" />
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider shrink-0">
                      or sign in with email
                    </span>
                    <div className="h-px bg-slate-200 flex-1" />
                  </div>

                  {loginError && (
                    <div className="p-2 bg-red-50 border border-red-200 rounded-xl text-red-700 text-[11px] font-medium flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Registered Gmail (@gmail.com)</label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={e => setLoginEmail(e.target.value)}
                        placeholder="e.g. yourname@gmail.com"
                        className="w-full min-h-[42px] pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotInput(loginEmail);
                          setIsForgotPassword(true);
                        }}
                        className="text-[11px] text-emerald-600 hover:text-emerald-700 font-medium cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        required
                        value={loginPassword}
                        onChange={e => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full min-h-[42px] pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showLoginPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="w-full min-h-[42px] py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {loginLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Sign In</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>

                  <div className="text-center pt-1.5 border-t border-slate-100">
                    <p className="text-[11px] text-slate-600">
                      New to Kumpi Market Uganda?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('register');
                          setAuthModalMode('register');
                          setLoginError(null);
                        }}
                        className="text-emerald-700 hover:text-emerald-800 font-bold hover:underline cursor-pointer"
                      >
                        Create account
                      </button>
                    </p>
                  </div>
                </form>
              )}

              {/* ======================= FORGOT PASSWORD ======================= */}
              {activeTab === 'login' && isForgotPassword && (
                <div className="space-y-2.5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Reset Password</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Enter your @gmail.com address for a reset link.
                    </p>
                  </div>

                  {forgotMsg && (
                    <div className={`p-2 rounded-xl text-[11px] font-medium border ${forgotMsg === GMAIL_ONLY_ERROR || forgotMsg.startsWith('Could not') ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                      {forgotMsg}
                    </div>
                  )}

                  <form onSubmit={handleForgotPasswordSubmit} className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Registered Gmail (@gmail.com)</label>
                      <input
                        type="email"
                        required
                        value={forgotInput}
                        onChange={e => setForgotInput(e.target.value)}
                        placeholder="e.g. yourname@gmail.com"
                        className="w-full min-h-[42px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsForgotPassword(false);
                          setForgotMsg(null);
                        }}
                        className="flex-1 min-h-[42px] py-2 px-2.5 border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={forgotLoading}
                        className="flex-1 min-h-[42px] py-2 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {forgotLoading ? 'Sending...' : 'Send Link'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* ======================= TAB 2: REGISTER (NEW USER) ======================= */}
              {activeTab === 'register' && (
                <form onSubmit={handleRegisterOrCompleteSubmit} className="space-y-2.5">
                  {redirectNotice && (
                    <div className="p-2 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-[11px] font-medium flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <span>{redirectNotice}</span>
                    </div>
                  )}

                  {/* Step A: Google Sign-Up */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading}
                    className="w-full min-h-[42px] py-2 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl border border-slate-300 shadow-2xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <div className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                        </svg>
                        <span>Register with Google</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2 my-1">
                    <div className="h-px bg-slate-200 flex-1" />
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider shrink-0">
                      or email &amp; password
                    </span>
                    <div className="h-px bg-slate-200 flex-1" />
                  </div>

                  {regError && (
                    <div className="p-2 bg-red-50 border border-red-200 rounded-xl text-red-700 text-[11px] font-medium space-y-1.5">
                      <div className="flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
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
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-red-300 text-emerald-700 font-bold text-[10.5px] hover:bg-emerald-50 cursor-pointer"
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
                    disabled={regLoading}
                    className="w-full min-h-[42px] py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {regLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Create Account</span>
                      </>
                    )}
                  </button>

                  <div className="text-center pt-1.5 border-t border-slate-100">
                    <p className="text-[11px] text-slate-600">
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
                <form onSubmit={handleRegisterOrCompleteSubmit} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-100 border border-slate-200">
                    <div className="min-w-0">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-700 block">
                        Signed In With Google / Email
                      </span>
                      <span className="text-[11px] font-bold text-slate-900 truncate block">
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
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-[10.5px] font-semibold cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Switch</span>
                    </button>
                  </div>

                  {regError && (
                    <div className="p-2 bg-red-50 border border-red-200 rounded-xl text-red-700 text-[11px] font-medium flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                      <span>{regError}</span>
                    </div>
                  )}

                  {renderOnboardingFields(true)}

                  <button
                    type="submit"
                    disabled={regLoading}
                    className="w-full min-h-[42px] py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {regLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Save &amp; Continue</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
      {(googleLoading || loginLoading) && <LiquidLoadingOverlay />}
    </div>
  );
};
