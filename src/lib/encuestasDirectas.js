/**
 * Encuestas que tienen link directo propio.
 *
 * La ruta /evaluaciones/<slug> abre la evaluación correspondiente sin pasar
 * por el tablero. El slug es lo único que viaja en la URL: nunca el CURP ni
 * ningún otro dato de la persona.
 */
export const ENCUESTAS_DIRECTAS = {
  // El slug describe la encuesta para que se entienda al compartirlo.
  'cierre-de-ciclo-su': 'e2-universitarios',
};

export function evalIdDeSlug(slug) {
  return ENCUESTAS_DIRECTAS[slug] || null;
}

export function slugDeEvaluacion(evalId) {
  const par = Object.entries(ENCUESTAS_DIRECTAS).find(([, id]) => id === evalId);
  return par ? par[0] : null;
}

export function rutaDeEncuesta(slug) {
  return `/evaluaciones/${slug}`;
}
