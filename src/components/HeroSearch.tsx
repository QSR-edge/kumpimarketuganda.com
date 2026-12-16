import React from 'react';
import { UGANDA_DISTRICTS, UGANDA_REGIONS, ALL_DISTRICTS } from '../data/districts';

export { UGANDA_DISTRICTS, UGANDA_REGIONS, ALL_DISTRICTS };

export const HeroSearch: React.FC = () => {
  return (
    <section className="relative text-white py-3.5 sm:py-5 bg-[#022c22] border-b border-emerald-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center w-full min-w-0">
        <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-white leading-snug">
          Buy &amp; Sell Directly Across Uganda
        </h1>
      </div>
    </section>
  );
};
