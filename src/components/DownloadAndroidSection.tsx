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
    <section
      id="download-android-app"
      aria-label="Download Android App"
      className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full min-w-0"
    >
      <div className="rounded-lg border border-slate-800 bg-slate-900 text-white px-3 py-2 sm:px-3.5 sm:py-2.5">
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
          {/* Left: App Icon & Direct Download */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <img
              src="/brand-emblem.png"
              alt="Kumpi Market Uganda Android App Icon"
              className="w-8 h-8 sm:w-9 sm:h-9 aspect-square rounded-full object-contain bg-transparent shrink-0"
              style={{ imageRendering: '-webkit-optimize-contrast' }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0">
                <h2 className="text-xs font-extrabold text-white tracking-tight">
                  Kumpi Market Android App
                </h2>
                <span className="text-[10px] font-bold text-emerald-400">
                  Native APK · v{APK_VERSION}
                </span>
              </div>

              <p className="text-[10px] text-slate-400 leading-tight">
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
              className="min-h-[30px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-md font-extrabold text-[11px] text-slate-950 bg-amber-400 hover:bg-amber-300 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Download className="w-3 h-3 stroke-[2.2]" />
              <span>Download Android APK</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
