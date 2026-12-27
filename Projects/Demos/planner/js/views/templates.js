import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { openSheet } from '../sheet.js';

const stepsLabel = (n) => (n === 1 ? '1 paso' : `${n} pasos`);

export function openChecklistEditor(checklist, { onSave, onDelete, openSheetFn = openSheet }) {
  const form = el('form', 'editor checklist-editor');
  form.noValidate = true;
  const nameLabel = el('label', 'field');
  const name = el('input', 'input');
  name.name = 'name';
  name.maxLength = 80;
  name.value = checklist?.name ?? '';
  nameLabel.append(el('span', 'field__label', 'Nombre'), name);
  const stepsLabelBox = el('label', 'field');
  const steps = el('textarea', 'input textarea');
  steps.name = 'steps';
  steps.rows = 10;
  steps.value = (checklist?.steps ?? []).join('\n');
  stepsLabelBox.append(el('span', 'field__label', 'Pasos, uno por línea'), steps);
  const error = el('p', 'editor__general');
  error.setAttribute('role', 'alert');
  const actions = el('div', 'editor__actions');
  const save = button('btn-primary', 'Guardar');
  save.type = 'submit';
  actions.append(save);
  form.append(nameLabel, stepsLabelBox, error, actions);
  const sheet = openSheetFn({ title: checklist ? 'Editar checklist' : 'Nueva checklist', content: form });
  if (checklist) {
    let armed = false;
    const label = el('span', null, 'Borrar');
    const del = button('btn-ghost editor__danger editor__delete', null, async () => {
      if (!armed) {
        armed = true;
        label.textContent = '¿Seguro? Pulsa otra vez';
        return;
      }
      await onDelete(checklist);
      sheet.close();
    });
    del.append(icon('trash-2', 16), label);
    actions.prepend(del);
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const list = steps.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!name.value.trim()) {
      error.textContent = 'Escribe un nombre.';
      return;
    }
    if (!list.length) {
      error.textContent = 'Escribe al menos un paso.';
      return;
    }
    if (list.length > 50) {
      error.textContent = 'Una checklist admite hasta 50 pasos.';
      return;
    }
    if (list.some((s) => s.length > 300)) {
      error.textContent = 'Cada paso admite hasta 300 caracteres.';
      return;
    }
    save.disabled = true;
    const ok = await onSave({ name: name.value.trim(), steps: list });
    save.disabled = false;
    if (ok) sheet.close();
    else error.textContent = 'No se pudo guardar. Revisa la conexión e intenta de nuevo.';
  });
  return sheet;
}

export function openChecklistPicker(checklists, { onPick, onGoToTemplates, openSheetFn = openSheet }) {
  const box = el('div', 'checklist-picker');
  let sheet = null;
  if (!checklists.length) {
    box.append(el('p', 'context__empty', 'Aún no tienes checklists.'));
    box.append(button('btn-ghost', 'Crear una en Plantillas', () => {
      sheet?.close();
      onGoToTemplates?.();
    }));
  }
  for (const c of checklists) {
    const pick = button('checklist-pick', null, () => {
      sheet?.close();
      onPick(c);
    });
    pick.append(el('span', 'checklist-pick__name', c.name), el('span', 'checklist-pick__meta', stepsLabel(c.steps.length)));
    box.append(pick);
  }
  sheet = openSheetFn({ title: 'Usar una plantilla', content: box });
  return sheet;
}

export function renderTemplates(container, state, actions) {
  const screen = el('section', 'templates');
  screen.append(el('h2', 'templates__title', 'Plantillas'));
  if (state.templatesOffline) screen.append(el('p', 'templates__offline', 'Sin conexión. Se muestra lo último guardado.'));

  const lists = el('div', 'templates__section');
  const head = el('div', 'templates__head');
  head.append(el('h3', 'templates__heading', 'Checklist'));
  const add = button('btn-ghost templates__new-checklist', null, () => actions.editChecklist?.(null));
  add.append(icon('plus', 16), el('span', null, 'Nueva checklist'));
  head.append(add);
  lists.append(head);
  const checklists = state.checklists ?? null;
  if (!checklists) lists.append(el('p', 'context__empty', 'Cargando.'));
  else if (!checklists.length) lists.append(el('p', 'context__empty', 'Una checklist es una lista de pasos que se repite, como preparar un viaje o una reunión.'));
  else {
    const grid = el('div', 'templates__grid');
    for (const c of checklists) {
      const card = button('template-card', null, () => actions.editChecklist?.(c));
      card.append(el('span', 'template-card__name', c.name), el('span', 'template-card__meta', stepsLabel(c.steps.length)));
      grid.append(card);
    }
    lists.append(grid);
  }
  screen.append(lists);
  if (actions.renderDiagramTemplates) screen.append(actions.renderDiagramTemplates(state));
  container.replaceChildren(screen);
}
