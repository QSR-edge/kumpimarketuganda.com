import React from 'react';

export const LiquidLoadingOverlay: React.FC = () => (
  <div
    className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#071b16]/95"
    role="status"
    aria-label="Loading"
    aria-live="polite"
  >
    <div className="kmu-bouncing-dots" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
    <style>{`
      .kmu-bouncing-dots {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 11px;
        width: 92px;
        height: 42px;
      }
      .kmu-bouncing-dots span {
        display: block;
        width: 12px;
        height: 12px;
        border-radius: 9999px;
        background: #35e6a4;
        box-shadow:
          0 0 10px rgba(53,230,164,.7),
          0 0 22px rgba(53,230,164,.35);
        animation: kmu-dot-bounce 720ms cubic-bezier(.35,0,.65,1) infinite;
        will-change: transform, opacity;
      }
      .kmu-bouncing-dots span:nth-child(2) {
        animation-delay: 140ms;
        background: #8cf5d0;
      }
      .kmu-bouncing-dots span:nth-child(3) {
        animation-delay: 280ms;
      }
      @keyframes kmu-dot-bounce {
        0%, 60%, 100% {
          transform: translateY(0) scale(.82);
          opacity: .62;
        }
        30% {
          transform: translateY(-13px) scale(1.08);
          opacity: 1;
        }
      }
    `}</style>
  </div>
);
