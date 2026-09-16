import { loadData } from '../data-loader.js';

function tagsHTML(tags, className, limit) {
    const shown = limit ? tags.slice(0, limit) : tags;
    let html = shown.map(t => `<p class="${className}">${t}</p>`).join('');
    if (limit && tags.length > limit) html += `<p class="${className}">[...]</p>`;
    return html;
}

function citationsHTML(citations) {
    return citations.map(c => ` <a href="${c.href}" target="_blank" class="tag">[${c.label}]</a>`).join('');
}

export function projectCardHTML(project, lang) {
    const t = project[lang];
    const projectsPage = lang === 'es' ? './proyectos-es.html' : './projects-en.html';
    const viewLabel = lang === 'es' ? 'Ver proyecto' : 'View project';
    return `
        <div class="project">
            <img src="${project.image}" class="project-img clickable" alt="">
            <div class="br-3"></div>
            <h3 class="project-title">${t.title}</h3>
            <div class="br-1"></div>
            <div class="tags">${tagsHTML(t.tags, 'tag', 3)}</div>
            <div class="br-1"></div>
            <p class="project-description">${t.homeSummary || t.paragraphs[0]}</p>
            <div class="br-3"></div>
            <div class="project-button">
                <a href="${projectsPage}#${project.id}" class="primary-button mini">${viewLabel}</a>
            </div>
        </div>`;
}

export function projectDetailHTML(project, lang) {
    const t = project[lang];
    const citations = t.citations.length ? citationsHTML(t.citations) : '';
    const paragraphs = t.paragraphs
        .map((p, i, arr) => `<p>${p}</p><div class="${i === arr.length - 1 ? 'br-7' : 'br-3'}"></div>`)
        .join('');
    return `
        <div class="page-project" id="${project.id}">
            <h1>${t.title}${citations}</h1>
            <div class="tags">${tagsHTML(t.tags, 'tag-project')}</div>
            <div class="br-3"></div>
            ${paragraphs}
            <div class="page-project-img">
                <div class="img-wrapper">
                    <img src="${project.image}" alt="" class="clickable">
                </div>
            </div>
        </div>`;
}

export async function renderProjectsPage(lang) {
    const root = document.getElementById('projects-root');
    if (!root) return;
    const projects = await loadData('./data/projects.json');
    root.innerHTML = projects
        .map(p => projectDetailHTML(p, lang))
        .join('<div class="br-9"></div><hr><div class="br-9"></div>');
}
