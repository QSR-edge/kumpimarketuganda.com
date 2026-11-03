// Completely silence all browser console outputs for privacy, security, and clean console
(() => {
  const noop = () => {};
  const methods = [
    'log', 'debug', 'info', 'table', 'trace',
    'dir', 'dirxml', 'group', 'groupCollapsed', 'groupEnd',
    'count', 'time', 'timeEnd'
  ] as const;
  methods.forEach((method) => {
    try {
      if (console && (console as any)[method]) {
        (console as any)[method] = noop;
      }
    } catch {}
  });
})();

import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

