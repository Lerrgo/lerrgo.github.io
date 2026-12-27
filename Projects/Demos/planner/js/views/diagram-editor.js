import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { openSheet } from '../sheet.js';
import { toast } from '../toast.js';
import { confirmDialog } from '../confirm.js';
import { copyText } from '../clipboard.js';
import { attachCanvasGestures } from '../canvas-gestures.js';
import { createDiagramSaver, restoreDraft } from '../diagram-saver.js';
import { diagramPng, imageFileName } from '../diagram-image.js';
import { shareFile as shareSomeFile } from '../share.js';
import {
  addNode, moveNode, setText, removeNode, connect, setEdgeText, setEdgeArrow, edgeArrow, removeEdge, linkStep, unlinkStep, nodeLabel,
  refreshStepTexts, nodeSize, anchors, edgeRoute, edgeHandles, dragSegment, sideNear, setEdgeRoute, resetEdgeRoute, arrowHeads, moveNodes, removeNodes, duplicateNodes, canDuplicate,
  toMermaid, createHistory, MAX_NODES, MAX_EDGES, CIRCLE_KINDS, ARROWS
} from '../diagram-model.js';

const NS = 'http://www.w3.org/2000/svg';
const LINE = 18;
const GRID = 10;
const PALETTE = [['inicio', 'Inicio'], ['accion', 'Acción'], ['decision', 'Decisión'], ['estado', 'Estado'], ['actor', 'Actor'], ['fin', 'Fin']];
const KIND_LABEL = Object.fromEntries(PALETTE);
const STATUS_TEXT = {
  guardado: 'Guardado',
  guardando: 'Guardando',
  sin_conexion: 'Sin conexión - se guardará al volver',
  error: 'No se pudo guardar',
  sin_borrador: 'No se pudo guardar el borrador en el iPad'
};
const ARROW_LABEL = { end: 'Flecha hacia el destino', start: 'Flecha hacia el origen', both: 'Flecha en los dos sentidos', none: 'Sin flecha' };
const PHONE_MAX = 700;
const HISTORY_STATES = 51;
const CIRCLE_PAD = 24;
const CIRCLE_ANCHOR_GAP = 14;
const ARROW_KEY = 'ldp_diagram_arrow';
const GRID_KEY = 'ldp_diagram_grid';
const BG_KEY = 'ldp_diagram_image_bg';
const BG_CHOICES = [['oscuro', 'Oscuro'], ['blanco', 'Blanco']];
const FOCUSABLE = 'button:not([disabled]), input, textarea, select, [tabindex="0"]';

const svgEl = (tag, attrs = {}) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

const snap = (v) => Math.round(v / GRID) * GRID;
const randomId = (prefix) => `${prefix}${Math.random().toString(36).slice(2, 10)}`;

const readPref = (storage, key) => {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const writePref = (storage, key, value) => {
  try {
    storage?.setItem(key, value);
  } catch {
    return false;
  }
  return true;
};

function shapeOf(kind, w, h) {
  if (kind === 'inicio' || kind === 'fin') {
    const g = svgEl('g', { class: kind === 'inicio' ? 'dg-node__begin' : 'dg-node__end' });
    g.append(svgEl('circle', { class: 'dg-node__pad', r: CIRCLE_PAD }));
    if (kind === 'inicio') g.append(svgEl('circle', { class: 'dg-node__start', r: w / 2 }));
    else g.append(svgEl('circle', { class: 'dg-node__ring', r: w / 2 }), svgEl('circle', { class: 'dg-node__dot', r: w / 2 - 7 }));
    return g;
  }
  if (kind === 'decision') return svgEl('polygon', { class: 'dg-node__shape', points: `0,${-h / 2} ${w / 2},0 0,${h / 2} ${-w / 2},0` });
  if (kind === 'actor') {
    const g = svgEl('g', { class: 'dg-node__actor' });
    const top = -h / 2;
    g.append(
      svgEl('rect', { class: 'dg-node__pad', x: -w / 2, y: top, width: w, height: h }),
      svgEl('circle', { class: 'dg-node__figure', cx: 0, cy: top + 16, r: 11 }),
      svgEl('path', { class: 'dg-node__figure', d: `M0 ${top + 27} V${top + 60} M-18 ${top + 40} H18 M0 ${top + 60} L-15 ${top + 86} M0 ${top + 60} L15 ${top + 86}` })
    );
    return g;
  }
  return svgEl('rect', { class: 'dg-node__shape', x: -w / 2, y: -h / 2, width: w, height: h, rx: kind === 'estado' ? h / 2 : 8 });
}

function paletteGlyph(kind) {
  const svg = svgEl('svg', { class: 'dg-palette__glyph', viewBox: '0 0 40 28', width: 40, height: 28, 'aria-hidden': 'true' });
  if (kind === 'accion') svg.append(svgEl('rect', { x: 4, y: 6, width: 32, height: 16, rx: 3 }));
  if (kind === 'estado') svg.append(svgEl('rect', { x: 3, y: 6, width: 34, height: 16, rx: 8 }));
  if (kind === 'inicio') svg.append(svgEl('circle', { class: 'dg-palette__solid', cx: 20, cy: 14, r: 8 }));
  if (kind === 'fin') svg.append(svgEl('circle', { class: 'dg-palette__ring', cx: 20, cy: 14, r: 9 }), svgEl('circle', { class: 'dg-palette__solid', cx: 20, cy: 14, r: 5 }));
  if (kind === 'decision') svg.append(svgEl('polygon', { points: '20,3 36,14 20,25 4,14' }));
  if (kind === 'actor') svg.append(svgEl('circle', { cx: 20, cy: 6, r: 4 }), svgEl('path', { d: 'M20 10 V19 M14 14 H26 M20 19 L15 26 M20 19 L25 26' }));
  return svg;
}

function arrowGlyph(kind) {
  const svg = svgEl('svg', { class: 'dg-arrow-glyph', viewBox: '0 0 28 16', width: 28, height: 16, 'aria-hidden': 'true' });
  svg.append(svgEl('path', { d: 'M4 8 H24', class: 'dg-arrow-glyph__line' }));
  if (kind === 'end' || kind === 'both') svg.append(svgEl('path', { d: 'M18 3 L24 8 L18 13', class: 'dg-arrow-glyph__head' }));
  if (kind === 'start' || kind === 'both') svg.append(svgEl('path', { d: 'M10 3 L4 8 L10 13', class: 'dg-arrow-glyph__head' }));
  return svg;
}

export function openDiagramEditor(diagram, options) {
  const { actions = {}, apiFn, storage, win = document.defaultView, leaveTimeoutMs = 3000 } = options;
  const imageFn = options.imageFn ?? ((d, steps, opts = {}) => diagramPng(d, steps, { ...opts, win, doc: document }));
  const doc = document;
  const opener = doc.activeElement;
  const getSteps = options.getSteps ?? (() => options.steps ?? []);
  const readOnly = Boolean(options.readOnly) || (win.innerWidth ?? 1024) <= PHONE_MAX;
  const frontId = diagram.frontId ?? null;
  const templateMode = Boolean(diagram.template);
  let stepsById = new Map();
  const refreshSteps = () => {
    stepsById = new Map(getSteps().map((s) => [s.id, s]));
  };
  refreshSteps();

  const restored = restoreDraft(storage, diagram);
  let data = restored.data ?? { nodes: [], edges: [] };
  let title = restored.title ?? diagram.title;
  let needsSave = restored.fromDraft;
  if (!readOnly && frontId) {
    const fixed = refreshStepTexts(data, stepsById);
    if (fixed !== data) needsSave = true;
    data = fixed;
  }
  if (!frontId && data.nodes.some((n) => n.stepId)) {
    data = { ...data, nodes: data.nodes.map((n) => (n.stepId ? { ...n, stepId: null } : n)) };
    needsSave = true;
  }

  const history = createHistory(HISTORY_STATES);
  history.push(data);
  const renames = new WeakMap();
  let selection = null;
  let view = { x: 0, y: 0, scale: 1 };
  let textEditor = null;
  let drag = null;
  let edgeDrag = null;
  let closed = false;
  let gridOn = readPref(storage, GRID_KEY) !== '0';
  const savedArrow = readPref(storage, ARROW_KEY);
  let defaultArrow = ARROWS.includes(savedArrow) ? savedArrow : 'end';
  const sizes = new Map();
  const nodeEntries = new Map();
  const edgeEntries = new Map();

  const layer = el('div', readOnly ? 'dg-editor is-readonly' : 'dg-editor');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', `Diagrama ${title}`);

  const bar = el('header', 'dg-bar');
  const back = button('icon-btn dg-back', null, () => leave());
  back.setAttribute('aria-label', 'Volver');
  back.append(icon('chevron-left', 22));
  const titleBtn = button('dg-title', title, () => renameTitle());
  if (readOnly) titleBtn.disabled = true;
  const status = el('span', 'dg-status', readOnly ? 'Solo lectura' : STATUS_TEXT.guardado);
  status.setAttribute('role', 'status');
  const titleBox = el('div', 'dg-bar__title');
  titleBox.append(titleBtn, status);
  bar.append(back, titleBox);
  let undoBtn = null;
  let redoBtn = null;
  if (!readOnly) {
    undoBtn = button('icon-btn dg-undo', null, () => undo());
    undoBtn.setAttribute('aria-label', 'Deshacer');
    undoBtn.append(icon('undo-2', 18));
    redoBtn = button('icon-btn dg-redo', null, () => redo());
    redoBtn.setAttribute('aria-label', 'Rehacer');
    redoBtn.append(icon('redo-2', 18));
    bar.append(undoBtn, redoBtn);
  }
  const gridBtn = button('icon-btn dg-grid-toggle', null, () => setGrid(!gridOn));
  gridBtn.setAttribute('aria-label', 'Cuadrícula');
  gridBtn.append(icon('grid-3x3', 18));
  bar.append(gridBtn);
  const exportBtn = button('btn-ghost dg-export', null, () => openExportSheet());
  exportBtn.setAttribute('aria-label', 'Exportar');
  exportBtn.append(icon('share', 16), el('span', 'dg-export__label', 'Exportar'));
  bar.append(exportBtn);
  if (!readOnly) {
    const trash = button('icon-btn dg-delete', null, () => removeDiagram());
    trash.setAttribute('aria-label', 'Eliminar diagrama');
    trash.append(icon('trash-2', 18));
    bar.append(trash);
  }

  const body = el('div', 'dg-body');
  const stage = el('div', 'dg-stage');
  const svg = svgEl('svg', { class: 'dg-canvas', role: 'group', 'aria-label': title });
  const defs = svgEl('defs');
  const gradient = svgEl('linearGradient', { id: 'dg-fill', x1: 0, y1: 0, x2: 0, y2: 1 });
  gradient.append(svgEl('stop', { offset: 0, class: 'dg-stop-a' }), svgEl('stop', { offset: 1, class: 'dg-stop-b' }));
  const pattern = svgEl('pattern', { id: 'dg-grid-pattern', width: 100, height: 100, patternUnits: 'userSpaceOnUse' });
  const gridMinor = svgEl('path', { class: 'dg-grid__minor', d: 'M20 0 V100 M40 0 V100 M60 0 V100 M80 0 V100 M0 20 H100 M0 40 H100 M0 60 H100 M0 80 H100' });
  const gridMajor = svgEl('path', { class: 'dg-grid__major', d: 'M0 0 H100 M0 100 H100 M0 0 V100 M100 0 V100' });
  pattern.append(gridMinor, gridMajor);
  defs.append(gradient, pattern);
  const gridRect = svgEl('rect', { class: 'dg-grid', x: 0, y: 0, width: '100%', height: '100%', fill: 'url(#dg-grid-pattern)' });
  const root = svgEl('g', { class: 'dg-root' });
  const edgesLayer = svgEl('g', { class: 'dg-edges' });
  const nodesLayer = svgEl('g', { class: 'dg-nodes' });
  const connectPath = svgEl('path', { class: 'dg-connect', d: '' });
  const handlesLayer = svgEl('g', { class: 'dg-handles' });
  root.append(edgesLayer, nodesLayer, handlesLayer, connectPath);
  svg.append(defs, gridRect, root);
  const overlay = el('div', 'dg-overlay');
  stage.append(svg, overlay);

  let selectMode = false;
  let selectBtn = null;
  let marqueeEl = null;
  if (!readOnly) {
    const palette = el('aside', 'dg-palette');
    palette.setAttribute('aria-label', 'Piezas');
    for (const [kind, label] of PALETTE) palette.append(paletteItem(kind, label));
    selectBtn = button('dg-palette__item dg-palette__select', null, () => setSelectMode(!selectMode));
    selectBtn.setAttribute('aria-pressed', 'false');
    selectBtn.setAttribute('aria-label', 'Seleccionar varias piezas');
    selectBtn.append(icon('square-dashed', 22), el('span', 'dg-palette__label', 'Seleccionar'));
    palette.append(selectBtn);
    body.append(palette);
  }
  body.append(stage);
  layer.append(bar, body);
  doc.body.append(layer);

  let stageCache = null;
  const stageSize = () => {
    if (stageCache) return stageCache;
    const rect = stage.getBoundingClientRect();
    stageCache = rect.width && rect.height
      ? { w: rect.width, h: rect.height, left: rect.left, top: rect.top }
      : { w: Math.max(320, (win.innerWidth ?? 1024) - (readOnly ? 0 : 88)), h: Math.max(320, (win.innerHeight ?? 768) - 60), left: readOnly ? 0 : 88, top: 60 };
    return stageCache;
  };
  const onResize = () => {
    stageCache = null;
    placeOverlay();
  };
  win.addEventListener?.('resize', onResize);

  function setGrid(on) {
    gridOn = on;
    gridRect.classList.toggle('is-hidden', !on);
    gridBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    gridBtn.classList.toggle('is-on', on);
    writePref(storage, GRID_KEY, on ? '1' : '0');
  }
  gridRect.classList.toggle('is-hidden', !gridOn);
  gridBtn.setAttribute('aria-pressed', gridOn ? 'true' : 'false');
  gridBtn.classList.toggle('is-on', gridOn);

  const anchorRadius = (circle) => (circle ? Math.min(CIRCLE_ANCHOR_GAP / view.scale, 18) : Math.min(18 / view.scale, 30));
  const handleRadius = () => Math.min(22 / view.scale, 36);

  const toWorld = (sx, sy) => ({ x: (sx - view.x) / view.scale, y: (sy - view.y) / view.scale });
  let lastScale = null;
  const applyView = () => {
    root.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.scale})`);
    pattern.setAttribute('patternTransform', `translate(${view.x} ${view.y}) scale(${view.scale})`);
    if (lastScale === view.scale) {
      placeOverlay();
      return;
    }
    lastScale = view.scale;
    const stroke = String(Math.round((1 / view.scale) * 100) / 100);
    gridMinor.setAttribute('stroke-width', stroke);
    gridMajor.setAttribute('stroke-width', stroke);
    for (const hit of root.querySelectorAll('.dg-anchor-hit')) {
      const entry = nodeEntries.get(hit.closest('[data-node-id]')?.dataset.nodeId);
      hit.setAttribute('r', String(anchorRadius(CIRCLE_KINDS.includes(entry?.node.kind))));
    }
    for (const hit of handlesLayer.querySelectorAll('.dg-handle-hit')) hit.setAttribute('r', String(handleRadius()));
    placeOverlay();
  };

  const sizeOf = (node) => {
    const size = nodeSize(node.kind, nodeLabel(node, stepsById).text);
    sizes.set(node.id, size);
    return size;
  };

  const labelKey = (label) => `${label.text}\n${label.done}\n${label.linked}`;

  function fillNodeBody(bodyG, node, label, size) {
    bodyG.replaceChildren(shapeOf(node.kind, size.w, size.h));
    const text = svgEl('text', { class: 'dg-node__label', 'text-anchor': 'middle' });
    const firstY = node.kind === 'actor' ? -size.h / 2 + 90 + 14 : -((size.lines.length - 1) * LINE) / 2 + 5;
    size.lines.forEach((line, i) => {
      const span = svgEl('tspan', { x: 0, y: firstY + i * LINE });
      span.textContent = line;
      text.append(span);
    });
    bodyG.append(text);
    if (label.done) {
      const mark = svgEl('g', { class: 'dg-node__check', transform: `translate(${size.w / 2 - 2} ${-size.h / 2 + 2})` });
      mark.append(svgEl('circle', { r: 9 }), svgEl('path', { d: 'M-4 0 L-1 3 L4 -3' }));
      bodyG.append(mark);
    } else if (label.linked) {
      const at = node.kind === 'actor' ? { x: 14, y: -size.h / 2 + 6 } : { x: 0, y: -size.h / 2 + (node.kind === 'decision' ? 12 : 8) };
      bodyG.append(svgEl('circle', { class: 'dg-node__link', cx: at.x, cy: at.y, r: 3.5 }));
    }
  }

  function syncNode(node) {
    const label = nodeLabel(node, stepsById);
    const key = labelKey(label);
    const size = sizeOf(node);
    let entry = nodeEntries.get(node.id);
    if (!entry) {
      const g = svgEl('g', { class: `dg-node dg-node--${node.kind}` });
      g.dataset.nodeId = node.id;
      if (!readOnly) {
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
      }
      const bodyG = svgEl('g', { class: 'dg-node__body' });
      const anchorsG = svgEl('g', { class: 'dg-node__anchors' });
      g.append(bodyG, anchorsG);
      entry = { node: null, key: null, g, bodyG, anchorsG };
      nodeEntries.set(node.id, entry);
    }
    if (entry.node !== node || entry.key !== key) {
      entry.g.setAttribute('transform', `translate(${node.x} ${node.y})`);
      if (entry.key !== key || entry.node?.kind !== node.kind) {
        fillNodeBody(entry.bodyG, node, label, size);
        entry.anchorsG.replaceChildren();
        entry.g.classList.toggle('is-linked', label.linked);
        entry.g.classList.toggle('is-done', label.done);
        entry.g.setAttribute('aria-label', `${KIND_LABEL[node.kind] ?? 'Pieza'}${label.text ? `: ${label.text}` : ''}`);
      }
      entry.node = node;
      entry.key = key;
    }
    return entry;
  }

  function placeEdge(edge, parts, nodesById) {
    const from = nodesById.get(edge.from);
    const to = nodesById.get(edge.to);
    if (!from || !to) return;
    const route = edgeRoute(from, sizes.get(from.id) ?? sizeOf(from), to, sizes.get(to.id) ?? sizeOf(to), edge);
    parts.path.setAttribute('d', route.d);
    parts.hit.setAttribute('d', route.d);
    parts.heads.replaceChildren(...arrowHeads(route.points, edgeArrow(edge)).map((d) => {
      const head = svgEl('path', { class: 'dg-edge-head', d });
      head.dataset.edgeId = edge.id;
      return head;
    }));
    if (parts.label) parts.label.setAttribute('transform', `translate(${route.mid.x} ${route.mid.y})`);
  }

  function edgeLabel(edge) {
    const text = String(edge.text ?? '').trim();
    if (!text) return null;
    const label = svgEl('g', { class: 'dg-edge__label' });
    label.dataset.edgeId = edge.id;
    const width = Math.max(28, text.length * 7 + 14);
    const bg = svgEl('rect', { x: -width / 2, y: -11, width, height: 22, rx: 6 });
    bg.dataset.edgeId = edge.id;
    const t = svgEl('text', { 'text-anchor': 'middle', y: 4 });
    t.dataset.edgeId = edge.id;
    t.textContent = text;
    label.append(bg, t);
    return label;
  }

  function syncEdge(edge, nodesById) {
    const from = nodesById.get(edge.from);
    const to = nodesById.get(edge.to);
    const fromKey = nodeEntries.get(edge.from)?.key;
    const toKey = nodeEntries.get(edge.to)?.key;
    let entry = edgeEntries.get(edge.id);
    if (!entry) {
      const g = svgEl('g', { class: 'dg-edge-group' });
      const path = svgEl('path', { class: 'dg-edge' });
      path.dataset.edgeId = edge.id;
      const heads = svgEl('g', { class: 'dg-edge-heads' });
      const hit = svgEl('path', { class: 'dg-edge-hit' });
      hit.dataset.edgeId = edge.id;
      g.append(path, heads, hit);
      entry = { edge: null, g, parts: { path, heads, hit, label: null } };
      edgeEntries.set(edge.id, entry);
    }
    const same = entry.edge === edge && entry.from === from && entry.to === to && entry.fromKey === fromKey && entry.toKey === toKey;
    if (!same) {
      if (entry.edge?.text !== edge.text || !entry.edge) {
        entry.parts.label?.remove();
        entry.parts.label = edgeLabel(edge);
        if (entry.parts.label) entry.g.append(entry.parts.label);
      }
      placeEdge(edge, entry.parts, nodesById);
      Object.assign(entry, { edge, from, to, fromKey, toKey });
    }
    return entry;
  }

  function reorder(layerG, elements) {
    let cursor = layerG.firstChild;
    for (const element of elements) {
      if (element === cursor) cursor = cursor.nextSibling;
      else layerG.insertBefore(element, cursor);
    }
    while (cursor) {
      const next = cursor.nextSibling;
      cursor.remove();
      cursor = next;
    }
  }

  function render() {
    const byId = new Map(data.nodes.map((n) => [n.id, n]));
    for (const id of [...nodeEntries.keys()]) if (!byId.has(id)) nodeEntries.delete(id);
    const edgeIds = new Set(data.edges.map((e) => e.id));
    for (const id of [...edgeEntries.keys()]) if (!edgeIds.has(id)) edgeEntries.delete(id);
    for (const id of [...sizes.keys()]) if (!byId.has(id)) sizes.delete(id);
    reorder(nodesLayer, data.nodes.map((n) => syncNode(n).g));
    reorder(edgesLayer, data.edges.map((e) => syncEdge(e, byId).g));
    if (selection?.type === 'node' && !byId.has(selection.id)) selection = null;
    if (selection?.type === 'group') {
      const ids = selection.ids.filter((id) => byId.has(id));
      selection = ids.length ? { type: 'group', ids } : null;
    }
    if (selection?.type === 'edge' && !edgeIds.has(selection.id)) selection = null;
    applySelection();
    renderTools();
    updateUndo();
  }

  function applySelection() {
    for (const [id, entry] of nodeEntries) {
      const grouped = !readOnly && selection?.type === 'group' && selection.ids.includes(id);
      entry.g.classList.toggle('is-grouped', grouped);
      const on = !readOnly && selection?.type === 'node' && selection.id === id;
      const has = entry.g.classList.contains('is-selected');
      if (grouped) {
        entry.g.classList.add('is-selected');
        entry.anchorsG.replaceChildren();
      } else if (on && (!has || !entry.anchorsG.firstChild)) {
        entry.g.classList.add('is-selected');
        const size = sizes.get(id) ?? sizeOf(entry.node);
        const circle = CIRCLE_KINDS.includes(entry.node.kind);
        const a = anchors({ x: 0, y: 0 }, circle ? { w: size.w + CIRCLE_ANCHOR_GAP * 2 + 4, h: size.h + CIRCLE_ANCHOR_GAP * 2 + 4 } : size);
        const items = [];
        for (const side of ['top', 'right', 'bottom', 'left']) {
          const hit = svgEl('circle', { class: 'dg-anchor-hit', cx: a[side].x, cy: a[side].y, r: anchorRadius(circle) });
          hit.dataset.anchor = side;
          items.push(hit, svgEl('circle', { class: 'dg-anchor', cx: a[side].x, cy: a[side].y, r: 6 }));
        }
        entry.anchorsG.replaceChildren(...items);
      } else if (!on && (has || entry.anchorsG.firstChild)) {
        entry.g.classList.remove('is-selected');
        entry.anchorsG.replaceChildren();
      }
    }
    for (const [id, entry] of edgeEntries) {
      const on = selection?.type === 'edge' && selection.id === id;
      entry.parts.path.classList.toggle('is-selected', on);
      entry.parts.heads.classList.toggle('is-selected', on);
    }
    drawHandles();
  }

  const isCustom = (edge) => Boolean(edge && (edge.fromSide || edge.toSide || edge.points?.length));

  function edgeEnds(edge) {
    const from = data.nodes.find((n) => n.id === edge.from);
    const to = data.nodes.find((n) => n.id === edge.to);
    if (!from || !to) return null;
    return { from, to, fs: sizes.get(from.id) ?? sizeOf(from), ts: sizes.get(to.id) ?? sizeOf(to) };
  }

  function drawHandles() {
    handlesLayer.replaceChildren();
    if (readOnly || edgeDrag || selection?.type !== 'edge') return;
    const edge = data.edges.find((e) => e.id === selection.id);
    const ends = edge && edgeEnds(edge);
    if (!ends) return;
    const info = edgeHandles(ends.from, ends.fs, ends.to, ends.ts, edge);
    const r = handleRadius();
    const items = [];
    const add = (name, x, y, kind) => {
      const hit = svgEl('circle', { class: 'dg-handle-hit', cx: x, cy: y, r });
      hit.dataset.edgeHandle = name;
      hit.dataset.edgeId = edge.id;
      items.push(hit, svgEl('circle', { class: `dg-handle dg-handle--${kind}`, cx: x, cy: y, r: kind === 'end' ? 6 : 5 }));
    };
    for (const seg of info.segments) add(`seg:${seg.index}`, seg.x, seg.y, 'seg');
    add('end:from', info.from.x, info.from.y, 'end');
    add('end:to', info.to.x, info.to.y, 'end');
    handlesLayer.replaceChildren(...items);
  }

  function onHandleDrag(handle, dx, dy, done) {
    const edge = data.edges.find((e) => e.id === handle.edgeId);
    const ends = edge && edgeEnds(edge);
    if (!ends) {
      if (done) {
        edgeDrag = null;
        render();
      }
      return;
    }
    if (!edgeDrag) {
      textEditor?.finish(true);
      edgeDrag = { base: edgeHandles(ends.from, ends.fs, ends.to, ends.ts, edge) };
      tools?.remove();
      tools = null;
      handlesLayer.replaceChildren();
    }
    const base = edgeDrag.base;
    let route = null;
    if (handle.handle.startsWith('seg:')) {
      const index = Number(handle.handle.slice(4));
      const seg = base.segments.find((s) => s.index === index);
      if (seg) {
        const sdx = seg.horizontal ? 0 : snap(seg.x + dx) - seg.x;
        const sdy = seg.horizontal ? snap(seg.y + dy) - seg.y : 0;
        route = dragSegment(base, index, sdx, sdy);
      }
    } else {
      const which = handle.handle === 'end:from' ? 'from' : 'to';
      const point = { x: base[which].x + dx, y: base[which].y + dy };
      const side = which === 'from' ? sideNear(ends.from, ends.fs, point) : sideNear(ends.to, ends.ts, point);
      route = { fromSide: which === 'from' ? side : base.fromSide, toSide: which === 'to' ? side : base.toSide, points: null };
    }
    if (done) {
      edgeDrag = null;
      const sideKey = handle.handle === 'end:from' ? 'fromSide' : 'toSide';
      const isEnd = handle.handle.startsWith('end:');
      const interiorSame = () => route.points.every((p, i) => p.x === base.points[i + 1]?.x && p.y === base.points[i + 1]?.y);
      const unchanged = !route || (isEnd ? route[sideKey] === base[sideKey] : interiorSame());
      if (unchanged) render();
      else commit(setEdgeRoute(data, edge.id, route));
      return;
    }
    const entry = edgeEntries.get(edge.id);
    if (entry && route) {
      placeEdge({ ...edge, ...route }, entry.parts, new Map(data.nodes.map((n) => [n.id, n])));
      entry.from = null;
    }
  }

  function updateUndo() {
    if (undoBtn) undoBtn.disabled = !history.canUndo;
    if (redoBtn) redoBtn.disabled = !history.canRedo;
    const active = doc.activeElement;
    if (active && (active === undoBtn || active === redoBtn) && active.disabled) {
      const other = active === undoBtn ? redoBtn : undoBtn;
      if (other && !other.disabled) other.focus();
      else back.focus();
    }
  }

  let saver = null;
  const makeSaver = (info, initial) => {
    if (readOnly) return null;
    return createDiagramSaver({
      apiFn,
      storage,
      win,
      diagram: { ...info, data: initial, title },
      onStatus: (s) => {
        status.textContent = STATUS_TEXT[s] ?? '';
        status.dataset.state = s;
      },
      onCopied: (copy) => {
        title = copy.title;
        titleBtn.textContent = title;
        toast('Había una versión más nueva; tus cambios quedaron en una copia', { win, ms: 5000 });
        actions.diagramCopied?.(copy);
      },
      onExpired: () => actions.sessionExpired?.()
    });
  };
  saver = makeSaver({ ...diagram, updatedAt: restored.baseUpdatedAt ?? diagram.updatedAt }, data);

  let lastKeyMove = null;
  function commit(next, { record = true, amend = false } = {}) {
    data = next;
    if (amend) history.amend(data);
    else if (record) history.push(data);
    if (!amend) lastKeyMove = null;
    saver?.change(data, title);
    render();
  }

  function select(next) {
    textEditor?.finish(true);
    selection = next;
    applySelection();
    renderTools();
  }

  function newId(prefix, list) {
    let id = randomId(prefix);
    while (list.some((x) => x.id === id)) id = randomId(prefix);
    return id;
  }

  function freeSpot(kind, x, y) {
    const size = nodeSize(kind, '');
    const clear = (cx, cy) =>
      data.nodes.every((n) => {
        const s = sizes.get(n.id) ?? sizeOf(n);
        return Math.abs(n.x - cx) >= (s.w + size.w) / 2 + 12 || Math.abs(n.y - cy) >= (s.h + size.h) / 2 + 12;
      });
    if (clear(x, y)) return { x, y };
    const stepX = size.w + 30;
    const stepY = size.h + 30;
    for (let ring = 1; ring <= 6; ring++) {
      for (let dy = -ring; dy <= ring; dy++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          const cx = snap(x + dx * stepX);
          const cy = snap(y + dy * stepY);
          if (clear(cx, cy)) return { x: cx, y: cy };
        }
      }
    }
    return { x: x + 30, y: y + 30 };
  }

  function addPiece(kind, at) {
    textEditor?.finish(true);
    if (data.nodes.length >= MAX_NODES) {
      toast('El diagrama ya tiene 200 piezas.', { win });
      return;
    }
    const spot = freeSpot(kind, snap(at.x), snap(at.y));
    const { data: next, node } = addNode(data, kind, spot.x, spot.y, newId('n', data.nodes));
    selection = { type: 'node', id: node.id };
    commit(next);
  }

  const viewCenter = () => {
    const s = stageSize();
    return toWorld(s.w / 2, s.h / 2);
  };

  function paletteItem(kind, label) {
    const item = button('dg-palette__item', null, () => {
      if (item.dataset.dragged) {
        delete item.dataset.dragged;
        return;
      }
      addPiece(kind, viewCenter());
    });
    item.dataset.kind = kind;
    item.setAttribute('aria-label', `Agregar ${label.toLowerCase()}`);
    item.append(paletteGlyph(kind), el('span', 'dg-palette__label', label));
    item.addEventListener('pointerdown', (down) => startPaletteDrag(down, item, kind), { passive: true });
    return item;
  }

  function startPaletteDrag(down, item, kind) {
    const x0 = down.clientX;
    const y0 = down.clientY;
    let ghost = null;
    const move = (e) => {
      if (e.pointerId !== down.pointerId) return;
      if (!ghost && Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return;
      if (!ghost) {
        ghost = el('div', 'dg-ghost');
        ghost.append(paletteGlyph(kind));
        layer.append(ghost);
      }
      ghost.style.transform = `translate(${e.clientX - 28}px, ${e.clientY - 20}px)`;
    };
    const finish = (e, cancelled) => {
      if (e.pointerId !== down.pointerId) return;
      doc.removeEventListener('pointermove', move);
      doc.removeEventListener('pointerup', up);
      doc.removeEventListener('pointercancel', cancel);
      if (!ghost) return;
      ghost.remove();
      item.dataset.dragged = '1';
      win.setTimeout(() => delete item.dataset.dragged, 400);
      if (cancelled) return;
      const s = stageSize();
      const sx = e.clientX - s.left;
      const sy = e.clientY - s.top;
      if (sx >= 0 && sy >= 0 && sx <= s.w && sy <= s.h) addPiece(kind, toWorld(sx, sy));
    };
    const up = (e) => finish(e, false);
    const cancel = (e) => finish(e, true);
    doc.addEventListener('pointermove', move, { passive: true });
    doc.addEventListener('pointerup', up, { passive: true });
    doc.addEventListener('pointercancel', cancel, { passive: true });
  }

  let tools = null;
  let toolsWidth = 0;
  function renderTools() {
    tools?.remove();
    tools = null;
    if (readOnly || !selection || textEditor || drag || edgeDrag) return;
    tools = el('div', 'dg-tools');
    tools.setAttribute('role', 'toolbar');
    if (selection.type === 'group') {
      const n = selection.ids.length;
      tools.append(el('span', 'dg-tools__count', n === 1 ? '1 pieza' : `${n} piezas`));
      tools.append(button('dg-tools__duplicate', 'Duplicar', () => duplicateGroup()));
    } else if (selection.type === 'edge') {
      const edge = data.edges.find((e) => e.id === selection.id);
      const current = edgeArrow(edge);
      const group = el('div', 'dg-tools__arrows');
      for (const kind of ARROWS) {
        const b = button('dg-tools__arrow', null, () => chooseArrow(kind));
        b.dataset.arrow = kind;
        b.setAttribute('aria-label', ARROW_LABEL[kind]);
        b.setAttribute('aria-pressed', kind === current ? 'true' : 'false');
        b.append(arrowGlyph(kind));
        group.append(b);
      }
      tools.append(group);
      if (!templateMode) tools.append(button('dg-tools__text', 'Texto', () => editText()));
      if (isCustom(edge)) tools.append(button('dg-tools__reset', 'Ruta automática', () => commit(resetEdgeRoute(data, edge.id))));
    } else {
      const kind = data.nodes.find((n) => n.id === selection.id)?.kind;
      const circle = CIRCLE_KINDS.includes(kind);
      if (!circle && !templateMode) tools.append(button('dg-tools__text', 'Texto', () => editText()));
      if (frontId && !circle && !templateMode) tools.append(button('dg-tools__step', 'Paso', () => openStepSheet()));
    }
    tools.append(button('dg-tools__delete', 'Eliminar', () => deleteSelection()));
    overlay.append(tools);
    toolsWidth = tools.offsetWidth || (selection.type === 'edge' ? 320 : selection.type === 'group' ? 300 : 220);
    placeOverlay();
  }

  function chooseArrow(kind) {
    if (selection?.type !== 'edge') return;
    defaultArrow = kind;
    writePref(storage, ARROW_KEY, kind);
    commit(setEdgeArrow(data, selection.id, kind));
  }

  function boxOf(target) {
    if (!target) return null;
    if (target.type === 'node') {
      const node = data.nodes.find((n) => n.id === target.id);
      if (!node) return null;
      const size = sizes.get(node.id) ?? sizeOf(node);
      return { cx: view.x + node.x * view.scale, top: view.y + (node.y - size.h / 2) * view.scale, bottom: view.y + (node.y + size.h / 2) * view.scale, w: size.w * view.scale, h: size.h * view.scale, cy: view.y + node.y * view.scale };
    }
    const edge = data.edges.find((e) => e.id === target.id);
    if (!edge) return null;
    const byId = new Map(data.nodes.map((n) => [n.id, n]));
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to) return null;
    const route = edgeRoute(from, sizes.get(from.id) ?? sizeOf(from), to, sizes.get(to.id) ?? sizeOf(to), edge);
    const cx = view.x + route.mid.x * view.scale;
    const cy = view.y + route.mid.y * view.scale;
    return { cx, cy, top: cy - 12, bottom: cy + 12, w: 120, h: 24 };
  }

  function placeOverlay() {
    const s = stageSize();
    const box = tools ? (selection?.type === 'group' ? { cx: 0, top: 0, bottom: 0 } : boxOf(selection)) : null;
    if (tools && box && (selection?.type === 'edge' || selection?.type === 'group')) {
      const left = Math.max(8, (s.w - toolsWidth) / 2);
      tools.style.transform = `translate(${Math.round(left)}px, 12px)`;
    } else if (tools && box) {
      const left = Math.min(Math.max(8, box.cx - toolsWidth / 2), Math.max(8, s.w - toolsWidth - 8));
      const above = box.top - 60;
      tools.style.transform = `translate(${Math.round(left)}px, ${Math.round(above >= 8 ? above : box.bottom + 10)}px)`;
    }
    const tbox = textEditor ? boxOf(textEditor.target) : null;
    if (textEditor && tbox) {
      const w = Math.max(180, tbox.w);
      const h = Math.max(48, tbox.h);
      const left = Math.min(Math.max(8, tbox.cx - w / 2), Math.max(8, s.w - w - 8));
      textEditor.area.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.max(8, tbox.cy - h / 2))}px)`;
      textEditor.area.style.width = `${Math.round(w)}px`;
      textEditor.area.style.height = `${Math.round(h)}px`;
    }
  }

  function editText() {
    if (!selection || readOnly || templateMode) return;
    const target = { ...selection };
    let current = '';
    if (target.type === 'node') {
      const node = data.nodes.find((n) => n.id === target.id);
      current = nodeLabel(node, stepsById).text;
    } else {
      current = data.edges.find((e) => e.id === target.id)?.text ?? '';
    }
    const area = el('textarea', 'dg-text');
    area.value = current;
    area.maxLength = 200;
    area.rows = 2;
    area.setAttribute('aria-label', target.type === 'node' ? 'Texto de la pieza' : 'Texto de la flecha');
    let done = false;
    const finish = (save, { refocus = false } = {}) => {
      if (done) return;
      done = true;
      const value = area.value.replace(/\s+/g, ' ').trim();
      textEditor = null;
      area.remove();
      if (save && value !== current) saveText(target, value);
      else renderTools();
      if (refocus) {
        const g = target.type === 'node' ? nodeEntries.get(target.id)?.g : null;
        if (g) g.focus();
        else back.focus();
      }
    };
    area.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        finish(true, { refocus: true });
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        finish(false, { refocus: true });
      }
    });
    area.addEventListener('blur', () => finish(true));
    textEditor = { area, finish, target };
    tools?.remove();
    tools = null;
    overlay.append(area);
    placeOverlay();
    area.focus();
  }

  function renameLinked(step, text) {
    stepsById = new Map(stepsById).set(step.id, { ...step, text });
    return Promise.resolve(actions.renameStep?.(step, text)).then(() => {
      if (closed) return;
      refreshSteps();
      render();
    });
  }

  function saveText(target, value) {
    if (target.type === 'edge') {
      commit(setEdgeText(data, target.id, value));
      return;
    }
    const node = data.nodes.find((n) => n.id === target.id);
    const step = node?.stepId ? stepsById.get(node.stepId) : null;
    if (step) {
      if (!value) {
        renderTools();
        return;
      }
      const next = setText(data, target.id, value);
      renames.set(next, { stepId: step.id, before: step.text, after: value });
      stepsById = new Map(stepsById).set(step.id, { ...step, text: value });
      commit(next);
      renameLinked(step, value);
      return;
    }
    commit(setText(data, target.id, value));
  }

  function deleteSelection() {
    if (!selection) return;
    const next = selection.type === 'group' ? removeNodes(data, selection.ids) : selection.type === 'node' ? removeNode(data, selection.id) : removeEdge(data, selection.id);
    selection = null;
    commit(next);
  }

  function duplicateGroup() {
    if (selection?.type !== 'group') return;
    if (!canDuplicate(data, selection.ids)) {
      toast('Un diagrama admite hasta 200 piezas y 400 flechas.', { win });
      return;
    }
    const result = duplicateNodes(data, selection.ids, GRID * 4, (prefix) => newId(prefix, prefix === 'n' ? data.nodes : data.edges));
    selection = { type: 'group', ids: result.ids };
    commit(result.data);
  }

  function setSelectMode(on) {
    selectMode = on;
    selectBtn?.setAttribute('aria-pressed', on ? 'true' : 'false');
    layer.classList.toggle('is-selecting', on);
    if (!on && selection?.type === 'group') select(null);
  }

  function onMarquee(a, b, done, cancelled = false) {
    const x1 = Math.min(a.x, b.x);
    const y1 = Math.min(a.y, b.y);
    const x2 = Math.max(a.x, b.x);
    const y2 = Math.max(a.y, b.y);
    if (!done) {
      if (!marqueeEl) {
        marqueeEl = svgEl('rect', { class: 'dg-marquee' });
        root.append(marqueeEl);
      }
      marqueeEl.setAttribute('x', String(x1));
      marqueeEl.setAttribute('y', String(y1));
      marqueeEl.setAttribute('width', String(x2 - x1));
      marqueeEl.setAttribute('height', String(y2 - y1));
      return;
    }
    marqueeEl?.remove();
    marqueeEl = null;
    if (cancelled) return;
    const ids = data.nodes.filter((n) => {
      const size = sizes.get(n.id) ?? sizeOf(n);
      return n.x + size.w / 2 >= x1 && n.x - size.w / 2 <= x2 && n.y + size.h / 2 >= y1 && n.y - size.h / 2 <= y2;
    }).map((n) => n.id);
    select(ids.length ? { type: 'group', ids } : null);
  }

  function openStepSheet() {
    if (selection?.type !== 'node') return;
    const nodeId = selection.id;
    const node = data.nodes.find((n) => n.id === nodeId);
    refreshSteps();
    const box = el('div', 'dg-steps');
    const list = el('ul', 'dg-steps__list');
    const steps = [...stepsById.values()].filter((s) => s.frontId === frontId || !s.frontId).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    let sheet = null;
    const link = (step) => {
      commit(linkStep(data, nodeId, step.id, step.text));
      sheet?.close();
    };
    for (const step of steps) {
      const li = el('li');
      const item = button(step.id === node?.stepId ? 'dg-steps__item is-current' : 'dg-steps__item', null, () => link(step));
      const mark = el('span', step.done ? 'dg-steps__box is-done' : 'dg-steps__box');
      if (step.done) mark.append(icon('check', 12));
      item.append(mark, document.createTextNode(step.text));
      li.append(item);
      list.append(li);
    }
    if (!steps.length) list.append(el('li', 'dg-steps__empty', 'Este frente aún no tiene pasos.'));
    const add = el('div', 'dg-steps__new');
    const label = el('label', 'field');
    const input = el('input', 'input');
    input.type = 'text';
    input.maxLength = 300;
    label.append(el('span', 'field__label', 'Nuevo paso'), input);
    const plus = button('icon-btn quick-add__submit dg-steps__add', null, () => createAndLink());
    plus.setAttribute('aria-label', 'Crear paso y vincular');
    plus.append(icon('plus', 20));
    add.append(label, plus);
    let creating = false;
    const createAndLink = async () => {
      const text = input.value.trim();
      if (!text || creating) return;
      creating = true;
      const step = await actions.createStep?.(frontId, text);
      creating = false;
      if (!step || closed) return;
      refreshSteps();
      if (!stepsById.has(step.id)) stepsById = new Map(stepsById).set(step.id, step);
      link(step);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        createAndLink();
      }
    });
    box.append(list, add);
    if (node?.stepId) {
      const unlink = button('btn-ghost dg-steps__unlink', 'Quitar vínculo', () => {
        commit(unlinkStep(data, nodeId));
        sheet?.close();
      });
      box.append(unlink);
    }
    sheet = openSheet({ title: 'Vincular a un paso', content: box, win });
  }

  function onConnect(fromId, toId, point, done) {
    const from = data.nodes.find((n) => n.id === fromId);
    if (!from) return;
    if (!done) {
      const p = toWorld(point.x, point.y);
      const route = edgeRoute(from, sizes.get(from.id) ?? sizeOf(from), { x: p.x, y: p.y }, { w: 2, h: 2 });
      connectPath.setAttribute('d', route.d);
      return;
    }
    connectPath.setAttribute('d', '');
    if (!toId) return;
    if (data.edges.length >= MAX_EDGES) {
      toast('El diagrama ya tiene 400 flechas.', { win });
      return;
    }
    const result = connect(data, fromId, toId, newId('e', data.edges), defaultArrow);
    if (result) commit(result.data);
  }

  function onGroupDrag(ids, dx, dy, done) {
    if (!drag || !drag.group) {
      drag = { group: true, id: ids[0], starts: new Map(ids.map((nid) => [nid, data.nodes.find((n) => n.id === nid)])) };
      tools?.remove();
      tools = null;
      handlesLayer.replaceChildren();
    }
    if (done) {
      const starts = drag.starts;
      drag = null;
      const sx = snap(dx);
      const sy = snap(dy);
      if (sx || sy) {
        commit(moveNodes(data, ids, sx, sy));
        return;
      }
      for (const [nid, node] of starts) {
        if (node) nodeEntries.get(nid)?.g.setAttribute('transform', `translate(${node.x} ${node.y})`);
      }
      render();
      return;
    }
    const moved = new Map();
    for (const [nid, node] of drag.starts) {
      if (!node) continue;
      const entry = nodeEntries.get(nid);
      entry?.g.setAttribute('transform', `translate(${node.x + dx} ${node.y + dy})`);
      moved.set(nid, { ...node, x: node.x + dx, y: node.y + dy });
    }
    const preview = moveNodes(data, ids, dx, dy);
    const byId = new Map(preview.nodes.map((n) => [n.id, moved.get(n.id) ?? n]));
    for (const edge of preview.edges) {
      if (!moved.has(edge.from) && !moved.has(edge.to)) continue;
      const e = edgeEntries.get(edge.id);
      if (e) {
        placeEdge(edge, e.parts, byId);
        e.from = null;
      }
    }
  }

  function onNodeDrag(id, dx, dy, done) {
    if (selection?.type === 'group' && selection.ids.includes(id)) {
      onGroupDrag(selection.ids, dx, dy, done);
      return;
    }
    const entry = nodeEntries.get(id);
    const node = data.nodes.find((n) => n.id === id);
    if (!node || !entry) {
      if (done) {
        drag = null;
        render();
      }
      return;
    }
    if (drag && drag.id !== id) drag = null;
    if (!drag) {
      drag = { id, x0: node.x, y0: node.y };
      textEditor?.finish(true);
      tools?.remove();
      tools = null;
      handlesLayer.replaceChildren();
    }
    const x = drag.x0 + dx;
    const y = drag.y0 + dy;
    if (done) {
      drag = null;
      if (dx || dy) {
        selection = selection?.type === 'node' && selection.id === id ? selection : { type: 'node', id };
        commit(moveNode(data, id, snap(x), snap(y)));
      } else {
        entry.g.setAttribute('transform', `translate(${node.x} ${node.y})`);
        render();
      }
      return;
    }
    entry.g.setAttribute('transform', `translate(${x} ${y})`);
    const moved = { ...node, x, y };
    const byId = new Map(data.nodes.map((n) => [n.id, n.id === id ? moved : n]));
    for (const edge of data.edges) {
      if (edge.from !== id && edge.to !== id) continue;
      const e = edgeEntries.get(edge.id);
      if (e) {
        placeEdge(edge, e.parts, byId);
        e.from = null;
      }
    }
  }

  function onTap({ nodeId, edgeId }) {
    if (readOnly) return;
    if (textEditor) {
      textEditor.finish(true);
      return;
    }
    if (selectMode) {
      if (!nodeId) {
        if (!edgeId) setSelectMode(false);
        return;
      }
      const current = selection?.type === 'group' ? selection.ids : selection?.type === 'node' ? [selection.id] : [];
      const ids = current.includes(nodeId) ? current.filter((id) => id !== nodeId) : [...current, nodeId];
      select(ids.length ? { type: 'group', ids } : null);
      return;
    }
    if (nodeId) select({ type: 'node', id: nodeId });
    else if (edgeId) select({ type: 'edge', id: edgeId });
    else if (selection) select(null);
  }

  const detachGestures = attachCanvasGestures(svg, {
    hitNode: (t) => (readOnly ? null : t?.closest?.('[data-node-id]')?.dataset.nodeId ?? null),
    hitAnchor: (t) => {
      if (readOnly || !t?.dataset?.anchor) return null;
      const id = t.closest('[data-node-id]')?.dataset.nodeId;
      return id ? { nodeId: id, side: t.dataset.anchor } : null;
    },
    hitEdge: (t) => t?.closest?.('[data-edge-id]')?.dataset.edgeId ?? null,
    hitHandle: (t) => (!readOnly && t?.dataset?.edgeHandle ? { edgeId: t.dataset.edgeId, handle: t.dataset.edgeHandle } : null),
    onHandleDrag,
    getView: () => view,
    onTap,
    onNodeDrag,
    onConnect,
    onView: (v) => {
      view = v;
      applyView();
    },
    isMarquee: () => selectMode && !readOnly,
    onMarquee
  });

  const onSvgFocus = (e) => {
    if (readOnly || selectMode) return;
    const id = e.target?.closest?.('[data-node-id]')?.dataset.nodeId;
    if (id && !(selection?.type === 'node' && selection.id === id)) select({ type: 'node', id });
  };
  const onSvgKey = (e) => {
    if (readOnly || selection?.type !== 'node' || textEditor) return;
    const node = data.nodes.find((n) => n.id === selection.id);
    if (!node) return;
    const step = e.shiftKey ? GRID * 5 : GRID;
    const moves = { ArrowRight: [step, 0], ArrowLeft: [-step, 0], ArrowDown: [0, step], ArrowUp: [0, -step] };
    if (moves[e.key]) {
      e.preventDefault();
      const now = Date.now();
      const amend = Boolean(lastKeyMove && lastKeyMove.id === node.id && now - lastKeyMove.at < 1000 && history.canUndo);
      commit(moveNode(data, node.id, node.x + moves[e.key][0], node.y + moves[e.key][1]), { amend });
      lastKeyMove = { id: node.id, at: now };
      nodeEntries.get(node.id)?.g.focus();
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteSelection();
      back.focus();
      return;
    }
    if (e.key === 'Enter' && !CIRCLE_KINDS.includes(node.kind)) {
      e.preventDefault();
      editText();
    }
  };
  svg.addEventListener('focusin', onSvgFocus);
  svg.addEventListener('keydown', onSvgKey);

  function applyRename(snapshot, direction) {
    const info = renames.get(snapshot);
    if (!info) return;
    const step = stepsById.get(info.stepId);
    if (step) renameLinked(step, direction === 'undo' ? info.before : info.after);
  }

  function undo() {
    const leavingState = data;
    const prev = history.undo();
    if (!prev) return;
    data = prev;
    selection = null;
    applyRename(leavingState, 'undo');
    saver?.change(data, title);
    render();
  }

  function redo() {
    const next = history.redo();
    if (!next) return;
    data = next;
    selection = null;
    applyRename(next, 'redo');
    saver?.change(data, title);
    render();
  }

  let titleEditor = null;
  function renameTitle() {
    if (readOnly) return;
    const input = el('input', 'dg-title-input');
    input.type = 'text';
    input.maxLength = 120;
    input.value = title;
    input.setAttribute('aria-label', 'Título del diagrama');
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      const value = input.value.trim();
      if (save && value && value !== title) {
        title = value;
        saver?.change(data, title);
      }
      titleBtn.textContent = title;
      input.replaceWith(titleBtn);
      titleEditor = null;
    };
    titleEditor = { finish };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        finish(true);
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(true));
    titleBtn.replaceWith(input);
    input.focus();
    input.select?.();
  }

  function shareFile(file) {
    return shareSomeFile(file, { win, doc, title }).then((result) => {
      if (result === 'failed') {
        toast('No se pudo abrir el menú para guardar. Toca otra vez Guardar imagen.', { win });
        return false;
      }
      if (result === 'downloaded') toast('Imagen descargada', { win });
      return true;
    });
  }

  function openExportSheet() {
    textEditor?.finish(true);
    const box = el('div', 'dg-export-sheet');
    const mermaid = button('btn-ghost dg-export-sheet__mermaid', 'Copiar texto Mermaid', async () => {
      const ok = await copyText(toMermaid(data, stepsById), { win, doc });
      toast(ok ? 'Diagrama copiado' : 'No se pudo copiar el diagrama.', { win });
      sheet.close();
    });
    const image = button('btn-primary dg-export-sheet__image', 'Guardar imagen');
    image.disabled = true;
    const note = el('p', 'dg-export-sheet__note', 'Se abre el menú para compartir: elige Guardar imagen para que quede en Fotos.');
    let background = BG_CHOICES.some(([key]) => key === readPref(storage, BG_KEY)) ? readPref(storage, BG_KEY) : 'oscuro';
    const bgRow = el('div', 'dg-export-sheet__bg');
    bgRow.append(el('span', 'dg-export-sheet__bg-label', 'Fondo'));
    const group = el('div', 'segmented dg-export-sheet__bg-choices');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', 'Fondo de la imagen');
    const bgButtons = BG_CHOICES.map(([key, label]) => {
      const b = button('segmented__btn', label, () => {
        if (background === key) return;
        background = key;
        writePref(storage, BG_KEY, key);
        for (const other of bgButtons) other.setAttribute('aria-checked', String(other === b));
        prepare();
      });
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(key === background));
      return b;
    });
    group.append(...bgButtons);
    bgRow.append(group);
    box.append(mermaid, bgRow, image, note);
    let file = null;
    let ticket = 0;
    const name = imageFileName(title);
    function prepare() {
      const mine = ++ticket;
      file = null;
      image.disabled = true;
      image.textContent = 'Guardar imagen';
      Promise.resolve()
        .then(() => imageFn(data, stepsById, { background }))
        .then((blob) => {
          if (mine !== ticket) return;
          file = new win.File([blob], name, { type: 'image/png' });
          image.disabled = false;
        })
        .catch(() => {
          if (mine === ticket) image.textContent = 'No se pudo crear la imagen';
        });
    }
    prepare();
    image.addEventListener('click', () => {
      if (!file) return;
      shareFile(file).then((ok) => {
        if (ok) sheet.close();
      });
    });
    const sheet = openSheet({ title: 'Exportar', content: box, win });
  }

  async function removeDiagram() {
    const yes = await confirmDialog({ title: ['¿Eliminar ', { name: title }, '?'], body: 'No se puede deshacer.', confirmLabel: 'Eliminar' });
    if (!yes || closed) return;
    const info = saver?.diagram ?? diagram;
    const pending = saver?.pending() ?? false;
    saver?.stop();
    const ok = await actions.destroyDiagram?.({ ...info, title });
    if (ok === false) {
      saver = makeSaver(info, data);
      if (pending) saver?.change(data, title);
      return;
    }
    teardown();
  }

  let leaving = false;
  async function leave() {
    if (closed || leaving) return;
    leaving = true;
    layer.classList.add('is-leaving');
    textEditor?.finish(true);
    if (saver?.pending()) {
      await Promise.race([saver.flush(), new Promise((r) => win.setTimeout(r, leaveTimeoutMs))]);
      if (saver.pending()) toast('Sin conexión. Los cambios quedan guardados en el iPad y se enviarán al volver a abrir el diagrama.', { win, ms: 5000 });
    }
    const info = saver?.diagram ?? diagram;
    teardown();
    actions.diagramClosed?.({ ...info, title, data });
  }

  const onHide = () => {
    if (doc.visibilityState === 'hidden') saver?.flush();
  };
  const onKey = (e) => {
    if (doc.querySelector('.sheet-layer')) return;
    if (e.key === 'Escape' && !textEditor && selectMode) {
      setSelectMode(false);
      return;
    }
    if (e.key === 'Escape' && !textEditor) {
      leave();
      return;
    }
    if (e.key !== 'Tab' || !layer.contains(doc.activeElement ?? null)) return;
    const items = [...layer.querySelectorAll(FOCUSABLE)].filter((n) => !n.closest('[hidden]'));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && doc.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && doc.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  doc.addEventListener('visibilitychange', onHide);
  doc.addEventListener('keydown', onKey);

  function teardown() {
    if (closed) return;
    textEditor?.finish(true);
    titleEditor?.finish(true);
    closed = true;
    detachGestures();
    saver?.stop();
    doc.removeEventListener('visibilitychange', onHide);
    doc.removeEventListener('keydown', onKey);
    win.removeEventListener?.('resize', onResize);
    layer.remove();
    if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
  }

  function fitView() {
    const s = stageSize();
    if (!data.nodes.length) {
      view = { x: Math.round(s.w / 2), y: Math.round(s.h / 3), scale: 1 };
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of data.nodes) {
      const size = sizes.get(n.id) ?? sizeOf(n);
      minX = Math.min(minX, n.x - size.w / 2);
      maxX = Math.max(maxX, n.x + size.w / 2);
      minY = Math.min(minY, n.y - size.h / 2);
      maxY = Math.max(maxY, n.y + size.h / 2);
    }
    const scale = Math.min(1, Math.max(0.4, Math.min(s.w / (maxX - minX + 120), s.h / (maxY - minY + 120))));
    view = { x: Math.round(s.w / 2 - ((minX + maxX) / 2) * scale), y: Math.round(s.h / 2 - ((minY + maxY) / 2) * scale), scale };
  }

  render();
  fitView();
  applyView();
  back.focus();
  if (needsSave && saver) saver.change(data, title);

  return {
    close: teardown,
    data: () => data,
    flush: () => saver?.flush() ?? Promise.resolve(),
    get readOnly() {
      return readOnly;
    }
  };
}
