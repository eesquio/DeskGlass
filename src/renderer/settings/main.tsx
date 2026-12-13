import '@ui/zodSetup';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@ui/glass.css';
import { App } from './App';
import './settings.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
