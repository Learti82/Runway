import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { isAuthed } from './lib/auth';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Clients from './pages/Clients';
import Invoices from './pages/Invoices';
import Pipeline from './pages/Pipeline';
import Profile from './pages/Profile';
import Nav from './components/Nav';

function RequireAuth({ children }: { children: JSX.Element }) {
  const loc = useLocation();
  if (!isAuthed()) return <Navigate to="/login" state={{ from: loc }} replace />;
  return children;
}

export default function App() {
  const [authed, setAuthed] = useState(isAuthed());
  useEffect(() => {
    const onStorage = () => setAuthed(isAuthed());
    window.addEventListener('storage', onStorage);
    const i = setInterval(() => setAuthed(isAuthed()), 1000);
    return () => {
      window.removeEventListener('storage', onStorage);
      clearInterval(i);
    };
  }, []);

  return (
    <div className="min-h-full pb-20 md:pb-0">
      {authed && <Nav />}
      <main className="max-w-3xl mx-auto px-4 pt-4 md:pt-6">
        <Routes>
          <Route path="/login" element={<Login onAuth={() => setAuthed(true)} />} />
          <Route path="/register" element={<Register onAuth={() => setAuthed(true)} />} />
          <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
          <Route path="/clients" element={<RequireAuth><Clients /></RequireAuth>} />
          <Route path="/invoices" element={<RequireAuth><Invoices /></RequireAuth>} />
          <Route path="/pipeline" element={<RequireAuth><Pipeline /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><Profile onLogout={() => setAuthed(false)} /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
