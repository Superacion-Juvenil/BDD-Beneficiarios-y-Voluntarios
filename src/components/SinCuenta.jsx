import { FORMULARIOS_REGISTRO } from '../lib/registroForms';

const BRAND_COLOR = '#1A56A4';

/**
 * Aviso que aparece en el login tras varios intentos fallidos: ofrece los
 * formularios de registro a quien probablemente todavía no tiene cuenta.
 */
export function SinCuenta() {
  return (
    <div style={{
      marginTop: '18px', paddingTop: '18px', borderTop: '1px solid #E5E7EB',
    }}>
      <p style={{ margin: '0 0 4px', fontWeight: 700, color: '#111827', fontSize: '0.92rem' }}>
        ¿Todavía no tienes cuenta?
      </p>
      <p style={{ margin: '0 0 12px', color: '#6B7280', fontSize: '0.83rem', lineHeight: 1.5 }}>
        Si ya lo intentaste varias veces, puede que aún no estés registrado.
        Llena el formulario que te corresponda y nosotros te damos de alta.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {FORMULARIOS_REGISTRO.map(f => (
          <a
            key={f.id}
            href={f.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              gap: '10px', padding: '12px 14px', borderRadius: '10px',
              border: `1.5px solid ${BRAND_COLOR}`, background: '#F7FAFF',
              textDecoration: 'none', color: '#111827',
            }}
          >
            <span>
              <span style={{ display: 'block', fontWeight: 600, fontSize: '0.87rem' }}>{f.titulo}</span>
              <span style={{ display: 'block', color: '#6B7280', fontSize: '0.78rem', marginTop: '2px' }}>{f.detalle}</span>
            </span>
            <span aria-hidden="true" style={{ color: BRAND_COLOR, fontSize: '1.1rem', flexShrink: 0 }}>→</span>
          </a>
        ))}
      </div>

      <p style={{ margin: '12px 0 0', color: '#92400E', fontSize: '0.78rem', lineHeight: 1.5 }}>
        Si crees que <strong>sí</strong> tienes cuenta, avísale a tu coordinador antes de
        llenar el formulario. Así evitamos registrarte dos veces.
      </p>
    </div>
  );
}
