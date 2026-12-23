import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource/gasoek-one';
import '@fontsource-variable/grandstander';
import './index.css';
import Landing from './pages/Landing';
import Host from './pages/Host';
import Play from './pages/Play';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/host/:roomCode" element={<Host />} />
      <Route path="/play/:roomCode" element={<Play />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </BrowserRouter>
);
