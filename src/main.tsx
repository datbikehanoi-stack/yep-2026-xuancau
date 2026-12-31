import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles.css';
import { CheckinPage } from './pages/CheckinPage';
import { StagePage } from './pages/StagePage';
// @ts-ignore JSX page is intentionally kept framework-light for the standalone minigame module.
import MiniGamePage from './pages/MiniGamePage.jsx';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/checkin" element={<CheckinPage />} />
        <Route path="/stage" element={<StagePage />} />
        <Route path="/minigame" element={<MiniGamePage />} />
        <Route path="*" element={<Navigate to="/checkin" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
