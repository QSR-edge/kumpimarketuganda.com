import React from 'react';

export const LiquidLoadingOverlay: React.FC = () => (
  <div
    className="fixed inset-0 z-[9999] flex items-center justify-center bg-transparent"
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
        background: transparent;
      }
      .kmu-bouncing-dots span {
        display: block;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        animation: kmu-dot-bounce 720ms cubic-bezier(.35,0,.65,1) infinite;
        will-change: transform, opacity;
      }
      .kmu-bouncing-dots span:nth-child(1) {
        background: #ff5a5f;
        box-shadow: 0 0 12px rgba(255,90,95,.55);
      }
      .kmu-bouncing-dots span:nth-child(2) {
        background: #ffc247;
        box-shadow: 0 0 12px rgba(255,194,71,.55);
        animation-delay: 140ms;
      }
      .kmu-bouncing-dots span:nth-child(3) {
        background: #36a3ff;
        box-shadow: 0 0 12px rgba(54,163,255,.55);
        animation-delay: 280ms;
      }
      @keyframes kmu-dot-bounce {
        0%, 60%, 100% {
          transform: translateY(0) scale(.82);
          opacity: .68;
        }
        30% {
          transform: translateY(-13px) scale(1.08);
          opacity: 1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .kmu-bouncing-dots span {
          animation: none;
          opacity: 1;
        }
      }
    `}</style>
  </div>
);
