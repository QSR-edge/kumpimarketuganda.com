import { createRoot } from 'react-dom/client';

const rootEl = document.getElementById('root');

function renderBootFailure(root: ReturnType<typeof createRoot>, error: unknown) {
  console.error('Kumpi Market failed to start:', error);
  if (rootEl) rootEl.dataset.kmuBootComplete = 'true';
  root.render(
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        boxSizing: 'border-box',
        background: '#e9eef4',
        color: '#0f172a',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <section
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '28px',
          borderRadius: '18px',
          background: '#ffffff',
          border: '1px solid #cbd5e1',
          textAlign: 'center',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.08)',
        }}
      >
        <h1 style={{ margin: '0 0 10px', fontSize: '22px', fontWeight: 800 }}>
          Kumpi Market Uganda
        </h1>
        <p style={{ margin: '0 0 20px', color: '#475569', lineHeight: 1.6 }}>
          The marketplace could not finish loading. Your account and saved information are safe. Please reload to try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            width: '100%',
            padding: '13px 18px',
            border: 0,
            borderRadius: '12px',
            background: '#047857',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '15px',
            cursor: 'pointer',
          }}
        >
          Reload Kumpi Market
        </button>
      </section>
    </main>
  );
}

if (rootEl) {
  const root = createRoot(rootEl);

  // Render immediately so a slow or failed application chunk never leaves a blank page.
  root.render(
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        boxSizing: 'border-box',
        background: '#e9eef4',
        color: '#0f172a',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div
          aria-hidden="true"
          style={{
            width: '34px',
            height: '34px',
            margin: '0 auto 14px',
            border: '4px solid #cbd5e1',
            borderTopColor: '#047857',
            borderRadius: '50%',
            animation: 'kmu-spin 0.8s linear infinite',
          }}
        />
        <p style={{ margin: 0, fontWeight: 700 }}>Loading Kumpi Market Uganda…</p>
      </div>
      <style>{'@keyframes kmu-spin { to { transform: rotate(360deg); } }'}</style>
    </main>
  );

  const bootTimer = window.setTimeout(() => {
    if (rootEl.dataset.kmuBootComplete !== 'true') {
      renderBootFailure(root, new Error('Application startup timed out.'));
    }
  }, 15000);

  // Load the app and its stylesheet after the recovery screen is mounted.
  // This catches missing chunks/import failures that previously occurred before
  // React could mount its ErrorBoundary, leaving the entire page white.
  void Promise.all([import('./App.tsx'), import('./index.css')])
    .then(([appModule]) => {
      window.clearTimeout(bootTimer);
      rootEl.dataset.kmuBootComplete = 'true';
      root.render(<appModule.default />);
    })
    .catch((error) => {
      window.clearTimeout(bootTimer);
      renderBootFailure(root, error);
    });
}
