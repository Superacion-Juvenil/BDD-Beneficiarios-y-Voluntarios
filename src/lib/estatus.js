/**
 * Estatus de un participante.
 *
 * `Por revisar` existe porque la base se cargó entre junio y septiembre de
 * 2026 y casi nadie la ha tocado desde entonces: hay gente que se graduó o
 * dejó el programa y sigue apareciendo como activa. Es una marca de duda, no
 * una conclusión — por eso se distingue de `Baja` y `Graduado`, que ya son
 * una decisión tomada.
 *
 * Sólo el administrador puede cambiarlo: lo impone el trigger
 * `trg_enforce_profile_safe_update` en la base, no sólo la interfaz.
 */
export const ACTIVO = 'Activo';
export const POR_REVISAR = 'Por revisar';

export const ESTATUS = [ACTIVO, POR_REVISAR, 'Baja', 'Graduado'];

export const DESCRIPCION_ESTATUS = {
  [ACTIVO]: 'Participa normalmente.',
  [POR_REVISAR]: 'Hay que confirmar si sigue: pudo haberse graduado o dejado el programa.',
  'Baja': 'Ya no participa.',
  'Graduado': 'Terminó su etapa en el programa.',
};

/** Un expediente sin estatus se considera activo, como en el resto del código. */
export function esActivo(user) {
  return (user?.status || ACTIVO) === ACTIVO;
}
