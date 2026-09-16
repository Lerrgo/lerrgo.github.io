(function () {
    function playHeroEntrance() {
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const targets = document.querySelectorAll('[data-hero-in]');
        targets.forEach((el, i) => {
            if (prefersReducedMotion) {
                el.classList.add('is-in');
                return;
            }
            el.style.transitionDelay = `${i * 0.12}s`;
            requestAnimationFrame(() => el.classList.add('is-in'));
        });
    }
    window.playHeroEntrance = playHeroEntrance;
})();
