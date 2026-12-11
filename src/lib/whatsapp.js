/**
 * Envío de mensajes por WhatsApp sin API de negocios.
 *
 * Un enlace `wa.me` abre WhatsApp con el texto ya escrito; la persona lo
 * revisa y lo manda. No cuesta, no requiere trámite ante Meta y no automatiza
 * el envío: sólo quita el trabajo de buscar el número y copiar el mensaje.
 */

/**
 * Número en el formato que espera wa.me: lada de país pegada, sin signos.
 * Devuelve null si el teléfono guardado no sirve para WhatsApp.
 */
export function telefonoWhatsApp(telefono) {
  const d = String(telefono || '').replace(/\D/g, '');
  if (d.length === 10) return `52${d}`;                        // como se captura en la plataforma
  if (d.length === 12 && d.startsWith('52')) return d;         // ya trae lada
  if (d.length === 13 && d.startsWith('521')) return `52${d.slice(3)}`; // formato viejo de móvil
  return null;
}

/** Para mostrarlo legible: 81 2345 6789 */
export function telefonoLegible(telefono) {
  const num = telefonoWhatsApp(telefono);
  if (!num) return '';
  const n = num.slice(2);
  return `${n.slice(0, 2)} ${n.slice(2, 6)} ${n.slice(6)}`;
}

/** Primer nombre de pila: tutear por el nombre completo suena a circular. */
export function primerNombre(persona) {
  const n = String(persona?.nombre || '').trim();
  return n ? n.split(/\s+/)[0] : '';
}

/** Sustituye los campos de la plantilla por los datos de la persona. */
export function armarMensaje(plantilla, persona, link) {
  return String(plantilla || '')
    .split('{nombre}').join(primerNombre(persona))
    .split('{programa}').join(String(persona?.programa || '').trim())
    .split('{link}').join(link || '');
}

/** Enlace listo para abrir, o null si la persona no tiene WhatsApp utilizable. */
export function enlaceWhatsApp(persona, mensaje) {
  const num = telefonoWhatsApp(persona?.telefono);
  if (!num) return null;
  return `https://wa.me/${num}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * Enlace que va directo a WhatsApp Web, saltándose la página intermedia de
 * wa.me. En una computadora, wa.me intenta abrir la aplicación de escritorio
 * y, si no está instalada, se queda en una pantalla que nunca llega al chat.
 */
export function enlaceWhatsAppWeb(persona, mensaje) {
  const num = telefonoWhatsApp(persona?.telefono);
  if (!num) return null;
  return `https://web.whatsapp.com/send?phone=${num}&text=${encodeURIComponent(mensaje)}`;
}

export const PLANTILLA_POR_DEFECTO =
  'Hola {nombre} 👋 Te escribo de Superación Juvenil.\n\n' +
  'Estamos cerrando el ciclo y nos ayudaría muchísimo tu evaluación: ' +
  'son 8 preguntas, unos 10 minutos.\n\n' +
  '{link}\n\n' +
  'Tu usuario es tu CURP y, si no la has cambiado, tu contraseña es SJ2025.\n\n' +
  'Cualquier duda me dices. ¡Gracias!';
