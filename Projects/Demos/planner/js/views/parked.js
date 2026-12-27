import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { colorOf } from '../palette.js';

function row(front, label, glyph, onClick) {
  const line = el('div', 'parked__row');
  const dot = el('i', 'parked__dot');
  dot.style.setProperty('--c', colorOf(front.color));
  const action = button('btn-ghost parked__action', null, async () => {
    action.disabled = true;
    const ok = await onClick(front.id);
    if (!ok && action.isConnected) action.disabled = false;
  });
  if (glyph) action.append(icon(glyph, 16));
  action.append(el('span', null, label));
  line.append(dot, el('span', 'parked__name', front.name), action);
  return line;
}

export function renderParked(container, state, actions) {
  const screen = el('section', 'parked');
  screen.append(el('h2', 'parked__title', 'Frentes ocultos y archivados'));
  const hidden = state.fronts.filter((f) => f.space === state.space && f.status === 'oculto');
  const archived = (state.archivedFronts ?? []).filter((f) => f.space === state.space);
  if (!hidden.length && !archived.length) {
    screen.append(el('p', 'context__empty', 'No hay frentes ocultos ni archivados en este espacio.'));
  }
  if (hidden.length) {
    const box = el('div', 'parked__section');
    box.append(el('h3', 'parked__heading', 'Ocultos'));
    for (const f of hidden) box.append(row(f, 'Mostrar', 'eye', (id) => actions.showFront(id)));
    screen.append(box);
  }
  if (archived.length) {
    const box = el('div', 'parked__section');
    box.append(el('h3', 'parked__heading', 'Archivados'));
    for (const f of archived) box.append(row(f, 'Reactivar', null, (id) => actions.showFront(id)));
    screen.append(box);
  }
  container.replaceChildren(screen);
  return screen;
}
