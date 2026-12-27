import { loadData } from '../data-loader.js';
import { holoImageHTML } from './holo-markup.js';
import { galleryHTML, demoButtonHTML, demoHref, embedHTML } from './project-extras.js';
import { observeReveal } from '../scroll-reveal.js';

function tagsHTML(tags, className, limit) {
    const shown = limit ? tags.slice(0, limit) : tags;
    let html = shown.map(t => `<p class="${className}">${t}</p>`).join('');
    if (limit && tags.length > limit) html += `<p class="${className}">[...]</p>`;
    return html;
}

function citationsHTML(citations) {
    return citations.map(c => ` <a href="${c.href}" target="_blank" class="tag">[${c.label}]</a>`).join('');
}

function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function projectCardHTML(project, lang) {
    const t = project[lang];
    const projectsPage = lang === 'es' ? './proyectos-es.html' : './projects-en.html';
    const viewLabel = lang === 'es' ? 'Ver proyecto' : 'View project';
    const reference = project.referenceUrl
        ? `<a href="${project.referenceUrl}" target="_blank" class="project-reference" aria-label="${lang === 'es' ? 'Ver sitio' : 'View site'}">↗</a>`
        : '';
    const demo = project.demo
        ? `<a href="${escapeHTML(demoHref(project.demo.href, lang))}" class="primary-button mini project-demo" target="_blank" rel="noopener">Demo</a>`
        : '';
    const imagePosition = project.imagePosition ? ` style="object-position: ${escapeHTML(project.imagePosition)}"` : '';
    return `
        <div class="project bento-${project.size || 'sm'}" data-reveal data-project-open="${project.id}">
            ${reference}
            <img src="${project.image}" class="project-img clickable" alt=""${imagePosition}>
            <div class="br-3"></div>
            <h3 class="project-title">${t.title}</h3>
            <div class="br-1"></div>
            <div class="tags">${tagsHTML(t.tags, 'tag', 3)}</div>
            <div class="br-1"></div>
            <p class="project-description">${t.homeSummary || t.paragraphs[0]}</p>
            <div class="br-3"></div>
            <div class="project-button">
                <a href="${projectsPage}#${project.id}" class="primary-button mini" data-project-open="${project.id}">${viewLabel}</a>${demo}
            </div>
        </div>`;
}

export function projectDetailHTML(project, lang, isFirst = false) {
    const t = project[lang];
    const citations = t.citations.length ? citationsHTML(t.citations) : '';
    const paragraphs = t.paragraphs
        .map((p, i, arr) => `<p>${p}</p><div class="${i === arr.length - 1 ? 'br-7' : 'br-3'}"></div>`)
        .join('');
    const leadingSeparator = isFirst ? '' : '<div class="br-9"></div><hr><div class="br-9"></div>';
    const demoButton = demoButtonHTML(project.demo, lang);
    const demo = demoButton ? `${demoButton}<div class="br-3"></div>` : '';
    return `
        <div class="page-project-wrap" id="${project.id}" data-section-label="${escapeHTML(t.title)}">
            ${leadingSeparator}
            <div class="page-project" data-reveal>
                <h1>${t.title}${citations}</h1>
                <div class="tags">${tagsHTML(t.tags, 'tag-project')}</div>
                <div class="br-3"></div>
                ${demo}${paragraphs}${embedHTML(project.embed, lang)}
                <div class="page-project-img">
                    <div class="img-wrapper">
                        ${holoImageHTML(project.image)}
                    </div>
                </div>${galleryHTML(project.gallery, lang)}
            </div>
        </div>`;
}

function filterPanelHTML(projects, lang) {
    const uniqueTags = [...new Set(projects.flatMap(p => p[lang].tags))];
    const strings = lang === 'es'
        ? { search: 'Buscar proyecto...', clear: 'Limpiar filtros' }
        : { search: 'Search projects...', clear: 'Clear filters' };

    const tagsHTML = uniqueTags
        .map(tag => `<button type="button" class="filter-pill" data-tag="${escapeHTML(tag)}">${escapeHTML(tag)}</button>`)
        .join('');

    const tocHTML = projects
        .map(p => `<li data-toc-id="${p.id}"><a href="#${p.id}" data-project-open="${p.id}">${escapeHTML(p[lang].title)}</a></li>`)
        .join('');

    const countLabel = lang === 'es' ? 'Proyectos' : 'Projects';

    return `
        <div class="projects-filter__search">
            <input type="search" id="projects-search-input" placeholder="${strings.search}">
        </div>
        <div class="projects-filter__tags">${tagsHTML}</div>
        <div class="projects-filter__row">
            <button type="button" class="projects-filter__clear" id="projects-filter-clear">${strings.clear}</button>
            <span class="projects-filter__count" id="projects-filter-count">${countLabel}: ${projects.length}</span>
        </div>
        <nav class="projects-toc">
            <ul>${tocHTML}</ul>
        </nav>`;
}

function setupFilters(filterRoot, projects, lang) {
    const searchInput = filterRoot.querySelector('#projects-search-input');
    const clearButton = filterRoot.querySelector('#projects-filter-clear');
    const countEl = filterRoot.querySelector('#projects-filter-count');
    const countLabel = lang === 'es' ? 'Proyectos' : 'Projects';
    const pills = filterRoot.querySelectorAll('.filter-pill');
    const activeTags = new Set();

    function matches(project) {
        const t = project[lang];
        const query = searchInput.value.trim().toLowerCase();
        const matchesQuery = !query
            || t.title.toLowerCase().includes(query)
            || t.tags.some(tag => tag.toLowerCase().includes(query));
        const matchesTags = [...activeTags].every(tag => t.tags.includes(tag));
        return matchesQuery && matchesTags;
    }

    function wouldMatchWithTag(project, tag) {
        const t = project[lang];
        const query = searchInput.value.trim().toLowerCase();
        const matchesQuery = !query
            || t.title.toLowerCase().includes(query)
            || t.tags.some(tg => tg.toLowerCase().includes(query));
        const matchesTags = [...activeTags, tag].every(tg => t.tags.includes(tg));
        return matchesQuery && matchesTags;
    }

    function updatePillAvailability() {
        pills.forEach(pill => {
            const tag = pill.dataset.tag;
            if (activeTags.has(tag)) {
                pill.disabled = false;
                return;
            }
            pill.disabled = !projects.some(project => wouldMatchWithTag(project, tag));
        });
    }

    function applyFilters() {
        let visibleCount = 0;
        projects.forEach(project => {
            const visible = matches(project);
            if (visible) visibleCount += 1;
            const cardEl = filterRoot.closest('main').querySelector(`[data-project-open="${project.id}"].project`);
            const tocEl = filterRoot.querySelector(`[data-toc-id="${project.id}"]`);
            if (cardEl) cardEl.classList.toggle('is-filtered-out', !visible);
            if (tocEl) tocEl.classList.toggle('is-filtered-out', !visible);
        });
        clearButton.classList.toggle('is-active', activeTags.size > 0 || searchInput.value.trim().length > 0);
        countEl.textContent = `${countLabel}: ${visibleCount}`;
        updatePillAvailability();
    }

    searchInput.addEventListener('input', applyFilters);

    pills.forEach(pill => {
        pill.addEventListener('click', () => {
            const tag = pill.dataset.tag;
            if (activeTags.has(tag)) {
                activeTags.delete(tag);
                pill.classList.remove('active');
            } else {
                activeTags.add(tag);
                pill.classList.add('active');
            }
            applyFilters();
        });
    });

    clearButton.addEventListener('click', () => {
        activeTags.clear();
        searchInput.value = '';
        pills.forEach(pill => pill.classList.remove('active'));
        applyFilters();
    });
}

export async function renderProjectsPage(lang) {
    const root = document.getElementById('projects-root');
    if (!root) return;
    const projects = await loadData('./data/projects.json');
    root.classList.add('bento-grid');
    root.innerHTML = projects.map(p => projectCardHTML(p, lang)).join('');
    observeReveal(root);
    if (window.initSectionNav) window.initSectionNav();

    const filterRoot = document.getElementById('projects-filter-root');
    if (filterRoot) {
        filterRoot.innerHTML = filterPanelHTML(projects, lang);
        setupFilters(filterRoot, projects, lang);
    }

    return projects;
}

window.projectDetailHTML = projectDetailHTML;
