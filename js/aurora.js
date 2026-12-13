// Presentación Aurora del portal: pulso, saludo, pestañas y buscador (Ctrl K).
// No consulta nada: lee lo que app.js ya cargó en Estado (apps y accesos de la sesión).

const Aurora = (() => {
    // Línea de pulso: el mismo trazo en la portada y en el saludo
    const TRAZO = 'M0 70 H150 L170 70 L182 46 L196 96 L214 16 L232 90 L246 70 H300 L312 62 L324 70 H500 L520 70 L532 46 L546 96 L564 16 L582 90 L596 70 H650 L662 62 L674 70 H850 L870 70 L882 46 L896 96 L914 16 L932 90 L946 70 H1000 L1012 62 L1024 70 H1200';
    document.querySelectorAll('.pulso path').forEach(p => p.setAttribute('d', TRAZO));

    // Saludo y fecha
    const ahora = new Date(), h = ahora.getHours();
    const fecha = ahora.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
    document.querySelectorAll('[data-saludo]').forEach(el => { el.textContent = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; });
    document.querySelectorAll('[data-fecha]').forEach(el => { el.textContent = fecha.charAt(0).toUpperCase() + fecha.slice(1); });

    // ---------- Pestañas: Inicio · Apps · Accesos ----------
    const tabs = [...document.querySelectorAll('[data-tab]')];
    const visibles = () => tabs.filter(t => !t.hidden);
    // Solo se usa el # de la dirección si es una pestaña: los enlaces de recuperación de
    // contraseña también llegan con # y supabase-js tiene que leerlos.
    const pedida = () => { const h = location.hash.slice(1); return tabs.some(t => t.dataset.tab === h) ? h : null; };
    let primera = pedida();

    function mostrar(nombre, enfocar, sinDireccion) {
        if (!visibles().some(t => t.dataset.tab === nombre)) nombre = 'inicio';
        tabs.forEach(t => {
            const activa = t.dataset.tab === nombre;
            t.setAttribute('aria-selected', String(activa));
            t.tabIndex = activa ? 0 : -1;
            document.getElementById('vista-' + t.dataset.tab).hidden = !activa;
            if (activa && enfocar) t.focus();
        });
        if (!sinDireccion) history.replaceState(null, '', location.pathname + location.search + (nombre === 'inicio' ? '' : '#' + nombre));
        if (enfocar !== undefined) document.body.classList.add('cambio');
        scrollTo({ top: 0 });
    }
    tabs.forEach(t => {
        t.addEventListener('click', () => mostrar(t.dataset.tab, false));
        t.addEventListener('keydown', e => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            const v = visibles(), i = v.indexOf(t);
            const sig = v[(i + (e.key === 'ArrowRight' ? 1 : v.length - 1)) % v.length];
            mostrar(sig.dataset.tab, true);
        });
    });
    document.addEventListener('click', e => {
        const ir = e.target.closest('[data-ir]');
        if (ir) mostrar(ir.dataset.ir, false);
    });
    mostrar('inicio', undefined, true);

    // ---------- Buscador ----------
    const velo = document.getElementById('velo'), q = document.getElementById('q'), lista = document.getElementById('resultados');
    let E = [], vis = [], sel = 0, volverA = null;
    const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

    // Las entradas salen de lo que la sesión ya tiene: apps, atajos y Accesos si eres admin
    function entradas() {
        const r = Estado.apps.map(a => ({ g: 'Apps', t: a.name, s: Estado.accesos.has(a.slug) ? a.description : 'Sin acceso', i: safeIcon(a.icon), c: colorApp(a), url: safeUrl(a.url) }));
        atajosDisponibles().forEach(a => r.push({ g: 'Acciones', t: a.t, s: a.s, i: a.i, c: a.c, url: a.url }));
        if (Estado.esAdmin) r.push({ g: 'Acciones', t: 'Accesos del personal', s: 'Quién entra a cada app', i: 'fa-user-shield', c: 'var(--accesos)', ir: 'accesos' });
        r.push({ g: 'Acciones', t: 'Cerrar sesión', s: Estado.nombre || '', i: 'fa-arrow-right-from-bracket', c: 'var(--accesos)', salir: true });
        return r;
    }
    function resaltar(texto, t) {
        if (!t) return esc(texto);
        const i = norm(texto).indexOf(t);
        if (i < 0) return esc(texto);
        return esc(texto.slice(0, i)) + '<mark>' + esc(texto.slice(i, i + t.length)) + '</mark>' + esc(texto.slice(i + t.length));
    }
    function pintar() {
        const t = norm(q.value.trim());
        vis = E.filter(e => !t || norm(e.t + ' ' + e.s).includes(t));
        sel = Math.min(sel, Math.max(vis.length - 1, 0));
        if (!vis.length) { lista.innerHTML = '<li class="vacio">Sin resultados.</li>'; q.removeAttribute('aria-activedescendant'); return; }
        let html = '', g = '';
        vis.forEach((e, k) => {
            if (e.g !== g) { g = e.g; html += `<li class="grupo" role="presentation">${esc(g)}</li>`; }
            html += `<li class="op" role="option" id="op${k}" data-k="${k}" aria-selected="${k === sel}" style="--c: ${e.c}">
                <span class="ic"><i class="fas ${e.i}"></i></span>
                <span class="txt"><b>${resaltar(e.t, t)}</b><span>${esc(e.s)}</span></span><kbd class="enter">Enter</kbd></li>`;
        });
        lista.innerHTML = html;
        q.setAttribute('aria-activedescendant', 'op' + sel);
    }
    function marcar() {
        lista.querySelectorAll('.op').forEach(o => o.setAttribute('aria-selected', String(+o.dataset.k === sel)));
        q.setAttribute('aria-activedescendant', 'op' + sel);
        const op = document.getElementById('op' + sel);
        if (op) op.scrollIntoView({ block: 'nearest' });
    }
    function abrir() {
        if (document.body.dataset.estado !== 'dentro') return;
        volverA = document.activeElement;
        E = entradas(); q.value = ''; sel = 0;
        velo.hidden = false;
        pintar();
        q.focus();
    }
    function cerrar() {
        velo.hidden = true;
        if (volverA && volverA.focus) volverA.focus();
    }
    function elegir(e) {
        if (!e) return;
        cerrar();
        if (e.ir) mostrar(e.ir, false);
        else if (e.salir) $('signOutBtn').click();
        else if (e.url && e.url !== '#') location.href = e.url;
    }

    document.addEventListener('click', ev => { if (ev.target.closest('[data-abrir-buscador]')) abrir(); });
    velo.addEventListener('mousedown', ev => { if (ev.target === velo) cerrar(); });
    q.addEventListener('input', () => { sel = 0; pintar(); });
    q.addEventListener('keydown', ev => {
        if (ev.key === 'ArrowDown' && vis.length) { ev.preventDefault(); sel = (sel + 1) % vis.length; marcar(); }
        else if (ev.key === 'ArrowUp' && vis.length) { ev.preventDefault(); sel = (sel - 1 + vis.length) % vis.length; marcar(); }
        else if (ev.key === 'Enter') { ev.preventDefault(); elegir(vis[sel]); }
    });
    lista.addEventListener('mousemove', ev => {
        const li = ev.target.closest('.op');
        if (li && +li.dataset.k !== sel) { sel = +li.dataset.k; marcar(); }
    });
    lista.addEventListener('click', ev => { const li = ev.target.closest('.op'); if (li) elegir(vis[+li.dataset.k]); });
    document.addEventListener('keydown', ev => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
            if (document.body.dataset.estado !== 'dentro') return;
            ev.preventDefault();
            velo.hidden ? abrir() : cerrar();
        } else if (ev.key === 'Escape' && !velo.hidden) {
            ev.preventDefault(); cerrar();
        } else if (ev.key === 'Tab' && !velo.hidden) {
            ev.preventDefault(); q.focus();
        }
    });

    return {
        // app.js lo llama cada vez que pinta la sesión: la pestaña Accesos depende del rol
        alCambiarSesion() {
            if (!velo.hidden && document.body.dataset.estado !== 'dentro') velo.hidden = true;
            const actual = (tabs.find(t => t.getAttribute('aria-selected') === 'true') || {}).dataset;
            const nombre = primera || (actual && actual.tab) || 'inicio';
            if (document.body.dataset.estado === 'dentro') { mostrar(nombre, undefined, !primera); primera = null; }
        }
    };
})();
// Por si app.js pintó la sesión antes de que este archivo cargara
if (document.body.dataset.estado === 'dentro') Aurora.alCambiarSesion();
