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
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {
      /* التطبيق يشتغل عادي بدون أوفلاين */
    });
  });
}
