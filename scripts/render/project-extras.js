// Bloques opcionales del detalle de un proyecto. Funciones puras: sin DOM ni fetch.
const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, c => ENTIDADES[c]);
}

// Imágenes del detalle: la principal primero (sin repetirla si también está en la galería) y las verticales a su lado.
export function projectImages(project, lang) {
    const gallery = project.gallery ?? [];
    const main = gallery.find(g => g.src === project.image);
    const rest = gallery
        .filter(g => g.src !== project.image)
        .map(g => ({ src: g.src, alt: g.alt[lang], tall: Boolean(g.tall), position: g.position }));
    return [
        { src: project.image, alt: main ? main.alt[lang] : project[lang].title, tall: false },
        ...rest.filter(i => i.tall),
        ...rest.filter(i => !i.tall)
    ];
}

const THIRD = [2, 2];
const HALF = [3, 3];

// [columnas, filas] de cada imagen en una cuadrícula de 6 columnas. Las combinaciones llenan el rectángulo sin huecos.
export function mosaicSpans(count, hasTall = false) {
    const lead = [[4, 4]];
    if (hasTall || count === 2) lead.push([2, 4]);
    else if (count % 3 === 1) lead[0] = [6, 6];
    else lead.push(THIRD, THIRD);
    const rest = count - lead.length;
    if (rest % 3 === 1) lead.push([6, 2]);
    if (rest % 3 === 2) lead.push(HALF, HALF);
    return [...lead, ...Array(count - lead.length).fill(THIRD)];
}

export function mosaicHTML(project, lang) {
    const images = projectImages(project, lang);
    const single = images.length === 1;
    const spans = single ? [] : mosaicSpans(images.length, images[1].tall);
    // Con cuatro o más, en pantallas estrechas la vertical ocupa dos filas.
    const tall = images.length > 3 && images[1].tall;
    const zoom = lang === 'es' ? 'Ampliar imagen' : 'Enlarge image';
    const tiles = images
        .map((image, i) => {
            const span = single ? '' : ` style="--c: ${spans[i][0]}; --r: ${spans[i][1]}"`;
            const position = image.position ? ` style="object-position: ${escapeHTML(image.position)}"` : '';
            return `<button type="button" class="project-mosaic__tile" data-zoom aria-label="${escapeHTML(`${zoom}: ${image.alt}`)}"${span}><img src="${escapeHTML(image.src)}" alt="${escapeHTML(image.alt)}"${i ? ' loading="lazy"' : ''}${position}></button>`;
        })
        .join('');
    return `<div class="project-mosaic${single ? ' project-mosaic--single' : ''}${tall ? ' project-mosaic--tall' : ''}"><div class="project-mosaic__grid">${tiles}</div></div>`;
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
