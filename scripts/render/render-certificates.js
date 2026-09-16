import { loadData } from '../data-loader.js';
import { holoImageHTML } from './holo-markup.js';
import { observeReveal } from '../scroll-reveal.js';

function imagesHTML(items) {
    return items
        .map(c => `<div class="certificate-holo" data-reveal>${holoImageHTML(c.image, 'certificates-img')}</div>`)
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
