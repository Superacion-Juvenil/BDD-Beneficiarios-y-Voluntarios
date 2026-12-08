import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { Login } from './components/Login';
import { ChangePassword } from './components/ChangePassword';
import { Dashboard } from './components/Dashboard';
import { AdminPanel } from './components/AdminPanel';
import { AdminEditUser } from './components/AdminEditUser';
import { AdminAddUser } from './components/AdminAddUser';
import { AdminStats } from './components/AdminStats';
import { AdminReports } from './components/AdminReports';
import { AdminEvalPage } from './components/AdminEvalPage';
import { AdminEventosSection } from './components/AdminEventosSection';
import { EncuestaDirecta } from './components/EncuestaDirecta';
import { AdminMensajes } from './components/AdminMensajes';
import { Spinner } from './components/ui/Spinner';
import { runMigrations } from './lib/migrations';
import { destinoPendiente } from './lib/destinoPendiente';

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, isAdmin, mustChangePassword, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (mustChangePassword) return <Navigate to="/cambiar-password" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}

/**
 * A dónde va alguien que ya tiene sesión: a la encuesta que estaba abriendo,
 * si llegó por un link directo, y si no a su pantalla de siempre.
 *
 * Sólo consulta el destino; lo borra la pantalla que lo recibe. El login con
 * código (OTP) y el enlace mágico del administrador regresan a "/", así que
 * esta misma pantalla cubre los dos caminos de entrada.
 */
function RedirigirTrasLogin() {
  const { isAdmin, loading } = useAuth();
  if (loading) return <Spinner />;
  const destino = destinoPendiente();
  return <Navigate to={destino || (isAdmin ? '/admin' : '/dashboard')} replace />;
}

function AppRoutes() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (user) runMigrations();
  }, [user]);

  if (loading) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner /></div>;
  return (
    <Routes>
      <Route path="/login" element={user ? <RedirigirTrasLogin /> : <Login />} />
      <Route path="/cambiar-password" element={<ChangePassword />} />
      <Route path="/" element={<RedirigirTrasLogin />} />
      <Route path="/dashboard" element={
        <ProtectedRoute><Dashboard /></ProtectedRoute>
      } />
      {/* Link directo a una encuesta. Resuelve por sí misma el login,
          el cambio de contraseña y a quién le toca responderla. */}
      <Route path="/evaluaciones/:slug" element={<EncuestaDirecta />} />
      <Route path="/admin" element={
        <ProtectedRoute adminOnly><AdminPanel /></ProtectedRoute>
      } />
      <Route path="/admin/editar/:uid" element={
        <ProtectedRoute adminOnly><AdminEditUser /></ProtectedRoute>
      } />
      <Route path="/admin/nuevo" element={
        <ProtectedRoute adminOnly><AdminAddUser /></ProtectedRoute>
      } />
      <Route path="/admin/estadisticas" element={
        <ProtectedRoute adminOnly><AdminStats /></ProtectedRoute>
      } />
      <Route path="/admin/reportes" element={
        <ProtectedRoute adminOnly><AdminReports /></ProtectedRoute>
      } />
      <Route path="/admin/evaluaciones" element={
        <ProtectedRoute adminOnly><AdminEvalPage /></ProtectedRoute>
      } />
      <Route path="/admin/mensajes" element={
        <ProtectedRoute adminOnly><AdminMensajes /></ProtectedRoute>
      } />
      <Route path="/admin/eventos" element={
        <ProtectedRoute adminOnly><AdminEventosSection /></ProtectedRoute>
      } />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
