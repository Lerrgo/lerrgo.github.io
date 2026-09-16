import { playSweep } from './holo-card.js';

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
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.classList.remove('active');
            overlayImg.src = '';
            return;
        }
        if (!canHover && overlayHolo) {
            playSweep(overlayHolo);
        }
    });
}
