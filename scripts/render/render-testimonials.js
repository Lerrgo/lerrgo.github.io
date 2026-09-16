import { loadData } from '../data-loader.js';

export function testimonyHTML(testimonial, lang) {
    const t = testimonial[lang];
    const paragraphs = t.paragraphs.map(p => `<p class="testimony-text">${p}</p><div class="br-3"></div>`).join('');
    return `
        <div class="testimony">
            <div class="testimony-img">
                <img src="${testimonial.image}" alt="">
            </div>
            <div class="testimony-content">
                <h2 class="testimony-title">${t.name}</h2>
                <div class="br-1"></div>
                <h3 class="testimony-charge">${t.charge}</h3>
                <div class="br-3"></div>
                ${paragraphs}
                <div class="project-button">
                    <a href="${testimonial.link.href}" class="primary-button-icon" target="_blank"><img src="${testimonial.link.iconSrc}" alt=""></a>
                </div>
            </div>
        </div>`;
}

export async function renderTestimonialsPage(lang) {
    const root = document.getElementById('testimonials-root');
    if (!root) return;
    const testimonials = await loadData('./data/testimonials.json');
    root.innerHTML = testimonials
        .map(t => testimonyHTML(t, lang))
        .join('<div class="br-9"></div><hr><div class="br-9"></div>');
}
