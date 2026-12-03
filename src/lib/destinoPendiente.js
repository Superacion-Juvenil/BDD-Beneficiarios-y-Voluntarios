/**
 * Ruta a la que hay que regresar después de iniciar sesión.
 *
 * Cuando alguien abre el link directo de una encuesta sin haber entrado, se
 * guarda aquí la ruta destino, se le manda al login y, al terminar (incluido
 * el cambio de contraseña obligatorio del primer acceso), se le devuelve a la
 * encuesta.
 *
 * Vive en sessionStorage: dura lo que la pestaña y no guarda ningún dato
 * personal, sólo una ruta interna.
 */
const CLAVE = 'sj_destino';
const VIGENCIA_MS = 30 * 60 * 1000;

/** Una ruta interna empieza con "/" pero no con "//", que sería otro sitio. */
function esRutaInterna(ruta) {
  return typeof ruta === 'string' && ruta.startsWith('/') && !ruta.startsWith('//');
}

export function guardarDestino(ruta) {
  if (!esRutaInterna(ruta)) return;
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify({ ruta, guardadoEn: Date.now() }));
  } catch {
    // Navegación privada o almacenamiento bloqueado: se pierde el regreso
    // automático, pero el login sigue funcionando.
  }
}

/**
 * Lee el destino sin borrarlo. Consultar no consume: quien llega al destino
 * llama a limpiarDestino().
 */
export function destinoPendiente() {
  try {
    const crudo = sessionStorage.getItem(CLAVE);
    if (!crudo) return null;
    const { ruta, guardadoEn } = JSON.parse(crudo);
    if (!esRutaInterna(ruta) || Date.now() - (guardadoEn || 0) > VIGENCIA_MS) {
      limpiarDestino();
      return null;
    }
    return ruta;
  } catch {
    limpiarDestino();
    return null;
  }
}

export function limpiarDestino() {
  try { sessionStorage.removeItem(CLAVE); } catch { /* ignorar */ }
}
