import { el, button } from '../dom.js';
import { openSheet } from '../sheet.js';
import { icon } from '../icons.js';
import { whenLabel } from './note-card.js';
import { renderNote, toggleCheck } from '../note-format.js';

export function openNoteEditor(note, { onSave, onDelete, onFailed = null, draft = null, openSheetFn = openSheet }) {
  const form = el('form', 'editor');
  form.noValidate = true;
  const titleLabel = el('label', 'field');
  const title = el('input', 'input');
  title.name = 'title';
  title.maxLength = 120;
  title.value = draft?.title ?? note?.title ?? '';
  titleLabel.append(el('span', 'field__label', 'Título'), title);
  const bodyLabel = el('label', 'field');
  const body = el('textarea', 'input textarea');
  body.name = 'body';
  body.rows = 8;
  body.value = draft?.body ?? note?.body ?? '';
  const view = el('div', 'note-view');
  const editText = button('link-btn note-view__edit', 'Editar texto', () => showField());
  bodyLabel.append(el('span', 'field__label', 'Texto'), body);
  let saving = Promise.resolve();
  let saved = note ? { title: note.title, body: note.body ?? '' } : null;
  const paint = () => {
    view.replaceChildren(renderNote(body.value, {
      onToggle: (line) => {
        body.value = toggleCheck(body.value, line);
        paint();
        view.querySelector(`input[data-line="${line}"]`)?.focus();
        if (note) {
          const input = { title: title.value.trim() || note.title, body: body.value };
          saved = input;
          saving = saving.then(() => onSave(input));
        }
      }
    }));
  };
  const showView = () => {
    if (!body.value.trim()) return;
    paint();
    view.hidden = false;
    editText.hidden = false;
    body.hidden = true;
  };
  const showField = () => {
    view.hidden = true;
    editText.hidden = true;
    body.hidden = false;
    body.focus();
  };
  view.addEventListener('click', (e) => {
    if (e.target.closest('a, input, .note-check')) return;
    showField();
  });
  let later = null;
  body.addEventListener('focus', () => clearTimeout(later));
  body.addEventListener('blur', () => {
    clearTimeout(later);
    later = setTimeout(() => {
      if (document.activeElement !== body && form.isConnected) showView();
    }, 250);
  });
  if (note && !draft && body.value.trim()) showView();
  else view.hidden = true;
  const actions = el('div', 'editor__actions');
  form.append(titleLabel, bodyLabel, view, editText, actions);
  let removed = false;
  let created = false;
  const persist = () => {
    if (removed) return;
    const text = body.value;
    const typed = title.value.trim();
    const kept = { title: title.value, body: text };
    const send = (input) => {
      saving = saving.then(() => onSave(input)).then((ok) => {
        if (ok === false) onFailed?.(kept);
      });
    };
    if (note || created) {
      const next = { title: typed || saved.title, body: text };
      if (next.title === saved.title && next.body === saved.body) return;
      saved = next;
      send(next);
      return;
    }
    const firstLine = text.split('\n').map((line) => line.replace(/^(?:#+\s*|[-*]\s+(?:\[[ xX]\]\s*)?|\d+\.\s+)+/, '').trim()).find(Boolean) ?? '';
    const name = (typed || firstLine).slice(0, 120);
    if (!name) return;
    created = true;
    saved = { title: name, body: text };
    send(saved);
  };
  const onHidden = () => {
    if (document.visibilityState === 'hidden' && form.isConnected) persist();
  };
  document.addEventListener('visibilitychange', onHidden);
  const sheet = openSheetFn({
    title: note ? 'Editar nota' : 'Nueva nota',
    content: form,
    onStartClose: () => {
      document.removeEventListener('visibilitychange', onHidden);
      persist();
    }
  });

  if (note) {
    const del = button('icon-btn editor__trash', null, () => {
      persist();
      removed = true;
      sheet.close();
      onDelete(note);
    });
    del.setAttribute('aria-label', 'Borrar nota');
    del.append(icon('trash-2', 18));
    actions.append(del);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sheet.close();
  });
  return sheet;
}

export function openHistorySheet(front, history, today, openSheetFn = openSheet) {
  const list = el('div', 'history');
  for (const item of history) {
    const row = el('div', 'history__row');
    row.append(el('span', 'history__when', whenLabel(item.createdAt, today)), el('p', 'history__text', item.text));
    list.append(row);
  }
  return openSheetFn({ title: `Notas anteriores de ${front.name}`, content: list });
}
