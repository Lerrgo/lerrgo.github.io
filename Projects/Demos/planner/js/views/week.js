import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { colorOf } from '../palette.js';
import { MONTHS_ES, addDaysIso, parseIso, weekStartIso } from '../dates.js';
import { isLive, weekBars } from '../derive.js';

const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const SWIPE_PX = 40;

function rangeLabel(start) {
  const a = parseIso(start);
  const b = parseIso(addDaysIso(start, 6));
  const month = (d) => MONTHS_ES[d.getMonth()].slice(0, 3);
  return a.getMonth() === b.getMonth() ? `${a.getDate()}-${b.getDate()} ${month(b)}` : `${a.getDate()} ${month(a)} - ${b.getDate()} ${month(b)}`;
}

function titleFor(offset) {
  if (offset === 1) return 'Próxima semana';
  if (offset === -1) return 'Semana pasada';
  return 'Semana';
}

function attachSwipe(grid, shiftWeek) {
  let start = null;
  grid.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY };
  }, { passive: true });
  grid.addEventListener('pointerup', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) shiftWeek(dx < 0 ? 1 : -1);
  }, { passive: true });
  grid.addEventListener('pointercancel', () => {
    start = null;
  }, { passive: true });
}

export function renderWeek(state, actions = {}) {
  const offset = state.weekOffset ?? 0;
  const ref = addDaysIso(state.today, offset * 7);
  const start = weekStartIso(ref);
  const shiftWeek = actions.shiftWeek ?? (() => {});
  const fronts = state.fronts.filter((f) => f.space === state.space && isLive(f));
  const box = el('section', 'week');

  const head = el('div', 'week__head');
  const title = button('col-label week__title', null, () => actions.openGanttAt?.(offset));
  title.setAttribute('aria-label', 'Abrir esta semana en el Gantt');
  title.append(el('b', null, titleFor(offset)), el('span', null, rangeLabel(start)));
  const nav = el('div', 'week__navs');
  const prev = button('icon-btn week__nav week__nav--prev', null, () => shiftWeek(-1));
  prev.setAttribute('aria-label', 'Semana anterior');
  prev.append(icon('chevron-left', 18));
  const next = button('icon-btn week__nav week__nav--next', null, () => shiftWeek(1));
  next.setAttribute('aria-label', 'Semana siguiente');
  next.append(icon('chevron-right', 18));
  if (offset !== 0) nav.append(button('week__today', 'Hoy', () => shiftWeek(0)));
  nav.append(prev, next);
  head.append(title, nav);

  const grid = el('div', 'week__grid');
  if (state.weekDir) grid.classList.add(state.weekDir > 0 ? 'slide-next' : 'slide-prev');
  LETTERS.forEach((letter, i) => {
    const iso = addDaysIso(start, i);
    const col = el('div', 'week__day', `${letter} ${parseIso(iso).getDate()}`);
    col.style.gridColumn = String(i + 1);
    if (i >= 5) col.classList.add('is-weekend');
    if (iso === state.today) col.classList.add('is-today');
    grid.append(col);
  });
  for (const bar of weekBars(fronts, state.tasks, ref)) {
    const front = fronts.find((f) => f.id === bar.frontId);
    const node = el('div', 'week__bar');
    node.style.gridColumn = `${bar.from + 1} / ${bar.to + 2}`;
    node.style.gridRow = String(bar.lane + 2);
    node.style.setProperty('--c', colorOf(bar.color));
    node.append(el('span', 'week__bar-label', front?.name ?? ''));
    grid.append(node);
  }
  attachSwipe(grid, shiftWeek);
  box.append(head, grid);
  return box;
}
