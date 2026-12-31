import { loadData } from '../data-loader.js';
import { holoImageHTML } from './holo-markup.js';
import { observeReveal } from '../scroll-reveal.js';

const EAGER = 3; // las primeras se piden ya; el resto, al acercarse

function imagesHTML(items) {
    return items
        .map((c, i) => {
            const attributes = ` width="${c.width}" height="${c.height}" data-full="${c.image}" decoding="async"${i < EAGER ? '' : ' loading="lazy"'}`;
            return `<div class="certificate-holo" data-reveal>${holoImageHTML(c.thumb, 'certificates-img', attributes)}</div>`;
        })
        .join('');
}

export async function renderCertificatesPage() {
    const diplomasRoot = document.getElementById('diplomas-root');
    const certificatesRoot = document.getElementById('certificates-root');
    if (!diplomasRoot && !certificatesRoot) return;
    const data = await loadData('./data/certificates.json');
    if (diplomasRoot) diplomasRoot.innerHTML = imagesHTML(data.diplomas);
    if (certificatesRoot) certificatesRoot.innerHTML = imagesHTML(data.certificates);
    observeReveal();
}
