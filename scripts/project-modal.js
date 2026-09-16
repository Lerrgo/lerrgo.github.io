function initProjectModal(projects, lang) {
    const byId = new Map(projects.map(p => [p.id, p]));
    let overlay = document.querySelector('.project-modal');

    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'project-modal';
        overlay.innerHTML = `
            <div class="project-modal__panel">
                <button type="button" class="project-modal__close" aria-label="Close">×</button>
                <div class="project-modal__body"></div>
            </div>`;
        document.body.appendChild(overlay);
    }

    const panel = overlay.querySelector('.project-modal__panel');
    const body = overlay.querySelector('.project-modal__body');
    const closeButton = overlay.querySelector('.project-modal__close');

    function open(id) {
        const project = byId.get(id);
        if (!project) return;
        body.innerHTML = window.projectDetailHTML(project, lang, true);
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        history.pushState(null, '', `#${id}`);
    }

    function close() {
        overlay.classList.remove('active');
        document.body.style.overflow = '';
        body.innerHTML = '';
        history.pushState(null, '', location.pathname);
    }

    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && overlay.classList.contains('active')) close();
    });
    document.addEventListener('click', (e) => {
        if (e.target.closest('.project-reference')) return;
        if (e.target.closest('.project-img')) return;
        const trigger = e.target.closest('[data-project-open]');
        if (!trigger) return;
        e.preventDefault();
        open(trigger.dataset.projectOpen);
    });

    const initialId = location.hash.replace('#', '');
    if (initialId && byId.has(initialId)) open(initialId);
}

window.ProjectModal = { init: initProjectModal };
