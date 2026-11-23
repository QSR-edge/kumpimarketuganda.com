import React from 'react';
import { Download, Smartphone, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const DownloadAndroidSection: React.FC = () => {
  const { addToast } = useApp();

  const handleDownloadClick = () => {
    addToast(
      'Downloading KumpiMarketUganda.apk (v3.3.6). Open the file from Downloads when complete to install.',
      'info'
    );
  };

  return (
    <section
      id="download-android-app"
      aria-label="Download Android App"
      className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full min-w-0"
    >
      <div
        className="rounded-2xl border border-emerald-500/30 shadow-md overflow-hidden text-white p-5 sm:p-6"
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #064e3b 65%, #022c22 100%)',
          backgroundColor: '#0f172a'
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Left: Round App Icon & Direct Host Download Explanation */}
          <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
            <img
              src="/pwa-192x192.png"
              alt="Kumpi Market Uganda Android App Icon"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-emerald-400/70 bg-white shadow-lg shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                  Download Android App
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-extrabold uppercase tracking-wide">
                  Native APK • v3.3.6
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-2xl">
                Download <strong className="text-white">KumpiMarketUganda.apk</strong> directly from our host—no Play Store required. Built 100% natively for Android with Google Sign-In, GPS Location, circular launcher icon, direct Firebase database access, and instant Mobile Money ad posting.
              </p>

              {/* Step-by-step host install instructions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-emerald-100">
                <div className="flex items-start gap-1.5 bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">1. Download:</strong> Tap <strong>Download APK</strong> to save the file directly from our server.
                  </span>
                </div>
                <div className="flex items-start gap-1.5 bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">2. Install:</strong> Open <strong>KumpiMarketUganda.apk</strong> in Downloads and allow unknown apps once.
                  </span>
                </div>
                <div className="flex items-start gap-1.5 bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">3. Full Parity:</strong> Signed native Android 5.0+ app with exact website design &amp; features.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Direct Download APK Button */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-end gap-2 shrink-0">
            <a
              href="/KumpiMarketUganda.apk?v=3.3.6"
              download="KumpiMarketUganda.apk"
              onClick={handleDownloadClick}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-black text-xs sm:text-sm text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-lg cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: '#fbbf24', color: '#020617' }}
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>Download APK</span>
            </a>
            <span className="text-[11px] text-emerald-200/90 font-semibold text-center lg:text-right">
              Direct host file: /KumpiMarketUganda.apk
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
