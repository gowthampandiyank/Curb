import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __curbMounted?: boolean;
  }
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root was not found in index.html.');
}

createRoot(rootEl).render(<App />);
window.__curbMounted = true;
