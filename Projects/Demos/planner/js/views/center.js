import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { colorOf } from '../palette.js';
import { doneToday, isLive, todayTasks } from '../derive.js';
import { makeDraggable } from '../drag.js';
import { frontActions, resumeNote } from './note-card.js';
import { quickAdd } from './quick-add.js';
import { taskCheck } from './task-check.js';
import { choiceFor, taskShortcuts } from './task-shortcuts.js';

function resume(front, state, actions) {
  const box = el('section', 'resume');
  const head = el('div', 'resume__head');
  head.append(el('h2', 'resume__title', `Retomar: ${front.name}`), frontActions(front, actions, { closing: true }));
  box.append(head, resumeNote(front, state));
  return box;
}

function taskRow(task, fronts, actions) {
  const row = el('div', task.completedAt ? 'task-row is-done' : 'task-row');
  row.dataset.taskId = task.id;
  const front = fronts.find((f) => f.id === task.frontId);
  const dot = el('i', front ? 'task-row__dot' : 'task-row__dot is-empty');
  if (front) dot.style.setProperty('--c', colorOf(front.color));
  const grip = el('span', 'task-row__grip');
  grip.append(icon('grip-vertical', 14));
  const text = button('task-row__text', null, () => actions.openTaskSheet?.(task));
  text.append(el('span', 'strike', task.content));
  const time = el('span', 'task-row__time', task.dueDate && task.dueTime ? task.dueTime : '');
  row.append(grip, taskCheck(task, actions), text, time, dot);
  if (!task.completedAt && !String(task.id).startsWith('tmp-')) makeDraggable(grip, { payload: task.id, ghostFrom: row, onDrop: (id, frontId) => actions.assignTask(id, frontId) });
  return row;
}

export function renderCenter(state, actions) {
  const col = el('section', 'col col--center');
  const fronts = state.fronts.filter((f) => f.space === state.space && isLive(f));
  const selected = fronts.find((f) => f.id === state.selectedFrontId) ?? fronts[0];
  if (!selected) {
    const empty = el('div', 'empty empty--center');
    empty.append(
      el('h2', 'empty__title', 'Aún no tienes frentes'),
      el('p', 'empty__text', 'Un frente reúne lo que haces en un proyecto: sus tareas, dónde quedaste y lo que sigue.'),
      button('btn-primary', 'Crear tu primer frente', () => actions.openFrontEditor(null))
    );
    col.append(empty);
  } else {
    col.append(resume(selected, state, actions));
  }
  const tasks = todayTasks(state.tasks, state.space, state.today);
  const today = el('section', 'today');
  today.append(el('p', 'today__title', `Hoy - ${tasks.length} ${tasks.length === 1 ? 'tarea' : 'tareas'}`));
  if (!tasks.length) today.append(el('p', 'today__empty', 'Nada vence hoy.'));
  for (const task of tasks) today.append(taskRow(task, state.fronts, actions));
  for (const task of doneToday(state.tasks, state.space, state.today)) today.append(taskRow(task, state.fronts, actions));
  if (selected) {
    const key = `hoy-${selected.id}`;
    const defaults = { due: 'hoy' };
    const choice = choiceFor(key, defaults);
    const extras = taskShortcuts(choice, defaults);
    today.append(quickAdd({
      key,
      label: `Agregar tarea en ${selected.name}`,
      extras,
      onSubmit: async (content) => {
        const ok = await actions.createTask(selected.id, { content, due: choice.due, priority: choice.priority });
        if (ok !== false) extras.reset();
        return ok;
      }
    }));
  }
  col.append(today);
  return col;
}
