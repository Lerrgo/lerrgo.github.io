import { planSwitch } from './plan-switch.js';
import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { colorOf } from '../palette.js';
import { openSheet } from '../sheet.js';
import { MONTHS_ES, formatDayMonth, formatShortDay, parseIso } from '../dates.js';
import { monthGrid, weekSpans } from '../timeline.js';
import { isQuiet, trackDrags } from '../drag-quiet.js';
import { taskCheck } from './task-check.js';

const MAX_CHIPS = 3;
const SWIPE_PX = 60;
const WEEKDAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const tasksOn = (tasks, space, day) =>
  tasks
    .filter((t) => t.space === space && t.dueDate === day)
    .sort((a, b) => Boolean(a.completedAt) - Boolean(b.completedAt) || (a.priority ?? 4) - (b.priority ?? 4) || (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99'));

function chip(task, actions) {
  const node = button(task.completedAt ? 'cal-chip is-done' : 'cal-chip', null, () => actions.openTaskSheet?.(task));
  node.dataset.taskId = task.id;
  node.style.setProperty('--prio', `var(--p${task.priority ?? 4})`);
  node.append(el('i', 'cal-chip__ring'), el('span', 'cal-chip__text', task.content));
  if (task.dueTime) node.append(el('small', 'cal-chip__time', task.dueTime));
  return node;
}

function dayCell(day, month, state, actions, lanes) {
  const cell = el('div', 'cal-day');
  cell.dataset.day = day;
  cell.style.setProperty('--lanes', String(lanes));
  const date = parseIso(day);
  if (date.getMonth() + 1 !== month) cell.classList.add('is-out');
  if ([0, 6].includes(date.getDay())) cell.classList.add('is-weekend');
  if (day === state.today) cell.classList.add('is-today');
  cell.append(el('span', 'cal-day__n', String(date.getDate())));
  const list = tasksOn(state.tasks, state.space, day);
  const items = el('div', 'cal-day__items');
  if (state.compact) {
    for (const task of list) {
      const dot = el('i', task.completedAt ? 'cal-dot is-done' : 'cal-dot');
      dot.style.setProperty('--prio', `var(--p${task.priority ?? 4})`);
      items.append(dot);
    }
  } else {
    for (const task of list.slice(0, MAX_CHIPS)) items.append(chip(task, actions));
    if (list.length > MAX_CHIPS) items.append(button('cal-more', `+${list.length - MAX_CHIPS} más`, () => actions.openDayList?.(day)));
  }
  const add = state.compact
    ? button('cal-day__new', null, () => actions.openDayList?.(day))
    : button('cal-day__new', null, () => actions.openTaskSheet?.(null, { due: day }));
  add.setAttribute('aria-label', state.compact ? `Ver el ${formatShortDay(day)}` : `Nueva tarea el ${formatShortDay(day)}`);
  cell.append(items, add);
  return cell;
}

function weekRow(week, month, state, actions) {
  const row = el('div', 'cal-week');
  const live = state.fronts.filter((f) => f.space === state.space);
  const { spans, more } = weekSpans(live, week);
  const bands = spans.reduce((max, s) => Math.max(max, s.lane + 1), 0);
  const lanes = bands + (more ? 1 : 0);
  for (const day of week) row.append(dayCell(day, month, state, actions, lanes));
  if (spans.length || more) {
    const layer = el('div', 'cal-spans');
    for (const span of spans) {
      const band = button('cal-span', span.front.name, () => actions.openFrontEditor?.(span.front));
      band.setAttribute('aria-label', `Editar fechas de ${span.front.name}`);
      band.style.gridColumn = `${span.from + 1} / ${span.to + 2}`;
      band.style.gridRow = String(span.lane + 1);
      band.style.setProperty('--c', colorOf(span.front.color));
      if (span.clipLeft) band.classList.add('clip-left');
      if (span.clipRight) band.classList.add('clip-right');
      layer.append(band);
    }
    if (more) {
      const extra = button('cal-more cal-more--fronts', `+${more} ${more === 1 ? 'frente' : 'frentes'}`, () => actions.openFrontList?.(week));
      extra.style.gridRow = String(bands + 1);
      layer.append(extra);
    }
    row.append(layer);
  }
  return row;
}

function attachSwipe(area, actions) {
  trackDrags(area.ownerDocument);
  let start = null;
  area.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY };
  }, { passive: true });
  area.addEventListener('pointerup', (e) => {
    if (!start || isQuiet(area.ownerDocument)) {
      start = null;
      return;
    }
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) actions.shiftCalendar?.(dx < 0 ? 1 : -1);
  }, { passive: true });
}

export function renderCalendar(container, state, actions) {
  const grid = monthGrid(state.today, state.calendarOffset ?? 0);
  const screen = el('section', state.compact ? 'cal is-compact' : 'cal');
  const head = el('div', 'cal__head');
  head.append(planSwitch('calendario', actions.setPlanView), el('h2', 'cal__title', `${capital(MONTHS_ES[grid.month - 1])} ${grid.year}`));
  const navs = el('div', 'gantt__navs');
  if ((state.calendarOffset ?? 0) !== 0) navs.append(button('week__today', 'Hoy', () => actions.shiftCalendar?.(0)));
  const prev = button('icon-btn cal__prev', null, () => actions.shiftCalendar?.(-1));
  prev.setAttribute('aria-label', 'Mes anterior');
  prev.append(icon('chevron-left', 18));
  const next = button('icon-btn cal__next', null, () => actions.shiftCalendar?.(1));
  next.setAttribute('aria-label', 'Mes siguiente');
  next.append(icon('chevron-right', 18));
  navs.append(prev, next);
  head.append(navs);
  const days = el('div', 'cal__weekdays');
  for (const label of WEEKDAYS) days.append(el('span', null, label));
  const body = el('div', 'cal__body');
  for (const week of grid.weeks) body.append(weekRow(week, grid.month, state, actions));
  attachSwipe(body, actions);
  screen.append(head, days, body);
  container.replaceChildren(screen);
}

export function openDayList(day, tasks, { actions, openSheetFn = openSheet }) {
  const list = el('div', 'day-list');
  for (const task of tasks) {
    const row = el('div', task.completedAt ? 'task-row is-done' : 'task-row');
    row.dataset.taskId = task.id;
    row.append(el('span', 'task-row__grip'), taskCheck(task, actions), button('task-row__text', task.content, () => {
      sheet.close();
      actions.openTaskSheet?.(task);
    }), el('span', 'task-row__time', task.dueTime ?? ''), el('i', 'task-row__dot is-empty'));
    list.append(row);
  }
  const sheet = openSheetFn({ title: formatShortDay(day), content: list });
  return sheet;
}

export function openFrontList(fronts, { openSheetFn = openSheet } = {}) {
  const list = el('div', 'day-list');
  for (const front of fronts) {
    const row = el('div', 'front-option');
    row.style.setProperty('--c', colorOf(front.color));
    row.textContent = `${front.name} - ${formatDayMonth(front.startDate)}${front.endDate && front.endDate !== front.startDate ? ` a ${formatDayMonth(front.endDate)}` : ''}`;
    list.append(row);
  }
  return openSheetFn({ title: 'Frentes de la semana', content: list });
}

export function tasksOfDay(tasks, space, day) {
  return tasksOn(tasks, space, day);
}
