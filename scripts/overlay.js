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

    overlay.addEventListener('click', (e) => {
        if (e.target !== overlay) return;
        overlay.classList.remove('active');
        overlayImg.src = '';
        if (overlayHolo) overlayHolo.classList.remove('is-orbiting');
    });
}
