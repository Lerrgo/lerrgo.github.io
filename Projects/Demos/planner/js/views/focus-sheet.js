import { el, button } from '../dom.js';
import { openSheet } from '../sheet.js';
import { GOALS } from '../focus.js';

const goalLabel = (goal) => (goal === null ? 'Sin meta' : `${goal} min`);

export function openFocusSheet({ front, goal, onStart, openSheetFn = openSheet }) {
  let chosen = GOALS.includes(goal) ? goal : 50;
  const form = el('div', 'focus-sheet');
  const label = el('p', 'focus-goal__label', 'Meta de tiempo');
  const group = el('div', 'segmented focus-goal');
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', 'Meta de tiempo');
  const options = GOALS.map((value) => {
    const b = button('segmented__btn', goalLabel(value), () => {
      chosen = value;
      for (const o of options) o.setAttribute('aria-checked', String(o === b));
    });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(value === chosen));
    group.append(b);
    return b;
  });
  const actions = el('div', 'editor__actions');
  const skip = button('btn-ghost focus-sheet__skip', 'Ahora no', () => sheet.close());
  const start = button('btn-primary focus-sheet__start', 'Empezar', () => {
    sheet.close();
    onStart(chosen);
  });
  actions.append(skip, start);
  form.append(label, group, actions);
  const sheet = openSheetFn({ title: ['Foco en ', { name: front.name }], content: form });
  return sheet;
}
