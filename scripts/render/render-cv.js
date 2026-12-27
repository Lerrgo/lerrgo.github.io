import { loadData } from '../data-loader.js';

function citationsHTML(citations) {
    if (!citations) return '';
    return citations.map(c => ` <a href="${c.href}" target="_blank" class="tag">[${c.label}]</a>`).join('');
}

function chipsHTML(entry) {
    if (entry.body.type !== 'list') return '';
    return entry.body.items.map(item => `<span class="cv-chip">${item}</span>`).join('');
}

function bodyHTML(body) {
    if (body.type === 'paragraph') {
        return `<p>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${body.text}</p>`;
    }
    return `<ul>${body.items.map(i => `<li>${i}</li>`).join('')}</ul>`;
}

function timelineEntryHTML(entry) {
    const title = entry.title ? `<h3>${entry.title}${citationsHTML(entry.citations)}</h3>` : '';
    const date = entry.dateRange ? `<span class="cv-timeline__date">${entry.dateRange}</span>` : '';
    return `
        <div class="cv-timeline__item">
            <div class="cv-timeline__rail">
                <span class="cv-timeline__dot"></span>
            </div>
            <div class="cv-timeline__content">
                ${date}
                ${title}
                ${bodyHTML(entry.body)}
            </div>
        </div>`;
}

function chipsEntryHTML(entry) {
    const title = entry.title ? `<h3>${entry.title}</h3>` : '';
    return `
        <div class="cv-chips-group">
            ${title}
            <div class="cv-chips">${chipsHTML(entry)}</div>
        </div>`;
}

function sectionHTML(section) {
    const isChips = section.display === 'chips';
    const entries = section.entries
        .map(isChips ? chipsEntryHTML : timelineEntryHTML)
        .join('');
    return `
        <div data-section-label="${section.title}">
            <h2>${section.title}</h2>
            <div class="br-3"></div>
            <hr>
            <div class="br-5"></div>
            ${isChips ? `<div class="cv-chips-section">${entries}</div>` : `<div class="cv-timeline">${entries}</div>`}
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

    const profile = cv.profile ? `<p class="cv-profile">${cv.profile}</p>` : '';
    root.innerHTML = profile + cv.sections.map(sectionHTML).join('');
    if (window.initSectionNav) window.initSectionNav();
}
