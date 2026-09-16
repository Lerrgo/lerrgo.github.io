(function () {
    const MESSAGES = {
        es: [
            'Cargando el contenido del sitio...',
            'Preparando la interfaz...',
            'Sincronizando la información...',
            'Optimizando la experiencia visual...',
            'Casi listo...'
        ],
        en: [
            'Loading site content...',
            'Preparing the interface...',
            'Synchronizing information...',
            'Optimizing the visual experience...',
            'Almost ready...'
        ]
    };

    const MIN_VISIBLE_MS = 1500;
    const MESSAGE_INTERVAL_MS = 1300;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const overlay = document.createElement('div');
    overlay.className = 'loading-screen';
    overlay.innerHTML = `
        <div class="loading-spinner"></div>
        <p class="loading-message"></p>`;
    document.body.prepend(overlay);

    const messageEl = overlay.querySelector('.loading-message');
    let messageIndex = 0;
    let messageTimer = null;
    let startTime = 0;
    let messages = MESSAGES.es;

    function showMessage(index) {
        messageEl.classList.remove('is-in');
        messageEl.classList.add('is-out');
        setTimeout(() => {
            messageEl.textContent = messages[index];
            messageEl.classList.remove('is-out');
            messageEl.classList.add('is-in');
        }, prefersReducedMotion ? 0 : 220);
    }

    function start(lang) {
        messages = MESSAGES[lang] || MESSAGES.es;
        startTime = Date.now();
        messageIndex = 0;
        messageEl.textContent = messages[0];
        messageEl.classList.add('is-in');
        if (!prefersReducedMotion) {
            messageTimer = setInterval(() => {
                messageIndex = (messageIndex + 1) % messages.length;
                showMessage(messageIndex);
            }, MESSAGE_INTERVAL_MS);
        }
    }

    function finish() {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(MIN_VISIBLE_MS - elapsed, 0);
        return new Promise(resolve => {
            setTimeout(() => {
                clearInterval(messageTimer);
                overlay.classList.add('is-hidden');
                setTimeout(() => {
                    overlay.remove();
                    resolve();
                }, prefersReducedMotion ? 0 : 500);
            }, remaining);
        });
    }

    window.LoadingScreen = { start, finish };
})();
