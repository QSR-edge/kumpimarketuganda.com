import React from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Smartphone, Monitor, Download, RefreshCw, X } from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const LATEST_APK_VERSION = '3.4.4';
const LATEST_APK_URL = `/KumpiMarketUganda.apk?v=${LATEST_APK_VERSION}`;

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, isDesktop, isRunningInApk, install } = usePWAInstall();

  if (!isOpen || isInstalled || isRunningInApk) return null;

  const markInstalledAndClose = () => {
    try {
      sessionStorage.setItem('kmu_install_done', '1');
    } catch {}
    onClose();
  };

  const handleDesktopInstall = async () => {
    const outcome = await install();
    if (outcome === 'manual_needed') {
      const a = document.createElement('a');
      a.href = LATEST_APK_URL;
      a.download = 'KumpiMarketUganda.apk';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    markInstalledAndClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Download Kumpi Market App"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl max-w-[380px] w-full shadow-xl border border-slate-200 overflow-y-auto max-h-[78dvh] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Header */}
        <div className="p-4 sm:p-5 bg-emerald-900 text-white flex items-center justify-between gap-3 border-b border-emerald-800">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Kumpi Market App Icon"
              className="w-11 h-11 rounded-full border border-white/25 object-cover bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold tracking-tight text-white truncate">
                  Kumpi Market App
                </h3>
                <span className="bg-emerald-700 text-emerald-100 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0">
                  v{LATEST_APK_VERSION}
                </span>
              </div>
              <p className="text-emerald-100 text-xs mt-0.5 truncate">
                {isDesktop
                  ? 'Desktop App or Native Android APK'
                  : 'Native Android APK · Fast Local Marketplace'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-emerald-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-4 text-slate-700">
          <div className="grid grid-cols-3 border border-slate-200 rounded-lg divide-x divide-slate-200 text-center bg-slate-50 py-2.5">
            <div className="flex flex-col items-center px-1.5">
              <RefreshCw className="w-4 h-4 text-emerald-700 mb-1" />
              <span className="text-[11px] font-bold text-slate-900">Native Speed</span>
              <span className="text-[10px] text-slate-500">Instant cache</span>
            </div>
            <div className="flex flex-col items-center px-1.5">
              <Smartphone className="w-4 h-4 text-emerald-700 mb-1" />
              <span className="text-[11px] font-bold text-slate-900">Android 5–15</span>
              <span className="text-[10px] text-slate-500">Google + GPS</span>
            </div>
            <div className="flex flex-col items-center px-1.5">
              <Monitor className="w-4 h-4 text-emerald-700 mb-1" />
              <span className="text-[11px] font-bold text-slate-900">Direct Sync</span>
              <span className="text-[10px] text-slate-500">All districts</span>
            </div>
          </div>

          {isDesktop ? (
            <div className="space-y-2.5">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={handleDesktopInstall}
                  className="w-full min-h-[42px] py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Install App</span>
                </button>
              ) : (
                <a
                  href={LATEST_APK_URL}
                  download="KumpiMarketUganda.apk"
                  onClick={markInstalledAndClose}
                  className="w-full min-h-[42px] py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Android APK (v{LATEST_APK_VERSION})</span>
                </a>
              )}
              <p className="text-[11px] text-slate-500 text-center">
                Works on Android 5.0–15 · Direct file download from Kumpi Market Uganda
              </p>
            </div>
          ) : isIOS ? (
            <div className="space-y-2.5">
              <a
                href={LATEST_APK_URL}
                download="KumpiMarketUganda.apk"
                onClick={markInstalledAndClose}
                className="w-full min-h-[42px] py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download APK (v{LATEST_APK_VERSION})</span>
              </a>
              <p className="text-[11px] text-slate-600 text-center">
                On iPhone/iPad, tap Safari&apos;s Share button and pick <strong>Add to Home Screen</strong>.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <a
                href={LATEST_APK_URL}
                download="KumpiMarketUganda.apk"
                onClick={markInstalledAndClose}
                className="w-full min-h-[42px] py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Android APK (v{LATEST_APK_VERSION})</span>
              </a>
              <div className="border-t border-slate-200 pt-2.5 text-xs text-slate-600 space-y-1">
                <p className="font-bold text-slate-900">Install steps:</p>
                <p>1. Tap Download above to save <strong>KumpiMarketUganda.apk</strong>.</p>
                <p>2. Open the file from Downloads and tap <strong>Install</strong>.</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            Continue on Website
          </button>
        </div>
      </div>
    </div>
  );
};
