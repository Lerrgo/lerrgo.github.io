import { loadData } from '../data-loader.js';

function panelBodyHTML(panel) {
    const paragraphs = panel.paragraphs.map(p => `<p>${p}</p><div class="br-3"></div>`).join('');

    let media = '';
    if (panel.singleImage) {
        media = `<div class="skill-single-image"><img src="${panel.singleImage}" alt=""></div><div class="br-3"></div>`;
    } else if (panel.images) {
        media = `<div class="skill-images">${panel.images.map(src => `<img src="${src}" alt="">`).join('')}</div>`;
    }

    const more = panel.moreLink
        ? `<div class="more"><a href="${panel.moreLink.href}" target="_blank">${panel.moreLink.label}</a></div>`
        : '';

    return `${paragraphs}${media}${more}`;
}

export async function renderSkills(lang) {
    const tabsRoot = document.getElementById('skills-tabs-root');
    const panelsRoot = document.getElementById('skills-panels-root');
    if (!tabsRoot || !panelsRoot) return;

    const data = await loadData('./data/skills.json');
    const panels = data[lang].panels;

    tabsRoot.innerHTML = panels
        .map((p, i) => `<button class="skill-tab${i === 0 ? ' active' : ''}" data-target="${p.key}">${p.label}</button>`)
        .join('');

    panelsRoot.innerHTML = panels
        .map((p, i) => `<div id="${p.key}" class="skill-panel${i === 0 ? ' active' : ''}">${panelBodyHTML(p)}</div>`)
        .join('');

    tabsRoot.querySelectorAll('.skill-tab').forEach(button => {
        button.addEventListener('click', () => {
            const target = button.dataset.target;
            tabsRoot.querySelectorAll('.skill-tab').forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            panelsRoot.querySelectorAll('.skill-panel').forEach(panel => panel.classList.remove('active'));
            document.getElementById(target).classList.add('active');
        });
    });
}
