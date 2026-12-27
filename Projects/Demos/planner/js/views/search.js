import { el, button } from '../dom.js';
import { colorOf } from '../palette.js';
import { openSheet } from '../sheet.js';
import { foldWithIndex, wordsOf } from '../search-local.js';

const GROUPS = [['front', 'Frentes'], ['step', 'Pasos'], ['note', 'Notas'], ['log', 'Bitácora'], ['resume', 'Retomar'], ['diagram', 'Diagramas'], ['task', 'Tareas']];
const DELAY_MS = 200;

export function markText(text, words) {
  const source = String(text ?? '');
  const box = document.createDocumentFragment();
  const { out, index } = foldWithIndex(source);
  const ranges = [];
  for (const w of words) {
    let from = 0;
    for (;;) {
      const at = out.indexOf(w, from);
      if (at < 0) break;
      const start = index[at];
      const endIndex = at + w.length;
      const end = endIndex < index.length ? index[endIndex] : source.length;
      ranges.push([start, end]);
      from = at + w.length;
    }
  }
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (end <= cursor) continue;
    if (start < cursor) {
      const last = box.lastChild;
      last.textContent += source.slice(cursor, end);
      cursor = end;
      continue;
    }
    if (start > cursor) box.append(document.createTextNode(source.slice(cursor, start)));
    const mark = document.createElement('mark');
    mark.textContent = source.slice(start, end);
    box.append(mark);
    cursor = end;
  }
  if (cursor < source.length) box.append(document.createTextNode(source.slice(cursor)));
  return box;
}

export function openSearch({ fetchResults, onPick, fronts = [], win = document.defaultView, openSheetFn = openSheet }) {
  const run = async (q, mine) => {
    const data = await fetchResults(q);
    if (mine === ticket) render(q, data);
  };
  const box = el('div', 'search');
  const label = el('label', 'field search__field');
  const input = el('input', 'input search__input');
  input.type = 'search';
  input.autocomplete = 'off';
  input.setAttribute('enterkeyhint', 'search');
  input.setAttribute('autocapitalize', 'none');
  input.setAttribute('autocorrect', 'off');
  input.spellcheck = false;
  label.append(el('span', 'field__label', 'Buscar en este espacio'), input);
  const results = el('div', 'search__results');
  results.setAttribute('aria-live', 'polite');
  box.append(label, results);
  const byId = new Map(fronts.map((f) => [f.id, f]));
  let timer = null;
  let ticket = 0;
  let sheet = null;

  const render = (q, data) => {
    results.replaceChildren();
    if (data.offline) results.append(el('p', 'search__note', 'Sin conexión: se busca en lo guardado en este aparato.'));
    if (data.failed) results.append(el('p', 'search__note', 'No se pudo buscar ahora. Intenta de nuevo.'));
    const words = wordsOf(q);
    let total = 0;
    for (const [type, title] of GROUPS) {
      const items = data.groups?.[type] ?? [];
      if (!items.length) continue;
      total += items.length;
      const group = el('section', 'search__group');
      group.append(el('h3', 'search__group-title', title));
      for (const item of items) {
        const hit = button('search-hit', null, () => {
          input.blur();
          sheet?.close();
          onPick(item);
        });
        hit.dataset.type = type;
        hit.dataset.id = item.id;
        const front = item.frontId ? byId.get(item.frontId) : null;
        const dot = el('i', 'search-hit__dot');
        if (front) dot.style.setProperty('--c', colorOf(front.color));
        else dot.classList.add('is-none');
        const text = el('span', 'search-hit__text');
        const main = el('span', 'search-hit__title');
        main.append(markText(item.title, words));
        text.append(main);
        if (item.snippet) {
          const extra = el('span', 'search-hit__snippet');
          extra.append(markText(item.snippet, words));
          text.append(extra);
        }
        if (front && type !== 'front') text.append(el('span', 'search-hit__front', front.name));
        if (item.done) {
          hit.classList.add('is-done');
          text.append(el('span', 'search-hit__done', 'hecho'));
        }
        hit.append(dot, text);
        group.append(hit);
      }
      results.append(group);
    }
    if (!total && q.trim().length >= 2) results.append(el('p', 'search__empty', 'Nada coincide con esa búsqueda.'));
  };

  input.addEventListener('input', () => {
    win.clearTimeout(timer);
    const q = input.value;
    const mine = ++ticket;
    if (q.trim().length < 2) {
      results.replaceChildren();
      return;
    }
    timer = win.setTimeout(() => run(q.trim(), mine), DELAY_MS);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    win.clearTimeout(timer);
    const q = input.value.trim();
    input.blur();
    if (q.length >= 2) run(q, ++ticket);
  });

  sheet = openSheetFn({ title: 'Buscar', content: box, win, place: 'top' });
  win.setTimeout(() => input.focus(), 0);
  return sheet;
}
