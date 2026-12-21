import React from 'react';

export const LiquidLoadingOverlay: React.FC = () => (
  <div
    className="fixed inset-0 z-[9999] flex items-center justify-center bg-transparent"
    role="status"
    aria-label="Loading"
    aria-live="polite"
  >
    <div
      aria-hidden="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 11,
        width: 92,
        height: 42,
        background: 'transparent',
      }}
    >
      <style>{`
        @keyframes kmu-visible-dot-bounce {
          0%, 60%, 100% { transform: translate3d(0, 0, 0) scale(.82); opacity: .72; }
          30% { transform: translate3d(0, -16px, 0) scale(1.12); opacity: 1; }
        }
      `}</style>
      <span style={{
        display: 'block', flex: '0 0 13px', width: 13, height: 13,
        borderRadius: '50%', background: '#ff5a5f',
        boxShadow: '0 0 12px rgba(255,90,95,.55)',
        animation: 'kmu-visible-dot-bounce 650ms ease-in-out infinite',
      }} />
      <span style={{
        display: 'block', flex: '0 0 13px', width: 13, height: 13,
        borderRadius: '50%', background: '#ffc247',
        boxShadow: '0 0 12px rgba(255,194,71,.55)',
        animation: 'kmu-visible-dot-bounce 650ms ease-in-out 140ms infinite',
      }} />
      <span style={{
        display: 'block', flex: '0 0 13px', width: 13, height: 13,
        borderRadius: '50%', background: '#36a3ff',
        boxShadow: '0 0 12px rgba(54,163,255,.55)',
        animation: 'kmu-visible-dot-bounce 650ms ease-in-out 280ms infinite',
      }} />
    </div>
  </div>
);
