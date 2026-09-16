import { loadData } from '../data-loader.js';

function marqueeHTML(images) {
    const icons = images.map(src => `<img src="${src}" alt="">`).join('');
    return `
        <div class="skill-marquee">
            <div class="skill-marquee__track">${icons}${icons}</div>
        </div>`;
}

function panelBodyHTML(panel) {
    const paragraphs = panel.paragraphs.map(p => `<p>${p}</p><div class="br-3"></div>`).join('');

    let media = '';
    if (panel.singleImage) {
        media = `<div class="skill-single-image"><img src="${panel.singleImage}" alt=""></div><div class="br-3"></div>`;
    } else if (panel.images) {
        media = marqueeHTML(panel.images);
    }

    const more = panel.moreLink
        ? `<div class="more"><a href="${panel.moreLink.href}" target="_blank">${panel.moreLink.label}</a></div>`
        : '';

    return `${paragraphs}${media}${more}`;
}

function positionIndicator(tabsRoot, activeTab) {
    const indicator = tabsRoot.querySelector('.skill-tab-indicator');
    if (!indicator || !activeTab) return;
    indicator.style.width = `${activeTab.offsetWidth}px`;
    indicator.style.transform = `translateX(${activeTab.offsetLeft}px)`;
}

export async function renderSkills(lang) {
    const tabsRoot = document.getElementById('skills-tabs-root');
    const panelsRoot = document.getElementById('skills-panels-root');
    if (!tabsRoot || !panelsRoot) return;

    const data = await loadData('./data/skills.json');
    const panels = data[lang].panels;

    tabsRoot.innerHTML = panels
        .map((p, i) => `<button class="skill-tab${i === 0 ? ' active' : ''}" data-target="${p.key}">${p.label}</button>`)
        .join('') + '<span class="skill-tab-indicator"></span>';

    panelsRoot.innerHTML = panels
        .map((p, i) => `<div id="${p.key}" class="skill-panel${i === 0 ? ' active' : ''}">${panelBodyHTML(p)}</div>`)
        .join('');

    const tabs = tabsRoot.querySelectorAll('.skill-tab');
    positionIndicator(tabsRoot, tabs[0]);

    tabs.forEach(button => {
        button.addEventListener('click', () => {
            const target = button.dataset.target;
            tabs.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            panelsRoot.querySelectorAll('.skill-panel').forEach(panel => panel.classList.remove('active'));
            document.getElementById(target).classList.add('active');
            positionIndicator(tabsRoot, button);
        });
    });

    window.addEventListener('resize', () => {
        positionIndicator(tabsRoot, tabsRoot.querySelector('.skill-tab.active'));
    });
}
