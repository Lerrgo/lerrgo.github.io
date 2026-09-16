import { loadData } from '../data-loader.js';

function marqueeHTML(images) {
    const items = images
        .map(img => `
            <div class="skill-marquee__item">
                <img src="${img.src}" alt="">
                <span>${img.label}</span>
            </div>`)
        .join('');
    return `
        <div class="skill-marquee">
            <div class="skill-marquee__track">${items}${items}${items}${items}</div>
        </div>`;
}

function panelBodyHTML(panel) {
    const paragraphs = panel.paragraphs.map(p => `<p>${p}</p><div class="br-3"></div>`).join('');
    const more = panel.moreLink
        ? `<div class="more"><a href="${panel.moreLink.href}" target="_blank">${panel.moreLink.label}</a></div>`
        : '';

    if (panel.singleImage) {
        return `
            <div class="skill-split">
                <div class="skill-split__text">${paragraphs}</div>
                <div class="skill-split__media">
                    <div class="skill-single-image"><img src="${panel.singleImage}" alt=""></div>
                    ${more}
                </div>
            </div>`;
    }

    const media = panel.images ? marqueeHTML(panel.images) : '';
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
    const panelsData = data[lang].panels;

    tabsRoot.innerHTML = panelsData
        .map(p => `<button class="skill-tab" data-target="${p.key}">${p.label}</button>`)
        .join('') + '<span class="skill-tab-indicator"></span>';

    panelsRoot.innerHTML = panelsData
        .map(p => `<div id="${p.key}" class="skill-panel">${panelBodyHTML(p)}</div>`)
        .join('');

    const tabs = tabsRoot.querySelectorAll('.skill-tab');
    const panels = panelsRoot.querySelectorAll('.skill-panel');
    let hasTransitionedOnce = false;

    function setActive(index) {
        panels.forEach((panel, i) => {
            const isActive = i === index;
            panel.classList.toggle('active', isActive);
            const track = panel.querySelector('.skill-marquee__track');
            if (!track) return;

            if (!isActive) {
                track.style.animationPlayState = 'paused';
                return;
            }

            if (hasTransitionedOnce) {
                track.style.animationPlayState = 'paused';
                const resume = (e) => {
                    if (e.target !== panel || e.propertyName !== 'transform') return;
                    track.style.animationPlayState = 'running';
                    panel.removeEventListener('transitionend', resume);
                };
                panel.addEventListener('transitionend', resume);
            } else {
                track.style.animationPlayState = 'running';
            }
        });
        tabs.forEach((tab, i) => tab.classList.toggle('active', i === index));
        positionIndicator(tabsRoot, tabs[index]);
        hasTransitionedOnce = true;
    }

    tabs.forEach((button, i) => {
        button.addEventListener('click', () => setActive(i));
    });

    setActive(0);

    window.addEventListener('resize', () => {
        const activeIndex = [...tabs].findIndex(tab => tab.classList.contains('active'));
        positionIndicator(tabsRoot, tabs[activeIndex]);
    });
}
