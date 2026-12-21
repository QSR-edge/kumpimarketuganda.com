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
        width: 132px;
        height: 132px;
        filter: drop-shadow(0 12px 30px rgba(16,185,129,.32));
      }
      .liquid-loader__shape {
        position: absolute;
        inset: 7px;
        border-radius: 42% 58% 63% 37% / 43% 39% 61% 57%;
        background:
          radial-gradient(ellipse at 32% 24%, rgba(235,255,247,.98) 0 5%, transparent 28%),
          radial-gradient(ellipse at 72% 78%, rgba(0,65,45,.78), transparent 48%),
          linear-gradient(145deg, #8affd2 0%, #31e5a6 38%, #0ca875 72%, #05734f 100%);
        box-shadow:
          inset -13px -15px 24px rgba(0,55,38,.34),
          inset 9px 9px 20px rgba(235,255,247,.34),
          0 0 34px rgba(25,197,139,.32);
        animation: kmu-liquid-morph 2.15s ease-in-out infinite;
        transform-origin: center;
        will-change: border-radius, transform;
      }
      .liquid-loader__highlight {
        position: absolute;
        width: 32px;
        height: 15px;
        top: 25px;
        left: 31px;
        border-radius: 50%;
        background: rgba(245,255,250,.82);
        filter: blur(5px);
        transform: rotate(-32deg);
        animation: kmu-liquid-shine 2.15s ease-in-out infinite;
        will-change: transform, opacity;
      }
      @keyframes kmu-liquid-morph {
        0%, 100% {
          border-radius: 42% 58% 63% 37% / 43% 39% 61% 57%;
          transform: rotate(0deg) scale(.88, 1.02);
        }
        20% {
          border-radius: 58% 42% 39% 61% / 54% 61% 39% 46%;
          transform: rotate(38deg) scale(1.08, .94);
        }
        40% {
          border-radius: 38% 62% 52% 48% / 61% 43% 57% 39%;
          transform: rotate(82deg) scale(.96, 1.08);
        }
        60% {
          border-radius: 61% 39% 46% 54% / 39% 56% 44% 61%;
          transform: rotate(128deg) scale(1.09, .93);
        }
        80% {
          border-radius: 47% 53% 60% 40% / 58% 38% 62% 42%;
          transform: rotate(166deg) scale(.94, 1.07);
        }
      }
      @keyframes kmu-liquid-shine {
        0%, 100% { transform: translate(0, 0) rotate(-32deg); opacity: .82; }
        50% { transform: translate(27px, 22px) rotate(18deg); opacity: .3; }
      }
    `}</style>
  </div>
);
