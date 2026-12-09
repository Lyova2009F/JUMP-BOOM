import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

(window as unknown as { __PRYG_BUM_BOOTED__?: boolean }).__PRYG_BUM_BOOTED__ = true;
createRoot(document.getElementById('root')!).render(<App />);
