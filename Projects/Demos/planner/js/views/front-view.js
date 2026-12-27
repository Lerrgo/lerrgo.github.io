import { el, button, captureFocus, restoreFocus } from '../dom.js';
import { colorOf } from '../palette.js';
import { formatShortDay } from '../dates.js';
import { frontProgress, isLive } from '../derive.js';
import { renderFrontsColumn } from './fronts-column.js';
import { renderStepsList } from './steps-list.js';
import { renderContext } from './context-tabs.js';
import { frontActions, resumeNote } from './note-card.js';
import { icon } from '../icons.js';

const STATUS = { activo: 'activo', pausa: 'en pausa', archivado: 'archivado' };
const COLUMNS = ['col--fronts', 'col--center', 'col--side'];

function datesText(front) {
  if (front.startDate && front.endDate) return `${formatShortDay(front.startDate)} a ${formatShortDay(front.endDate)}`;
  if (front.endDate) return `entrega ${formatShortDay(front.endDate)}`;
  if (front.startDate) return `desde ${formatShortDay(front.startDate)}`;
  return 'sin fechas';
}

const isPhone = (doc) => Boolean(doc.defaultView?.matchMedia?.('(max-width: 700px)').matches);

let menuFor = null;
let dropMenu = null;

function frontSwitch(front, state, actions) {
  const wrap = el('div', 'front-head__pick');
  const toggle = button('front-head__switch', null, () => {
    if (!isPhone(wrap.ownerDocument)) return;
    if (wrap.querySelector('.front-menu')) close();
    else open();
  });
  toggle.setAttribute('aria-haspopup', 'menu');
  if (state.focus) {
    toggle.inert = true;
    toggle.setAttribute('inert', '');
  }
  toggle.setAttribute('aria-expanded', 'false');
  toggle.append(el('h2', 'front-head__name', front.name), icon('chevron-down', 18));
  wrap.append(toggle);
  let onDoc = null;
  function detach() {
    if (onDoc) {
      wrap.ownerDocument.removeEventListener('pointerdown', onDoc, true);
      wrap.ownerDocument.removeEventListener('keydown', onDoc, true);
      onDoc = null;
    }
    if (dropMenu === detach) dropMenu = null;
  }
  function close() {
    wrap.querySelector('.front-menu')?.remove();
    toggle.setAttribute('aria-expanded', 'false');
    menuFor = null;
    detach();
  }
  function open() {
    const menu = el('div', 'front-menu');
    menu.setAttribute('role', 'menu');
    const live = state.fronts.filter((f) => f.space === state.space && isLive(f));
    for (const f of live) {
      const item = button('front-menu__item', f.name, () => {
        close();
        if (f.id !== front.id) actions.selectFront?.(f.id);
      });
      item.setAttribute('role', 'menuitem');
      item.style.setProperty('--c', colorOf(f.color));
      if (f.id === front.id) item.setAttribute('aria-current', 'true');
      menu.append(item);
    }
    wrap.append(menu);
    toggle.setAttribute('aria-expanded', 'true');
    menuFor = front.id;
    dropMenu = detach;
    onDoc = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !wrap.contains(e.target)) close();
    };
    wrap.ownerDocument.addEventListener('pointerdown', onDoc, true);
    wrap.ownerDocument.addEventListener('keydown', onDoc, true);
  }
  dropMenu?.();
  if (menuFor === front.id && isPhone(wrap.ownerDocument) && !state.focus) open();
  else menuFor = null;
  return wrap;
}

function header(front, state, actions) {
  const { done, total } = frontProgress(front, state.tasks, state.steps ?? []);
  const head = el('header', 'front-head');
  const title = el('div', 'front-head__title');
  const dot = el('i', 'front-head__dot');
  dot.style.setProperty('--c', colorOf(front.color));
  const diagrams = button('link-btn front-head__diagrams', 'Diagramas', () => actions.openDiagramsFor?.(front.id));
  title.append(dot, frontSwitch(front, state, actions), diagrams);
  const space = front.space === 'personal' ? 'Personal' : 'Trabajo';
  const meta = el('p', 'front-head__meta', [space, STATUS[front.status] ?? front.status, `${done}/${total}`, datesText(front)].join(' - '));
  const actionsBox = frontActions(front, actions);
  actionsBox.classList.add('front-head__actions');
  if (!state.focus && front.status !== 'archivado') {
    const focus = button('icon-btn focus-btn', null, () => actions.openFocusSheet?.(front));
    focus.setAttribute('aria-label', 'Foco');
    focus.append(icon('timer', 16), el('span', 'focus-btn__label', 'Foco'));
    actionsBox.prepend(focus);
  }
  head.append(title, actionsBox, meta);
  return head;
}

function workColumn(front, state, actions) {
  const col = el('section', 'col col--center front-work');
  col.append(header(front, state, actions), resumeNote(front, state));
  const history = state.detail?.[front.id]?.history ?? [];
  if (history.length) {
    const label = history.length === 1 ? '1 nota anterior' : `${history.length} notas anteriores`;
    col.append(button('link-btn', label, () => actions.openHistory(front)));
  }
  const steps = (state.steps ?? []).filter((s) => s.frontId === front.id);
  col.append(renderStepsList(steps, { ...actions, frontId: front.id, foundStepId: state.foundStepId ?? null, chooseChecklist: front.status === 'archivado' ? null : actions.chooseChecklist }));
  return col;
}

export function renderFrontView(container, state, actions) {
  const scroll = COLUMNS.map((name) => container.querySelector(`.${name}`)?.scrollTop ?? 0);
  const focus = captureFocus(container);
  const fronts = state.fronts.filter((f) => f.space === state.space && isLive(f));
  const front = fronts.find((f) => f.id === state.selectedFrontId) ?? fronts[0];
  const screen = el('div', 'hoy front-view');
  const column = renderFrontsColumn(state, actions);
  if (state.focus) {
    column.inert = true;
    column.setAttribute('inert', '');
  }
  screen.append(column);
  if (!front) {
    const empty = el('section', 'col col--center');
    const box = el('div', 'empty empty--center');
    box.append(el('h2', 'empty__title', 'Aún no tienes frentes'), button('btn-primary', 'Crear tu primer frente', () => actions.openFrontEditor(null)));
    empty.append(box);
    screen.append(empty);
  } else {
    screen.append(workColumn(front, state, actions), renderContext(front, state, actions));
  }
  container.replaceChildren(screen);
  COLUMNS.forEach((name, i) => {
    const col = screen.querySelector(`.${name}`);
    if (col && scroll[i]) col.scrollTop = scroll[i];
  });
  restoreFocus(screen, focus);
  return screen;
}
