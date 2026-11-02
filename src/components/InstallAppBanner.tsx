import React, { useState, useEffect } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, X, Smartphone, Sparkles } from 'lucide-react';

interface InstallAppBannerProps {
  onOpenModal: () => void;
}

export const InstallAppBanner: React.FC<InstallAppBannerProps> = ({ onOpenModal }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [isDismissed, setIsDismissed] = useState(true);

  useEffect(() => {
    // If running standalone, never show the banner
    if (isInstalled) {
      setIsDismissed(true);
      return;
    }

    // Check if dismissed in this browser session
    const dismissedSession = sessionStorage.getItem('findit_pwa_banner_dismissed');
    if (dismissedSession) {
      setIsDismissed(true);
    } else {
      setIsDismissed(false);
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
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        setIsDismissed(true);
      } else if (outcome === 'manual_needed') {
        onOpenModal();
      }
    } else {
      onOpenModal();
    }
  };

  return (
    <div className="fixed bottom-16 md:bottom-4 left-3 right-3 md:left-auto md:right-4 md:max-w-md z-30 animate-fade-in">
      <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-3 sm:p-3.5 shadow-2xl border border-emerald-500/30 flex items-center justify-between gap-3">
        {/* App Icon & Info */}
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Kumpi Market App"
            className="w-10 h-10 rounded-xl bg-white p-0.5 object-contain shrink-0 shadow-sm border border-emerald-400/40"
          />
          <div className="min-w-0 flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-xs sm:text-sm text-white truncate">
                Install Kumpi Market App
              </span>
              <span className="bg-emerald-500/20 text-emerald-300 text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase shrink-0">
                Free
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-300 truncate">
              {isIOS ? 'Add to iPhone / iPad Home Screen' : 'Add to home screen for 1-tap access'}
            </p>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleInstallAction}
            className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
          <button
            onClick={handleDismiss}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            aria-label="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
