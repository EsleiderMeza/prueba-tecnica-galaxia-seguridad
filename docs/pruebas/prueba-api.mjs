// Prueba de punta a punta de la API de Galaxia Soporte.
// Uso:  node prueba-api.mjs [URL_BASE]
// Por defecto: https://galaxia-soporte-api.onrender.com/api
// Crea un equipo y una solicitud marcados "PRUEBA FINAL" y recorre todo el flujo.

const BASE = (process.argv[2] || 'https://galaxia-soporte-api.onrender.com/api').replace(/\/$/, '');
let ok = 0, fallos = 0;
const marca = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);

function check(nombre, cond, extra = '') {
  if (cond) { ok++; console.log('  OK   ' + nombre); }
  else { fallos++; console.log('  FALLA ' + nombre + (extra ? ' -> ' + extra : '')); }
}

async function api(metodo, ruta, { token, body } = {}) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(90000),
  });
  let json = null;
  try { json = await r.json(); } catch { /* 204 */ }
  return { status: r.status, json };
}

async function login(email) {
  const r = await api('POST', '/login', { body: { email, password: 'password', device_name: 'prueba-final' } });
  check(`login ${email}`, r.status === 200 && r.json?.token, `HTTP ${r.status}`);
  return r.json?.token;
}

console.log('API: ' + BASE + '\n');

console.log('1. Servidor vivo (puede tardar 60 s si Render estaba dormido)');
const raiz = await api('GET', '');
check('GET /api responde estado ok', raiz.status === 200 && raiz.json?.estado === 'ok', `HTTP ${raiz.status}`);

console.log('2. Autenticación y errores');
const malo = await api('POST', '/login', { body: { email: 'admin@galaxia.com', password: 'clave-mala' } });
check('clave errónea -> 422 con errors', malo.status === 422 && malo.json?.errors, `HTTP ${malo.status}`);
const sinToken = await api('GET', '/equipos');
check('sin token -> 401', sinToken.status === 401, `HTTP ${sinToken.status}`);
const admin = await login('admin@galaxia.com');
const tecnico = await login('tecnico@galaxia.com');
const usuario = await login('usuario@galaxia.com');
const me = await api('GET', '/me', { token: admin });
check('GET /me devuelve rol admin', me.json?.data?.rol?.slug === 'admin' || JSON.stringify(me.json).includes('"admin"'));

console.log('3. Panel, catálogos e inventario');
const dash = await api('GET', '/dashboard', { token: admin });
check('GET /dashboard', dash.status === 200, `HTTP ${dash.status}`);
const inv = await api('GET', '/inventario', { token: admin });
check('GET /inventario', inv.status === 200, `HTTP ${inv.status}`);
const catsE = await api('GET', '/categorias?tipo=equipo', { token: admin });
const catsS = await api('GET', '/categorias?tipo=solicitud', { token: admin });
const estados = await api('GET', '/estados', { token: admin });
const tecnicos = await api('GET', '/tecnicos', { token: admin });
const roles = await api('GET', '/roles', { token: admin });
check('categorías de equipo y de solicitud', catsE.json?.data?.length > 0 && catsS.json?.data?.length > 0);
check('estados', estados.json?.data?.length >= 5);
check('técnicos', tecnicos.json?.data?.length >= 1);
check('roles', roles.json?.data?.length === 3);
const est = Object.fromEntries((estados.json?.data || []).map((e) => [e.slug, e]));

console.log('4. Administración de usuarios (admin)');
const usuarios = await api('GET', '/usuarios', { token: admin });
check('admin lista usuarios', usuarios.status === 200, `HTTP ${usuarios.status}`);
const usuariosNo = await api('GET', '/usuarios', { token: usuario });
check('usuario normal NO lista usuarios -> 403', usuariosNo.status === 403, `HTTP ${usuariosNo.status}`);

console.log('5. Equipos: registro, validación y consulta');
const codigo = 'PF-' + marca;
const nuevoEq = {
  codigo_inventario: codigo, nombre: 'Portátil PRUEBA FINAL', categoria_id: catsE.json?.data?.[0]?.id,
  estado: 'operativo', marca: 'Lenovo', modelo: 'ThinkPad', serial: 'SN' + marca, ubicacion: 'Sede principal',
};
const eqVacio = await api('POST', '/equipos', { token: tecnico, body: {} });
check('equipo vacío -> 422', eqVacio.status === 422, `HTTP ${eqVacio.status}`);
const eqUsuario = await api('POST', '/equipos', { token: usuario, body: nuevoEq });
check('usuario normal NO crea equipos -> 403', eqUsuario.status === 403, `HTTP ${eqUsuario.status}`);
const eq = await api('POST', '/equipos', { token: tecnico, body: nuevoEq });
check('técnico crea equipo -> 201', eq.status === 201, `HTTP ${eq.status} ${JSON.stringify(eq.json)}`);
const equipoId = eq.json?.data?.id;
const eqDup = await api('POST', '/equipos', { token: tecnico, body: nuevoEq });
check('código repetido -> 422', eqDup.status === 422, `HTTP ${eqDup.status}`);
const busca = await api('GET', '/equipos?search=' + codigo, { token: usuario });
check('buscar el equipo por código', busca.json?.data?.some((e) => e.id === equipoId));
const eqVer = await api('GET', '/equipos/' + equipoId, { token: usuario });
check('consultar detalle del equipo', eqVer.status === 200 && eqVer.json?.data?.codigo_inventario === codigo);

console.log('6. Solicitud de soporte: creación, asignación, diagnóstico, estados');
const sol = await api('POST', '/solicitudes', { token: usuario, body: {
  equipo_id: equipoId, categoria_id: catsS.json?.data?.[0]?.id, titulo: 'PRUEBA FINAL no enciende',
  descripcion: 'Prueba automática de punta a punta del 30 de noviembre.', prioridad: 'alta',
} });
check('usuario crea solicitud -> 201 en estado abierta', sol.status === 201 && sol.json?.data?.estado?.slug === 'abierta', `HTTP ${sol.status} ${JSON.stringify(sol.json)?.slice(0, 200)}`);
const solId = sol.json?.data?.id;
const solMala = await api('POST', '/solicitudes', { token: usuario, body: { titulo: 'x' } });
check('solicitud incompleta -> 422', solMala.status === 422, `HTTP ${solMala.status}`);
const asigNo = await api('POST', `/solicitudes/${solId}/asignar`, { token: usuario, body: { tecnico_id: 1 } });
check('usuario NO asigna técnicos -> 403', asigNo.status === 403, `HTTP ${asigNo.status}`);
const tecId = me && (await api('GET', '/me', { token: tecnico })).json?.data?.id;
const asig = await api('POST', `/solicitudes/${solId}/asignar`, { token: admin, body: { tecnico_id: tecId } });
check('admin asigna técnico -> estado asignada', asig.status === 200 && asig.json?.data?.estado?.slug === 'asignada', `HTTP ${asig.status}`);
const proc = await api('POST', `/solicitudes/${solId}/estado`, { token: tecnico, body: { estado_id: est.en_proceso?.id, comentario: 'Revisando' } });
check('técnico cambia a en proceso', proc.status === 200, `HTTP ${proc.status}`);
const diag = await api('POST', `/solicitudes/${solId}/diagnostico`, { token: tecnico, body: {
  diagnostico: 'Fuente de poder dañada', solucion: 'Se reemplazó la fuente', estado_id: est.resuelta?.id,
} });
check('técnico registra diagnóstico y solución -> resuelta', diag.status === 200 && diag.json?.data?.estado?.slug === 'resuelta', `HTTP ${diag.status}`);
const com = await api('POST', `/solicitudes/${solId}/comentarios`, { token: usuario, body: { comentario: 'Gracias, funciona.' } });
check('usuario comenta', com.status === 200 || com.status === 201, `HTTP ${com.status}`);
const cierre = await api('POST', `/solicitudes/${solId}/estado`, { token: admin, body: { estado_id: est.cerrada?.id } });
check('admin cierra la solicitud', cierre.status === 200, `HTTP ${cierre.status}`);
const diagFinal = await api('POST', `/solicitudes/${solId}/diagnostico`, { token: admin, body: { diagnostico: 'Otro diagnóstico' } });
check('diagnóstico en solicitud cerrada -> 422', diagFinal.status === 422, `HTTP ${diagFinal.status}`);

console.log('7. Consulta de estado e historial (datos guardados en la BD)');
const ver = await api('GET', '/solicitudes/' + solId, { token: usuario });
check('usuario consulta su solicitud: cerrada', ver.json?.data?.estado?.slug === 'cerrada');
check('el historial guarda los pasos (>= 5 registros)', (ver.json?.data?.historial?.length || 0) >= 5, 'hay ' + ver.json?.data?.historial?.length);
const hist = await api('GET', '/historial?solicitud_id=' + solId, { token: admin });
check('GET /historial filtrado por solicitud', hist.status === 200 && hist.json?.data?.length >= 5);
const lista = await api('GET', '/solicitudes?search=PRUEBA FINAL', { token: tecnico });
check('técnico ve la solicitud en su lista', lista.json?.data?.some((s) => s.id === solId));
const borrarEq = await api('DELETE', '/equipos/' + equipoId, { token: admin });
check('borrar equipo con solicitudes -> 409', borrarEq.status === 409, `HTTP ${borrarEq.status}`);

console.log('8. Cerrar sesión');
const out = await api('POST', '/logout', { token: usuario });
check('logout', out.status === 200, `HTTP ${out.status}`);
const despues = await api('GET', '/me', { token: usuario });
check('token revocado -> 401', despues.status === 401, `HTTP ${despues.status}`);

console.log(`\nResultado: ${ok} OK, ${fallos} fallas. Equipo ${codigo}, solicitud id ${solId}.`);
process.exit(fallos ? 1 : 0);
