import pw from '/opt/node-tools/node_modules/playwright/index.js';
const { chromium } = pw;

const BASE = 'http://127.0.0.1:4321';
const OUT = '/tmp/claude-0/caps';
const resultados = [];
function check(nombre, ok, detalle = '') {
  resultados.push({ nombre, ok, detalle });
  console.log(`${ok ? '✓' : '✗'} ${nombre}${detalle ? ' — ' + detalle : ''}`);
}

async function nuevaPagina(browser, config) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(c => { window.__SJ_TEST__ = c; }, config);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('  [error de página]', e.message));
  return { ctx, page };
}

/** Llena todas las preguntas del formulario que estén sin responder. */
async function llenarFormulario(page) {
  await page.waitForSelector('text=Guardar evaluación', { timeout: 15000 });
  // Escalas y grids usan botonera numérica; la opción única usa <label>.
  for (const grupo of await page.$$('[role=radiogroup]')) {
    const btns = await grupo.$$('button');
    if (btns.length) { await btns[Math.min(2, btns.length - 1)].click(); continue; }
    const labels = await grupo.$$('label');
    if (labels.length) await labels[0].click();
  }
  // Opción múltiple: chips dentro de un role=group.
  for (const grupo of await page.$$('[role=group]')) {
    const btns = await grupo.$$('button');
    if (btns.length) await btns[0].click();
  }
  for (const t of await page.$$('textarea')) await t.fill('Respuesta de prueba automatizada.').catch(() => {});
  for (const t of await page.$$('input[type=text]')) await t.fill('Prueba').catch(() => {});
}

const browser = await chromium.launch();

/* ───────── 1. Link directo sin sesión → login → contraseña → encuesta ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, { sesionInicial: false });
  await page.goto(`${BASE}/evaluaciones/cierre-de-ciclo-su`);
  await page.waitForURL('**/login', { timeout: 10000 }).catch(() => {});
  check('Link sin sesión manda al login', page.url().endsWith('/login'), page.url());

  const destino = await page.evaluate(() => sessionStorage.getItem('sj_destino'));
  check('Guarda la ruta destino', (destino || '').includes('cierre-de-ciclo-su'), destino || '(vacío)');
  check('La URL no lleva datos personales', !/curp|PRUE|\d{6}/i.test(page.url()), page.url());

  await page.fill('input[placeholder="Ej. GARC850101HDFRZN09"]', 'PRUE000101HNLRBA09');
  await page.fill('input[type=password]', 'SJ2025');
  await page.click('button[type=submit]');

  await page.waitForURL('**/cambiar-password', { timeout: 10000 }).catch(() => {});
  check('Primer acceso pide cambiar contraseña', page.url().includes('cambiar-password'), page.url());

  await page.waitForSelector('input[autocomplete="new-password"]', { timeout: 10000 });
  const pass = await page.$$('input[type=password]');
  await pass[0].fill('ClaveNueva2026');
  await pass[1].fill('ClaveNueva2026');
  await page.click('button[type=submit]');
  await page.waitForSelector('text=Contraseña actualizada', { timeout: 10000 });
  await page.click('text=Ir a mi perfil');

  await page.waitForURL('**/evaluaciones/cierre-de-ciclo-su', { timeout: 10000 }).catch(() => {});
  check('Tras la contraseña regresa a la encuesta', page.url().includes('cierre-de-ciclo-su'), page.url());

  await page.waitForSelector('text=Cierre de ciclo', { timeout: 10000 });
  check('Abre la encuesta correcta (E2C)', await page.isVisible('text=Cierre de ciclo · Universitarios'));
  check('Muestra el aviso de privacidad', await page.isVisible('text=Aviso de privacidad'));
  check('Muestra la clave de seguimiento', await page.isVisible('text=PRUE-SU'));
  await page.screenshot({ path: `${OUT}/01-encuesta.png` });

  await llenarFormulario(page);
  await page.screenshot({ path: `${OUT}/02-llena.png`, fullPage: false });
  await page.click('text=Guardar evaluación');
  await page.waitForTimeout(1500);

  const estado = await page.evaluate(() => {
    const e = window.__SJ_ESTADO__;
    return { escrituras: e.escrituras.length, ultima: e.escrituras[e.escrituras.length - 1] || null };
  });
  const ev = estado.ultima?.patch?.evaluaciones?.['e2-universitarios'];
  check('Envía la respuesta al servidor', estado.escrituras > 0, `${estado.escrituras} escritura(s)`);
  check('Guarda fecha y clave', Boolean(ev?.completedAt && ev?.clave), ev ? `${ev.clave} · ${ev.completedAt}` : '—');
  check('Guarda las respuestas', Object.keys(ev?.answers || {}).length > 0, `${Object.keys(ev?.answers || {}).length} campos`);
  await ctx.close();
}

/* ───────── 2. Programa que no recibe la encuesta ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, {
    sesionInicial: true,
    perfil: { programa: 'VEM', mustChangePassword: false },
  });
  await page.goto(`${BASE}/evaluaciones/cierre-de-ciclo-su`);
  await page.waitForSelector('text=Esta encuesta no es para ti', { timeout: 10000 });
  check('Programa ajeno ve mensaje amable', true, 'VEM');
  await page.screenshot({ path: `${OUT}/03-no-aplica.png` });
  await ctx.close();
}

/* ───────── 3. Falla la conexión al enviar ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, {
    sesionInicial: true, fallarEscritura: true,
    perfil: { mustChangePassword: false },
  });
  await page.goto(`${BASE}/evaluaciones/cierre-de-ciclo-su`);
  await llenarFormulario(page);
  await page.click('text=Guardar evaluación');
  await page.waitForTimeout(800);

  check('No anuncia éxito falso', !(await page.isVisible('text=Evaluación guardada')));
  check('Avisa que no se pudo enviar', await page.isVisible('text=No se pudo enviar tu evaluación'));
  check('Ofrece reintentar', await page.isVisible('text=Reintentar envío'));
  const borrador = await page.evaluate(() =>
    Object.keys(localStorage).filter(k => k.startsWith('sj_borrador_')).length);
  check('Conserva borrador local', borrador > 0, `${borrador} borrador(es)`);
  await page.screenshot({ path: `${OUT}/04-fallo.png` });

  // Recargar: debe recuperar lo contestado
  await page.evaluate(() => { window.__SJ_TEST__.fallarEscritura = false; });
  await page.reload();
  await page.waitForSelector('text=Recuperamos las respuestas', { timeout: 10000 });
  check('Al volver recupera las respuestas', true);
  await page.screenshot({ path: `${OUT}/05-recuperado.png` });
  await ctx.close();
}

/* ───────── 4. Responder dos veces: la anterior pasa a historial ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, {
    sesionInicial: true,
    perfil: {
      mustChangePassword: false,
      evaluaciones: {
        'e2-universitarios': {
          completedAt: '2026-11-01T10:00:00.000Z',
          clave: 'PRUE-SU',
          answers: { 'asistencia-ciclo': 'Muy pocas' },
        },
      },
    },
  });
  await page.goto(`${BASE}/evaluaciones/cierre-de-ciclo-su`);
  await page.waitForSelector('text=Ya se respondió esta evaluación', { timeout: 10000 });
  check('Avisa que ya había respondido', true);

  await llenarFormulario(page);
  await page.click('text=Guardar evaluación');
  await page.waitForTimeout(1200);

  const ev = await page.evaluate(() => {
    const e = window.__SJ_ESTADO__;
    const u = e.escrituras[e.escrituras.length - 1];
    return u?.patch?.evaluaciones?.['e2-universitarios'] || null;
  });
  check('Conserva la respuesta anterior en historial',
    Array.isArray(ev?.historial) && ev.historial.length === 1,
    `historial: ${ev?.historial?.length ?? 0}`);
  check('El historial guarda la respuesta vieja, no la nueva',
    ev?.historial?.[0]?.answers?.['asistencia-ciclo'] === 'Muy pocas',
    ev?.historial?.[0]?.answers?.['asistencia-ciclo'] || '—');
  check('Vale la respuesta más reciente',
    ev?.completedAt > '2026-11-01T10:00:00.000Z', ev?.completedAt || '—');
  await ctx.close();
}

/* ───────── 5. Panel de administración ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, { sesionInicial: true, admin: true });
  await page.goto(`${BASE}/admin/evaluaciones`);
  await page.waitForSelector('text=Respuestas por encuesta', { timeout: 15000 });
  await page.click('text=Respuestas por encuesta');
  await page.waitForSelector('text=Ya respondieron', { timeout: 10000 });
  check('El panel abre la pestaña de respuestas', true);
  check('Muestra el contador de quién falta', await page.isVisible('text=Faltan'));
  check('Ofrece descarga Excel', await page.isVisible('text=Descargar Excel'));
  check('Ofrece descarga CSV', await page.isVisible('text=Descargar CSV'));
  check('Muestra el link para compartir', await page.isVisible('text=Link directo para compartir'));
  const opciones = await page.evaluate(() => {
    const sel = [...document.querySelectorAll('select')]
      .find(s => [...s.options].some(o => o.text.includes('Todos los programas')));
    return sel ? [...sel.options].map(o => o.text) : [];
  });
  check('Tiene filtro por programa', opciones.length > 1, opciones.join(' / '));
  await page.screenshot({ path: `${OUT}/06-admin.png`, fullPage: true });
  await ctx.close();
}

/* ───────── 6. El participante sólo ve las categorías abiertas ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, {
    sesionInicial: true, perfil: { mustChangePassword: false },
  });
  await page.goto(`${BASE}/dashboard`);
  await page.waitForSelector('text=Evaluaciones', { timeout: 15000 });
  await page.click('text=Evaluaciones');
  await page.waitForTimeout(600);
  const texto = await page.innerText('body');
  check('Ve la de Cierre de ciclo', texto.includes('Cierre de ciclo'));
  check('No ve Diagnóstico de ingreso', !texto.includes('Diagnóstico de ingreso'));
  check('No ve Evaluación de evento', !texto.includes('Evaluación de evento'));
  check('No ve Evaluación de graduados', !texto.includes('graduados'));
  await page.screenshot({ path: `${OUT}/07-lista-participante.png` });
  await ctx.close();
}

/* ───────── 7. Tras 3 intentos fallidos se ofrecen los formularios ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, { sesionInicial: false, fallarLogin: true });
  await page.goto(`${BASE}/login`);
  await page.waitForSelector('input[placeholder="Ej. GARC850101HDFRZN09"]', { timeout: 15000 });

  for (let intento = 1; intento <= 3; intento++) {
    await page.fill('input[placeholder="Ej. GARC850101HDFRZN09"]', 'PRUE000101HNLRBA09');
    await page.fill('input[type=password]', 'claveIncorrecta');
    await page.click('button[type=submit]');
    await page.waitForTimeout(400);
    if (intento < 3) {
      check(`Intento ${intento}: todavía no ofrece registro`,
        !(await page.isVisible('text=¿Todavía no tienes cuenta?')));
    }
  }

  check('Al tercer intento ofrece el registro', await page.isVisible('text=¿Todavía no tienes cuenta?'));
  check('Ofrece el formulario de MJ', await page.isVisible('text=Soy de MJ y soy menor de edad'));
  check('Ofrece el de universitarios', await page.isVisible('text=Soy universitario o servidor'));
  check('Advierte sobre registrarse dos veces', await page.isVisible('text=avísale a tu coordinador'));

  const enlaces = await page.evaluate(() =>
    [...document.querySelectorAll('a[href*="docs.google.com/forms"]')]
      .map(a => ({ href: a.href, target: a.target, rel: a.rel })));
  check('Son dos enlaces distintos', new Set(enlaces.map(e => e.href)).size === 2, `${enlaces.length} enlaces`);
  check('Abren en pestaña nueva y segura',
    enlaces.every(e => e.target === '_blank' && e.rel.includes('noopener')));
  check('Los enlaces no llevan el ouid del dueño',
    enlaces.every(e => !e.href.includes('ouid')));
  await page.screenshot({ path: `${OUT}/08-sin-cuenta.png` });
  await ctx.close();
}

/* ───────── 8. Un CURP mal escrito también lleva al registro ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, { sesionInicial: false });
  await page.goto(`${BASE}/login`);
  await page.waitForSelector('input[placeholder="Ej. GARC850101HDFRZN09"]', { timeout: 15000 });
  await page.fill('input[type=password]', 'loquesea');

  // Nunca sale del navegador: lo detiene la validación de formato.
  for (const malo of ['ABC123', 'PRUE000101H', 'PRUE00010199999999']) {
    await page.fill('input[placeholder="Ej. GARC850101HDFRZN09"]', malo);
    await page.click('button[type=submit]');
    await page.waitForTimeout(300);
  }

  const texto = await page.innerText('body');
  check('Explica qué está mal con el CURP',
    texto.includes('bien escrito') || texto.includes('Revisa que esté completo'));
  check('Tres CURP mal escritos también ofrecen el registro',
    await page.isVisible('text=¿Todavía no tienes cuenta?'));
  await page.screenshot({ path: `${OUT}/09-curp-invalido.png` });
  await ctx.close();
}

/* ───────── 9. Mensajes de seguimiento por WhatsApp ───────── */
{
  const { ctx, page } = await nuevaPagina(browser, {
    sesionInicial: true, admin: true,
    perfil: { nombre: 'Ana', apellidoPaterno: 'Ruiz', telefono: '8112345678', mustChangePassword: false },
    otros: [
      { nombre: 'Beto', apellidoPaterno: 'Lara', telefono: '8187654321' },
      { nombre: 'Caro', apellidoPaterno: 'Mena', telefono: '',           correo: 'caro@ejemplo.org' },
      { nombre: 'Dani', apellidoPaterno: 'Sosa', telefono: '',           correo: '' },
      { nombre: 'Eva',  apellidoPaterno: 'Nieto', telefono: '8190001122',
        evaluaciones: { 'e2-universitarios': { completedAt: '2026-12-05T18:00:00.000Z', answers: {} } } },
    ],
  });

  // WhatsApp se abre con un enlace de verdad, no con window.open: así el
  // bloqueo de ventanas emergentes no lo puede detener. Nada debe salir a
  // internet durante la prueba.
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());

  await page.goto(`${BASE}/admin/mensajes`);
  await page.waitForSelector('text=Mensajes de seguimiento', { timeout: 15000 });
  check('El panel abre la pantalla de mensajes', true);

  const anclaWhats = 'a:has-text("💬 WhatsApp")';
  check('El botón es un enlace, no una ventana emergente',
    (await page.locator(anclaWhats).first().evaluate(a => a.target)) === '_blank');

  // Sin nombre de quien envía, no debe dejar mandar, y tiene que verse por qué.
  check('Avisa en la lista que falta el nombre',
    await page.isVisible('text=Los botones están desactivados porque falta tu nombre'));
  check('El botón se ve apagado mientras falta el nombre',
    (await page.locator(anclaWhats).first().getAttribute('title')) === 'Escribe tu nombre arriba para poder enviar');

  await page.click(anclaWhats);
  await page.waitForTimeout(600);
  check('Exige saber quién envía antes de mandar',
    await page.isVisible('text=Escribe tu nombre arriba para poder enviar'));
  check('Lleva el cursor al campo del nombre',
    await page.evaluate(() => document.activeElement?.id === 'quien-envia'));
  const sinNombre = await page.evaluate(() => window.__SJ_ESTADO__.contactos.length);
  check('No registra nada sin saber quién envía', sinNombre === 0, `${sinNombre} en la bitácora`);

  await page.fill('input[placeholder="Tu nombre"]', 'Coordinadora 1');
  await page.waitForTimeout(200);

  const url = await page.locator(anclaWhats).first().getAttribute('href');
  const urlWeb = await page.locator('a:has-text("Web")').first().getAttribute('href');
  check('Ofrece también WhatsApp Web directo',
    (urlWeb || '').startsWith('https://web.whatsapp.com/send?phone=52'), (urlWeb || '').slice(0, 44));

  await page.click(anclaWhats);
  await page.waitForTimeout(600);

  check('Abre WhatsApp con lada de México', url.startsWith('https://wa.me/52'), url.slice(0, 32));
  check('El mensaje va precargado', url.includes('?text='));
  const texto = decodeURIComponent((url.split('?text=')[1] || ''));
  check('Saluda por su nombre de pila', /^Hola (Ana|Beto)\b/.test(texto), texto.slice(0, 20));
  check('Incluye el link de la encuesta', texto.includes('/evaluaciones/cierre-de-ciclo-su'));
  check('Explica usuario y contraseña', texto.includes('CURP') && texto.includes('SJ2025'));
  check('No lleva datos personales de nadie más', !texto.includes('PRUE') && !/\d{10}/.test(texto));

  check('Queda registrado quién escribió', await page.isVisible('text=Coordinadora 1'));
  const guardados = await page.evaluate(() => window.__SJ_ESTADO__.contactos.length);
  check('El envío se guarda en el servidor', guardados === 1, `${guardados} en la bitácora`);

  check('Separa a quien no tiene teléfono', await page.isVisible('text=sin teléfono utilizable'));
  check('Muestra el correo de quien sí lo tiene', await page.isVisible('text=caro@ejemplo.org'));
  check('Señala a quien no tiene ningún contacto', await page.isVisible('text=sin correo ni teléfono'));
  check('No vuelve a listar a quien ya contestó', !(await page.isVisible('text=Eva Nieto')));
  await page.screenshot({ path: `${OUT}/10-mensajes.png`, fullPage: true });

  // Deshacer
  await page.click('text=deshacer');
  await page.waitForTimeout(500);
  const trasDeshacer = await page.evaluate(() => window.__SJ_ESTADO__.contactos.length);
  check('Deshacer borra el registro', trasDeshacer === 0, `${trasDeshacer} en la bitácora`);

  // Apartar a alguien que quizá ya se graduó. El selector apunta al botón:
  // «por revisar» también aparece en la etiqueta del contador.
  await page.click('button:text-is("por revisar")');
  await page.waitForTimeout(600);
  check('Apartar saca a la persona de la lista de trabajo',
    await page.isVisible('text=apartados, sin mensaje'));
  const estatus = await page.evaluate(() => {
    const e = window.__SJ_ESTADO__;
    return [e.perfil, ...e.otros].filter(p => p.status === 'Por revisar').length;
  });
  check('El estatus queda guardado en el servidor', estatus === 1, `${estatus} por revisar`);
  check('Sigue contando como pendiente', await page.isVisible('text=siguen contando como pendientes'));

  await page.click('text=sigue activo, regrésalo');
  await page.waitForTimeout(600);
  const devueltos = await page.evaluate(() => {
    const e = window.__SJ_ESTADO__;
    return [e.perfil, ...e.otros].filter(p => p.status === 'Por revisar').length;
  });
  check('Se puede regresar a activo', devueltos === 0, `${devueltos} por revisar`);
  await page.screenshot({ path: `${OUT}/11-por-revisar.png`, fullPage: true });
  await ctx.close();
}

await browser.close();
const fallos = resultados.filter(r => !r.ok);
console.log(`\n${resultados.length - fallos.length}/${resultados.length} pruebas pasaron`);
process.exit(fallos.length ? 1 : 0);
