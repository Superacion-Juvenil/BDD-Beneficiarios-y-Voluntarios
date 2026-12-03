import { useState, useEffect, useMemo } from 'react';
import { EVALUACIONES, CATEGORIAS } from '../evaluaciones';
import { ENCUESTAS_DIRECTAS, slugDeEvaluacion } from '../lib/encuestasDirectas';
import { claveSeguimiento } from '../lib/claveSeguimiento';
import { destinatariosDeEncuesta, reporteEncuesta, csvEncuesta } from '../lib/reports';
import { getAllUsers } from '../hooks/useUser';
import { EvalRespuestas } from './EvalRespuestas';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';
import { Alert } from './ui/Alert';

const BRAND_COLOR = '#1A56A4';
const TODOS = '';

/** Encuesta que abre la pestaña: la del link directo, si hay. */
const POR_DEFECTO = Object.values(ENCUESTAS_DIRECTAS)[0] || EVALUACIONES[0]?.id;

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Contador({ valor, etiqueta, color }) {
  return (
    <div style={{
      background: 'white', borderRadius: '10px', padding: '14px 18px',
      boxShadow: '0 1px 3px rgba(0,0,0,0.08)', borderTop: `3px solid ${color}`,
      minWidth: '120px', flex: '1 1 120px',
    }}>
      <div style={{ fontSize: '1.6rem', fontWeight: 700, color, lineHeight: 1.1 }}>{valor}</div>
      <div style={{ fontSize: '0.78rem', color: '#6B7280', marginTop: '2px' }}>{etiqueta}</div>
    </div>
  );
}

const selectStyle = {
  padding: '8px 10px', borderRadius: '8px', border: '1px solid #D1D5DB',
  fontSize: '0.85rem', background: 'white', color: '#111827', maxWidth: '100%',
};

export function AdminEvalTabla() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [evalId, setEvalId] = useState(POR_DEFECTO);
  const [programa, setPrograma] = useState(TODOS);
  const [abierto, setAbierto] = useState(null);

  useEffect(() => {
    getAllUsers()
      .then(setUsers)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const ev = EVALUACIONES.find(e => e.id === evalId) || null;

  // Programas que realmente reciben esta encuesta, para el filtro.
  const programas = useMemo(() => {
    const set = new Set(
      destinatariosDeEncuesta(users, evalId).map(u => u.programa).filter(Boolean)
    );
    return [...set].sort();
  }, [users, evalId]);

  const filas = useMemo(() => {
    return destinatariosDeEncuesta(users, evalId, programa)
      .map(u => ({
        u,
        resp: (u.evaluaciones || {})[evalId] || null,
        nombre: [u.nombre, u.apellidoPaterno, u.apellidoMaterno].filter(Boolean).join(' ') || u.curp || '—',
      }))
      .sort((a, b) => {
        const ra = a.resp?.completedAt ? 0 : 1;
        const rb = b.resp?.completedAt ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
  }, [users, evalId, programa]);

  const respondieron = filas.filter(f => f.resp?.completedAt).length;
  const faltan = filas.length - respondieron;
  const pct = filas.length ? Math.round((respondieron / filas.length) * 100) : 0;
  const slug = slugDeEvaluacion(evalId);

  if (loading) return <Spinner />;
  if (error) return <Alert type="error">{error}</Alert>;

  return (
    <div>
      <div style={{ marginBottom: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#111827' }}>📊 Respuestas por encuesta</h2>
        <p style={{ margin: '4px 0 0', color: '#6B7280', fontSize: '0.85rem' }}>
          Quién ya respondió, quién falta, y la descarga de los resultados.
        </p>
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '2 1 280px', minWidth: 0 }}>
          <span style={{ fontSize: '0.78rem', color: '#6B7280', fontWeight: 600 }}>Encuesta</span>
          <select value={evalId} onChange={e => { setEvalId(e.target.value); setPrograma(TODOS); setAbierto(null); }} style={selectStyle}>
            {EVALUACIONES.map(e => (
              <option key={e.id} value={e.id}>{e.codigo} · {e.title}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 160px', minWidth: 0 }}>
          <span style={{ fontSize: '0.78rem', color: '#6B7280', fontWeight: 600 }}>Programa</span>
          <select value={programa} onChange={e => { setPrograma(e.target.value); setAbierto(null); }} style={selectStyle}>
            <option value={TODOS}>Todos los programas</option>
            {programas.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>

      {/* Contadores */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <Contador valor={respondieron} etiqueta="Ya respondieron" color="#059669" />
        <Contador valor={faltan} etiqueta="Faltan" color="#D97706" />
        <Contador valor={filas.length} etiqueta="Les toca la encuesta" color={BRAND_COLOR} />
        <Contador valor={`${pct}%`} etiqueta="Avance" color="#6366F1" />
      </div>

      {/* Link directo, si esta encuesta tiene uno */}
      {slug && (
        <div style={{
          background: '#E8F0FB', border: '1px solid #c5d8f5', borderRadius: '10px',
          padding: '12px 16px', marginBottom: '16px', fontSize: '0.83rem', color: '#1E40AF',
        }}>
          <strong>Link directo para compartir:</strong>{' '}
          <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', wordBreak: 'break-all' }}>
            {window.location.origin}/evaluaciones/{slug}
          </code>
        </div>
      )}

      {/* Descargas */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <Button onClick={() => reporteEncuesta(users, evalId, programa)} disabled={respondieron === 0}>
          ⬇ Descargar Excel
        </Button>
        <Button variant="ghost" onClick={() => csvEncuesta(users, evalId, programa)} disabled={respondieron === 0}>
          ⬇ Descargar CSV
        </Button>
        {respondieron === 0 && (
          <span style={{ alignSelf: 'center', fontSize: '0.8rem', color: '#6B7280' }}>
            Todavía no hay respuestas que descargar.
          </span>
        )}
      </div>

      {/* Tabla */}
      {filas.length === 0 ? (
        <Alert type="info">A nadie del filtro seleccionado le toca esta encuesta.</Alert>
      ) : (
        <div style={{ background: 'white', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem', minWidth: '680px' }}>
            <thead>
              <tr style={{ background: '#F9FAFB', textAlign: 'left' }}>
                {['Estado', 'Nombre', 'Clave de seguimiento', 'Programa', 'Tipo', 'Fecha', ''].map((h, i) => (
                  <th key={i} style={{ padding: '10px 12px', fontWeight: 700, color: '#374151', borderBottom: '1px solid #E5E7EB', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map(({ u, resp, nombre }) => {
                const ok = Boolean(resp?.completedAt);
                const abierta = abierto === u.uid;
                return (
                  <tr key={u.uid} style={{ borderBottom: '1px solid #F3F4F6', background: abierta ? '#F9FAFB' : 'white' }}>
                    <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                      <span style={{
                        display: 'inline-block', padding: '2px 8px', borderRadius: '999px',
                        fontSize: '0.72rem', fontWeight: 700,
                        color: ok ? '#065F46' : '#92400E',
                        background: ok ? '#D1FAE5' : '#FEF3C7',
                      }}>{ok ? 'Respondió' : 'Pendiente'}</span>
                    </td>
                    <td style={{ padding: '10px 12px', color: '#111827' }}>
                      {nombre}
                      {Array.isArray(resp?.historial) && resp.historial.length > 0 && (
                        <span title={`${resp.historial.length} respuesta(s) anterior(es) guardada(s)`} style={{ marginLeft: '6px', fontSize: '0.72rem', color: '#6B7280' }}>
                          ↻{resp.historial.length}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '10px 12px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.78rem', color: '#374151', whiteSpace: 'nowrap' }}>
                      {resp?.clave || claveSeguimiento(u) || '—'}
                    </td>
                    <td style={{ padding: '10px 12px', color: '#374151', whiteSpace: 'nowrap' }}>{u.programa || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#374151', whiteSpace: 'nowrap' }}>{u.tipoParticipante || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#6B7280', whiteSpace: 'nowrap' }}>{formatDate(resp?.completedAt)}</td>
                    <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                      {ok && (
                        <button
                          onClick={() => setAbierto(abierta ? null : u.uid)}
                          style={{ background: 'none', border: 'none', color: BRAND_COLOR, cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, padding: 0 }}
                        >{abierta ? '▲ Ocultar' : '▼ Ver'}</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Respuestas de la persona abierta */}
          {abierto && (() => {
            const fila = filas.find(f => f.u.uid === abierto);
            if (!fila?.resp) return null;
            return (
              <div style={{ borderTop: '1px solid #E5E7EB', padding: '16px 20px', background: '#F9FAFB' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '0.9rem', color: '#111827' }}>
                  {fila.nombre} · {CATEGORIAS[ev?.category]?.label || ''}
                </h3>
                <EvalRespuestas ev={ev} resp={fila.resp} />
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
