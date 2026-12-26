import '@fontsource/marcellus/latin-400.css';
import '@fontsource-variable/instrument-sans/wght.css';
import './styles/app.css';
import { setConsoleFunction } from 'three';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ErrorBoundary } from './app/ErrorBoundary';
// React Three Fiber still builds a THREE.Clock, which three.js now flags on every start. Everything else passes through.
setConsoleFunction((type, message, ...rest) => { if (!/THREE\.Clock.*deprecated/.test(message)) console[type](message, ...rest); });
createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>);
