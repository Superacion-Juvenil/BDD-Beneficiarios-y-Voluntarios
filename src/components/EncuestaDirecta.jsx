import { useEffect } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useUser } from '../hooks/useUser';
import { evalIdDeSlug, rutaDeEncuesta } from '../lib/encuestasDirectas';
import { guardarDestino, limpiarDestino } from '../lib/destinoPendiente';
import { getEvaluacion, evaluacionesParaUsuario, NIVELES } from '../evaluaciones';
import { EvalForm } from './EvalForm';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';

const BRAND_COLOR = '#1A56A4';

/** Programas que reciben una evaluación, para explicarlo en el mensaje. */
function programasDe(ev) {
  const nivel = ev?.applies?.nivel;
  const base = nivel ? (NIVELES[nivel]?.programas || []) : [];
  return [...base, ...(ev?.applies?.programasExtra || [])];
}

function Marco({ children }) {
  return (
    <div style={{ minHeight: '100vh', background: '#F3F4F6', padding: '24px 16px' }}>
      <div style={{ maxWidth: '760px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <h1 style={{ margin: 0, fontSize: '1.05rem', color: BRAND_COLOR, letterSpacing: '0.02em' }}>
            Superación Juvenil A.B.P.
          </h1>
        </div>
        {children}
      </div>
    </div>
  );
}

function Mensaje({ icono, titulo, children, accion }) {
  return (
    <Marco>
      <div style={{
        background: 'white', borderRadius: '12px', padding: '32px 28px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.08)', textAlign: 'center',
      }}>
        <div style={{ fontSize: '2rem', marginBottom: '10px' }} aria-hidden="true">{icono}</div>
        <h2 style={{ margin: '0 0 8px', fontSize: '1.1rem', color: '#111827' }}>{titulo}</h2>
        <div style={{ color: '#4B5563', fontSize: '0.88rem', lineHeight: 1.6 }}>{children}</div>
        {accion && <div style={{ marginTop: '20px' }}>{accion}</div>}
      </div>
    </Marco>
  );
}

/**
 * Página del link directo a una encuesta: /evaluaciones/<slug>.
 *
 * Si no hay sesión guarda la ruta, manda al login y regresa aquí después de
 * entrar (y del cambio de contraseña obligatorio, si es el primer acceso).
 * En la URL sólo viaja el slug de la encuesta, nunca el CURP ni datos de la
 * persona.
 */
export function EncuestaDirecta() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin, mustChangePassword, loading: authLoading } = useAuth();
  const { userData, loading: perfilLoading, error, saveEvaluacion } = useUser(
    user && !isAdmin ? user.id : null
  );

  const evalId = evalIdDeSlug(slug);
  const ruta = rutaDeEncuesta(slug);
  const ev = getEvaluacion(evalId);

  // Al llegar con sesión, el destino pendiente ya se cumplió.
  const llego = Boolean(user) && !mustChangePassword;
  useEffect(() => { if (llego) limpiarDestino(); }, [llego]);

  if (authLoading) {
    return <Marco><Spinner /></Marco>;
  }

  if (!evalId) {
    return (
      <Mensaje icono="🔍" titulo="Esta encuesta no existe">
        El link que abriste no corresponde a ninguna encuesta activa.
        Revisa que esté completo o pídelo de nuevo a tu coordinador.
      </Mensaje>
    );
  }

  // Sin sesión: se recuerda a dónde iba y se manda al login. El guardado es
  // deliberadamente síncrono para que ocurra antes de la redirección.
  if (!user) {
    guardarDestino(ruta);
    return <Navigate to="/login" replace />;
  }

  // Primer acceso: primero la contraseña propia, luego de vuelta aquí.
  if (mustChangePassword) {
    guardarDestino(ruta);
    return <Navigate to="/cambiar-password" replace />;
  }

  if (isAdmin) {
    return (
      <Mensaje
        icono="🛠"
        titulo="Este es el link de los participantes"
        accion={<Button onClick={() => navigate('/admin/evaluaciones')}>Ir a Evaluaciones</Button>}
      >
        Entraste como administrador, así que no tienes un cuestionario propio que
        responder. Desde el panel puedes ver el avance de los participantes y la
        vista previa de «{ev?.title || 'la encuesta'}».
      </Mensaje>
    );
  }

  if (perfilLoading) {
    return <Marco><Spinner /></Marco>;
  }

  if (error || !userData) {
    return (
      <Mensaje
        icono="⚠️"
        titulo="No pudimos cargar tu información"
        accion={<Button onClick={() => window.location.reload()}>Reintentar</Button>}
      >
        {error || 'No encontramos tu expediente.'} Si vuelve a pasar, avisa a tu coordinador.
      </Mensaje>
    );
  }

  // ¿Le toca esta encuesta? El catálogo decide, según programa y tipo.
  const leToca = evaluacionesParaUsuario(userData).some(e => e.id === evalId);
  if (!leToca) {
    const programas = programasDe(ev);
    const tipos = ev?.applies?.tipo || [];
    return (
      <Mensaje
        icono="🙌"
        titulo="Esta encuesta no es para ti"
        accion={<Button onClick={() => { sessionStorage.setItem('sj_section', 'evaluaciones'); navigate('/dashboard'); }}>
          Ver mis evaluaciones
        </Button>}
      >
        <p style={{ margin: 0 }}>
          «{ev?.title}» es para
          {tipos.length ? ` ${tipos.map(t => t.toLowerCase() + 's').join(' y ')}` : ' participantes'}
          {programas.length ? ` de ${programas.join(' y ')}` : ''}.
        </p>
        <p style={{ margin: '8px 0 0' }}>
          Tú estás registrado como <strong>{userData.tipoParticipante || 'participante'}</strong>
          {userData.programa ? <> del programa <strong>{userData.programa}</strong></> : null}.
          Gracias por entrar: en tu perfil puedes ver las evaluaciones que sí te corresponden.
        </p>
      </Mensaje>
    );
  }

  function volver() {
    sessionStorage.setItem('sj_section', 'evaluaciones');
    navigate('/dashboard');
  }

  return (
    <Marco>
      <div style={{
        background: 'white', borderRadius: '12px', padding: '20px 24px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
      }}>
        <EvalForm
          evalId={evalId}
          userData={userData}
          onSave={(id, answers, clave) => saveEvaluacion(user.id, id, answers, clave)}
          onBack={volver}
        />
      </div>
    </Marco>
  );
}
