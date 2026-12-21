import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Keep the application entry point in the initial bundle. This avoids the
// extra network round-trip caused by dynamically importing App after showing
// a separate loading screen, which was especially noticeable on slow mobile data.
const rootEl = document.getElementById('root');

if (rootEl) {
  rootEl.dataset.kmuBootComplete = 'true';
  createRoot(rootEl).render(<App />);
}

// vite.config.ts disables automatic HTML injection, so register the PWA worker
// here. Without this call, a previously registered worker can remain active
// indefinitely and keep serving an older application bundle on mobile browsers.
try {
  registerSW({ immediate: true });
} catch (error) {
  // Service-worker support is optional; never prevent the marketplace from booting.
  console.warn('Kumpi service-worker registration failed:', error);
}
