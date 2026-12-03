import { useState } from 'react';
import { AdminLayout } from './AdminLayout';
import { AdminEvalSummary } from './AdminEvalSummary';
import { AdminEvalPreview } from './AdminEvalPreview';
import { AdminEvalTabla } from './AdminEvalTabla';
import { CATEGORIAS, CATEGORIAS_ABIERTAS } from '../evaluaciones';

const BRAND_COLOR = '#1A56A4';

const TABS = [
  { id: 'resumen', label: 'Avance de participantes' },
  { id: 'tabla',   label: 'Respuestas por encuesta' },
  { id: 'preview', label: 'Vista previa de los cuestionarios' },
];

export function AdminEvalPage() {
  const [tab, setTab] = useState('resumen');

  return (
    <AdminLayout>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0, fontSize: '1.2rem', color: '#111827' }}>Evaluaciones</h1>
      </div>

      {/* Qué ve hoy el participante; aquí abajo tú sigues viendo el catálogo completo. */}
      {CATEGORIAS_ABIERTAS.length > 0 && (
        <div style={{
          background: '#FEF9C3', border: '1px solid #FDE68A', borderRadius: '10px',
          padding: '10px 16px', marginBottom: '16px',
          fontSize: '0.83rem', color: '#854D0E',
        }}>
          <strong>Los participantes sólo ven{' '}
            {CATEGORIAS_ABIERTAS.map(c => CATEGORIAS[c]?.label || c).join(' y ')}.</strong>{' '}
          El resto del catálogo sigue aquí y en los reportes, pero está oculto en su lista
          y por link directo. Se cambia en <code>CATEGORIAS_ABIERTAS</code> (<code>src/evaluaciones.js</code>).
        </div>
      )}

      <div style={{
        display: 'flex', gap: '4px', marginBottom: '20px',
        borderBottom: '1px solid #E5E7EB', overflowX: 'auto',
      }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: '10px 16px', border: 'none', background: 'transparent',
              cursor: 'pointer', whiteSpace: 'nowrap',
              fontSize: '0.87rem', fontWeight: tab === t.id ? 700 : 500,
              color: tab === t.id ? BRAND_COLOR : '#6B7280',
              borderBottom: tab === t.id ? `3px solid ${BRAND_COLOR}` : '3px solid transparent',
              transition: 'all 0.15s',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'resumen' && <AdminEvalSummary />}
      {tab === 'tabla'   && <AdminEvalTabla />}
      {tab === 'preview' && <AdminEvalPreview />}
    </AdminLayout>
  );
}
