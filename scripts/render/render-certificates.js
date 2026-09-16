import { loadData } from '../data-loader.js';

function imagesHTML(items) {
    return items.map(c => `<img src="${c.image}" alt="" class="clickable certificates-img">`).join('');
}

export async function renderCertificatesPage() {
    const diplomasRoot = document.getElementById('diplomas-root');
    const certificatesRoot = document.getElementById('certificates-root');
    if (!diplomasRoot && !certificatesRoot) return;
    const data = await loadData('./data/certificates.json');
    if (diplomasRoot) diplomasRoot.innerHTML = imagesHTML(data.diplomas);
    if (certificatesRoot) certificatesRoot.innerHTML = imagesHTML(data.certificates);
}
