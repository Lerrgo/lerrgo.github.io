import { button } from '../dom.js';
import { icon } from '../icons.js';

export function taskCheck(task, actions) {
  const done = Boolean(task.completedAt);
  const check = button(done ? 'task-row__check is-done' : 'task-row__check', null, () => (done ? actions.reopenTask?.(task) : actions.completeTask?.(task)));
  check.setAttribute('role', 'checkbox');
  check.setAttribute('aria-checked', String(done));
  check.setAttribute('aria-label', done ? `Reabrir ${task.content}` : `Completar ${task.content}`);
  check.style.setProperty('--prio', `var(--p${task.priority ?? 4})`);
  if (done) check.append(icon('check', 12));
  return check;
}
