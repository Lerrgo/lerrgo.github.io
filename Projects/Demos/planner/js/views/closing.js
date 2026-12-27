import { el, button } from '../dom.js';
import { colorOf } from '../palette.js';
import { isLive, nextFor } from '../derive.js';
import { todayIso } from '../dates.js';
import { openSheet } from '../sheet.js';

export function openClosing(front, { steps, tasks, resume, onSave, onSkip, onClosed = () => {}, openSheetFn = openSheet }) {
  const form = el('form', 'editor closing');
  form.noValidate = true;
  const areaLabel = el('label', 'field');
  const area = el('textarea', 'input textarea');
  area.rows = 4;
  area.value = resume?.text ?? '';
  areaLabel.append(el('span', 'field__label', 'Dónde quedaste'), area);

  const own = steps.filter((s) => s.frontId === front.id && !s.done).sort((a, b) => a.sort - b.sort);
  const open = tasks.filter((t) => t.frontId === front.id && !t.completedAt && !String(t.id).startsWith('tmp-'));
  const initial = nextFor(resume, own, open);
  let choice = initial ? { kind: initial.kind, id: initial.id } : null;

  const options = el('div', 'closing__options');
  const otherBox = el('label', 'field closing__other');
  const otherInput = el('input', 'input');
  otherInput.type = 'text';
  otherBox.append(el('span', 'field__label', 'Nuevo paso'), otherInput);
  otherBox.hidden = true;

  const all = [];
  const refresh = () => {
    for (const b of all) {
      const on = b.dataset.other !== undefined ? choice?.kind === 'other' : choice?.id === (b.dataset.step ?? b.dataset.task);
      b.setAttribute('aria-pressed', String(on));
    }
    otherBox.hidden = choice?.kind !== 'other';
  };
  const option = (label, attrs, pick) => {
    const b = button('closing__option', label, () => {
      choice = pick();
      refresh();
      if (choice?.kind === 'other') otherInput.focus();
    });
    Object.assign(b.dataset, attrs);
    all.push(b);
    options.append(b);
  };
  for (const s of own) option(s.text, { step: s.id }, () => ({ kind: 'step', id: s.id }));
  for (const t of open) option(t.content, { task: t.id }, () => ({ kind: 'task', id: t.id }));
  option('Otro', { other: '' }, () => ({ kind: 'other' }));
  refresh();

  const nextLabel = el('div', 'field');
  nextLabel.append(el('span', 'field__label', 'Siguiente paso'), options, otherBox);

  const error = el('p', 'editor__general');
  error.setAttribute('role', 'alert');
  const actions = el('div', 'editor__actions');
  const skip = button('btn-ghost closing__skip', 'Ahora no');
  const save = button('btn-primary closing__save', 'Guardar');
  actions.append(skip, save);
  form.append(areaLabel, nextLabel, error, actions);

  const sheet = openSheetFn({ title: `¿Dónde quedaste en ${front.name}?`, content: form, onClose: onClosed });

  skip.addEventListener('click', () => {
    onSkip();
    sheet.close();
  });

  save.addEventListener('click', async () => {
    const text = area.value.trim();
    if (!text) {
      error.textContent = 'Escribe dónde quedaste.';
      return;
    }
    const input = { text };
    if (choice?.kind === 'step') input.nextStepId = choice.id;
    if (choice?.kind === 'task') input.nextTaskId = choice.id;
    if (choice?.kind === 'other') {
      const step = otherInput.value.trim();
      if (!step) {
        error.textContent = 'Escribe el nuevo paso o elige otro.';
        return;
      }
      input.newStepText = step;
    }
    save.disabled = true;
    const ok = await onSave(input);
    save.disabled = false;
    if (ok) sheet.close();
    else error.textContent = 'No se pudo guardar. Intenta de nuevo.';
  });

  form.addEventListener('submit', (e) => e.preventDefault());
  return sheet;
}

export function openCloseDay(fronts, { activity, resumes, today, onWrite, openSheetFn = openSheet }) {
  const box = el('div', 'close-day');
  const touched = fronts.filter((f) => isLive(f) && (activity[f.id]?.today ?? 0) > 0);
  if (!touched.length) box.append(el('p', 'close-day__empty', 'Hoy no tocaste ningún frente.'));
  else box.append(el('p', 'close-day__intro', touched.length === 1 ? 'Tocaste 1 frente hoy. Deja dónde quedaste.' : `Tocaste ${touched.length} frentes hoy. Deja dónde quedaste en cada uno.`));
  let sheet;
  for (const front of touched) {
    const row = el('div', 'close-day__row');
    row.dataset.frontId = front.id;
    const dot = el('i', 'close-day__dot');
    dot.style.setProperty('--c', colorOf(front.color));
    const count = activity[front.id].today;
    const text = el('div', 'close-day__text');
    text.append(el('b', null, front.name), el('small', null, count === 1 ? '1 movimiento hoy' : `${count} movimientos hoy`));
    row.append(dot, text);
    const resume = resumes[front.id];
    if (resume && todayIso(new Date(resume.createdAt)) === today) row.append(el('span', 'close-day__ready', 'Listo'));
    else row.append(button('btn-primary close-day__write', 'Escribir', () => {
      sheet?.close();
      onWrite(front);
    }));
    box.append(row);
  }
  sheet = openSheetFn({ title: 'Cerrar el día', content: box });
  return sheet;
}
