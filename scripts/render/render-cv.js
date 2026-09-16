import { loadData } from '../data-loader.js';

function citationsHTML(citations) {
    if (!citations) return '';
    return citations.map(c => ` <a href="${c.href}" target="_blank" class="tag">[${c.label}]</a>`).join('');
}

function bodyHTML(body) {
    if (body.type === 'paragraph') {
        return `<p>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${body.text}</p>`;
    }
    return `<ul>${body.items.map(i => `<li>${i}</li>`).join('')}</ul>`;
}

function entryHTML(entry) {
    const title = entry.title ? `<h3>${entry.title}${citationsHTML(entry.citations)}</h3>` : '';
    const right = entry.dateRange
        ? `<div class="cv-right"><h3>${entry.dateRange}</h3></div>`
        : `<div></div>`;
    return `
        <div>
            <div class="br-5"></div>
            <div class="layout-60-40">
                <div>
                    ${title}
                    ${bodyHTML(entry.body)}
                </div>
                ${right}
            </div>
            <div class="br-5"></div>
        </div>`;
}

function sectionHTML(section) {
    const entries = section.entries.map(entryHTML).join('');
    return `
        <div data-section-label="${section.title}">
            <h2>${section.title}</h2>
            <div class="br-3"></div>
            <hr>
            ${entries}
            <div class="br-5"></div>
        </div>`;
}

export async function renderCV(lang) {
    const root = document.getElementById('cv-root');
    if (!root) return;

    const data = await loadData('./data/cv.json');
    const cv = data[lang];

    const nameEl = document.getElementById('cv-name');
    const miniTitleEl = document.getElementById('cv-mini-title');
    const pdfLink = document.getElementById('cv-pdf-link');
    if (nameEl) nameEl.textContent = cv.name;
    if (miniTitleEl) miniTitleEl.innerHTML = `${cv.miniTitle} / <a href="mailto:${cv.email}" target="_blank">${cv.email}</a> / ${cv.phone}`;
    if (pdfLink) pdfLink.href = cv.pdfUrl;

    root.innerHTML = cv.sections.map(sectionHTML).join('');
    if (window.initSectionNav) window.initSectionNav();
}
