import { createRoot } from 'react-dom/client';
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
