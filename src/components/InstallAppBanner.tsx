import React, { useState, useEffect } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, X, Smartphone, Sparkles } from 'lucide-react';

interface InstallAppBannerProps {
  onOpenModal: () => void;
}

export const InstallAppBanner: React.FC<InstallAppBannerProps> = ({ onOpenModal }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // If running in standalone mode (already installed), never show the banner
    if (isInstalled) {
      setIsDismissed(true);
      return;
    }

    // Only hide if explicitly dismissed in this active session
    const dismissedSession = sessionStorage.getItem('findit_pwa_banner_dismissed');
    if (dismissedSession === 'true') {
      setIsDismissed(true);
    }
  }, [isInstalled]);

  if (isDismissed || isInstalled) {
    return null;
  }

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem('findit_pwa_banner_dismissed', 'true');
    } catch {}
  };

  const handleInstallAction = async () => {
    const outcome = await install();
    if (outcome === 'accepted') {
      setIsDismissed(true);
    } else if (outcome === 'manual_needed') {
      onOpenModal();
    }
  };

  return (
    <aside
      aria-label="Install App"
      className="fixed bottom-20 md:bottom-5 left-3 right-3 md:left-auto md:right-5 md:max-w-md z-40 animate-fade-in"
    >
      <div
        className="text-white rounded-2xl p-3 sm:p-3.5 shadow-2xl border-2 border-emerald-400/60 flex items-center justify-between gap-2.5 sm:gap-3"
        style={{
          backgroundColor: '#064e3b',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4), 0 8px 10px -6px rgba(0, 0, 0, 0.3)'
        }}
      >
        {/* App Icon & Info */}
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Kumpi Market App"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white p-0.5 object-contain shrink-0 shadow-md border border-emerald-300"
          />
          <div className="min-w-0 flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-black text-xs sm:text-sm text-white truncate drop-shadow-xs">
                Install Kumpi Market App
              </span>
              <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase shrink-0 shadow-2xs">
                1-Tap
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-emerald-100 truncate font-medium">
              {isIOS ? 'Add to iPhone / iPad Home Screen' : 'Install on your phone home screen'}
            </p>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleInstallAction}
            className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-xs rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap uppercase tracking-tight"
            style={{ backgroundColor: '#f59e0b', color: '#020617' }}
          >
            <Download className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Install</span>
          </button>
          <button
            onClick={handleDismiss}
            className="p-1.5 text-emerald-200 hover:text-white rounded-lg transition-colors cursor-pointer"
            aria-label="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
