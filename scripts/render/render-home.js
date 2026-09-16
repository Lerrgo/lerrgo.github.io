import { loadData } from '../data-loader.js';
import { projectCardHTML } from './render-projects.js';
import { testimonyHTML } from './render-testimonials.js';
import { renderSkills } from './render-skills.js';
import { observeReveal } from '../scroll-reveal.js';

export async function renderHome(lang) {
    const [home, projects, testimonials] = await Promise.all([
        loadData('./data/home.json'),
        loadData('./data/projects.json'),
        loadData('./data/testimonials.json')
    ]);
    const t = home[lang];

    const taglineEl = document.getElementById('hero-tagline');
    if (taglineEl) taglineEl.innerHTML = t.heroTaglineLines.join('<br>');

    const descriptionEl = document.getElementById('hero-description');
    if (descriptionEl) descriptionEl.textContent = t.heroDescription;

    const cvLink = document.getElementById('hero-cv-link');
    if (cvLink) cvLink.href = t.cvPdfUrl;

    const resumenEl = document.getElementById('resumen-text');
    if (resumenEl) resumenEl.textContent = t.resumen;

    const featuredProjectsRoot = document.getElementById('featured-projects-root');
    if (featuredProjectsRoot) {
        const featured = home.featuredProjectIds
            .map(id => projects.find(p => p.id === id))
            .filter(Boolean)
            .sort((a, b) => (b.size === 'lg' ? 1 : 0) - (a.size === 'lg' ? 1 : 0));
        featuredProjectsRoot.innerHTML = featured.map(p => projectCardHTML(p, lang)).join('');
    }

    const featuredTestimonialsRoot = document.getElementById('featured-testimonials-root');
    if (featuredTestimonialsRoot) {
        const featured = home.featuredTestimonialIds
            .map(id => testimonials.find(x => x.id === id))
            .filter(Boolean)
            .sort((a, b) => (b.size === 'lg' ? 1 : 0) - (a.size === 'lg' ? 1 : 0));
        featuredTestimonialsRoot.innerHTML = featured.map(x => testimonyHTML(x, lang)).join('');
    }

    renderSkills(lang);
    observeReveal();
}
