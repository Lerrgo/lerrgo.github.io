// Esconde la barra al bajar (se contrae en una bola que sale por arriba) y la devuelve al subir.
// Las animaciones viven en nav.css; aquí solo se decide cuándo.
const NavHide = (() => {
    const SCROLL_STEP = 6;
    const SCROLL_TOP = 24;
    const LOCKS = '.project-modal.active, .off_screen_menu.active, #overlay.active, .loading-screen:not(.is-hidden)';

    let state = 'top';
    let hidden = false;
    let last = 0;
    let ticking = false;
    let turn = 0;
    let keyboardInside = false;

    function scrollState(before, now, state) {
        if (now <= SCROLL_TOP) return 'top';
        if (now - before > SCROLL_STEP) return 'down';
        if (before - now > SCROLL_STEP) return 'up';
        return state;
    }

    // Un paso de scroll. `last` solo avanza al superar el umbral, así los pasos pequeños se acumulan.
    function scrollStep({ state, last }, now) {
        const next = scrollState(last, now, state);
        const moved = now <= SCROLL_TOP || Math.abs(now - last) > SCROLL_STEP;
        return { state: next, last: moved ? now : last };
    }

    // Sin el rebote elástico de iOS, que al llegar al final parecería una subida.
    function scrollPosition() {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        return Math.max(0, Math.min(window.scrollY, max));
    }

    // Con algo abierto encima, o con el foco del teclado en la barra, no se mueve.
    function isLocked() {
        return keyboardInside || Boolean(document.querySelector(LOCKS));
    }

    function navAnimations() {
        return document.querySelector('header')
            .getAnimations({ subtree: true })
            .filter(animation => (animation.animationName || '').startsWith('nav-'));
    }

    function mark(out) {
        document.body.classList.toggle('nav-out', out);
        document.body.classList.toggle('nav-in', !out);
    }

    // Si cambia de idea a mitad de camino, la animación en curso se devuelve
    // desde donde va, en vez de saltar al inicio de la contraria.
    function setHidden(out) {
        if (out === hidden) return;
        hidden = out;
        // Aparte de nav-out, que en una reversa tarda en quitarse: los clics responden desde ya.
        document.body.classList.toggle('nav-off', out);
        const current = navAnimations();
        const id = ++turn;
        if (!current.some(animation => animation.playState === 'running')) {
            mark(out);
            return;
        }
        current.forEach(animation => animation.reverse());
        Promise.allSettled(current.map(animation => animation.finished)).then(() => {
            if (id !== turn) return;
            mark(out);
            navAnimations().forEach(animation => animation.finish());
        });
    }

    function update() {
        ticking = false;
        const now = scrollPosition();
        if (isLocked()) {
            last = now;
            return;
        }
        ({ state, last } = scrollStep({ state, last }, now));
        setHidden(state === 'down');
    }

    function schedule() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
    }

    function init() {
        last = scrollPosition();
        window.addEventListener('scroll', schedule, { passive: true });
        // Al cerrar un modal puede que ya se esté en el tope sin que haya otro scroll.
        document.addEventListener('click', schedule);
        document.addEventListener('keyup', schedule);
        const menu = document.querySelector('header .desktop-menu');
        // Se mira al recibir el foco: tras un clic, cualquier tecla posterior ya activaría :focus-visible.
        menu.addEventListener('focusin', event => {
            keyboardInside = event.target.matches(':focus-visible');
            state = 'up';
            setHidden(false);
            // Quien llega con Tab ve el enlace enfocado al momento, sin esperar a que la bola se despliegue.
            if (keyboardInside) navAnimations().forEach(animation => animation.finish());
        });
        menu.addEventListener('focusout', () => { keyboardInside = false; });
    }

    if (typeof document !== 'undefined') init();

    return { scrollState, scrollStep, SCROLL_STEP, SCROLL_TOP };
})();

if (typeof module !== 'undefined') module.exports = NavHide;
