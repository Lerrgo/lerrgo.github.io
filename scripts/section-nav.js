let scrollHandler = null;

function initSectionNav() {
    const existingNav = document.querySelector('.section-dots');
    if (existingNav) existingNav.remove();
    if (scrollHandler) window.removeEventListener('scroll', scrollHandler);

    const sections = Array.from(document.querySelectorAll('[data-section-label]'));
    if (sections.length < 2) return;

    const nav = document.createElement('nav');
    nav.className = 'section-dots';
    nav.setAttribute('aria-label', 'Section navigation');
    nav.innerHTML = sections
        .map((sec, i) => `
            <button type="button" class="section-dot" data-index="${i}" aria-label="${sec.dataset.sectionLabel}">
                <span class="section-dot__tooltip">${sec.dataset.sectionLabel}</span>
            </button>`)
        .join('');
    document.body.appendChild(nav);

    const dots = Array.from(nav.querySelectorAll('.section-dot'));

    dots.forEach((dot, i) => {
        dot.addEventListener('click', () => {
            sections[i].scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });

    const THRESHOLD = 120;
    let ticking = false;

    function updateActive() {
        ticking = false;
        let activeIndex = 0;
        sections.forEach((sec, i) => {
            if (sec.getBoundingClientRect().top - THRESHOLD <= 0) activeIndex = i;
        });
        dots.forEach(d => d.classList.remove('active'));
        dots[activeIndex].classList.add('active');
    }

    scrollHandler = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(updateActive);
    };

    window.addEventListener('scroll', scrollHandler, { passive: true });
    updateActive();
}

window.initSectionNav = initSectionNav;
initSectionNav();
