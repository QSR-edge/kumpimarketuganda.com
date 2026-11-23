import React from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Smartphone, Monitor, Download, RefreshCw } from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const LATEST_APK_VERSION = '3.3.6';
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75"
      role="dialog"
      aria-modal="true"
      aria-label="Download Kumpi Market App"
    >
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header with App Brand Banner */}
        <div
          className="p-5 text-white relative"
          style={{
            background: 'linear-gradient(135deg, #065f46 0%, #047857 55%, #115e59 100%)',
            backgroundColor: '#065f46'
          }}
        >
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
                  v{LATEST_APK_VERSION}
                </span>
              </div>
              <p className="text-emerald-100 text-xs mt-0.5">
                {isDesktop
                  ? 'Install Kumpi Market App or download Native Android APK'
                  : '100% Native Android APK • Latest Version'}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body — No Skip Button, Only Install Button */}
        <div className="p-5 sm:p-6 space-y-4 text-slate-700">
          {/* Key Highlights */}
          <div className="grid grid-cols-3 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-center">
            <div className="flex flex-col items-center">
              <RefreshCw className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-xs font-bold text-slate-800">Native UI</span>
              <span className="text-[11px] text-slate-500">100% Parity</span>
            </div>
            <div className="flex flex-col items-center border-x border-slate-200 px-1">
              <Smartphone className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-xs font-bold text-slate-800">Android 5–15</span>
              <span className="text-[11px] text-slate-500">Google + GPS</span>
            </div>
            <div className="flex flex-col items-center">
              <Monitor className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-xs font-bold text-slate-800">Round Icon</span>
              <span className="text-[11px] text-slate-500">All Devices</span>
            </div>
          </div>

          {isDesktop ? (
            <div className="space-y-3">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={handleDesktopInstall}
                  className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: '#059669', color: '#ffffff' }}
                >
                  <Download className="w-4 h-4" />
                  <span>Install App</span>
                </button>
              ) : (
                <a
                  href={LATEST_APK_URL}
                  download="KumpiMarketUganda.apk"
                  onClick={markInstalledAndClose}
                  className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: '#059669', color: '#ffffff' }}
                >
                  <Download className="w-4 h-4" />
                  <span>Install App (Download APK v{LATEST_APK_VERSION})</span>
                </a>
              )}
              <p className="text-[11px] text-slate-500 text-center">
                Works on Android 5.0–15 • Always downloads the newest v{LATEST_APK_VERSION} APK
              </p>
            </div>
          ) : isIOS ? (
            <div className="space-y-3">
              <a
                href={LATEST_APK_URL}
                download="KumpiMarketUganda.apk"
                onClick={markInstalledAndClose}
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer"
                style={{ backgroundColor: '#059669', color: '#ffffff' }}
              >
                <Download className="w-4 h-4" />
                <span>Install App (v{LATEST_APK_VERSION})</span>
              </a>
              <p className="text-[11px] text-slate-600 text-center">
                On iPhone/iPad, tap Safari&apos;s Share icon and choose <strong>Add to Home Screen</strong>, or download the Android APK above.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <a
                href={LATEST_APK_URL}
                download="KumpiMarketUganda.apk"
                onClick={markInstalledAndClose}
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer"
                style={{ backgroundColor: '#059669', color: '#ffffff' }}
              >
                <Download className="w-4 h-4" />
                <span>Install App (Download APK v{LATEST_APK_VERSION})</span>
              </a>
              <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 space-y-1">
                <p className="font-bold text-emerald-900">How to install:</p>
                <p>1. Tap <strong>Install App</strong> above to download <strong>KumpiMarketUganda.apk</strong> (v{LATEST_APK_VERSION}).</p>
                <p>2. Open the downloaded file and tap <strong>Install</strong>.</p>
                <p>3. Works smoothly on Android 5.0 through Android 15.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
