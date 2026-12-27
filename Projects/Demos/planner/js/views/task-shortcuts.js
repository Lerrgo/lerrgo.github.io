import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { formatShortDay } from '../dates.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const choices = new Map();

export function choiceFor(key, defaults = {}) {
  if (!choices.has(key)) choices.set(key, { due: defaults.due ?? null, dueTime: null, priority: defaults.priority ?? null });
  return choices.get(key);
}

export function taskShortcuts(choice, defaults = {}, { time = false } = {}) {
  const box = el('div', 'shortcuts');
  const dates = el('div', 'chips chips--due');
  dates.setAttribute('role', 'group');
  dates.setAttribute('aria-label', 'Fecha');
  const priorities = el('div', 'chips chips--priority');
  priorities.setAttribute('role', 'group');
  priorities.setAttribute('aria-label', 'Prioridad');

  for (const [key, label] of [['hoy', 'Hoy'], ['manana', 'Mañana']]) {
    const b = button('chip', label, () => {
      choice.due = choice.due === key ? null : key;
      refresh();
    });
    b.dataset.due = key;
    dates.append(b);
  }

  const pick = el('label', 'chip chip--date');
  const pickText = el('span', 'chip__text');
  const picker = el('input', 'chip__picker');
  picker.type = 'date';
  picker.setAttribute('aria-label', 'Elegir fecha');
  picker.addEventListener('change', () => {
    choice.due = ISO.test(picker.value) ? picker.value : null;
    refresh();
  });
  pick.append(icon('calendar', 16), pickText, picker);
  dates.append(pick);

  let timeChip = null;
  let timeText = null;
  let timeInput = null;
  let clear = null;
  if (time) {
    timeChip = el('label', 'chip chip--time');
    timeText = el('span', 'chip__text');
    timeInput = el('input', 'chip__picker');
    timeInput.type = 'time';
    timeInput.setAttribute('aria-label', 'Elegir hora');
    timeInput.addEventListener('change', () => {
      choice.dueTime = TIME.test(timeInput.value) ? timeInput.value : null;
      refresh();
    });
    timeChip.append(icon('clock', 16), timeText, timeInput);
    clear = button('chip chip--clear', null, () => {
      choice.dueTime = null;
      refresh();
    });
    clear.setAttribute('aria-label', 'Quitar hora');
    clear.append(icon('x', 14));
    dates.append(timeChip, clear);
  }

  for (const p of [1, 2, 3, 4]) {
    const b = button(`chip flag flag--p${p}`, null, () => {
      choice.priority = choice.priority === p ? null : p;
      refresh();
    });
    b.dataset.priority = String(p);
    b.setAttribute('aria-label', `Prioridad ${p}`);
    b.append(icon('flag', 16), el('span', null, `P${p}`));
    priorities.append(b);
  }

  function refresh() {
    for (const b of dates.querySelectorAll('[data-due]')) b.setAttribute('aria-pressed', String(choice.due === b.dataset.due));
    const custom = ISO.test(choice.due ?? '');
    pickText.textContent = custom ? formatShortDay(choice.due) : 'Fecha';
    pick.classList.toggle('is-on', custom);
    picker.value = custom ? choice.due : '';
    for (const b of priorities.querySelectorAll('[data-priority]')) b.setAttribute('aria-pressed', String(choice.priority === Number(b.dataset.priority)));
    if (!choice.due) choice.dueTime = null;
    if (timeChip) {
      timeInput.disabled = !choice.due;
      timeChip.classList.toggle('is-disabled', !choice.due);
      timeChip.classList.toggle('is-on', Boolean(choice.dueTime));
      timeText.textContent = choice.dueTime ?? 'Hora';
      timeInput.value = choice.dueTime ?? '';
      clear.hidden = !choice.dueTime;
    }
  }

  box.reset = () => {
    choice.due = defaults.due ?? null;
    choice.dueTime = null;
    choice.priority = defaults.priority ?? null;
    refresh();
  };
  refresh();
  box.append(dates, priorities);
  return box;
}
