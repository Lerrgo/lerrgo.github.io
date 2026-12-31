import './holo-card.js';

const overlay = document.getElementById('overlay');

if (overlay) {
    const overlayImg = document.getElementById('overlay-img');
    const overlayHolo = document.getElementById('overlay-holo');
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    // Una miniatura abre su original (data-full): mientras llega se ve la miniatura al tamaño final.
    function showImage(img) {
        const { full } = img.dataset;
        overlayImg.classList.toggle('is-full', Boolean(full));
        if (full) {
            overlayImg.style.setProperty('--w', img.getAttribute('width'));
            overlayImg.style.setProperty('--h', img.getAttribute('height'));
            overlayImg.style.backgroundImage = `url("${img.src}")`;
        }
        overlayImg.src = full || img.src;
    }

    document.addEventListener('click', (e) => {
        const target = e.target.closest('img.clickable, [data-zoom]');
        if (!target) return;
        const img = target.matches('img') ? target : target.querySelector('img');
        showImage(img);
        overlay.classList.add('active');
        if (!canHover && overlayHolo) overlayHolo.classList.add('is-orbiting');
    });

    function closeZoom() {
        overlay.classList.remove('active');
        overlayImg.src = '';
        overlayImg.style.backgroundImage = '';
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
