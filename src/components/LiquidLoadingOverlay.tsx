import React from 'react';

export const LiquidLoadingOverlay: React.FC = () => (
  <div
    className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#071b16]/95"
    role="status"
    aria-label="Loading"
    aria-live="polite"
  >
    <div className="liquid-loader" aria-hidden="true">
      <div className="liquid-loader__shape" />
      <div className="liquid-loader__highlight" />
    </div>
    <style>{`
      .liquid-loader {
        position: relative;
        width: 116px;
        height: 116px;
        filter: drop-shadow(0 12px 28px rgba(16,185,129,.22));
      }
      .liquid-loader__shape {
        position: absolute;
        inset: 8px;
        border-radius: 42% 58% 63% 37% / 43% 39% 61% 57%;
        background:
          radial-gradient(ellipse at 32% 24%, rgba(220,255,241,.95) 0 5%, transparent 27%),
          radial-gradient(ellipse at 70% 76%, rgba(0,75,52,.75), transparent 48%),
          linear-gradient(145deg, #6af5c1 3%, #19c58b 48%, #07865f 100%);
        box-shadow:
          inset -12px -14px 22px rgba(0,65,45,.32),
          inset 8px 8px 18px rgba(220,255,241,.30),
          0 0 28px rgba(25,197,139,.24);
        animation: kmu-liquid-morph 3.4s ease-in-out infinite;
        transform-origin: center;
      }
      .liquid-loader__highlight {
        position: absolute;
        width: 25px;
        height: 12px;
        top: 26px;
        left: 31px;
        border-radius: 50%;
        background: rgba(239,255,248,.68);
        filter: blur(5px);
        transform: rotate(-32deg);
        animation: kmu-liquid-shine 3.4s ease-in-out infinite;
      }
      @keyframes kmu-liquid-morph {
        0%, 100% {
          border-radius: 42% 58% 63% 37% / 43% 39% 61% 57%;
          transform: rotate(0deg) scale(.94);
        }
        25% {
          border-radius: 57% 43% 39% 61% / 54% 61% 39% 46%;
          transform: rotate(45deg) scale(1.04, .97);
        }
        50% {
          border-radius: 38% 62% 52% 48% / 61% 43% 57% 39%;
          transform: rotate(100deg) scale(1.08, 1.02);
        }
        75% {
          border-radius: 61% 39% 46% 54% / 39% 56% 44% 61%;
          transform: rotate(155deg) scale(.98, 1.06);
        }
      }
      @keyframes kmu-liquid-shine {
        0%, 100% { transform: translate(0, 0) rotate(-32deg); opacity: .72; }
        50% { transform: translate(15px, 9px) rotate(12deg); opacity: .38; }
      }
      @media (prefers-reduced-motion: reduce) {
        .liquid-loader__shape, .liquid-loader__highlight { animation: none; }
      }
    `}</style>
  </div>
);
