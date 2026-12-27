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
    const hashId = () => location.hash.slice(1);
    let blocked = [];
    let trigger = null;

    function show(id) {
        const project = byId.get(id);
        body.innerHTML = window.projectDetailHTML(project, lang, true);
        // Si el sitio incrustado no responde (sin conexión, bloqueador), se quita el iframe y queda la portada.
        body.querySelectorAll('.project-embed__frame').forEach(frame => {
            fetch(frame.src, { mode: 'no-cors' }).catch(() => frame.remove());
        });
        panel.setAttribute('aria-label', project[lang].title);
        panel.scrollTop = 0;
        trigger = document.querySelector(`a.primary-button[data-project-open="${id}"]`);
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

    function open(id, from) {
        if (!byId.has(id)) return;
        show(id);
        if (from) trigger = from;
        history.pushState({ projectModal: true }, '', `#${id}`);
    }

    // Si el modal añadió su entrada al historial, cerrar equivale a «Atrás»; si se llegó con enlace directo, solo se quita el #id.
    function close() {
        hide();
        if (history.state?.projectModal) history.back();
        else history.replaceState(null, '', location.pathname + location.search);
    }

    // Topes de foco: al salir por un extremo del modal se vuelve a entrar por el otro.
    edgeStart.addEventListener('focus', () => {
        const items = panel.querySelectorAll('a[href], button, iframe');
        items[items.length - 1].focus();
    });
    edgeEnd.addEventListener('focus', () => closeButton.focus());

    window.addEventListener('popstate', () => {
        if (byId.has(hashId())) show(hashId());
        else hide();
    });

    closeButton.setAttribute('aria-label', lang === 'es' ? 'Cerrar' : 'Close');
    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen() && !zoom?.classList.contains('active')) close();
    });
    document.addEventListener('click', (e) => {
        if (e.target.closest('.project-reference, .project-demo, .project-embed__fallback')) return;
        if (e.target.closest('.project-img')) return;
        const opener = e.target.closest('[data-project-open]');
        if (!opener) return;
        e.preventDefault();
        open(opener.dataset.projectOpen, opener.matches('a') ? opener : null);
    });

    if (byId.has(hashId())) show(hashId());
}

window.ProjectModal = { init: initProjectModal };
