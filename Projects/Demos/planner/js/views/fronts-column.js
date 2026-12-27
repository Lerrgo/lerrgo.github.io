import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { colorOf } from '../palette.js';
import { frontProgress, inboxTasks, isLive, statusLine, statusText } from '../derive.js';
import { makeDraggable } from '../drag.js';

function frontRow(front, state, actions) {
  const line = statusLine(front, state.tasks, state.today);
  const { done, total } = frontProgress(front, state.tasks);
  const row = button('front-row', null, () => actions.selectFront(front.id));
  row.dataset.frontId = front.id;
  row.dataset.dropFront = front.id;
  if (front.id === state.selectedFrontId) row.classList.add('is-selected');
  if (line.kind === 'pausa') row.classList.add('is-paused');
  const pie = el('span', 'pie');
  pie.style.setProperty('--c', colorOf(front.color));
  pie.style.setProperty('--p', String(total ? Math.round((done / total) * 100) : 0));
  const text = el('span', 'front-row__text');
  text.append(el('span', 'front-row__name', front.name), el('span', 'front-row__meta', statusText(line)));
  row.append(pie, text);
  return row;
}

function inbox(state, actions) {
  const tasks = inboxTasks(state.tasks, state.space, state.fronts);
  const box = el('section', 'inbox');
  box.dataset.dropFront = '';
  const head = el('p', 'col-label');
  head.append(el('b', null, 'Sin frente'), el('span', null, String(tasks.length)));
  box.append(head);
  if (!tasks.length) box.append(el('p', 'inbox__empty', 'Todo tiene su frente.'));
  for (const task of tasks) {
    const chip = el('div', 'task-chip');
    chip.dataset.taskId = task.id;
    chip.append(icon('grip-vertical', 14), button('task-chip__text', task.content, () => actions.openTaskSheet?.(task)));
    if (task.dueDate && task.dueTime) chip.append(el('span', 'task-chip__time', task.dueTime));
    const move = button('icon-btn task-chip__move', null, () => actions.openMoveTo?.(task));
    move.setAttribute('aria-label', `Mover ${task.content} a un frente`);
    move.append(icon('chevron-right', 16));
    chip.append(move);
    if (!String(task.id).startsWith('tmp-')) makeDraggable(chip, { payload: task.id, onDrop: (id, frontId) => actions.assignTask(id, frontId) });
    box.append(chip);
  }
  return box;
}

function parkedLink(state, actions) {
  const hidden = state.fronts.filter((f) => f.space === state.space && f.status === 'oculto').length;
  const archived = (state.archivedFronts ?? []).filter((f) => f.space === state.space).length;
  const parts = [hidden ? `Ocultos ${hidden}` : null, archived ? `Archivados ${archived}` : null].filter(Boolean);
  if (!parts.length) return null;
  return button('link-btn fronts-more', parts.join(' - '), () => actions.navigate?.('ocultos'));
}

export function renderFrontsColumn(state, actions) {
  const fronts = state.fronts.filter((f) => f.space === state.space && isLive(f));
  const col = el('aside', 'col col--fronts');
  const head = el('div', 'col-label fronts-head');
  const toggle = button('icon-btn fronts-toggle', null, () => actions.toggleFronts?.());
  toggle.setAttribute('aria-label', state.frontsOpen ? 'Plegar frentes' : 'Desplegar frentes');
  toggle.append(icon(state.frontsOpen ? 'chevron-left' : 'chevron-right', 16));
  head.append(toggle, el('b', null, 'Frentes'), el('span', null, String(fronts.length)));
  if (state.frontsOpen) col.classList.add('is-open');
  const list = el('div', 'front-list');
  for (const front of fronts) list.append(frontRow(front, state, actions));
  const parked = parkedLink(state, actions);
  if (parked) list.append(parked);
  const add = button('add-front', null, () => actions.openFrontEditor(null));
  add.append(icon('plus', 16), el('span', null, 'Nuevo frente'));
  const newTask = button('new-task', null, () => actions.openTaskSheet?.(null));
  newTask.setAttribute('aria-label', 'Nueva tarea');
  newTask.append(icon('plus', 16), el('span', null, 'Nueva tarea'));
  col.append(head, list, add, inbox(state, actions), newTask);
  return col;
}
