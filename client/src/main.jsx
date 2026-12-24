import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import './i18n/i18n.js'; // sets the language before the first render
import './styles/base.css';
import { App } from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Watches the URL, so App can choose the page from it */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
