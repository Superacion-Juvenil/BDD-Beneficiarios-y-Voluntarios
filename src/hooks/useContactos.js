import { supabase } from '../lib/supabase';

/**
 * Bitácora de mensajes enviados (tabla `contactos`).
 *
 * Vive en el servidor, no en el navegador, porque varias personas se reparten
 * el envío: si cada quien guardara su avance localmente, se escribirían dos
 * veces a la misma persona.
 */

/** Último contacto registrado por persona para una campaña. */
export async function getContactosDeCampana(campana) {
  const { data, error } = await supabase
    .from('contactos')
    .select('id, profileId, enviadoPor, via, createdAt')
    .eq('campana', campana)
    .order('createdAt', { ascending: false });
  if (error) throw error;

  const porPersona = new Map();
  for (const c of data || []) {
    // Vienen del más reciente al más viejo: el primero de cada persona manda.
    if (!porPersona.has(c.profileId)) porPersona.set(c.profileId, c);
  }
  return porPersona;
}

export async function registrarContacto({ profileId, campana, enviadoPor, via = 'whatsapp' }) {
  const { data, error } = await supabase
    .from('contactos')
    .insert({ profileId, campana, enviadoPor, via })
    .select('id, profileId, enviadoPor, via, createdAt')
    .single();
  if (error) throw error;
  return data;
}

/** Deshace un marcado equivocado. */
export async function borrarContacto(id) {
  const { error } = await supabase.from('contactos').delete().eq('id', id);
  if (error) throw error;
}
