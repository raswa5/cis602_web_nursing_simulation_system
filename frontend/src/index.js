import React from 'react';
import ReactDOM from 'react-dom/client';
import { SuperTokensWrapper } from 'supertokens-auth-react';
import '@fontsource/kanit/400.css';
import '@fontsource/kanit/500.css';
import '@fontsource/kanit/600.css';
import '@fontsource/roboto-slab/500.css';
import '@fontsource/roboto-slab/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './supertokens';
import App from './App';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <SuperTokensWrapper>
    <App />
  </SuperTokensWrapper>
);
