/* Doble de pruebas del cliente Supabase. Sólo se usa en test-harness. */
const cfg = (typeof window !== 'undefined' && window.__SJ_TEST__) || {};

const PERFIL_BASE = {
  id: 'deadbeef-0000-4000-8000-000000000001',
  curp: 'PRUE000101HNLRBA09',
  nombre: 'Prueba', apellidoPaterno: 'Claude', apellidoMaterno: 'Temporal',
  fechaNacimiento: '2000-01-01', sexo: 'H',
  tipoParticipante: 'Beneficiario', programa: 'SU', municipio: 'Monterrey',
  status: 'Activo', mustChangePassword: true, evaluaciones: null,
};

const estado = {
  perfil: { ...PERFIL_BASE, ...(cfg.perfil || {}) },
  sesion: cfg.sesionInicial
    ? { user: { id: PERFIL_BASE.id, email: cfg.admin ? 'documentacion@superacionjuvenil.org' : 'PRUE000101HNLRBA09@participantes.superacionjuvenil.org' } }
    : null,
  fallarEscritura: Boolean(cfg.fallarEscritura),
  escrituras: [],
};
if (typeof window !== 'undefined') window.__SJ_ESTADO__ = estado;

const oyentes = [];
function emitir() { oyentes.forEach(cb => cb('CAMBIO', estado.sesion)); }

function consulta() {
  const q = {
    _filtro: null,
    select() { return q; },
    eq(col, val) { q._filtro = { col, val }; return q; },
    order() { return q; },
    maybeSingle() {
      const coincide = !q._filtro || estado.perfil[q._filtro.col] === q._filtro.val;
      return Promise.resolve({ data: coincide ? { ...estado.perfil } : null, error: null });
    },
    update(patch) {
      return {
        eq(col, val) {
          if (estado.fallarEscritura) {
            return Promise.resolve({ error: { message: 'Failed to fetch' } });
          }
          estado.escrituras.push({ patch, col, val });
          Object.assign(estado.perfil, patch);
          return Promise.resolve({ error: null });
        },
      };
    },
    then(res) { return Promise.resolve({ data: [{ ...estado.perfil }], error: null }).then(res); },
  };
  return q;
}

export const supabase = {
  from: () => consulta(),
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
