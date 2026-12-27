import { el, captureFocus, restoreFocus } from '../dom.js';
import { renderFrontsColumn } from './fronts-column.js';
import { renderCenter } from './center.js';
import { renderWeek } from './week.js';
import { renderMedia } from './media-card.js';

const COLUMNS = ['col--fronts', 'col--center', 'col--side'];

export function renderHoy(container, state, actions) {
  const scroll = COLUMNS.map((name) => container.querySelector(`.${name}`)?.scrollTop ?? 0);
  const focus = captureFocus(container);
  const right = el('aside', 'col col--side');
  right.append(renderWeek(state, actions), renderMedia(state.media));
  const screen = el('div', 'hoy');
  screen.append(renderFrontsColumn(state, actions), renderCenter(state, actions), right);
  container.replaceChildren(screen);
  COLUMNS.forEach((name, i) => {
    const col = screen.querySelector(`.${name}`);
    if (col && scroll[i]) col.scrollTop = scroll[i];
  });
  restoreFocus(screen, focus);
  return screen;
}
