import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { AdminLayout } from './AdminLayout';
import { EVALUACIONES } from '../evaluaciones';
import { ENCUESTAS_DIRECTAS, slugDeEvaluacion } from '../lib/encuestasDirectas';
import { destinatariosDeEncuesta } from '../lib/reports';
import {
  enlaceWhatsApp, enlaceWhatsAppWeb, armarMensaje, telefonoLegible, telefonoWhatsApp,
  primerNombre, PLANTILLA_POR_DEFECTO,
} from '../lib/whatsapp';
import { getAllUsers, updateUserData } from '../hooks/useUser';
import { getContactosDeCampana, registrarContacto, borrarContacto } from '../hooks/useContactos';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';
import { Alert } from './ui/Alert';
import { esActivo, ACTIVO, POR_REVISAR, DESCRIPCION_ESTATUS } from '../lib/estatus';

const BRAND_COLOR = '#1A56A4';
const VERDE = '#059669';
const CLAVE_QUIEN = 'sj_quien_envia';
const CLAVE_PLANTILLA = 'sj_plantilla_mensaje';
const POR_DEFECTO = Object.values(ENCUESTAS_DIRECTAS)[0] || EVALUACIONES[0]?.id;

// Es un enlace de verdad, no un botón: un <a target="_blank"> nunca lo bloquea
// el navegador, a diferencia de window.open con el bloqueo de emergentes.
const estiloEnlaceBoton = {
  display: 'inline-block', padding: '9px 16px', borderRadius: '8px',
  border: `1.5px solid ${BRAND_COLOR}`, background: BRAND_COLOR, color: 'white',
  fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none',
  cursor: 'pointer', whiteSpace: 'nowrap',
};

const selectStyle = {
  padding: '8px 10px', borderRadius: '8px', border: '1px solid #D1D5DB',
  fontSize: '0.85rem', background: 'white', color: '#111827', maxWidth: '100%',
};

function leerLocal(clave, porDefecto) {
  try { return localStorage.getItem(clave) ?? porDefecto; } catch { return porDefecto; }
}
function guardarLocal(clave, valor) {
  try { localStorage.setItem(clave, valor); } catch { /* navegación privada */ }
}

function fechaCorta(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function Contador({ valor, etiqueta, color }) {
  return (
    <div style={{
      background: 'white', borderRadius: '10px', padding: '14px 18px',
      boxShadow: '0 1px 3px rgba(0,0,0,0.08)', borderTop: `3px solid ${color}`,
      minWidth: '130px', flex: '1 1 130px',
    }}>
      <div style={{ fontSize: '1.6rem', fontWeight: 700, color, lineHeight: 1.1 }}>{valor}</div>
      <div style={{ fontSize: '0.78rem', color: '#6B7280', marginTop: '2px' }}>{etiqueta}</div>
    </div>
  );
}

export function AdminMensajes() {
  const [users, setUsers] = useState([]);
  const [contactos, setContactos] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const [campana, setCampana] = useState(POR_DEFECTO);
  const [programa, setPrograma] = useState('');
  const [quien, setQuien] = useState(() => leerLocal(CLAVE_QUIEN, ''));
  const [plantilla, setPlantilla] = useState(() => leerLocal(CLAVE_PLANTILLA, PLANTILLA_POR_DEFECTO));
  const [editandoPlantilla, setEditandoPlantilla] = useState(false);
  const [ocupado, setOcupado] = useState(null);
  const campoNombre = useRef(null);

  // Sin nombre no se puede enviar. Es la razón más común de que el botón
  // «no haga nada», así que tiene que verse en el renglón, no sólo arriba.
  const faltaNombre = !quien.trim();

  useEffect(() => {
    getAllUsers().then(setUsers).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);

  const cargarContactos = useCallback(() => {
    getContactosDeCampana(campana).then(setContactos).catch(e => setError(e.message));
  }, [campana]);
  useEffect(() => { cargarContactos(); }, [cargarContactos]);

  const ev = EVALUACIONES.find(e => e.id === campana) || null;
  const slug = slugDeEvaluacion(campana);
  const link = slug ? `${window.location.origin}/evaluaciones/${slug}` : window.location.origin;

  const programas = useMemo(() => {
    const set = new Set(destinatariosDeEncuesta(users, campana).map(u => u.programa).filter(Boolean));
    return [...set].sort();
  }, [users, campana]);

  const { pendientes, sinWhatsApp, apartados, yaRespondieron, totalDestinatarios } = useMemo(() => {
    const dest = destinatariosDeEncuesta(users, campana, programa);
    const respondieron = dest.filter(u => (u.evaluaciones || {})[campana]?.completedAt);
    const faltan = dest.filter(u => !(u.evaluaciones || {})[campana]?.completedAt);
    // Quien no está activo sale de la lista de trabajo: no se persigue a
    // alguien que quizá ya se graduó o dejó el programa.
    const apartados = faltan.filter(u => !esActivo(u));
    const con = [], sin = [];
    for (const u of faltan.filter(esActivo)) (telefonoWhatsApp(u.telefono) ? con : sin).push(u);
    // Primero quien no ha recibido mensaje: se trabaja de arriba hacia abajo.
    con.sort((a, b) => {
      const ca = contactos.get(a.uid), cb = contactos.get(b.uid);
      if (!ca && cb) return -1;
      if (ca && !cb) return 1;
      if (ca && cb) return ca.createdAt < cb.createdAt ? -1 : 1;
      return (a.apellidoPaterno || '').localeCompare(b.apellidoPaterno || '', 'es');
    });
    return { pendientes: con, sinWhatsApp: sin, apartados,
             yaRespondieron: respondieron.length, totalDestinatarios: dest.length };
  }, [users, campana, programa, contactos]);

  const yaEscritos = pendientes.filter(u => contactos.has(u.uid)).length;

  /**
   * Registra el envío. Ya no abre la ventana: eso lo hace un enlace normal,
   * porque `window.open` lo bloquea el navegador cuando la persona tiene
   * activado el bloqueo de ventanas emergentes, y entonces no pasa nada al
   * dar clic.
   */
  async function marcarEnviado(u) {
    setOcupado(u.uid);
    try {
      const fila = await registrarContacto({ profileId: u.uid, campana, enviadoPor: quien.trim() });
      setContactos(prev => new Map(prev).set(u.uid, fila));
      setAviso('');
    } catch (e) {
      setAviso(`Se abrió WhatsApp pero no se pudo registrar el envío a ${primerNombre(u)}: ${e.message}. Márcalo de nuevo cuando vuelva la conexión.`);
    } finally {
      setOcupado(null);
    }
  }

  /** Sin nombre de quien envía no se manda nada: el enlace no navega. */
  function alIntentarEnviar(e, u) {
    if (faltaNombre) {
      e.preventDefault();
      setAviso('Escribe tu nombre arriba para poder enviar: así queda registrado quién mandó cada mensaje.');
      campoNombre.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      campoNombre.current?.focus();
      return;
    }
    marcarEnviado(u);
  }

  async function copiarMensaje(u) {
    try {
      await navigator.clipboard.writeText(armarMensaje(plantilla, u, link));
      setAviso(`Mensaje de ${primerNombre(u)} copiado. Pégalo en WhatsApp.`);
    } catch {
      setAviso('El navegador no dejó copiar. Abre «Ver y editar» y copia el texto de ahí.');
    }
  }

  async function cambiarEstatus(u, nuevo) {
    setOcupado(u.uid);
    try {
      await updateUserData(u.uid, { status: nuevo });
      setUsers(prev => prev.map(x => (x.uid === u.uid ? { ...x, status: nuevo } : x)));
      setAviso('');
    } catch (e) {
      setAviso(`No se pudo cambiar el estatus: ${e.message}`);
    } finally {
      setOcupado(null);
    }
  }

  async function deshacer(u) {
    const c = contactos.get(u.uid);
    if (!c) return;
    setOcupado(u.uid);
    try {
      await borrarContacto(c.id);
      setContactos(prev => { const m = new Map(prev); m.delete(u.uid); return m; });
    } catch (e) {
      setAviso(`No se pudo deshacer: ${e.message}`);
    } finally {
      setOcupado(null);
    }
  }

  if (loading) return <AdminLayout><Spinner /></AdminLayout>;

  return (
    <AdminLayout>
      <div style={{ marginBottom: '16px' }}>
        <h1 style={{ margin: 0, fontSize: '1.2rem', color: '#111827' }}>Mensajes de seguimiento</h1>
        <p style={{ margin: '4px 0 0', color: '#6B7280', fontSize: '0.85rem' }}>
          Abre WhatsApp con el mensaje ya escrito y lleva la cuenta de a quién le escribiste.
        </p>
      </div>

      {error && <div style={{ marginBottom: '12px' }}><Alert type="error">{error}</Alert></div>}
      {aviso && <div style={{ marginBottom: '12px' }}><Alert type="warning" onDismiss={() => setAviso('')}>{aviso}</Alert></div>}

      {/* Quién está enviando */}
      <div style={{
        background: faltaNombre ? '#FEF3C7' : '#F9FAFB',
        border: `${faltaNombre ? '2px' : '1px'} solid ${faltaNombre ? '#D97706' : '#E5E7EB'}`,
        borderRadius: '10px', padding: '12px 16px', marginBottom: '16px',
        display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap',
      }}>
        <label htmlFor="quien-envia" style={{ fontSize: '0.84rem', color: faltaNombre ? '#92400E' : '#374151', fontWeight: 700 }}>
          {faltaNombre ? '⚠ Escribe tu nombre para poder enviar' : '¿Quién está enviando?'}
        </label>
        <input
          id="quien-envia"
          ref={campoNombre}
          value={quien}
          onChange={e => { setQuien(e.target.value); guardarLocal(CLAVE_QUIEN, e.target.value); }}
          placeholder="Tu nombre"
          style={{ ...selectStyle, flex: '1 1 180px' }}
        />
        <span style={{ fontSize: '0.78rem', color: '#6B7280' }}>
          Queda registrado con cada mensaje, para que no se dupliquen entre quienes reparten el envío.
        </span>
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '2 1 280px', minWidth: 0 }}>
          <span style={{ fontSize: '0.78rem', color: '#6B7280', fontWeight: 600 }}>¿Qué estás persiguiendo?</span>
          <select value={campana} onChange={e => { setCampana(e.target.value); setPrograma(''); }} style={selectStyle}>
            {EVALUACIONES.map(e => <option key={e.id} value={e.id}>{e.codigo} · {e.title}</option>)}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 160px', minWidth: 0 }}>
          <span style={{ fontSize: '0.78rem', color: '#6B7280', fontWeight: 600 }}>Programa</span>
          <select value={programa} onChange={e => setPrograma(e.target.value)} style={selectStyle}>
            <option value="">Todos los programas</option>
            {programas.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>

      {/* Contadores */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <Contador valor={yaEscritos} etiqueta="Ya les escribí" color={BRAND_COLOR} />
        <Contador valor={pendientes.length - yaEscritos} etiqueta="Me faltan por escribir" color="#D97706" />
        <Contador valor={yaRespondieron} etiqueta="Ya contestaron" color={VERDE} />
        <Contador valor={apartados.length} etiqueta="Apartados por revisar" color="#6B7280" />
        <Contador valor={totalDestinatarios} etiqueta="Les toca la encuesta" color="#6366F1" />
      </div>

      {/* Plantilla */}
      <div style={{ background: 'white', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', padding: '14px 18px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '0.88rem', color: '#111827' }}>Mensaje que se va a enviar</strong>
          <button onClick={() => setEditandoPlantilla(v => !v)} style={{ background: 'none', border: 'none', color: BRAND_COLOR, cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}>
            {editandoPlantilla ? '▲ Cerrar' : '▼ Ver y editar'}
          </button>
        </div>
        {editandoPlantilla && (
          <>
            <textarea
              value={plantilla}
              onChange={e => { setPlantilla(e.target.value); guardarLocal(CLAVE_PLANTILLA, e.target.value); }}
              rows={9}
              style={{ width: '100%', marginTop: '10px', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.85rem', fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' }}
            />
            <p style={{ margin: '6px 0 0', fontSize: '0.78rem', color: '#6B7280' }}>
              Se reemplazan solos: <code>{'{nombre}'}</code> por el nombre de pila,{' '}
              <code>{'{programa}'}</code> por su programa y <code>{'{link}'}</code> por{' '}
              <code style={{ wordBreak: 'break-all' }}>{link}</code>
            </p>
            <button
              onClick={() => { setPlantilla(PLANTILLA_POR_DEFECTO); guardarLocal(CLAVE_PLANTILLA, PLANTILLA_POR_DEFECTO); }}
              style={{ marginTop: '8px', background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer', fontSize: '0.78rem', textDecoration: 'underline', padding: 0 }}
            >Restaurar el mensaje original</button>
          </>
        )}
      </div>

      {/* Lo primero que hay que resolver si no se puede enviar */}
      {faltaNombre && pendientes.length > 0 && (
        <div role="alert" style={{
          background: '#FEF3C7', border: '2px solid #D97706', borderRadius: '10px',
          padding: '12px 16px', marginBottom: '12px', fontSize: '0.85rem', color: '#92400E',
        }}>
          <strong>Los botones están desactivados porque falta tu nombre.</strong>{' '}
          Escríbelo en el recuadro de arriba y se habilitan.{' '}
          <button
            onClick={() => { campoNombre.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); campoNombre.current?.focus(); }}
            style={{ background: 'none', border: 'none', color: '#92400E', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 700, textDecoration: 'underline', padding: 0 }}
          >Ir al recuadro</button>
        </div>
      )}

      {/* Ayuda cuando no se abre WhatsApp */}
      {pendientes.length > 0 && (
        <div style={{
          background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '10px',
          padding: '12px 16px', marginBottom: '12px', fontSize: '0.82rem', color: '#1E40AF', lineHeight: 1.55,
        }}>
          <strong>¿No se abre WhatsApp al dar clic?</strong> Desde una computadora usa el
          botón <strong>Web</strong>, que entra directo a WhatsApp Web (hay que tener la
          sesión abierta ahí). Desde el celular usa <strong>💬 WhatsApp</strong>. Si aun
          así no abre, el navegador está bloqueando las ventanas nuevas: permítelas para
          este sitio, o usa <strong>copiar</strong> y pega el mensaje a mano.
        </div>
      )}

      {/* Lista */}
      {pendientes.length === 0 ? (
        <Alert type="success">
          No queda nadie por contactar{programa ? ` en ${programa}` : ''} para «{ev?.title}».
        </Alert>
      ) : (
        <div style={{ background: 'white', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
          {pendientes.map(u => {
            const c = contactos.get(u.uid);
            const nombre = [u.nombre, u.apellidoPaterno, u.apellidoMaterno].filter(Boolean).join(' ') || u.curp;
            return (
              <div key={u.uid} style={{
                display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap',
                padding: '12px 18px', borderBottom: '1px solid #F3F4F6',
                background: c ? '#F9FAFB' : 'white',
              }}>
                <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: c ? '#6B7280' : '#111827' }}>{nombre}</div>
                  <div style={{ fontSize: '0.78rem', color: '#9CA3AF' }}>
                    {u.programa} · {telefonoLegible(u.telefono)}
                  </div>
                </div>
                {c ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.8rem', color: VERDE, fontWeight: 600 }}>
                      ✓ {c.enviadoPor} · {fechaCorta(c.createdAt)}
                    </span>
                    <button onClick={() => deshacer(u)} disabled={ocupado === u.uid}
                      style={{ background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer', fontSize: '0.78rem', textDecoration: 'underline' }}>
                      deshacer
                    </button>
                    <a href={enlaceWhatsApp(u, armarMensaje(plantilla, u, link)) || undefined}
                       target="_blank" rel="noopener noreferrer"
                       onClick={e => alIntentarEnviar(e, u)}
                       style={{ ...estiloEnlaceBoton, background: 'white', color: BRAND_COLOR }}>
                      Escribir otra vez
                    </a>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => cambiarEstatus(u, POR_REVISAR)}
                      disabled={ocupado === u.uid}
                      title={DESCRIPCION_ESTATUS[POR_REVISAR]}
                      style={{ background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer', fontSize: '0.78rem', textDecoration: 'underline' }}
                    >por revisar</button>
                    <button
                      onClick={() => copiarMensaje(u)}
                      style={{ background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer', fontSize: '0.78rem', textDecoration: 'underline' }}
                    >copiar</button>
                    <a href={enlaceWhatsAppWeb(u, armarMensaje(plantilla, u, link)) || undefined}
                       target="_blank" rel="noopener noreferrer"
                       onClick={e => alIntentarEnviar(e, u)}
                       title={faltaNombre
                         ? 'Escribe tu nombre arriba para poder enviar'
                         : 'Abre WhatsApp Web directo, sin pasar por la pantalla intermedia'}
                       style={{
                         ...estiloEnlaceBoton, fontSize: '0.78rem', padding: '7px 10px',
                         background: 'white',
                         color: faltaNombre ? '#9CA3AF' : BRAND_COLOR,
                         borderColor: faltaNombre ? '#D1D5DB' : BRAND_COLOR,
                       }}>
                      Web
                    </a>
                    <a href={enlaceWhatsApp(u, armarMensaje(plantilla, u, link)) || undefined}
                       target="_blank" rel="noopener noreferrer"
                       onClick={e => alIntentarEnviar(e, u)}
                       title={faltaNombre ? 'Escribe tu nombre arriba para poder enviar' : undefined}
                       style={{
                         ...estiloEnlaceBoton,
                         background: faltaNombre ? '#E5E7EB' : BRAND_COLOR,
                         color: faltaNombre ? '#6B7280' : 'white',
                         borderColor: faltaNombre ? '#D1D5DB' : BRAND_COLOR,
                       }}>
                      💬 WhatsApp
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Apartados por revisar */}
      {apartados.length > 0 && (
        <div style={{ marginTop: '20px', background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: '10px', padding: '14px 18px' }}>
          <strong style={{ fontSize: '0.88rem', color: '#374151' }}>
            {apartados.length} apartados, sin mensaje
          </strong>
          <p style={{ margin: '4px 0 10px', fontSize: '0.8rem', color: '#6B7280' }}>
            Hay que confirmar si siguen participando. Mientras tanto no se les escribe y
            siguen contando como pendientes, porque todavía no es una decisión tomada.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {apartados.map(u => (
              <div key={u.uid} style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.83rem', color: '#374151' }}>
                <span style={{ flex: '1 1 220px' }}>
                  {[u.nombre, u.apellidoPaterno, u.apellidoMaterno].filter(Boolean).join(' ') || u.curp}
                  <span style={{ color: '#9CA3AF' }}> · {u.programa} · {u.status}</span>
                </span>
                <button onClick={() => cambiarEstatus(u, ACTIVO)} disabled={ocupado === u.uid}
                  style={{ background: 'none', border: 'none', color: BRAND_COLOR, cursor: 'pointer', fontSize: '0.78rem', textDecoration: 'underline' }}>
                  sigue activo, regrésalo
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sin WhatsApp */}
      {sinWhatsApp.length > 0 && (
        <div style={{ marginTop: '20px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '10px', padding: '14px 18px' }}>
          <strong style={{ fontSize: '0.88rem', color: '#92400E' }}>
            {sinWhatsApp.length} sin teléfono utilizable
          </strong>
          <p style={{ margin: '4px 0 10px', fontSize: '0.8rem', color: '#92400E' }}>
            A estas personas hay que buscarlas por otro lado. Las que tienen correo aparecen con él.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {sinWhatsApp.map(u => (
              <div key={u.uid} style={{ fontSize: '0.83rem', color: '#374151' }}>
                {[u.nombre, u.apellidoPaterno, u.apellidoMaterno].filter(Boolean).join(' ') || u.curp}
                <span style={{ color: '#9CA3AF' }}> · {u.programa}</span>
                {u.correo
                  ? <span style={{ color: BRAND_COLOR }}> · {u.correo}</span>
                  : <span style={{ color: '#B91C1C' }}> · sin correo ni teléfono</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
