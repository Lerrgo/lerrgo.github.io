import { planSwitch } from './plan-switch.js';
import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { colorOf } from '../palette.js';
import { MONTHS_ES, addDaysIso, parseIso } from '../dates.js';
import { columnsFor, dayWeights, ganttLength, ganttRows, pageRange, placeBar, taskSpan } from '../timeline.js';
import { isQuiet, trackDrags } from '../drag-quiet.js';

const ZOOM_LABELS = [['dias', 'Días'], ['semanas', 'Semanas'], ['meses', 'Meses']];
const SWIPE_GRACE_MS = 400;
let swipedAt = 0;
const SWIPE_PX = 60;
const short = (iso) => `${parseIso(iso).getDate()} ${MONTHS_ES[parseIso(iso).getMonth()].slice(0, 3)}`;
const isWeekend = (iso) => [0, 6].includes(parseIso(iso).getDay());
const column = (bar) => `${bar.fromDay + 1} / ${bar.toDay + 2}`;

function template(zoom, range) {
  return dayWeights(zoom, range).map((w) => `minmax(0, ${w}fr)`).join(' ');
}

function head(state, range, actions) {
  const box = el('div', 'gantt__head');
  const zoom = el('div', 'segmented gantt__zoom');
  zoom.setAttribute('role', 'radiogroup');
  zoom.setAttribute('aria-label', 'Zoom');
  for (const [key, label] of ZOOM_LABELS) {
    const b = button('segmented__btn', label, () => actions.setGanttZoom?.(key));
    b.dataset.zoom = key;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(key === state.ganttZoom));
    zoom.append(b);
  }
  const navs = el('div', 'gantt__navs');
  const prev = button('icon-btn gantt__prev', null, () => actions.shiftGantt?.(-1));
  prev.setAttribute('aria-label', 'Página anterior');
  prev.append(icon('chevron-left', 18));
  const next = button('icon-btn gantt__next', null, () => actions.shiftGantt?.(1));
  next.setAttribute('aria-label', 'Página siguiente');
  next.append(icon('chevron-right', 18));
  navs.append(el('span', 'gantt__range', `${short(range.start)} - ${short(range.end)}`));
  if ((state.ganttOffset ?? 0) !== 0) navs.append(button('week__today gantt__today-btn', 'Hoy', () => actions.shiftGantt?.(0)));
  navs.append(prev, next);
  box.append(planSwitch('gantt', actions.setPlanView), zoom, navs);
  return box;
}

function nameCell(row, actions, folded) {
  const cell = el('div', `gantt__row gantt__row--${row.kind}`);
  if (row.kind === 'front') {
    const chev = button('gantt__chev', null, () => actions.toggleGanttFold?.(row.front.id));
    chev.setAttribute('aria-label', folded ? `Desplegar ${row.front.name}` : `Plegar ${row.front.name}`);
    chev.append(icon(folded ? 'chevron-right' : 'chevron-down', 14));
    const dot = el('i', 'gantt__dot');
    dot.style.setProperty('--c', colorOf(row.front.color));
    cell.append(chev, dot, button('gantt__name gantt__name--front', row.front.name, () => actions.openFrontFromGantt?.(row.front.id)));
    if (row.undated) cell.append(el('small', 'gantt__undated', `${row.undated} sin fecha`));
  } else if (row.kind === 'task') {
    cell.append(button('gantt__name gantt__name--task', row.task.content, () => actions.openTaskSheet?.(row.task)));
  } else {
    cell.append(el('span', 'gantt__name gantt__name--group', 'Sin frente'));
  }
  return cell;
}

function clipMarks(bar, bounds) {
  for (const [side, on] of [['left', bounds.clipLeft], ['right', bounds.clipRight]]) {
    if (!on) continue;
    bar.classList.add(`clip-${side}`);
    const mark = el('span', `gbar__clip gbar__clip--${side}`);
    mark.append(icon(`chevron-${side}`, 10));
    bar.append(mark);
  }
}

function tappable(bar, label, onTap) {
  bar.setAttribute('role', 'button');
  bar.setAttribute('tabindex', '0');
  bar.setAttribute('aria-label', label);
  bar.addEventListener('click', () => {
    if (isQuiet(bar.ownerDocument) || Date.now() - swipedAt < SWIPE_GRACE_MS) return;
    onTap();
  });
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onTap();
  });
}

function taskBar(row, range, state, actions) {
  const span = row.overdue ? row.span : taskSpan(row.task);
  const bounds = placeBar(span, range);
  if (!bounds) return null;
  const front = state.fronts.find((f) => f.id === row.task.frontId);
  const bar = el('div', 'gbar gbar--task');
  bar.dataset.taskId = row.task.id;
  bar.style.gridColumn = column(bounds);
  bar.style.setProperty('--c', front ? colorOf(front.color) : 'var(--p4)');
  bar.style.setProperty('--prio', `var(--p${row.task.priority ?? 4})`);
  clipMarks(bar, bounds);
  if (row.overdue) bar.classList.add('is-overdue');
  if (row.task.completedAt) {
    bar.classList.add('is-done');
    const check = el('span', 'gbar__check');
    check.append(icon('check', 10));
    bar.append(check);
  }
  tappable(bar, row.task.content, () => actions.openTaskSheet?.(row.task));
  return bar;
}

function frontBar(row, range, actions) {
  const bounds = placeBar(row.span, range);
  if (!bounds) return null;
  const bar = el('div', 'gbar gbar--front');
  bar.dataset.frontId = row.front.id;
  bar.style.gridColumn = column(bounds);
  bar.style.setProperty('--c', colorOf(row.front.color));
  if (row.span.derived) bar.classList.add('is-derived');
  clipMarks(bar, bounds);
  tappable(bar, `Editar fechas de ${row.front.name}`, () => actions.openFrontEditor?.(row.front));
  return bar;
}

function lane(row, range, state, actions, cols) {
  const box = el('div', `gantt__lane gantt__lane--${row.kind}`);
  box.style.gridTemplateColumns = cols;
  if (row.kind === 'front') {
    box.dataset.frontId = row.front.id;
    const bar = row.span ? frontBar(row, range, actions) : null;
    if (bar) box.append(bar);
    else if (!row.span) {
      for (const day of range.days) {
        const slot = button('gantt__slot', null, () => actions.planFront?.(row.front, { startDate: day, endDate: day }));
        slot.dataset.day = day;
        slot.setAttribute('aria-label', `Poner ${row.front.name} el ${short(day)}`);
        box.append(slot);
      }
    }
  } else if (row.kind === 'task') {
    const bar = taskBar(row, range, state, actions);
    if (bar) box.append(bar);
  }
  return box;
}

function attachSwipe(area, actions, doc) {
  trackDrags(doc);
  let start = null;
  area.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY };
  }, { passive: true });
  area.addEventListener('pointerup', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (isQuiet(doc)) return;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swipedAt = Date.now();
      actions.shiftGantt?.(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
  area.addEventListener('pointercancel', () => {
    start = null;
  });
}

export function renderGantt(container, state, actions) {
  const zoom = state.ganttZoom ?? 'semanas';
  const viewport = container.ownerDocument?.defaultView?.innerWidth ?? 1024;
  const range = pageRange(zoom, state.today, state.ganttOffset ?? 0, ganttLength(zoom, viewport));
  const folded = state.ganttFolded ?? {};
  const rows = ganttRows(state, range, state.today, folded);
  const cols = template(zoom, range);
  const screen = el('section', 'gantt');
  screen.dataset.length = String(range.days.length);
  const body = el('div', 'gantt__body');
  const names = el('div', 'gantt__names');
  names.append(el('div', 'gantt__corner'));
  const timeline = el('div', 'gantt__timeline');

  const header = el('div', 'gantt__header');
  header.style.gridTemplateColumns = cols;
  columnsFor(zoom, range, state.today).forEach((col, i) => {
    const cell = el('div', 'gantt__col');
    cell.append(el('span', 'gantt__top', col.top), el('span', 'gantt__bottom', col.bottom));
    cell.style.gridColumn = zoom === 'meses' ? `${i * 7 + 1} / span ${col.days}` : String(i + 1);
    if (col.weekend) cell.classList.add('is-weekend');
    if (col.today) cell.classList.add('is-today');
    header.append(cell);
  });

  const overlay = el('div', 'gantt__overlay');
  overlay.style.gridTemplateColumns = cols;
  range.days.forEach((day, i) => {
    if (zoom !== 'meses' && isWeekend(day)) {
      const shade = el('i', 'gantt__weekend');
      shade.style.gridColumn = String(i + 1);
      overlay.append(shade);
    }
    if (day === state.today) {
      const line = el('i', 'gantt__todayline');
      line.style.gridColumn = String(i + 1);
      overlay.append(line);
    }
  });

  const lanes = el('div', 'gantt__lanes');
  for (const row of rows) {
    names.append(nameCell(row, actions, Boolean(row.kind === 'front' && folded[row.front.id])));
    lanes.append(lane(row, range, state, actions, cols));
  }
  timeline.append(header, overlay, lanes);
  attachSwipe(timeline, actions, container.ownerDocument);
  body.append(names, timeline);
  screen.append(head(state, range, actions), body);
  container.replaceChildren(screen);
}
