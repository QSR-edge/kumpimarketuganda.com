import React from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../context/AppContext';

const APK_VERSION = '3.3.8';

export const DownloadAndroidSection: React.FC = () => {
  const { addToast } = useApp();

  const handleDownloadClick = () => {
    addToast(
      `Downloading KumpiMarketUganda.apk (v${APK_VERSION}). Open the file from Downloads when complete to install.`,
      'info'
    );
  };

  return (
    <section
      id="download-android-app"
      aria-label="Download Android App"
      className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full min-w-0"
    >
      <div className="rounded-xl border border-slate-800 bg-slate-900 text-white p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: App Icon & Direct Download */}
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <img
              src="/brand-emblem.png"
              alt="Kumpi Market Uganda Android App Icon"
              className="w-14 h-14 sm:w-16 sm:h-16 aspect-square rounded-full object-contain bg-transparent shrink-0"
              style={{ imageRendering: '-webkit-optimize-contrast' }}
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                  Kumpi Market Android App
                </h2>
                <span className="text-[11px] font-bold text-emerald-400">
                  Native APK · v{APK_VERSION}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                Download <strong className="text-white">KumpiMarketUganda.apk</strong> directly from our server. Instant loading, Google Sign-In, GPS district detection, and direct Mobile Money posting for Android 5.0–15.
              </p>

              <p className="text-[11px] text-slate-400 pt-0.5">
                1. Tap Download APK · 2. Open file in Downloads · 3. Tap Install
              </p>
            </div>
          </div>

          {/* Right: Direct Download APK Button */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-end gap-1.5 shrink-0">
            <a
              href={`/KumpiMarketUganda.apk?v=${APK_VERSION}`}
              download="KumpiMarketUganda.apk"
              onClick={handleDownloadClick}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-extrabold text-xs sm:text-sm text-slate-950 bg-amber-400 hover:bg-amber-300 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Download className="w-4 h-4 stroke-[2.2]" />
              <span>Download Android APK</span>
            </a>
            <span className="text-[11px] text-slate-400 font-medium text-center lg:text-right">
              Direct host file · No Play Store needed
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
