import React from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../context/AppContext';

const APP_VERSION = '3.4.4';

export const DownloadAndroidSection: React.FC = () => {
  const { addToast } = useApp();

  const handleDownloadClick = () => {
    addToast(
      `Downloading Kumpi Market (v${APP_VERSION}). Open the downloaded file to install.`,
      'info'
    );
  };

  return (
    <div
      id="download-android-app"
      aria-label="Download Android App"
      className="w-full min-w-0"
    >
      <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-800/70 px-3 py-3 text-white sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/brand-emblem.png"
            alt="Kumpi Market"
            className="h-9 w-9 shrink-0 rounded-full object-contain"
            style={{ imageRendering: '-webkit-optimize-contrast' }}
          />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold tracking-tight">Kumpi Market</h2>
            <p className="text-[11px] text-slate-300">Android app · v{APP_VERSION}</p>
          </div>
        </div>

        <a
          href={`/KumpiMarketUganda.apk?v=${APP_VERSION}`}
          download="KumpiMarketUganda.apk"
          onClick={handleDownloadClick}
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300"
        >
          <Download className="h-4 w-4" />
          <span>Download App</span>
        </a>
      </div>
    </div>
  );
};
