const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function updateFromPointer(holoEl, clientX, clientY) {
    const rect = holoEl.getBoundingClientRect();
    const percentX = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
    const percentY = clamp(((clientY - rect.top) / rect.height) * 100, 0, 100);
    const centerX = percentX - 50;
    const centerY = percentY - 50;

    holoEl.style.setProperty('--pointer-x', `${percentX}%`);
    holoEl.style.setProperty('--pointer-y', `${percentY}%`);
    holoEl.style.setProperty('--background-x', `${clamp(50 - centerX, 20, 80)}%`);
    holoEl.style.setProperty('--background-y', `${clamp(50 - centerY, 20, 80)}%`);
    holoEl.style.setProperty('--tilt-x', `${clamp(-centerY / 4, -12, 12)}deg`);
    holoEl.style.setProperty('--tilt-y', `${clamp(centerX / 4, -12, 12)}deg`);
    holoEl.style.setProperty('--holo-opacity', '0.7');
    holoEl.style.setProperty('--card-scale', '1.03');
}

function resetHolo(holoEl) {
    ['--pointer-x', '--pointer-y', '--background-x', '--background-y', '--tilt-x', '--tilt-y', '--holo-opacity', '--card-scale']
        .forEach(prop => holoEl.style.removeProperty(prop));
}

export function enableHoverTracking(root = document) {
    if (!canHover || prefersReducedMotion) return;

    root.addEventListener('pointermove', (e) => {
        const holoEl = e.target.closest ? e.target.closest('.holo') : null;
        if (!holoEl) return;
        holoEl.classList.add('tracking');
        updateFromPointer(holoEl, e.clientX, e.clientY);
    });

    root.addEventListener('pointerleave', (e) => {
        const holoEl = e.target.closest && e.target.closest('.holo');
        if (!holoEl) return;
        holoEl.classList.remove('tracking');
        resetHolo(holoEl);
    }, true);
}

export function playSweep(holoEl) {
    if (!holoEl || prefersReducedMotion) return;
    if (holoEl.classList.contains('is-sweeping')) return;

    holoEl.classList.add('is-sweeping');
    holoEl.addEventListener('animationend', () => {
        holoEl.classList.remove('is-sweeping');
    }, { once: true });
}

enableHoverTracking();
