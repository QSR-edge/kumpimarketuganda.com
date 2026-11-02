// Completely silence all browser console outputs for privacy, security, and clean console
(() => {
  const noop = () => {};
  const methods = [
    'log', 'debug', 'info', 'warn', 'error', 'table', 'trace',
    'dir', 'dirxml', 'group', 'groupCollapsed', 'groupEnd',
    'clear', 'count', 'countReset', 'assert', 'time', 'timeEnd'
  ] as const;
  methods.forEach((method) => {
    try {
      (console as any)[method] = noop;
    } catch {}
  });
  try {
    Object.freeze(console);
  } catch {}
})();

import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register PWA service worker with immediate check
registerSW({
  immediate: true,
});

createRoot(document.getElementById('root')!).render(<App />);

