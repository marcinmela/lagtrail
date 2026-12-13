import '@mantine/core/styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { defaultBackend } from './api';
import { defaultSource } from './i18n';
import { Root } from './Root';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root source={defaultSource()} backend={defaultBackend()} />
  </StrictMode>,
);
