// Qué le pasa al historial al abrir, cerrar y navegar. Sin DOM: se prueba en Node.
// Cerrar nunca retrocede: un iframe incrustado (Flipsnack redirige al cargar) añade sus propios pasos
// al historial de la pestaña, y «Atrás» desharía ese paso en vez de la entrada del modal.
function modalHistory({ history, location, ids, show, hide, isOpen, hasEmbed }) {
    const hashId = () => location.hash.slice(1);

    function open(id, from) {
        if (!ids.has(id)) return;
        show(id, from);
        // Una entrada ya cerrada que tiene la lista detrás se reutiliza: el historial no crece con cada proyecto.
        const method = history.state?.projectModalClosed ? 'replaceState' : 'pushState';
        history[method]({ projectModal: true }, '', `#${id}`);
    }

    function close() {
        if (!isOpen()) return;
        // Reutilizable solo si tiene la lista detrás (no con enlace directo) y no mostró un iframe,
        // cuyo paso sobrante haría que el siguiente «Atrás» no cerrara nada.
        const state = history.state?.projectModal && !hasEmbed() ? { projectModalClosed: true } : null;
        hide();
        history.replaceState(state, '', location.pathname + location.search);
    }

    function pop() {
        if (ids.has(hashId()) && !history.state?.projectModalClosed) show(hashId());
        else hide();
    }

    function start() {
        if (ids.has(hashId())) show(hashId());
    }

    return { open, close, pop, start };
}

function initProjectModal(projects, lang) {
    const byId = new Map(projects.map(p => [p.id, p]));
    let overlay = document.querySelector('.project-modal');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'project-modal';
        overlay.innerHTML = `
            <span class="project-modal__edge" tabindex="0"></span>
            <div class="project-modal__panel" role="dialog" aria-modal="true">
                <button type="button" class="project-modal__close" aria-label="Close">×</button>
                <div class="project-modal__body"></div>
            </div>
            <span class="project-modal__edge" tabindex="0"></span>`;
        document.body.appendChild(overlay);
    }

    const panel = overlay.querySelector('.project-modal__panel');
    const body = overlay.querySelector('.project-modal__body');
    const closeButton = overlay.querySelector('.project-modal__close');

    const [edgeStart, edgeEnd] = overlay.querySelectorAll('.project-modal__edge');
    const zoom = document.getElementById('overlay');
    const isOpen = () => overlay.classList.contains('active');
    let blocked = [];
    let trigger = null;
    const hasEmbed = () => Boolean(body.querySelector('.project-embed'));

    function show(id, from) {
        const project = byId.get(id);
        body.innerHTML = window.projectDetailHTML(project, lang, true);
        // Si el sitio incrustado no responde (sin conexión, bloqueador), se quita el iframe y queda la portada.
        body.querySelectorAll('.project-embed__frame').forEach(frame => {
            fetch(frame.src, { mode: 'no-cors' }).catch(() => frame.remove());
        });
        panel.setAttribute('aria-label', project[lang].title);
        panel.scrollTop = 0;
        trigger = from ?? document.querySelector(`a.primary-button[data-project-open="${id}"]`);
        if (!isOpen()) {
            blocked = [...document.body.children].filter(el => el !== overlay && el !== zoom && !el.inert);
            blocked.forEach(el => { el.inert = true; });
        }
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        closeButton.focus({ preventScroll: true });
    }

    function hide() {
        if (!isOpen()) return;
        overlay.classList.remove('active');
        document.body.style.overflow = '';
        body.innerHTML = '';
        blocked.forEach(el => { el.inert = false; });
        blocked = [];
        trigger?.focus({ preventScroll: true });
    }

    const route = modalHistory({ history, location, ids: byId, show, hide, isOpen, hasEmbed });

    // Topes de foco: al salir por un extremo del modal se vuelve a entrar por el otro.
    edgeStart.addEventListener('focus', () => {
        const items = panel.querySelectorAll('a[href], button, iframe');
        items[items.length - 1].focus();
    });
    edgeEnd.addEventListener('focus', () => closeButton.focus());

    window.addEventListener('popstate', route.pop);

    closeButton.setAttribute('aria-label', lang === 'es' ? 'Cerrar' : 'Close');
    closeButton.addEventListener('click', route.close);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) route.close();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen() && !zoom?.classList.contains('active')) route.close();
    });
    document.addEventListener('click', (e) => {
        if (e.target.closest('.project-reference, .project-demo, .project-embed__fallback')) return;
        if (e.target.closest('.project-img')) return;
        const opener = e.target.closest('[data-project-open]');
        if (!opener) return;
        e.preventDefault();
        route.open(opener.dataset.projectOpen, opener.matches('a') ? opener : null);
    });

    route.start();
}

if (typeof window !== 'undefined') window.ProjectModal = { init: initProjectModal };
if (typeof module !== 'undefined') module.exports = { modalHistory };
