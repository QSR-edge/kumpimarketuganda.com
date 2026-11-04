import React from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { X, Smartphone, Share2, PlusSquare, CheckCircle2, Download, Sparkles } from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    const outcome = await install();
    if (outcome === 'accepted' || outcome === 'dismissed') {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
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
              className="w-14 h-14 rounded-xl shadow-md border-2 border-white/30 object-contain bg-white shrink-0"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-lg font-black tracking-tight text-white">Kumpi Market Uganda</h3>
                <span className="bg-emerald-400 text-emerald-950 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full uppercase">
                  App
                </span>
              </div>
              <p className="text-emerald-100 text-xs mt-0.5">
                Add to your home screen for quick, 1-tap access anytime
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 text-slate-700">
          {/* Key Advantages */}
          <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
            <div className="flex flex-col items-center">
              <Sparkles className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Ultra Fast</span>
              <span className="text-[10px] text-slate-500">Zero lag launch</span>
            </div>
            <div className="flex flex-col items-center border-x border-slate-200">
              <Download className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Lightweight</span>
              <span className="text-[10px] text-slate-500">Saves phone data</span>
            </div>
            <div className="flex flex-col items-center">
              <Smartphone className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Native Look</span>
              <span className="text-[10px] text-slate-500">Full screen mode</span>
            </div>
          </div>

          {/* Conditional Instructions by Platform */}
          {isInstalled ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <h4 className="font-bold text-sm text-emerald-900">App is Already Installed!</h4>
              <p className="text-xs text-emerald-700 mt-1">
                Kumpi Market Uganda is already installed and available on your home screen or app launcher.
              </p>
            </div>
          ) : isIOS ? (
            /* iOS Safari Instructions */
            <div className="space-y-3 bg-amber-50/70 border border-amber-200/70 p-4 rounded-xl">
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-amber-700" />
                How to install on iPhone &amp; iPad (Safari):
              </h4>
              <ol className="text-xs text-amber-950 space-y-2 pl-1">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-200 text-amber-900 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span>
                    Tap the <strong>Share</strong> icon{' '}
                    <Share2 className="w-3.5 h-3.5 inline text-sky-600 mx-0.5" /> in your Safari bottom menu bar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-200 text-amber-900 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span>
                    Scroll down and select <strong>Add to Home Screen</strong>{' '}
                    <PlusSquare className="w-3.5 h-3.5 inline text-slate-700 mx-0.5" />.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-200 text-amber-900 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <span>
                    Tap <strong>Add</strong> in the top right corner. The icon will appear directly on your home screen!
                  </span>
                </li>
              </ol>
            </div>
          ) : isInstallable ? (
            /* Chromium / Android Direct Prompt */
            <div className="space-y-2">
              <p className="text-xs text-slate-600 text-center">
                Click the button below to add Kumpi Market directly to your home screen or application launcher with 1 tap.
              </p>
              <button
                onClick={handleInstallClick}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Install Kumpi Market App</span>
              </button>
            </div>
          ) : (
            /* General browser instructions */
            <div className="space-y-2.5 bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                To add this app to your device home screen:
              </p>
              <p>
                <strong>On Android Chrome:</strong> Tap the <strong>⋮ (Menu)</strong> in the top right &rarr; tap{' '}
                <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </p>
              <p>
                <strong>On Computer Chrome/Edge:</strong> Look for the <strong>Install</strong> icon{' '}
                <Download className="w-3.5 h-3.5 inline text-emerald-600" /> on the right side of your address bar.
              </p>
            </div>
          )}

          {/* Direct Android APK Download Option */}
          <div className="pt-2 border-t border-slate-100 flex flex-col items-center gap-1.5 text-center">
            <span className="text-[11px] text-slate-500 font-medium">Prefer an installable Android APK file?</span>
            <a
              href="/kumpi-market.apk"
              download="KumpiMarketUganda.apk"
              className="w-full py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
            >
              <Smartphone className="w-4 h-4 text-emerald-600" />
              <span>Download Android APK (Direct .apk)</span>
            </a>
            <span className="text-[10px] text-emerald-700 font-semibold">
              ✓ Auto-updates live from website • No manual re-downloads needed
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
            >
              {isInstalled ? 'Done' : 'Maybe Later'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
