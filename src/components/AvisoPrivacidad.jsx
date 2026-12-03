/**
 * Aviso de privacidad breve que se muestra al inicio de cada evaluación:
 * para qué se usan las respuestas y quién las ve.
 */
export function AvisoPrivacidad() {
  return (
    <div style={{
      background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: '10px',
      padding: '14px 18px', marginBottom: '16px',
      display: 'flex', alignItems: 'flex-start', gap: '12px',
    }}>
      <span style={{ fontSize: '1.1rem', lineHeight: 1.2, flexShrink: 0 }} aria-hidden="true">🔒</span>
      <div style={{ fontSize: '0.82rem', color: '#374151', lineHeight: 1.55 }}>
        <strong style={{ color: '#111827' }}>Aviso de privacidad</strong>
        <p style={{ margin: '4px 0 0' }}>
          Tus respuestas se usan para medir tu avance y mejorar los programas de
          Superación Juvenil. Se guardan en la plataforma, junto a tu expediente, y
          sólo las consulta el equipo de administración de SJ.
        </p>
        <p style={{ margin: '6px 0 0' }}>
          No se comparten con terceros ni se publican con tu nombre: los resultados se
          reportan por grupo y por clave de seguimiento. Puedes volver a entrar y
          actualizar tus respuestas cuando quieras.
        </p>
      </div>
    </div>
  );
}
