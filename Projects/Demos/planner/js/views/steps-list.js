import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { makeDraggable } from '../drag.js';
import { quickAdd } from './quick-add.js';

function moveBefore(ids, moving, target) {
  const rest = ids.filter((id) => id !== moving);
  const at = target && target !== 'end' ? rest.indexOf(target) : rest.length;
  rest.splice(at < 0 ? rest.length : at, 0, moving);
  return rest;
}

const LEAVE_MS = 220;

function editInPlace(row, step, actions, ids) {
  const text = row.querySelector('.step-row__text');
  const input = el('input', 'step-row__input');
  input.type = 'text';
  input.value = step.text;
  input.setAttribute('aria-label', 'Editar paso');
  const remove = button('icon-btn step-row__delete', null, () => {
    finish(false);
    row.classList.add('is-leaving');
    row.ownerDocument.defaultView.setTimeout(() => actions.deleteStep(step), LEAVE_MS);
  });
  remove.setAttribute('aria-label', 'Borrar paso');
  remove.append(icon('trash-2', 16));
  remove.addEventListener('mousedown', (e) => e.preventDefault());
  const index = ids.indexOf(step.id);
  const shift = (by) => {
    const next = ids.filter((id) => id !== step.id);
    next.splice(index + by, 0, step.id);
    finish(true);
    actions.reorderSteps(actions.frontId, next);
  };
  const up = button('icon-btn step-row__up', null, () => shift(-1));
  up.setAttribute('aria-label', 'Subir');
  up.append(icon('chevron-up', 16));
  up.disabled = index <= 0;
  const down = button('icon-btn step-row__down', null, () => shift(1));
  down.setAttribute('aria-label', 'Bajar');
  down.append(icon('chevron-down', 16));
  down.disabled = index >= ids.length - 1;
  const tools = [up, down, remove];
  for (const t of [up, down]) t.addEventListener('mousedown', (e) => e.preventDefault());
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    const value = input.value.trim();
    if (save && value && value !== step.text) actions.renameStep(step, value);
    input.replaceWith(text);
    row.classList.remove('is-editing');
    for (const t of tools) t.remove();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      finish(true);
    }
    if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', (e) => {
    if (tools.includes(e.relatedTarget)) return;
    finish(true);
  });
  text.replaceWith(input);
  row.classList.add('is-editing');
  row.append(...tools);
  input.focus();
}

export function renderStepsList(steps, actions) {
  const ordered = [...steps].sort((a, b) => a.sort - b.sort);
  const ids = ordered.map((s) => s.id);
  const nextId = ordered.find((s) => !s.done)?.id;
  const box = el('section', 'steps');
  const head = el('p', 'col-label');
  head.append(el('b', null, 'Pasos'), el('span', null, `${ordered.filter((s) => s.done).length} de ${ordered.length}`));
  if (actions.completeAllSteps && ordered.some((s) => !s.done)) {
    const all = button('link-btn steps__all', 'Completar todos', () => actions.completeAllSteps(actions.frontId));
    head.append(all);
  }
  const list = el('div', 'steps__list');
  for (const step of ordered) {
    const row = el('div', 'step-row');
    row.dataset.stepId = step.id;
    row.dataset.dropStep = step.id;
    if (step.done) row.classList.add('is-done');
    if (step.id === nextId) row.classList.add('is-next');
    if (step.id === actions.foundStepId) row.classList.add('is-found');
    const grip = el('span', 'step-row__grip');
    grip.append(icon('grip-vertical', 14));
    const check = button('step-row__check', null, () => actions.toggleStep(step));
    check.setAttribute('role', 'checkbox');
    check.setAttribute('aria-checked', String(step.done));
    check.setAttribute('aria-label', step.text);
    if (step.done) check.append(icon('check', 12));
    const text = button('step-row__text', null, () => editInPlace(row, step, actions, ids));
    text.append(el('span', 'strike', step.text));
    row.append(grip, check, text);
    if (step.id === nextId) row.append(el('span', 'step-row__tag', 'siguiente'));
    makeDraggable(grip, {
      payload: step.id,
      ghostFrom: row,
      dropAttr: 'data-drop-step',
      hitTest: actions.hitTest,
      onDrop: (moving, target) => actions.reorderSteps(actions.frontId, moveBefore(ids, moving, target))
    });
    list.append(row);
  }
  if (!ordered.length && actions.chooseChecklist) {
    const offer = button('btn-ghost steps__template', 'Usar una plantilla', () => actions.chooseChecklist(actions.frontId));
    list.append(offer);
  }
  const end = el('div', 'steps__end');
  end.dataset.dropStep = 'end';
  list.append(end);
  box.append(head, list, quickAdd({ key: `steps-${actions.frontId}`, label: 'Agregar paso', onSubmit: (text) => actions.addStep(actions.frontId, text) }));
  return box;
}
