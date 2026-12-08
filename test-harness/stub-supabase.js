/* Doble de pruebas del cliente Supabase. Sólo se usa en test-harness. */
const cfg = (typeof window !== 'undefined' && window.__SJ_TEST__) || {};

const PERFIL_BASE = {
  id: 'deadbeef-0000-4000-8000-000000000001',
  curp: 'PRUE000101HNLRBA09',
  nombre: 'Prueba', apellidoPaterno: 'Claude', apellidoMaterno: 'Temporal',
  fechaNacimiento: '2000-01-01', sexo: 'H',
  tipoParticipante: 'Beneficiario', programa: 'SU', municipio: 'Monterrey',
  telefono: '8112345678', correo: '',
  status: 'Activo', mustChangePassword: true, evaluaciones: null,
};

const estado = {
  perfil: { ...PERFIL_BASE, ...(cfg.perfil || {}) },
  // Participantes extra, sólo para las pantallas de administración.
  otros: (cfg.otros || []).map((o, i) => ({
    ...PERFIL_BASE,
    id: `00000000-0000-4000-8000-00000000${String(i + 10).padStart(4, '0')}`,
    curp: `OTRO${String(i).padStart(6, '0')}HNLRBA0${i % 10}`,
    mustChangePassword: false, evaluaciones: null,
    ...o,
  })),
  sesion: cfg.sesionInicial
    ? { user: { id: PERFIL_BASE.id, email: cfg.admin ? 'documentacion@superacionjuvenil.org' : 'PRUE000101HNLRBA09@participantes.superacionjuvenil.org' } }
    : null,
  fallarEscritura: Boolean(cfg.fallarEscritura),
  escrituras: [],
  contactos: [],
};
if (typeof window !== 'undefined') window.__SJ_ESTADO__ = estado;

const oyentes = [];
function emitir() { oyentes.forEach(cb => cb('CAMBIO', estado.sesion)); }

function todosLosPerfiles() { return [estado.perfil, ...estado.otros]; }

/* ── profiles ── */
function consultaPerfiles() {
  const q = {
    _filtro: null,
    select() { return q; },
    eq(col, val) { q._filtro = { col, val }; return q; },
    order() { return q; },
    maybeSingle() {
      const fila = todosLosPerfiles().find(p => !q._filtro || p[q._filtro.col] === q._filtro.val);
      return Promise.resolve({ data: fila ? { ...fila } : null, error: null });
    },
    update(patch) {
      return {
        eq(col, val) {
          if (estado.fallarEscritura) {
            return Promise.resolve({ error: { message: 'Failed to fetch' } });
          }
          estado.escrituras.push({ patch, col, val });
          const fila = todosLosPerfiles().find(p => p[col] === val);
          if (fila) Object.assign(fila, patch);
          return Promise.resolve({ error: null });
        },
      };
    },
    then(res) {
      return Promise.resolve({ data: todosLosPerfiles().map(p => ({ ...p })), error: null }).then(res);
    },
  };
  return q;
}

/* ── contactos ── */
function consultaContactos() {
  const q = {
    _filtros: [],
    select() { return q; },
    eq(col, val) { q._filtros.push({ col, val }); return q; },
    order() { return q; },
    delete() {
      return {
        eq(col, val) {
          estado.contactos = estado.contactos.filter(c => c[col] !== val);
          return Promise.resolve({ error: null });
        },
      };
    },
    insert(fila) {
      const creada = {
        id: `c-${estado.contactos.length + 1}`,
        createdAt: new Date().toISOString(),
        via: 'whatsapp',
        ...fila,
      };
      if (window.__SJ_TEST__?.fallarContacto) {
        return { select: () => ({ single: () => Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }) }) };
      }
      estado.contactos.push(creada);
      return { select: () => ({ single: () => Promise.resolve({ data: { ...creada }, error: null }) }) };
    },
    then(res) {
      const filas = estado.contactos.filter(c => q._filtros.every(f => c[f.col] === f.val));
      return Promise.resolve({ data: filas.map(c => ({ ...c })), error: null }).then(res);
    },
  };
  return q;
}

export const supabase = {
  from: tabla => (tabla === 'contactos' ? consultaContactos() : consultaPerfiles()),
  rpc: () => Promise.resolve({ data: null, error: null }),
  auth: {
    getSession: () => Promise.resolve({ data: { session: estado.sesion } }),
    onAuthStateChange: cb => {
      oyentes.push(cb);
      return { data: { subscription: { unsubscribe() {} } } };
    },
    signInWithPassword: ({ email }) => {
      if (window.__SJ_TEST__?.fallarLogin) {
        return Promise.resolve({ error: { code: 'invalid_credentials', message: 'Invalid login credentials' } });
      }
      estado.sesion = { user: { id: estado.perfil.id, email } };
      emitir();
      return Promise.resolve({ error: null });
    },
    signInWithOtp: () => Promise.resolve({ error: null }),
    verifyOtp: () => Promise.resolve({ error: null }),
    signOut: () => { estado.sesion = null; emitir(); return Promise.resolve({ error: null }); },
    updateUser: () => Promise.resolve({ data: { user: { id: estado.perfil.id } }, error: null }),
  },
};
export const signupClient = supabase;
