import React from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../context/AppContext';

const APK_VERSION = '3.4.4';

export const DownloadAndroidSection: React.FC = () => {
  const { addToast } = useApp();

  const handleDownloadClick = () => {
    addToast(
      `Downloading KumpiMarketUganda.apk (v${APK_VERSION}). Open the file from Downloads when complete to install.`,
      'info'
    );
  };

  return (
    <div
      id="download-android-app"
      aria-label="Download Android App"
      className="w-full min-w-0"
    >
      <div className="rounded-xl border border-slate-700/80 bg-slate-800/70 text-white px-4 py-3 sm:px-5 sm:py-4">
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          {/* Left: App Icon & Direct Download */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <img
              src="/brand-emblem.png"
              alt="Kumpi Market Uganda Android App Icon"
              className="w-10 h-10 aspect-square rounded-full object-contain bg-transparent shrink-0"
              style={{ imageRendering: '-webkit-optimize-contrast' }}
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
                <h2 className="text-sm font-extrabold text-white tracking-tight">
                  Kumpi Market Android App
                </h2>
                <span className="text-[11px] font-bold text-emerald-400">
                  Native APK · v{APK_VERSION}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-snug">
                1. Tap Download APK · 2. Open file in Downloads · 3. Tap Install
              </p>
            </div>
          </div>

          {/* Right: Direct Download APK Button */}
          <div className="flex items-center justify-end shrink-0">
            <a
              href={`/KumpiMarketUganda.apk?v=${APK_VERSION}`}
              download="KumpiMarketUganda.apk"
              onClick={handleDownloadClick}
              className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-extrabold text-xs text-slate-950 bg-amber-400 hover:bg-amber-300 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Download className="w-4 h-4 stroke-[2.2]" />
              <span>Download Android APK</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
