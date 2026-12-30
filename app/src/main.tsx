import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { watchInstallPrompt } from './lib/install';
import { StoreProvider } from './state/store';
import './styles.css';

watchInstallPrompt();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/font-lab/sw.js', { scope: '/font-lab/' }).catch(() => {
      /* التطبيق يشتغل عادي بدون أوفلاين */
    });
  });
}
