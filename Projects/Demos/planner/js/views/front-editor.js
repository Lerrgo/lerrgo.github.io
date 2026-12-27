import { el, button, trackEmptyDate } from '../dom.js';
import { PALETTE } from '../palette.js';
import { openSheet } from '../sheet.js';
import { icon } from '../icons.js';

const ERRORS = {
  name: 'Escribe un nombre de 1 a 120 caracteres.',
  endDate: 'La fecha de fin no puede ser antes del inicio.',
  startDate: 'Revisa la fecha de inicio.',
  color: 'Elige un color de la paleta.',
  space: 'Elige Trabajo o Personal.'
};

function field(label, control, key) {
  const box = el('label', 'field');
  const error = el('span', 'field__error');
  error.dataset.errorFor = key;
  box.append(el('span', 'field__label', label), control, error);
  return box;
}

function segmented(name, options, value) {
  const box = el('div', 'segmented');
  box.setAttribute('role', 'radiogroup');
  let current = value;
  const buttons = options.map(([key, label]) => {
    const b = button('segmented__btn', label, () => {
      current = key;
      for (const other of buttons) other.setAttribute('aria-checked', String(other === b));
    });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(key === value));
    b.dataset.value = key;
    return b;
  });
  box.append(...buttons);
  box.dataset.name = name;
  return { box, get: () => current };
}

export function openFrontEditor(front, { space, onSave, onArchive, onHide = null, checklists = [], openSheetFn = openSheet }) {
  const form = el('form', 'editor');
  form.noValidate = true;

  const name = el('input', 'input');
  name.name = 'name';
  name.maxLength = 120;
  name.autocomplete = 'off';
  name.value = front?.name ?? '';

  const spaceControl = segmented('space', [['trabajo', 'Trabajo'], ['personal', 'Personal']], front?.space ?? space);
  const statusControl = front ? segmented('status', [['activo', 'Activo'], ['pausa', 'En pausa']], front.status === 'pausa' ? 'pausa' : 'activo') : null;

  let color = front?.color ?? null;
  const swatches = el('div', 'swatches');
  const swatchButtons = PALETTE.map((p) => {
    const b = button('swatch', null, () => {
      color = p.key;
      for (const other of swatchButtons) other.setAttribute('aria-pressed', String(other === b));
    });
    b.dataset.color = p.key;
    b.style.setProperty('--c', p.color);
    b.setAttribute('aria-label', p.label);
    b.setAttribute('aria-pressed', String(p.key === color));
    return b;
  });
  swatches.append(...swatchButtons);

  const start = el('input', 'input');
  start.type = 'date';
  start.name = 'startDate';
  start.value = front?.startDate ?? '';
  const end = el('input', 'input');
  end.type = 'date';
  end.name = 'endDate';
  end.value = front?.endDate ?? '';
  trackEmptyDate(start);
  trackEmptyDate(end);
  const dates = el('div', 'editor__dates');
  dates.append(field('Inicio', start, 'startDate'), field('Fin', end, 'endDate'));

  const general = el('p', 'editor__general');
  general.setAttribute('role', 'alert');
  const save = button('btn-primary editor__save', front ? 'Guardar' : 'Crear frente');
  save.type = 'submit';
  const actions = el('div', 'editor__actions');
  actions.append(save);

  form.append(field('Nombre', name, 'name'), field('Espacio', spaceControl.box, 'space'));
  if (statusControl) form.append(field('Estado', statusControl.box, 'status'));
  let checklist = null;
  if (!front && checklists.length) {
    checklist = el('select', 'input');
    checklist.name = 'checklist';
    const none = el('option', null, 'Ninguna');
    none.value = '';
    checklist.append(none);
    for (const c of checklists) {
      const option = el('option', null, c.name);
      option.value = c.id;
      checklist.append(option);
    }
  }
  form.append(field('Color', swatches, 'color'), dates);
  if (checklist) form.append(field('Pasos de una plantilla', checklist, 'checklist'));
  form.append(general, actions);

  const sheet = openSheetFn({ title: front ? 'Editar frente' : 'Nuevo frente', content: form });

  const showError = (key, text) => {
    for (const e of form.querySelectorAll('.field__error')) e.textContent = '';
    general.textContent = '';
    const target = key && form.querySelector(`[data-error-for="${key}"]`);
    if (target) target.textContent = text;
    else general.textContent = text;
  };

  if (front) {
    let armed = false;
    const archive = button('btn-ghost editor__archive editor__danger', 'Archivar', async () => {
      if (!armed) {
        armed = true;
        archive.textContent = '¿Seguro? Pulsa otra vez';
        return;
      }
      archive.disabled = true;
      await onArchive(front.id);
      sheet.close();
    });
    actions.prepend(archive);
    if (onHide && front.status !== 'oculto') {
      const hide = button('btn-ghost editor__hide', null, async () => {
        hide.disabled = true;
        await onHide(front.id);
        sheet.close();
      });
      hide.append(icon('eye-off', 16), el('span', null, 'Ocultar'));
      actions.prepend(hide);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const trimmed = name.value.trim();
    if (!trimmed) {
      showError('name', 'Escribe un nombre.');
      return;
    }
    save.disabled = true;
    const input = {
      name: trimmed,
      space: spaceControl.get(),
      startDate: start.value || null,
      endDate: end.value || null
    };
    if (color) input.color = color;
    if (statusControl) input.status = statusControl.get();
    if (checklist?.value) input.checklistId = checklist.value;
    const result = await onSave(input);
    save.disabled = false;
    if (result?.ok) {
      sheet.close();
      return;
    }
    showError(result?.field ?? null, result?.field ? ERRORS[result.field] ?? 'Revisa este dato.' : 'Sin conexión. Intenta de nuevo.');
  });

  save.addEventListener('click', (e) => {
    e.preventDefault();
    form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
  });

  return sheet;
}
