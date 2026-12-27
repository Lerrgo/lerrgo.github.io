import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { colorOf } from '../palette.js';
import { whenLabel } from './note-card.js';
import { nodeSize } from '../diagram-model.js';
import { isLive } from '../derive.js';

const NS = 'http://www.w3.org/2000/svg';
const MIN_VIEW_W = 520;
const MIN_VIEW_H = 320;
const PAD = 40;

const svgEl = (tag, attrs = {}) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

function miniShape(n) {
  const { w, h } = nodeSize(n.kind, '');
  const cls = `dg-mini__node dg-mini__node--${n.kind}`;
  if (n.kind === 'inicio') return svgEl('circle', { class: cls, cx: n.x, cy: n.y, r: w / 2 });
  if (n.kind === 'fin') {
    const g = svgEl('g', { class: cls });
    g.append(svgEl('circle', { class: 'dg-mini__ring', cx: n.x, cy: n.y, r: w / 2 }), svgEl('circle', { class: 'dg-mini__dot', cx: n.x, cy: n.y, r: w / 2 - 7 }));
    return g;
  }
  if (n.kind === 'decision') return svgEl('polygon', { class: cls, points: `${n.x},${n.y - h / 2} ${n.x + w / 2},${n.y} ${n.x},${n.y + h / 2} ${n.x - w / 2},${n.y}` });
  if (n.kind === 'actor') {
    const g = svgEl('g', { class: cls });
    const top = n.y - h / 2;
    g.append(
      svgEl('circle', { cx: n.x, cy: top + 14, r: 11 }),
      svgEl('path', { d: `M${n.x} ${top + 25} V${top + 58} M${n.x - 18} ${top + 38} H${n.x + 18} M${n.x} ${top + 58} L${n.x - 15} ${top + 84} M${n.x} ${top + 58} L${n.x + 15} ${top + 84}` })
    );
    return g;
  }
  return svgEl('rect', { class: cls, x: n.x - w / 2, y: n.y - h / 2, width: w, height: h, rx: n.kind === 'estado' ? h / 2 : 8 });
}

export function diagramThumb(preview) {
  const box = el('span', 'diagram-card__thumb');
  const nodes = preview?.nodes ?? [];
  if (!nodes.length) {
    box.append(el('span', 'diagram-card__thumb-empty', 'Sin piezas'));
    return box;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    const { w, h } = nodeSize(n.kind, '');
    minX = Math.min(minX, n.x - w / 2);
    maxX = Math.max(maxX, n.x + w / 2);
    minY = Math.min(minY, n.y - h / 2);
    maxY = Math.max(maxY, n.y + h / 2);
  }
  const width = Math.max(MIN_VIEW_W, maxX - minX + PAD * 2);
  const height = Math.max(MIN_VIEW_H, maxY - minY + PAD * 2);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const svg = svgEl('svg', { viewBox: `${Math.round(cx - width / 2)} ${Math.round(cy - height / 2)} ${Math.round(width)} ${Math.round(height)}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
  for (const [a, b] of preview.edges ?? []) {
    const from = nodes[a];
    const to = nodes[b];
    if (from && to) svg.append(svgEl('line', { class: 'dg-mini__edge', x1: from.x, y1: from.y, x2: to.x, y2: to.y }));
  }
  for (const n of nodes) svg.append(miniShape(n));
  box.append(svg);
  return box;
}

export const diagramKey = (space, frontId) => `${space}:${frontId ?? 'none'}`;

const piecesLabel = (n) => (n === 1 ? '1 pieza' : `${n} piezas`);

export function diagramChoices(state) {
  const live = state.fronts.filter((f) => f.space === state.space && isLive(f));
  const archived = (state.archivedFronts ?? []).filter((f) => f.space === state.space && f.status === 'archivado' && !live.some((l) => l.id === f.id));
  const hidden = state.fronts.filter((f) => f.space === state.space && f.status === 'oculto');
  return { live, archived, hidden };
}

function optionGroup(label, fronts) {
  const group = el('optgroup');
  group.label = label;
  for (const f of fronts) {
    const option = el('option', null, f.name);
    option.value = f.id;
    group.append(option);
  }
  return group;
}

function picker(state, actions) {
  const { live, archived, hidden } = diagramChoices(state);
  const label = el('label', 'diagrams__picker');
  label.append(el('span', 'diagrams__picker-label', 'Frente'));
  const wrap = el('span', 'diagrams__select');
  const select = el('select', 'diagrams__select-input');
  for (const f of live) {
    const option = el('option', null, f.name);
    option.value = f.id;
    select.append(option);
  }
  const none = el('option', null, 'Sin frente');
  none.value = 'none';
  select.append(none);
  if (hidden.length) select.append(optionGroup('Ocultos', hidden));
  if (archived.length) select.append(optionGroup('Archivados', archived));
  select.value = state.diagramFrontId ?? 'none';
  select.addEventListener('change', () => actions.setDiagramFront?.(select.value));
  const current = [...live, ...hidden, ...archived].find((f) => f.id === select.value);
  if (current) {
    const dot = el('i', 'diagrams__dot');
    dot.style.setProperty('--c', colorOf(current.color));
    wrap.append(dot);
  }
  wrap.append(select, icon('chevron-down', 16));
  label.append(wrap);
  return label;
}

function diagramCard(diagram, state, actions, readOnly) {
  const item = el('li', 'diagram-card');
  item.dataset.diagramId = diagram.id;
  const open = button('diagram-card__open', null, () => actions.openDiagram?.(diagram.id));
  const info = el('span', 'diagram-card__info');
  info.append(
    el('span', 'diagram-card__title', diagram.title),
    el('span', 'diagram-card__meta', `${piecesLabel(diagram.nodeCount ?? 0)} - editado ${whenLabel(diagram.updatedAt, state.today)}`)
  );
  open.append(diagramThumb(diagram.preview), info);
  item.append(open);
  if (!readOnly) {
    const more = button('icon-btn diagram-card__more', null, () => actions.diagramOptions?.(diagram));
    more.setAttribute('aria-label', `Más opciones de ${diagram.title}`);
    more.append(icon('ellipsis', 16));
    item.append(more);
    const trash = button('icon-btn diagram-card__delete', null, () => actions.deleteDiagram?.(diagram));
    trash.setAttribute('aria-label', `Eliminar ${diagram.title}`);
    trash.append(icon('trash-2', 16));
    item.append(trash);
  }
  return item;
}

export function renderDiagrams(container, state, actions) {
  const key = diagramKey(state.space, state.diagramFrontId);
  const list = state.diagramLists?.[key] ?? null;
  const status = state.diagramStatus?.[key] ?? 'loading';
  const { archived } = diagramChoices(state);
  const readOnly = Boolean(state.compact) || archived.some((f) => f.id === state.diagramFrontId);
  const screen = el('div', 'diagrams');
  const bar = el('div', 'diagrams__bar');
  bar.append(picker(state, actions));
  if (!readOnly) {
    const add = button('btn-primary diagrams__new', null, () => actions.newDiagramSheet?.());
    add.append(icon('plus', 16), el('span', null, 'Nuevo diagrama'));
    bar.append(add);
  }
  screen.append(bar);
  if (status === 'offline' && list) screen.append(el('p', 'diagrams__note', 'Sin conexión - se muestra lo último guardado.'));
  if (!list) {
    if (status === 'offline') screen.append(el('p', 'diagrams__empty', 'Sin conexión. Los diagramas necesitan el servidor.'));
  } else if (!list.length) {
    screen.append(el('p', 'diagrams__empty', state.diagramFrontId === 'none' ? 'Aún no hay diagramas sin frente.' : 'Este frente aún no tiene diagramas.'));
  } else {
    const ul = el('ul', 'diagrams__list');
    for (const d of list) ul.append(diagramCard(d, state, actions, readOnly));
    screen.append(ul);
  }
  container.replaceChildren(screen);
  return screen;
}
