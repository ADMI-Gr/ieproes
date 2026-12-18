// Página principal de IEPROES.
// El catálogo sale de public.apps: para mostrar una app nueva basta con agregar
// su fila. No hay registro público: el personal ya tiene sus cuentas.

const $ = id => document.getElementById(id);

const esc = s => String(s ?? '').replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const safeUrl = u => (/^(\/|https:\/\/)/.test(u || '') ? u : '#');
const safeColor = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#2d2f74');
const safeIcon = i => (/^fa-[a-z0-9-]+$/.test(i || '') ? i : 'fa-cube');

const ROLES_APP = { lector: 'Lector', editor: 'Editor', admin: 'Admin' };

const Estado = { apps: [], user: null, miembro: null, accesos: new Map(), esAdmin: false };

function aviso(texto, tipo = '') {
    const t = $('toast');
    t.textContent = texto;
    t.className = `toast ${tipo}`;
    t.hidden = false;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(() => { t.hidden = true; }, 3500);
}

function mensaje(id, texto, tipo = '') {
    const el = $(id);
    el.textContent = texto;
    el.className = `msg ${tipo}`;
}

function textoError(err) {
    const m = (err && err.message) || '';
    if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
    if (/password should be at least|weak/i.test(m)) return 'La contraseña es muy corta o débil (mínimo 8 caracteres).';
    if (/same.*password|different from the old/i.test(m)) return 'La nueva contraseña debe ser distinta a la anterior.';
    if (/rate limit|too many/i.test(m)) return 'Demasiados intentos. Espera un momento y vuelve a probar.';
    return m || 'No se pudo completar. Revisa tu conexión.';
}

// ---------- Catálogo (presentación Aurora) ----------
// El color de cada app sale de la paleta del portal (--app-<slug>) y, si no hay, del de la base.
const colorApp = app => {
    const slug = /^[a-z0-9-]+$/.test(app.slug || '') ? app.slug : 'x';
    return `var(--app-${slug}, ${safeColor(app.color)})`;
};
// Atajos a secciones de una app: el registro abre la sección que dice el # de la dirección.
const ATAJOS_APP = {
    'registro-academico': [
        ['Listas de firma', '#listas', 'fa-pen-nib'],
        ['Asistencia mensual', '#asistencia', 'fa-calendar-days'],
        ['Estudiantes', '#estudiantes', 'fa-user-graduate'],
        ['Secciones', '#secciones', 'fa-users']
    ]
};

// Proyectos en preparación: se muestran después de las apps, sin enlace ni acceso.
// Al arrancar uno, quítalo de aquí y agrega su fila en public.apps.
const PROYECTOS = [
    { name: 'Asistencias', icon: 'fa-calendar-check', description: 'Generar, reportar y controlar las nóminas de asistencia.' },
    { name: 'Diferidos', icon: 'fa-user-clock', description: 'Reportar estudiantes diferidos.' },
    { name: 'Exámenes', icon: 'fa-clipboard-question', description: 'Crear exámenes con plantillas y validadores.' },
    { name: 'Documentos', icon: 'fa-folder-open', description: 'Imprimir nómina de diferidos, anexo 4 y retiro de materias.' },
    { name: 'Guía de trámites', icon: 'fa-route', description: 'Los pasos de cada trámite, en orden y según tu caso.' }
];

// No es enlace ni botón: solo informa
function tarjetaProyecto(p, titulo) {
    return `
        <article class="vidrio app proyecto">
            <span class="orbe"><i class="fas ${safeIcon(p.icon)}"></i></span>
            <${titulo}>${esc(p.name)}</${titulo}>
            <p>${esc(p.description)}</p>
            <span class="pildora"><i class="fas fa-screwdriver-wrench"></i> En Desarrollo</span>
        </article>`;
}

function pildoraAcceso(app) {
    const rol = Estado.accesos.get(app.slug);
    return rol
        ? `<span class="pildora ok"><i class="fas fa-check"></i> ${esc(ROLES_APP[rol] || rol)}</span>`
        : '<span class="pildora"><i class="fas fa-lock"></i> Sin acceso</span>';
}

// Tarjeta grande (pestaña Apps)
function tarjeta(app) {
    return `
        <a class="vidrio app" href="${esc(safeUrl(app.url))}" style="--c: ${colorApp(app)}">
            <span class="orbe"><i class="fas ${safeIcon(app.icon)}"></i></span>
            <h2>${esc(app.name)}</h2>
            <p>${esc(app.description)}</p>
            <div class="ir">${Estado.user ? pildoraAcceso(app) : '<span></span>'}<b>Abrir <i class="fas fa-arrow-right"></i></b></div>
        </a>`;
}

// Tarjeta de Inicio: con acceso primero; las demás, apagadas
function tarjetaInicio(app) {
    const conAcceso = Estado.accesos.has(app.slug);
    return `
        <a class="vidrio app${conAcceso ? '' : ' apagada'}" href="${esc(safeUrl(app.url))}" style="--c: ${colorApp(app)}">
            <span class="flecha"><i class="fas fa-arrow-right"></i></span>
            <span class="orbe"><i class="fas ${safeIcon(app.icon)}"></i></span>
            <h3>${esc(app.name)}</h3>
            <p>${esc(app.description)}</p>
            ${pildoraAcceso(app)}
        </a>`;
}

function atajosDisponibles() {
    const lista = [];
    Estado.apps.forEach(app => {
        if (!Estado.accesos.has(app.slug) || !ATAJOS_APP[app.slug]) return;
        ATAJOS_APP[app.slug].forEach(([t, h, i]) => lista.push({ t, s: app.name, i, url: safeUrl(app.url) + h, c: colorApp(app) }));
    });
    return lista;
}

function pintarApps() {
    const grid = $('appsGrid');
    grid.innerHTML = (Estado.apps.length
        ? Estado.apps.map(tarjeta).join('')
        : '<p class="empty">No se pudo cargar la lista de apps. Recarga la página.</p>') +
        PROYECTOS.map(p => tarjetaProyecto(p, 'h2')).join('');
    grid.setAttribute('aria-busy', 'false');

    // Portada sin sesión: enlaces simples a cada app
    $('appsFuera').innerHTML = Estado.apps.map(app =>
        `<a href="${esc(safeUrl(app.url))}" style="--c: ${colorApp(app)}"><i class="fas ${safeIcon(app.icon)}"></i>${esc(app.name)}</a>`).join('');

    // Inicio: las apps a las que tienes acceso, luego las demás
    const orden = Estado.apps.slice().sort((a, b) => Estado.accesos.has(b.slug) - Estado.accesos.has(a.slug));
    let html = orden.map(tarjetaInicio).join('');
    if (Estado.esAdmin) {
        html += `<button type="button" class="vidrio app" data-ir="accesos" style="--c: var(--accesos)">
            <span class="flecha"><i class="fas fa-arrow-right"></i></span>
            <span class="orbe"><i class="fas fa-user-shield"></i></span>
            <h3>Accesos</h3>
            <p>Quién es parte del personal y a qué apps entra.</p>
        </button>`;
    }
    $('inicioApps').innerHTML = html;
    $('inicioProyectos').innerHTML = PROYECTOS.map(p => tarjetaProyecto(p, 'h3')).join('');

    const atajos = atajosDisponibles();
    $('atajos').innerHTML = atajos.map(a =>
        `<a class="rapido" href="${esc(a.url)}" style="--c: ${a.c}"><i class="fas ${a.i}"></i>${esc(a.t)}</a>`).join('') +
        (Estado.esAdmin ? '<button type="button" class="rapido" data-ir="accesos"><i class="fas fa-user-shield"></i>Accesos</button>' : '');
    $('atajosPanel').hidden = !atajos.length && !Estado.esAdmin;

    const n = Estado.accesos.size;
    $('appsResumen').textContent = !Estado.user ? 'Las apps de IEPROES.'
        : n ? `Tienes acceso a ${n} ${n === 1 ? 'app' : 'apps'} de IEPROES.`
        : 'Todavía no tienes acceso a ninguna app.';
}

async function cargarApps() {
    const { data, error } = await sb.from('apps')
        .select('slug, name, description, url, icon, color, sort_order')
        .order('sort_order').order('name');
    Estado.apps = error || !data ? [] : data;
}

// ---------- Sesión ----------
async function cargarUsuario(session) {
    Estado.user = session ? session.user : null;
    Estado.miembro = null;
    Estado.accesos = new Map();
    Estado.esAdmin = false;
    if (!session) return;

    const uid = session.user.id;
    const [perfil, miembro, accesos] = await Promise.all([
        sb.from('profiles').select('nombre, email').eq('id', uid).maybeSingle(),
        sb.from('miembros').select('rol, activo').eq('user_id', uid).maybeSingle(),
        sb.from('app_access').select('app_slug, rol').eq('user_id', uid)
    ]);
    Estado.nombre = (perfil.data && perfil.data.nombre) || session.user.email;
    Estado.miembro = miembro.data || null;
    const activo = !!(Estado.miembro && Estado.miembro.activo);
    if (activo) (accesos.data || []).forEach(a => Estado.accesos.set(a.app_slug, a.rol));
    Estado.esAdmin = activo && Estado.miembro.rol === 'admin';
}

const iniciales = nombre => String(nombre || '?').replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean)
    .slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?';

function pintarSesion() {
    const conSesion = !!Estado.user;
    document.body.dataset.estado = conSesion ? 'dentro' : 'fuera';
    $('authPanel').hidden = conSesion;
    $('loginForm').hidden = conSesion;
    $('passwordForm').hidden = true;
    if (conSesion) {
        $('sessionName').textContent = Estado.nombre;
        $('sessionAvatar').textContent = iniciales(Estado.nombre);
        $('saludoNombre').textContent = String(Estado.nombre).split(/[\s@]/)[0];
        const activo = Estado.miembro && Estado.miembro.activo;
        $('sectionHint').textContent = !activo
            ? 'Tu cuenta todavía no tiene acceso a ninguna app; pídelo a un administrador.'
            : '¿Por dónde empezamos hoy?';
    }
    $('adminPanel').hidden = !Estado.esAdmin;
    $('tab-accesos').hidden = !Estado.esAdmin;
    if (typeof Aurora !== 'undefined') Aurora.alCambiarSesion();
}

function pantallaContrasena() {
    document.body.dataset.estado = 'fuera';
    $('authPanel').hidden = false;
    $('loginForm').hidden = true;
    $('passwordForm').hidden = false;
    $('newPassword').focus();
}

async function refrescar() {
    const { data: { session } } = await sb.auth.getSession();
    await cargarUsuario(session).catch(err => console.error(err));
    pintarSesion();
    pintarApps();
    if (Estado.esAdmin && typeof Accesos !== 'undefined') await Accesos.iniciar();
}

// ---------- Formularios ----------
$('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('loginBtn');
    btn.disabled = true;
    mensaje('loginMsg', '');
    try {
        const { error } = await sb.auth.signInWithPassword({
            email: $('loginEmail').value.trim(),
            password: $('loginPassword').value
        });
        if (error) throw error;
        $('loginPassword').value = '';
        await refrescar();
    } catch (err) {
        mensaje('loginMsg', textoError(err), 'error');
    } finally {
        btn.disabled = false;
    }
});

$('forgotBtn').addEventListener('click', async () => {
    const email = $('loginEmail').value.trim();
    if (!email) { mensaje('loginMsg', 'Escribe tu correo y vuelve a tocar «¿Olvidaste tu contraseña?».', 'error'); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    mensaje('loginMsg', error ? textoError(error)
        : 'Si el correo tiene cuenta, te llegará un enlace para elegir una contraseña nueva.', error ? 'error' : 'ok');
});

$('passwordForm').addEventListener('submit', async e => {
    e.preventDefault();
    const a = $('newPassword').value, b = $('newPassword2').value;
    if (a !== b) { mensaje('passwordMsg', 'Las contraseñas no coinciden.', 'error'); return; }
    const btn = $('passwordBtn');
    btn.disabled = true;
    try {
        const { error } = await sb.auth.updateUser({ password: a });
        if (error) throw error;
        $('newPassword').value = $('newPassword2').value = '';
        history.replaceState(null, '', location.pathname);
        aviso('Contraseña guardada', 'ok');
        await refrescar();
    } catch (err) {
        mensaje('passwordMsg', textoError(err), 'error');
    } finally {
        btn.disabled = false;
    }
});

$('signOutBtn').addEventListener('click', async () => {
    await sb.auth.signOut();
    location.reload();
});

$('year').textContent = new Date().getFullYear();

// ---------- Arranque ----------
(async () => {
    await cargarApps();
    if (ENLACE_TIPO === 'recovery') {
        // supabase-js abre la sesión con el token del enlace; luego se pide la contraseña.
        const { data: { session } } = await sb.auth.getSession();
        if (session) {
            await cargarUsuario(session).catch(() => {});
            pintarApps();
            pantallaContrasena();
            return;
        }
    }
    const err = new URLSearchParams(location.hash.slice(1)).get('error_description');
    await refrescar();
    if (err) {
        mensaje('loginMsg', /expired|invalid/i.test(err)
            ? 'El enlace ya venció o ya se usó. Pide uno nuevo.' : err, 'error');
        history.replaceState(null, '', location.pathname);
    }
})();
