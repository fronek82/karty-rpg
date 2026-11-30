import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/motyw'; // stosuje motyw przy starcie
import { App } from './ui/App';
import { GranicaBledu } from './ui/GranicaBledu';

const korzen = document.getElementById('root');
if (!korzen) throw new Error('Brak elementu #root w index.html');

createRoot(korzen).render(
  <StrictMode>
    {/* Ostatnia linia obrony: błąd poza granicami części strony nie zostawia białego ekranu. */}
    <GranicaBledu>
      <App />
    </GranicaBledu>
  </StrictMode>,
);
