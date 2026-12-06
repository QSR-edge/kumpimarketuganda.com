import React from 'react';
import { useApp } from '../context/AppContext';
import { HeroVideoAdPlayer } from './HeroVideoAdPlayer';

import { UGANDA_DISTRICTS, UGANDA_REGIONS, ALL_DISTRICTS } from '../data/districts';

export { UGANDA_DISTRICTS, UGANDA_REGIONS, ALL_DISTRICTS };

export const HeroSearch: React.FC = () => {
  const {
    setSearchState,
    setCurrentView
  } = useApp();

  const handleQuickSuggestion = (term: string, catId?: string, district?: string) => {
    setSearchState(prev => ({
      ...prev,
      query: term,
      category: catId || prev.category,
      district: district || prev.district
    }));
    setCurrentView('search');
  };

  return (
    <section className="relative text-white py-2 sm:py-3 bg-[#022c22] border-b border-emerald-900">
      <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 text-center w-full min-w-0">
        {/* Compact Headline & Value Line */}
        <h1 className="text-sm sm:text-lg font-extrabold tracking-tight text-white leading-snug">
          Buy &amp; Sell Directly Across Uganda
        </h1>
        <p className="mt-0.5 text-[11px] sm:text-xs text-emerald-100/90 font-medium">
          135+ districts · Direct seller phone &amp; WhatsApp · Zero commission
        </p>

        {/* Clean Quick Search Shortcuts */}
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1 text-[10px] text-emerald-100">
          <span className="font-semibold text-emerald-300 mr-0.5">Popular:</span>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('MacBook', 'cat_electronics', 'Kampala')}
            className="px-2 py-0.5 rounded border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Kampala · MacBook
          </button>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('Tractor', 'cat_vehicles', 'Lira')}
            className="px-2 py-0.5 rounded border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Lira · Tractor
          </button>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('Sunflower', 'cat_agriculture', 'Lira')}
            className="px-2 py-0.5 rounded border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Lira · Sunflower
          </button>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('Toyota RAV4', 'cat_vehicles', 'Kampala')}
            className="px-2 py-0.5 rounded border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Kampala · RAV4
          </button>
          <button
            type="button"
            onClick={() => handleQuickSuggestion('Coffee Beans', 'cat_agriculture', 'Mbarara')}
            className="px-2 py-0.5 rounded border border-emerald-700 bg-emerald-900/60 hover:bg-emerald-800 text-white font-medium transition-colors cursor-pointer"
          >
            Mbarara · Coffee
          </button>
        </div>

        {/* Paid Hero Video Advertisement Slot (Muted Auto-Play by Video Seconds, Tap Opens External Browser) */}
        <HeroVideoAdPlayer />
      </div>
    </section>
  );
};
