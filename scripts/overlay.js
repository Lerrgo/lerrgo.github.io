import './holo-card.js';

const overlay = document.getElementById('overlay');

if (overlay) {
    const overlayImg = document.getElementById('overlay-img');
    const overlayHolo = document.getElementById('overlay-holo');
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    document.addEventListener('click', (e) => {
        const img = e.target.closest('img.clickable');
        if (!img) return;
        overlayImg.src = img.src;
        overlay.classList.add('active');
        if (!canHover && overlayHolo) overlayHolo.classList.add('is-orbiting');
    });

    function closeZoom() {
        overlay.classList.remove('active');
        overlayImg.src = '';
        if (overlayHolo) overlayHolo.classList.remove('is-orbiting');
    }

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeZoom();
    });

    // En captura y sin propagar: un Escape cierra solo la imagen, no el modal que esté detrás.
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !overlay.classList.contains('active')) return;
        e.stopImmediatePropagation();
        closeZoom();
    }, true);

    window.addEventListener('popstate', () => {
        if (overlay.classList.contains('active')) closeZoom();
    });
}
