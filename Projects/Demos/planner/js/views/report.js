import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { colorOf } from '../palette.js';
import { EMPTY_DONE, EMPTY_PENDING, dayLabel, movesLabel, pendingDate, reportPeriod } from '../report-text.js';
import { MONTHS_ES, parseIso } from '../dates.js';

const dayMonth = (iso) => `${parseIso(iso).getDate()} ${MONTHS_ES[parseIso(iso).getMonth()].slice(0, 3)}`;

const MODES = [['semana', 'Semana'], ['mes', 'Mes']];

function frontHead(front, extra, actions) {
  const head = el('div', 'report__front-head');
  const dot = el('i', 'report__dot');
  dot.style.setProperty('--c', colorOf(front.color));
  if (front.status === 'archivado') head.append(dot, el('span', 'report__front-name', front.name), el('span', 'report__tag', 'archivado'));
  else head.append(dot, button('report__front-name', front.name, () => actions.openFrontFromGantt?.(front.id)));
  if (extra) head.append(extra);
  return head;
}

function doneSection(done, actions) {
  const box = el('section', 'report__section report__done');
  box.append(el('h3', 'report__title', 'Lo que hice'));
  if (!done.fronts.length && !done.loose.length) {
    box.append(el('p', 'report__empty', EMPTY_DONE));
    return box;
  }
  const item = (text, kind) => {
    const li = el('li', `report__item report__item--${kind}`);
    li.append(icon('check', 12), el('span', 'report__item-text', text));
    return li;
  };
  for (const front of done.fronts) {
    const group = el('div', 'report__front');
    group.append(frontHead(front, el('span', 'report__moves', movesLabel(front.moves)), actions));
    const list = el('ul', 'report__items');
    for (const task of front.tasks) list.append(item(task.content, 'task'));
    for (const step of front.steps) list.append(item(`Paso: ${step.text}`, 'step'));
    group.append(list);
    if (front.resume) group.append(el('p', 'report__resume', `Quedé en: ${front.resume.text}`));
    box.append(group);
  }
  if (done.loose.length) {
    const group = el('div', 'report__front');
    group.append(el('p', 'report__loose', 'Sin frente'));
    const list = el('ul', 'report__items');
    for (const task of done.loose) list.append(item(task.content, 'task'));
    group.append(list);
    box.append(group);
  }
  return box;
}

function pendingItem(task, actions) {
  const li = el('li', task.overdue ? 'report__item report__item--open is-overdue' : 'report__item report__item--open');
  li.dataset.taskId = task.id;
  const ring = el('i', 'report__ring');
  ring.style.setProperty('--prio', `var(--p${task.priority ?? 4})`);
  li.append(ring, button('report__item-text', task.content, () => actions.openReportTask?.(task.id)));
  const when = pendingDate(task);
  if (when) li.append(el('small', 'report__when', when));
  return li;
}

function pendingSection(pending, actions) {
  const box = el('section', 'report__section report__pending');
  box.append(el('h3', 'report__title', 'Pendiente'));
  if (!pending.fronts.length && !pending.loose.length) {
    box.append(el('p', 'report__empty', EMPTY_PENDING));
    return box;
  }
  for (const front of pending.fronts) {
    const group = el('div', 'report__front');
    group.append(frontHead(front, front.endDate ? el('span', 'report__moves', `entrega ${dayLabel(front.endDate)}`) : null, actions));
    if (front.next) group.append(el('p', 'report__next', `Siguiente: ${front.next.label}`));
    const list = el('ul', 'report__items');
    for (const task of front.tasks) list.append(pendingItem(task, actions));
    group.append(list);
    box.append(group);
  }
  if (pending.loose.length) {
    const group = el('div', 'report__front');
    group.append(el('p', 'report__loose', 'Sin frente'));
    const list = el('ul', 'report__items');
    for (const task of pending.loose) list.append(pendingItem(task, actions));
    group.append(list);
    box.append(group);
  }
  return box;
}

export function renderReport(container, state, actions) {
  const mode = state.reportMode ?? 'semana';
  const offset = state.reportOffset ?? 0;
  const period = reportPeriod(mode, state.today, offset);
  const screen = el('section', 'report');
  const head = el('div', 'report__head');
  const seg = el('div', 'segmented report__modes');
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', 'Periodo');
  for (const [key, label] of MODES) {
    const b = button('segmented__btn', label, () => actions.setReportMode?.(key));
    b.dataset.mode = key;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(key === mode));
    seg.append(b);
  }
  const navs = el('div', 'gantt__navs');
  navs.append(el('span', 'report__period', period.label));
  if (offset !== 0) navs.append(button('week__today', 'Hoy', () => actions.shiftReport?.(0)));
  const prev = button('icon-btn report__prev-page', null, () => actions.shiftReport?.(-1));
  prev.setAttribute('aria-label', mode === 'mes' ? 'Mes anterior' : 'Semana anterior');
  prev.append(icon('chevron-left', 18));
  const next = button('icon-btn report__next-page', null, () => actions.shiftReport?.(1));
  next.setAttribute('aria-label', mode === 'mes' ? 'Mes siguiente' : 'Semana siguiente');
  next.append(icon('chevron-right', 18));
  navs.append(prev, next);
  const copy = button('btn-ghost report__copy', null, () => actions.copyReport?.());
  copy.append(icon('copy', 16), el('span', null, 'Copiar'));
  head.append(seg, navs, copy);
  const body = el('div', 'report__body');
  const scroll = container.querySelector('.report__body')?.scrollTop ?? 0;
  if (state.report && state.reportStatus === 'offline') screen.classList.add('is-stale');
  if (state.report) body.append(doneSection(state.report.done, actions), pendingSection(state.report.pending, actions));
  else body.append(el('p', 'report__empty', state.reportStatus === 'offline' ? 'Sin conexión. El reporte necesita el servidor.' : 'Cargando el reporte.'));
  screen.append(head);
  if (state.report && state.reportStatus === 'offline') screen.append(el('p', 'report__stale', state.reportFrom ? `Sin conexión. Se muestra el último reporte cargado, del ${dayMonth(state.reportFrom.from)} al ${dayMonth(state.reportFrom.to)}.` : 'Sin conexión. Se muestra el último reporte cargado.'));
  screen.append(body);
  container.replaceChildren(screen);
  if (scroll) body.scrollTop = scroll;
}
