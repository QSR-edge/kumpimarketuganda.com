import React from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { X, Smartphone, Monitor, CheckCircle2, Download, RefreshCw, Info } from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, isDesktop, isRunningInApk, install } = usePWAInstall();

  if (!isOpen) return null;

  const handleDesktopInstall = async () => {
    const outcome = await install();
    if (outcome === 'accepted' || outcome === 'dismissed') {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with App Brand Banner */}
        <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 p-5 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="Kumpi Market App Icon"
              className="w-14 h-14 rounded-full shadow-md border-2 border-white/40 object-cover bg-white shrink-0"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-lg font-black tracking-tight text-white">Kumpi Market App</h3>
                <span className="bg-emerald-400 text-emerald-950 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full uppercase">
                  v3.1
                </span>
              </div>
              <p className="text-emerald-100 text-xs mt-0.5">
                {isDesktop
                  ? 'Install on your Computer or download Native Android APK'
                  : '100% Native Android APK • Direct Host Download'}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 text-slate-700">
          {/* Key Highlights */}
          <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
            <div className="flex flex-col items-center">
              <RefreshCw className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Native UI</span>
              <span className="text-[10px] text-slate-500">Zero WebView</span>
            </div>
            <div className="flex flex-col items-center border-x border-slate-200">
              <Smartphone className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Android 6–15</span>
              <span className="text-[10px] text-slate-500">478 KB Native</span>
            </div>
            <div className="flex flex-col items-center">
              <Monitor className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Computer App</span>
              <span className="text-[10px] text-slate-500">Windows / Mac</span>
            </div>
          </div>

          {isRunningInApk || isInstalled ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <h4 className="font-bold text-sm text-emerald-900">
                {isRunningInApk ? 'Kumpi Market APK is Active' : 'App is Installed on This Device'}
              </h4>
              <p className="text-xs text-emerald-700 mt-1">
                New features deployed to Kumpi Market Uganda load automatically in the background without reinstalling.
              </p>
            </div>
          ) : isDesktop ? (
            /* Computer Mode Installation */
            <div className="space-y-3">
              {isInstallable ? (
                <button
                  onClick={handleDesktopInstall}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Monitor className="w-4 h-4" />
                  <span>Install on Computer (Desktop App)</span>
                </button>
              ) : (
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-xs text-slate-700 space-y-1.5">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Monitor className="w-4 h-4 text-emerald-600" />
                    <span>Install on Computer (Windows / Mac / Linux):</span>
                  </p>
                  <p>
                    Click the <strong>Install icon</strong> in the right side of Chrome or Edge&apos;s address bar, or open the browser menu (&vellip;) &rarr; <strong>Install Kumpi Market Uganda</strong>.
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex flex-col items-center gap-1.5 text-center">
                <span className="text-[11px] text-slate-500 font-medium">
                  Want to install on an Android phone?
                </span>
                <a
                  href="/KumpiMarketUganda.apk"
                  download="KumpiMarketUganda.apk"
                  className="w-full py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  <span>Download APK (v3.1.0)</span>
                </a>
                <span className="text-[10px] text-emerald-700 font-semibold">
                  Works on Android 6.0+ • 100% Native APK (Zero WebView)
                </span>
              </div>
            </div>
          ) : isIOS ? (
            /* Honest iOS Compatibility Notice */
            <div className="space-y-3">
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-xs text-amber-950 space-y-2">
                <h4 className="font-bold text-amber-900 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>iPhone &amp; iPad Compatibility Notice</span>
                </h4>
                <p>
                  Apple iOS does not allow installing Android <strong>.apk</strong> files on any iOS version. Please continue browsing, posting ads, and paying with Mobile Money directly in Safari at <strong>kumpimarketuganda.com</strong>.
                </p>
              </div>
              <a
                href="/KumpiMarketUganda.apk"
                download="KumpiMarketUganda.apk"
                className="w-full py-2.5 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4 text-slate-600" />
                <span>Download APK for an Android Phone</span>
              </a>
            </div>
          ) : (
            /* Android Phone Direct APK Download */
            <div className="space-y-3">
              <a
                href="/KumpiMarketUganda.apk"
                download="KumpiMarketUganda.apk"
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download APK (v3.1.0)</span>
              </a>
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 space-y-1">
                <p className="font-bold text-emerald-900">How to install directly from our host:</p>
                <p>1. Tap <strong>Download APK</strong> above to save <strong>KumpiMarketUganda.apk</strong>.</p>
                <p>2. Open the downloaded file and tap <strong>Install</strong> (allow unknown apps once if prompted).</p>
                <p>3. Runs natively on Android 6.0+ with zero WebView overhead.</p>
              </div>
            </div>
          )}

          {/* Close Button */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
            >
              {isInstalled || isRunningInApk ? 'Done' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
