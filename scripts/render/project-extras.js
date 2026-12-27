// Bloques opcionales del detalle de un proyecto. Funciones puras: sin DOM ni fetch.
const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, c => ENTIDADES[c]);
}

export function galleryHTML(gallery, lang) {
    if (!gallery?.length) return '';
    const images = gallery
        .map(g => `<img src="${escapeHTML(g.src)}" alt="${escapeHTML(g.alt[lang])}" loading="lazy" class="clickable">`)
        .join('');
    return `<div class="project-gallery">${images}</div>`;
}

// Las demos propias reciben el idioma de la página para que su enlace de regreso vuelva a ella.
export function demoHref(href, lang) {
    if (lang !== 'en' || !href.startsWith('./Projects/Demos/')) return href;
    const [path, hash] = href.split('#');
    return `${path}${path.includes('?') ? '&' : '?'}lang=en${hash === undefined ? '' : `#${hash}`}`;
}

export function demoButtonHTML(demo, lang) {
    if (!demo) return '';
    const label = lang === 'es' ? 'Explorar demo' : 'Explore demo';
    return `<a href="${escapeHTML(demoHref(demo.href, lang))}" class="primary-button project-demo" target="_blank" rel="noopener">${label}</a>`;
}

export function embedHTML(embed, lang) {
    if (!embed) return '';
    const label = lang === 'es' ? 'Ver informe' : 'View report';
    const hint = lang === 'es' ? 'El informe puede tardar unos segundos en cargar.' : 'The report may take a few seconds to load.';
    // La portada va antes del iframe para quedar debajo de él si este no carga.
    return `<div class="project-embed">
        <a href="${escapeHTML(embed.fallbackHref)}" class="project-embed__fallback" target="_blank" rel="noopener">
            <img src="${escapeHTML(embed.fallbackImage)}" alt="">
            <span>${label}</span>
        </a>
        <iframe src="${escapeHTML(embed.src)}" title="${escapeHTML(embed.title[lang])}" class="project-embed__frame" loading="lazy" allowfullscreen></iframe>
        <p class="project-embed__hint">${hint}</p>
    </div>`;
}
