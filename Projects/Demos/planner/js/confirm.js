import { el, button } from './dom.js';
import { openSheet } from './sheet.js';

export function confirmDialog({ title, body, confirmLabel = 'Eliminar', danger = true, openSheetFn = openSheet }) {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const box = el('div', 'confirm');
    if (body) box.append(el('p', 'confirm__body', body));
    const actions = el('div', 'editor__actions confirm__actions');
    const cancel = button('btn-ghost', 'Cancelar', () => {
      settle(false);
      sheet.close();
    });
    const ok = button(danger ? 'btn-danger' : 'btn-primary', confirmLabel, () => {
      settle(true);
      sheet.close();
    });
    actions.append(cancel, ok);
    box.append(actions);
    const sheet = openSheetFn({ title, content: box, onClose: () => settle(false) });
  });
}
