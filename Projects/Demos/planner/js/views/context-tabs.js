import { el, button } from '../dom.js';
import { quickAdd } from './quick-add.js';
import { taskCheck } from './task-check.js';
import { formatShortDay } from '../dates.js';
import { choiceFor, taskShortcuts } from './task-shortcuts.js';
import { entryLook, groupByDay, mergeLog, timeOf } from '../log-timeline.js';
import { plainText } from '../note-format.js';

const TABS = [['bitacora', 'Bitácora'], ['notas', 'Notas'], ['tareas', 'Tareas']];
function timelineRow(entry, look, state) {
  const row = el('div', look.quiet ? 'log-row is-quiet' : 'log-row');
  row.dataset.kind = entry.kind;
  row.dataset.logId = entry.id;
  row.dataset.mark = look.mark;
  if (entry.id && entry.id === state.foundLogId) row.classList.add('is-found');
  const mark = el('i', 'log-row__mark');
  if (look.mark === 'task') mark.style.setProperty('--pc', `var(--p${look.priority ?? 4})`);
  const body = el('div', 'log-row__body');
  body.append(el('span', 'log-row__text', look.label));
  if (look.quote) body.append(el('p', 'log-row__quote', look.quote));
  row.append(mark, body, el('span', 'log-row__time', timeOf(entry.createdAt)));
  return row;
}

function logTab(front, state, actions) {
  const box = el('div', 'context__panel');
  const detail = state.detail?.[front.id];
  const older = state.logOlder?.[front.id] ?? null;
  const log = mergeLog(detail?.log ?? [], older?.entries ?? []);
  box.append(quickAdd({ key: `log-${front.id}`, label: 'Anotar en la bitácora', onSubmit: (text) => actions.addLog(front.id, text) }));
  if (!log.length) {
    box.append(el('p', 'context__empty', 'Aún no hay movimientos en este frente.'));
    return box;
  }
  const line = el('div', 'timeline');
  for (const day of groupByDay(log, state.today)) {
    const head = el('div', 'timeline__day');
    head.append(el('span', 'timeline__label', day.label));
    if (day.date) head.append(el('span', 'timeline__date', day.date));
    line.append(head);
    for (const entry of day.entries) line.append(timelineRow(entry, entryLook(entry, state.tasks ?? []), state));
  }
  box.append(line);
  if (older ? older.more : detail?.logMore) {
    const more = button('link-btn timeline__more', 'Ver anteriores', () => actions.loadOlderLog?.(front.id));
    more.disabled = Boolean(older?.loading);
    box.append(more);
  }
  return box;
}

function notesTab(front, state, actions) {
  const box = el('div', 'context__panel');
  const notes = state.detail?.[front.id]?.notes ?? [];
  box.append(button('btn-ghost context__new', 'Nueva nota', () => actions.openNote(front, null)));
  if (!notes.length) box.append(el('p', 'context__empty', 'Sin notas todavía.'));
  for (const note of notes) {
    const card = button('note-row', null, () => actions.openNote(front, note));
    card.dataset.noteId = note.id;
    card.append(el('b', 'note-row__title', note.title), el('span', 'note-row__body', plainText(note.body)));
    box.append(card);
  }
  return box;
}

function tasksTab(front, state, actions) {
  const box = el('div', 'context__panel');
  const key = `tasks-${front.id}`;
  const choice = choiceFor(key);
  const extras = taskShortcuts(choice);
  const add = quickAdd({
    key,
    label: 'Agregar tarea',
    extras,
    onSubmit: async (content) => {
      const ok = await actions.createTask(front.id, { content, due: choice.due, priority: choice.priority });
      if (ok !== false) {
        extras.reset();
      }
      return ok;
    }
  });
  box.append(add);
  const tasks = state.tasks.filter((t) => t.frontId === front.id).sort((a, b) => Boolean(a.completedAt) - Boolean(b.completedAt) || a.priority - b.priority);
  if (!tasks.length) box.append(el('p', 'context__empty', 'Este frente no tiene tareas.'));
  for (const task of tasks) {
    const row = el('div', task.completedAt ? 'ctx-task is-done' : 'ctx-task');
    const meta = [task.dueDate ? formatShortDay(task.dueDate) : null, task.dueDate && task.dueTime ? task.dueTime : null].filter(Boolean).join(' - ');
    row.dataset.taskId = task.id;
    const text = button('ctx-task__text', null, () => actions.openTaskSheet?.(task));
    text.append(el('span', 'strike', task.content));
    row.append(taskCheck(task, actions), text, el('small', 'ctx-task__meta', meta));
    box.append(row);
  }
  return box;
}

export function renderContext(front, state, actions) {
  const current = state.contextTab ?? 'bitacora';
  const box = el('aside', 'col col--side context');
  const tabs = el('div', 'segmented context__tabs');
  tabs.setAttribute('role', 'tablist');
  for (const [key, label] of TABS) {
    const count = key === 'notas' ? (state.detail?.[front.id]?.notes ?? []).length : key === 'tareas' ? state.tasks.filter((t) => t.frontId === front.id && !t.completedAt).length : 0;
    const b = button('segmented__btn', label, () => actions.setContextTab?.(key));
    b.dataset.tab = key;
    if (count) {
      const noun = key === 'tareas' ? (count === 1 ? 'pendiente' : 'pendientes') : count === 1 ? 'nota' : 'notas';
      b.append(el('span', 'tab-count', String(count)));
      b.setAttribute('aria-label', `${label}, ${count} ${noun}`);
    }
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(key === current));
    tabs.append(b);
  }
  box.append(tabs);
  if (current === 'notas') box.append(notesTab(front, state, actions));
  else if (current === 'tareas') box.append(tasksTab(front, state, actions));
  else box.append(logTab(front, state, actions));
  return box;
}
