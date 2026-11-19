import React, { useState, useEffect } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, X, Smartphone, Sparkles } from 'lucide-react';

interface InstallAppBannerProps {
  onOpenModal: () => void;
}

export const InstallAppBanner: React.FC<InstallAppBannerProps> = ({ onOpenModal }) => {
  const { isInstalled, isIOS, isDesktop, install } = usePWAInstall();
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // If running in standalone mode (already installed), never show the banner
    if (isInstalled || isIOS) {
      setIsDismissed(true);
      return;
    }

    // Only hide if explicitly dismissed in this active session
    const dismissedSession = sessionStorage.getItem('findit_pwa_banner_dismissed');
    if (dismissedSession === 'true') {
      setIsDismissed(true);
    }
  }, [isInstalled, isIOS]);

  if (isDismissed || isInstalled || isIOS) {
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
      className="fixed bottom-16 md:bottom-5 left-2 right-2 md:left-auto md:right-5 md:max-w-sm z-30 animate-fade-in"
    >
      <div
        className="text-white rounded-xl p-2 sm:p-2.5 shadow-xl border border-emerald-400/60 flex items-center justify-between gap-2"
        style={{
          backgroundColor: '#064e3b',
          boxShadow: '0 8px 20px -4px rgba(0, 0, 0, 0.4)'
        }}
      >
        {/* App Icon & Info */}
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Kumpi Market App"
            className="w-8 h-8 rounded-lg bg-white p-0.5 object-contain shrink-0 shadow-xs border border-emerald-300"
          />
          <div className="min-w-0 flex flex-col">
            <div className="flex items-center gap-1">
              <span className="font-bold text-[11px] sm:text-xs text-white truncate">
                {isDesktop ? 'Install Kumpi Market' : 'Get Kumpi Market APK'}
              </span>
              <span className="bg-amber-400 text-slate-950 text-[8px] font-black px-1 py-0.2 rounded uppercase shrink-0">
                {isDesktop ? 'PC' : 'APK'}
              </span>
            </div>
            <p className="text-[9px] text-emerald-100 truncate">
              {isDesktop ? 'Desktop computer app' : 'Android app • Auto-updates live'}
            </p>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleInstallAction}
            className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold text-[10px] rounded-lg shadow-xs flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: '#f59e0b', color: '#020617' }}
          >
            <Download className="w-3 h-3 stroke-[2.5]" />
            <span>{isDesktop ? 'Install' : 'Get APK'}</span>
          </button>
          <button
            onClick={handleDismiss}
            className="p-1 text-emerald-200 hover:text-white rounded-md transition-colors cursor-pointer"
            aria-label="Dismiss banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};
