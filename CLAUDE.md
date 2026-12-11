# CLAUDE.md

Guía para Claude Code al trabajar en este repositorio.

## Proyecto

Plataforma BDD de **Superación Juvenil A.B.P.** — gestión de beneficiarios y voluntarios.

## Stack

- **Build tool:** Vite 6
- **Frontend:** React 19 + React Router v7
- **Auth:** Supabase Auth
- **DB:** Supabase (Postgres) — esquema y RLS en `supabase/schema.sql`
- **Deploy:** Vercel (frontend) — config en `vercel.json`
- **Estilos:** CSS-in-JS inline, sin librería de UI

## Comandos

```bash
npm install            # instalar dependencias
npm run dev            # dev server con HMR (http://localhost:3000)
npm run build          # build de producción (output → dist/)
npm run preview        # servir el build localmente
npm run migrate:dry    # importar Excel sin escribir
npm run migrate        # importar Excel a Supabase

# prueba de navegador (necesita el dev server del harness en el puerto 4321)
npx vite --config test-harness/vite.config.js &
node test-harness/prueba.mjs
```

## Estructura

```
index.html                 # HTML root (Vite)
vite.config.js             # config de Vite
src/
├── main.jsx               # entry point
├── App.jsx                # rutas + guards de auth
├── components/            # vistas y UI
│   └── ui/                # primitivos (Badge, Alert, Button, Field, Spinner, SectionTitle)
├── hooks/
│   ├── useAuth.jsx        # contexto de sesión (JSX → .jsx)
│   ├── useUser.js         # lectura/escritura de perfiles en Supabase
│   └── useContactos.js    # bitácora de mensajes enviados
├── evaluaciones.js        # catálogo de las 15 evaluaciones (E1–E5) por nivel
└── lib/
    ├── supabase.js        # init Supabase (cliente principal + signupClient)
    ├── curp.js            # parser CURP + cálculo de edad
    ├── internalEmail.js   # dominio del correo interno derivado del CURP
    ├── claveSeguimiento.js # clave de seguimiento = 4 chars del CURP + programa
    ├── encuestasDirectas.js # slug público → id de evaluación (links directos)
    ├── whatsapp.js        # enlaces wa.me + plantilla del mensaje de seguimiento
    ├── destinoPendiente.js # ruta a la que volver después del login
    ├── borradorEval.js     # borrador local de una evaluación sin enviar
    ├── municipios.js       # catálogo de municipios
    ├── estatus.js          # Activo / Por revisar / Baja / Graduado
    ├── evalStats.js       # análisis de avance por área (puro, sin Supabase ni Excel)
    ├── reports.js         # generación de los Excel descargables
    ├── migrations.js      # migraciones de datos, versionadas en localStorage
    └── validators.js      # validaciones de inputs
scripts/migrate.js         # importación masiva desde Excel
supabase/schema.sql        # tabla profiles + RLS + trigger
test-harness/              # prueba de navegador con un doble de Supabase
```

## Convenciones

- **Variables de entorno:** prefijo `VITE_` para todo lo que se use en el frontend (se exponen al cliente). Se acceden vía `import.meta.env.VITE_*`. Las del script de migración (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) van sin prefijo en `.env`.
- Componentes y archivos con JSX en `.jsx`; lógica pura sin JSX en `.js`.
- Admin se identifica por email `documentacion@superacionjuvenil.org` — no hay campo `role` en la base.
- La edad **nunca** se almacena, se calcula del CURP en cada render.
- Contraseñas nunca se guardan en `profiles` — solo Supabase Auth.
- Columnas en la tabla `profiles` van en camelCase entre comillas (`"apellidoPaterno"`, `"docTerminos"`, etc.) para que el código JS no necesite mapeo.
- Las altas de participantes pasan por la Edge Function `create-participant` (`supabase/functions/`), que usa `auth.admin.createUser` con `email_confirm: true`. Nunca usar `signUp()` desde el frontend para esto: dispara un correo de verificación a la dirección interna del participante, que no existe, y agota el cupo de envíos de Supabase.
- El correo interno de los participantes es `CURP@participantes.superacionjuvenil.org`. **No usar dominios reservados o de prueba** (`.internal`, `.test`, `example.com`): Supabase Auth los rechaza con `email_address_invalid` y rompe altas y cambios de contraseña. El dominio está definido en `src/lib/internalEmail.js` y duplicado —porque no pueden importar ese módulo— en `supabase/functions/create-participant/index.ts`, `scripts/migrate.js` y `get_login_email_for_curp` (`supabase/schema.sql`); si cambia, hay que actualizar los cuatro.

## Notas

- **No commitear** `.env`, ni archivos en `/data/` (ya en `.gitignore`). La `service_role` key de Supabase **nunca** debe exponerse al frontend.
- `vercel.json` define rewrite SPA y cabeceras de seguridad — Vercel autodetecta Vite, no se necesita config adicional.
- `xlsx` tiene CVE conocido sin fix upstream (prototype pollution / ReDoS); se usa solo en el script de migración del lado servidor, no en el frontend.
- Las evaluaciones viven en `src/evaluaciones.js`. Cada una declara `applies`: `nivel` (secundaria / prepa / universitarios, derivado del programa vía `NIVELES`), `tipo` (Beneficiario / Voluntario) y, para la E4B, `audiencia: 'coordinador'` —esa la llena el admin desde la ficha del usuario, no el participante—. `programasExtra` suma programas que no caen en el nivel: VEM lo usa para recibir sólo la evaluación de evento de universitarios, ya que no tiene instrumentos propios. Las preguntas tipo `grid` comparten ids de renglón (`f1`…`f12`) entre la evaluación de ingreso y la de cierre del mismo nivel para poder comparar antes/después; **no cambiar esos ids**.
- La clave de seguimiento la asigna la plataforma (`src/lib/claveSeguimiento.js`): 4 primeros caracteres del CURP + `-` + programa. Se congela dentro de cada respuesta (`evaluaciones[evalId].clave`) para que siga siendo válida aunque la persona cambie de programa.
- Las respuestas guardadas bajo ids de evaluaciones que ya no están en el catálogo aparecen como "Histórico" en la ficha del usuario. Las 6 evaluaciones anteriores a noviembre de 2026 se eliminan con la migración v3 de `migrations.js`.
- El avance se mide sobre el bloque de habilidades: las 12 áreas de `AREAS_HABILIDADES` se derivan de la **posición** del renglón (`f3` y `s3` → la 3ª área), así que agregar o reordenar renglones de ese bloque cambia la medición. `evalStats.js` documenta los cortes de dominio y de cambio, y marca como muestra insuficiente cualquier corte con menos de `N_MINIMO` casos: son datos autoinformados sin prueba estadística, y el reporte lo dice explícitamente.
- **Qué evaluaciones ve el participante:** `CATEGORIAS_ABIERTAS` en `src/evaluaciones.js` lista las categorías abiertas hoy (`['cierre', 'servicio']`). `evaluacionesParaUsuario` filtra por ahí, así que las cerradas desaparecen de la lista del participante **y del link directo**, pero siguen completas en el panel de administración (`todasLasEvaluaciones`) y en los reportes. `servicio` va junto con `cierre` porque la E4A es el cierre de ciclo de los servidores. Arreglo vacío = todas abiertas. El panel de admin avisa en pantalla cuáles están abiertas.
- **Quien no tiene cuenta:** tras `INTENTOS_PARA_OFRECER_REGISTRO` (3) intentos fallidos, el login muestra `components/SinCuenta.jsx` con los formularios de alta de `src/lib/registroForms.js` (uno para MJ/menores, otro para MCU/SU/servidores). No todos los participantes están dados de alta, y sin esto se quedan atorados. Cuenta como intento tanto el rechazo del servidor como un CURP mal escrito: quien no pasa la validación de formato está igual de atorado y nunca llegaría al panel. Los fallos de red y los tiempos de espera agotados no cuentan, porque no dicen nada sobre si la cuenta existe. El login envuelve toda llamada a Supabase en `conLimiteDeTiempo` (20 s) para que una llamada colgada no deje el botón en «Ingresando…» sin error ni forma de reintentar. Las URL van sin `usp` ni `ouid`: `ouid` identifica la cuenta de Google dueña del formulario.
- **Links directos a una encuesta:** la ruta `/evaluaciones/<slug>` abre una evaluación sin pasar por el tablero. El mapa slug → evaluación vive en `src/lib/encuestasDirectas.js` (hoy `cierre-de-ciclo-su` → `e2-universitarios`). Sólo viaja el slug en la URL: **nunca el CURP ni datos personales**. Si no hay sesión, `destinoPendiente.js` guarda la ruta en sessionStorage, manda al login y la devuelve después de entrar y del cambio de contraseña obligatorio; sólo acepta rutas internas (descarta `//otro-sitio`) y caduca a los 30 min. Quien entra pero no recibe esa evaluación ve un mensaje que explica para quién es.
- **Las respuestas no se pierden:** `borradorEval.js` guarda en `localStorage` lo contestado en cada cambio. El éxito se anuncia sólo cuando el servidor confirma; si falla, el borrador queda y se ofrece reintentar. Al volver a abrir la encuesta se recupera el borrador si es más reciente que la respuesta guardada, y se borra al confirmar el envío.
- **Responder dos veces no borra nada:** `entradaEvaluacion` (en `hooks/useUser.js`) mueve la respuesta previa a `evaluaciones[evalId].historial`, de la más vieja a la más reciente, hasta `MAX_HISTORIAL` (10). Vale la última; el historial es respaldo.
- Cada evaluación abre con un aviso de privacidad breve (`components/AvisoPrivacidad.jsx`): para qué se usan las respuestas y quién las ve.
- El panel de administración tiene tres pestañas en `/admin/evaluaciones`: avance general, **respuestas por encuesta** (filtro por programa, contador de quién respondió y quién falta, descarga Excel/CSV y el link para compartir) y vista previa en blanco. La descarga vive en `reports.js` (`reporteEncuesta`, `csvEncuesta`): una fila por persona y una columna por respuesta, más las hojas de pendientes y de significado de las escalas.
- **Mensajes de seguimiento (`/admin/mensajes`):** lista a quien le falta completar una evaluación y abre WhatsApp con el mensaje ya escrito (`src/lib/whatsapp.js`), sin API de negocios: un enlace `wa.me` no cuesta ni requiere trámite ante Meta, pero **no automatiza el envío**, la persona da enviar. Al dar clic se abre WhatsApp **y** se marca como enviado, con opción de deshacer. Se abre con un **enlace `<a target="_blank">`, nunca con `window.open`**: el bloqueo de ventanas emergentes cancela `window.open` sin avisar y el clic no hace nada. Hay dos enlaces por renglón: `wa.me` (sirve en celular y computadora, pero en escritorio pasa por una pantalla intermedia que intenta abrir la app y se queda ahí si no está instalada) y **Web**, que va directo a `web.whatsapp.com/send`. Además un enlace **copiar** como último recurso. **Sin el nombre de quien envía no se puede mandar nada**, y eso se ve en tres lugares —el campo resaltado, un aviso arriba de la lista y los botones apagados— porque la primera vez que se usó, la causa de que «el botón no hiciera nada» fue justamente esa, con el mensaje hasta arriba donde nadie lo veía. Los enlaces **no** llevan `aria-disabled`: al picarlos llevan el cursor al campo del nombre. Los teléfonos se guardan a 10 dígitos y `telefonoWhatsApp` les antepone la lada 52; quien no tenga un número utilizable sale en una lista aparte con su correo.
- **Estatus del participante:** `src/lib/estatus.js` tiene la lista única (`ESTATUS`), antes duplicada en `ProgramaTab.jsx` y `AdminAddUser.jsx`. **`Por revisar`** se agregó porque la base se cargó entre junio y septiembre de 2026 y el 83% de los expedientes no se ha tocado desde entonces: hay gente graduada o que ya no participa y sigue como activa. Es una marca de duda, no una conclusión, así que **no sale del denominador** de las evaluaciones; sólo sale de la lista de trabajo de `/admin/mensajes`, junto con `Baja` y `Graduado`. Sólo el administrador puede cambiarlo: lo impone el trigger, no la interfaz.
- **La bitácora de contactos** es la tabla `contactos` (append-only, una fila por mensaje, sólo admin por RLS). Está en el servidor y no en `localStorage` porque varias personas se reparten el envío: si cada quien guardara su avance localmente, escribirían dos veces a la misma persona. Son filas independientes, así que dos envíos simultáneos no se pisan, a diferencia de un jsonb que se reescribe completo. `campana` guarda qué se perseguía (hoy un id de evaluación). **`enviadoPor` es texto libre** porque la plataforma tiene una sola cuenta de administrador y no puede distinguir entre varias personas; la pantalla pide el nombre y lo recuerda en ese navegador.
- El esquema SQL define un trigger `trg_enforce_profile_safe_update` que impide que un usuario no-admin modifique campos sensibles aunque la RLS le permita actualizar su fila: identidad (`id`, `curp`, `fechaNacimiento`, `sexo`, `createdAt`) y `status`. El participante **sí** elige su `tipoParticipante`, `programa` y `distrito`. Si se cambia esa lista, actualizar también `PROTECTED_FIELDS` en `ProgramaTab.jsx`.

## Documentación

Ver [README.md](./README.md) para setup paso a paso, configuración de Supabase, deploy en Vercel, y detalles del script de migración.
