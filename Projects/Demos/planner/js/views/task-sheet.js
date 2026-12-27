import { el, button, trackEmptyDate } from '../dom.js';
import { colorOf } from '../palette.js';
import { openSheet } from '../sheet.js';
import { addDaysIso, todayIso } from '../dates.js';
import { taskShortcuts } from './task-shortcuts.js';
import { isLive } from '../derive.js';

const shortcutFor = (iso, today) => (iso === today ? 'hoy' : iso === addDaysIso(today, 1) ? 'manana' : iso);
const isoFor = (due, today) => (due === 'hoy' ? today : due === 'manana' ? addDaysIso(today, 1) : due ?? null);

function frontOptions(fronts, space, selected) {
  const box = el('div', 'front-options');
  box.setAttribute('role', 'radiogroup');
  box.setAttribute('aria-label', 'Frente');
  let current = selected;
  const live = fronts.filter((f) => f.space === space && isLive(f));
  const options = [{ id: null, name: 'Sin frente', color: null }, ...live];
  const buttons = options.map((front) => {
    const b = button('front-option', front.name, () => {
      current = front.id;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === b));
    });
    if (front.color) b.style.setProperty('--c', colorOf(front.color));
    else b.classList.add('is-none');
    b.setAttribute('aria-pressed', String(front.id === selected));
    return b;
  });
  box.append(...buttons);
  return { box, get: () => current };
}

export function openTaskSheet(task, { fronts, space, today = todayIso(new Date()), frontId = null, due = null, onSave, onComplete = () => {}, onReopen = () => {}, openSheetFn = openSheet }) {
  const editing = Boolean(task);
  const taskSpace = task?.space ?? space;
  const startFront = editing ? task.frontId ?? null : frontId;
  const choice = {
    due: editing && task.dueDate ? shortcutFor(task.dueDate, today) : !editing && due ? shortcutFor(due, today) : null,
    dueTime: editing ? task.dueTime ?? null : null,
    priority: editing ? task.priority ?? null : null
  };

  const form = el('form', 'editor task-sheet');
  form.noValidate = true;
  const nameLabel = el('label', 'field');
  const name = el('input', 'input');
  name.name = 'content';
  name.type = 'text';
  name.autocomplete = 'off';
  name.maxLength = 500;
  name.value = task?.content ?? '';
  nameLabel.append(el('span', 'field__label', 'Nombre'), name);

  const when = el('div', 'field');
  when.append(el('span', 'field__label', 'Fecha y prioridad'), taskShortcuts(choice, {}, { time: true }));

  const startLabel = el('label', 'field');
  const start = el('input', 'input');
  start.name = 'startDate';
  start.type = 'date';
  start.value = task?.startDate ?? '';
  trackEmptyDate(start);
  startLabel.append(el('span', 'field__label', 'Inicio'), start);

  const where = el('div', 'field');
  const picker = frontOptions(fronts, taskSpace, startFront);
  where.append(el('span', 'field__label', 'Frente'), picker.box);

  const general = el('p', 'editor__general');
  general.setAttribute('role', 'alert');
  const actionsRow = el('div', 'editor__actions');
  const save = button('btn-primary task-sheet__save', editing ? 'Guardar' : 'Crear');
  save.type = 'submit';
  let sheet;
  if (editing) {
    const done = Boolean(task.completedAt);
    const toggle = button('btn-ghost editor__left task-sheet__complete', done ? 'Reabrir' : 'Completar', () => {
      if (done) onReopen(task);
      else onComplete(task);
      sheet.close();
    });
    actionsRow.append(toggle);
  }
  actionsRow.append(save);
  form.append(nameLabel, when, ...(editing ? [startLabel] : []), where, general, actionsRow);
  sheet = openSheetFn({ title: editing ? 'Tarea' : 'Nueva tarea', content: form });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    general.textContent = '';
    const content = name.value.trim();
    if (!content) {
      general.textContent = 'Escribe el nombre de la tarea.';
      return;
    }
    const values = { content, due: isoFor(choice.due, today), dueTime: choice.due ? choice.dueTime : null, priority: choice.priority, frontId: picker.get() };
    if (editing) {
      values.startDate = /^\d{4}-\d{2}-\d{2}$/.test(start.value) ? start.value : null;
      const touched = values.startDate !== (task.startDate ?? null) || values.due !== (task.dueDate ?? null);
      if (touched && values.startDate && !values.due) {
        general.textContent = 'Pon una fecha de fin para usar inicio.';
        return;
      }
      if (touched && values.startDate && values.startDate > values.due) {
        general.textContent = 'El inicio no puede ser después del fin.';
        return;
      }
    }
    let payload = values;
    if (editing) {
      const before = { content: task.content, due: task.dueDate ?? null, dueTime: task.dueTime ?? null, priority: task.priority ?? null, frontId: task.frontId ?? null, startDate: task.startDate ?? null };
      payload = Object.fromEntries(Object.entries(values).filter(([key, value]) => value !== before[key] && !(key === 'priority' && value === null && before.priority === 4)));
      if (!Object.keys(payload).length) {
        sheet.close();
        return;
      }
    }
    save.disabled = true;
    const result = await onSave(payload);
    save.disabled = false;
    if (result === true) sheet.close();
    else general.textContent = result?.error ?? 'No se pudo guardar la tarea.';
  });
  return sheet;
}
