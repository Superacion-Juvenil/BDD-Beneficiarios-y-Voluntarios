/**
 * Formularios de registro para quien todavía no tiene cuenta.
 *
 * No todos los participantes de los programas están dados de alta en la
 * plataforma. Quien no lo está no puede entrar y, sin estos enlaces, se queda
 * atorado en el login sin saber qué hacer. Después de varios intentos
 * fallidos se le ofrecen estos formularios; lo que capturan se importa
 * después a la base.
 *
 * Las URL van sin los parámetros `usp` y `ouid` que Google agrega al botón de
 * compartir: `ouid` es el identificador de la cuenta de Google dueña del
 * formulario y no hace falta para abrirlo.
 */

/** Intentos fallidos antes de ofrecer el registro. */
export const INTENTOS_PARA_OFRECER_REGISTRO = 3;

export const FORMULARIOS_REGISTRO = [
  {
    id: 'mj',
    titulo: 'Soy de MJ y soy menor de edad',
    detalle: 'Essencia, Escudería Real o MJ Prepa.',
    url: 'https://docs.google.com/forms/d/e/1FAIpQLSdp3g9Xb_23QuIf03cl4x2pSshfzrYZAb9wqdrZXu1WslHT1w/viewform',
  },
  {
    id: 'universitarios',
    titulo: 'Soy universitario o servidor',
    detalle: 'MCU, SU o equipo de servicio.',
    url: 'https://docs.google.com/forms/d/e/1FAIpQLSf6bimPBYWPQGzSdUt-JyaY7H4iSWh680YKMkdeXg_5SuSXkw/viewform',
  },
];
