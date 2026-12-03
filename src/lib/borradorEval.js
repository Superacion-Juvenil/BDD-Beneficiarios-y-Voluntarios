/**
 * Borrador local de una evaluación.
 *
 * Si al enviar falla la conexión, las respuestas no se pierden: quedan en
 * este dispositivo hasta que el servidor confirme el guardado. Sólo guarda
 * respuestas y el identificador interno del usuario (un UUID), nunca el CURP
 * ni datos personales.
 */
const PREFIJO = 'sj_borrador_';

function clave(uid, evalId) {
  return `${PREFIJO}${uid}__${evalId}`;
}

export function guardarBorrador(uid, evalId, answers) {
  if (!uid || !evalId) return;
  try {
    localStorage.setItem(clave(uid, evalId), JSON.stringify({
      answers: answers || {},
      guardadoEn: new Date().toISOString(),
    }));
  } catch {
    // Sin almacenamiento local no hay red de seguridad, pero el envío normal
    // al servidor no se ve afectado.
  }
}

/** Devuelve { answers, guardadoEn } o null si no hay borrador utilizable. */
export function leerBorrador(uid, evalId) {
  if (!uid || !evalId) return null;
  try {
    const crudo = localStorage.getItem(clave(uid, evalId));
    if (!crudo) return null;
    const dato = JSON.parse(crudo);
    if (!dato || typeof dato.answers !== 'object' || dato.answers === null) return null;
    if (Object.keys(dato.answers).length === 0) return null;
    return { answers: dato.answers, guardadoEn: dato.guardadoEn || null };
  } catch {
    return null;
  }
}

export function borrarBorrador(uid, evalId) {
  if (!uid || !evalId) return;
  try { localStorage.removeItem(clave(uid, evalId)); } catch { /* ignorar */ }
}
